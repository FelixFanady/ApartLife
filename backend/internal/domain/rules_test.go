package domain_test

import (
	"testing"
	"time"

	"residence-operations/api/internal/domain"
)

func TestDecimalRoundTrip(t *testing.T) {
	d, err := domain.ParseDecimal("1444.70")
	if err != nil || d.String() != "1444.70" {
		t.Fatalf("got %v, %v", d, err)
	}
	if got := domain.DecimalFromUnits(3).Mul(d).String(); got != "4334.10" {
		t.Fatalf("mul = %s", got)
	}
	if _, err := domain.ParseDecimal("1.234"); err == nil {
		t.Fatal("expected error for 3 fractional digits")
	}
}

func TestInvoicePaymentFlow(t *testing.T) {
	now := time.Now()
	inv := &domain.Invoice{PaymentStatus: domain.PaymentUnpaid}
	if err := inv.Verify(true, now); err == nil {
		t.Fatal("verifying an unpaid invoice must fail")
	}
	if err := inv.SubmitProof("https://example.com/p.png"); err != nil {
		t.Fatal(err)
	}
	if err := inv.SubmitProof("https://example.com/p2.png"); err == nil {
		t.Fatal("second proof must be rejected")
	}
	if err := inv.Verify(false, now); err != nil || inv.PaymentStatus != domain.PaymentUnpaid || inv.PaymentProofURL != nil {
		t.Fatalf("reject should reset invoice: %+v %v", inv, err)
	}
	_ = inv.SubmitProof("https://example.com/p.png")
	if err := inv.Verify(true, now); err != nil || inv.PaymentStatus != domain.PaymentPaid || inv.PaidAt == nil {
		t.Fatalf("approve should pay invoice: %+v %v", inv, err)
	}
	if err := inv.Cancel(); err == nil {
		t.Fatal("a paid invoice cannot be cancelled")
	}
}

func TestLaundryOrderFlow(t *testing.T) {
	o := &domain.LaundryOrder{Status: domain.LaundryOrderPlaced}
	now := time.Now()
	if err := o.AdvanceTo(domain.LaundryWashing, now); err == nil {
		t.Fatal("skipping a step must fail")
	}
	for _, next := range []domain.LaundryStatus{domain.LaundryReceived, domain.LaundryWashing, domain.LaundryIroning} {
		if err := o.AdvanceTo(next, now); err != nil {
			t.Fatalf("advance to %s: %v", next, err)
		}
	}
	if err := o.AdvanceTo(domain.LaundryReadyForPickup, now); err == nil {
		t.Fatal("ready_for_pickup requires a total cost")
	}
	o.TotalCost = domain.DecimalFromUnits(35000)
	if err := o.AdvanceTo(domain.LaundryReadyForPickup, now); err != nil {
		t.Fatal(err)
	}
	if err := o.AdvanceTo(domain.LaundryCompleted, now); err != nil || o.CompletedAt == nil {
		t.Fatalf("complete: %v", err)
	}
}

func TestFacilitySlotValidation(t *testing.T) {
	f := domain.Facility{OpenTime: "06:00", CloseTime: "22:00", SlotDurationMinutes: 60}
	cases := []struct {
		start, end domain.TimeOfDay
		ok         bool
	}{
		{"06:00", "07:00", true},
		{"08:00", "10:00", true},
		{"05:00", "06:00", false},
		{"21:00", "23:00", false},
		{"06:30", "07:30", false},
		{"09:00", "09:00", false},
	}
	for _, c := range cases {
		if err := f.ValidateSlot(c.start, c.end); (err == nil) != c.ok {
			t.Errorf("%s-%s: err = %v, want ok=%v", c.start, c.end, err, c.ok)
		}
	}
}

func TestVisitorPassLifecycle(t *testing.T) {
	now := time.Date(2026, 11, 28, 10, 0, 0, 0, time.UTC)
	v := &domain.VisitorPass{Status: domain.VisitorActive, ValidDate: domain.DateOf(now.AddDate(0, 0, 1))}
	if err := v.CheckIn(now); err == nil {
		t.Fatal("check-in before the valid date must fail")
	}
	v.ValidDate = domain.DateOf(now)
	if err := v.CheckIn(now); err != nil {
		t.Fatal(err)
	}
	if err := v.Cancel(); err == nil {
		t.Fatal("a checked-in pass cannot be cancelled")
	}
	if err := v.CheckOut(now.Add(time.Hour)); err != nil || v.Status != domain.VisitorCompleted {
		t.Fatalf("check-out: %v", err)
	}
}

func TestTicketWorkflow(t *testing.T) {
	now := time.Now()
	tk := &domain.MaintenanceTicket{Status: domain.TicketOpen}
	if err := tk.MoveTo(domain.TicketInProgress, now); err == nil {
		t.Fatal("open -> in_progress must fail")
	}
	if err := tk.Assign("tech-1"); err != nil {
		t.Fatal(err)
	}
	if err := tk.MoveTo(domain.TicketInProgress, now); err != nil {
		t.Fatal(err)
	}
	if err := tk.MoveTo(domain.TicketResolved, now); err != nil || tk.ResolvedAt == nil {
		t.Fatalf("resolve: %v", err)
	}
}

func TestPermitAndCardRequestTransitions(t *testing.T) {
	if domain.PermitSubmitted.CanTransitionTo(domain.PermitInProgress) {
		t.Fatal("submitted -> in_progress must be rejected")
	}
	if !domain.PermitCompleted.CanTransitionTo(domain.PermitDepositRefunded) {
		t.Fatal("completed -> deposit_refunded must be allowed")
	}
	if domain.CardRequestPending.CanTransitionTo(domain.CardRequestCompleted) {
		t.Fatal("pending -> completed must be rejected")
	}
}

func TestEmergencyAlertAndLostFound(t *testing.T) {
	now := time.Now()
	a := &domain.EmergencyAlert{Status: domain.AlertTriggered}
	if err := a.Update(domain.AlertResponding, "sec-1", now); err != nil || a.ResolvedAt != nil {
		t.Fatalf("responding: %v", err)
	}
	if err := a.Update(domain.AlertResolved, "sec-1", now); err != nil || a.ResolvedAt == nil {
		t.Fatalf("resolved: %v", err)
	}
	if err := a.Update(domain.AlertResponding, "sec-1", now); err == nil {
		t.Fatal("a resolved alert cannot be reopened")
	}

	item := &domain.LostFoundItem{ReportedBy: "u1", Status: domain.LostFoundOpen}
	if err := item.Claim("u1", now); err == nil {
		t.Fatal("reporter cannot claim own item")
	}
	if err := item.Claim("u2", now); err != nil || item.Status != domain.LostFoundClaimed {
		t.Fatalf("claim: %v", err)
	}
}

func TestMaskRFID(t *testing.T) {
	if got := domain.MaskRFID("04A1B2C3"); got != "****B2C3" {
		t.Fatalf("got %s", got)
	}
}
