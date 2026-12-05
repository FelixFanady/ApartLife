package domain

import "testing"

func TestMaskRFID(t *testing.T) {
	if got := MaskRFID("27E011B7"); got != "****11B7" {
		t.Fatalf("MaskRFID(27E011B7) = %q, want ****11B7", got)
	}
	if got := MaskRFID("AB"); got != "****" {
		t.Fatalf("MaskRFID(AB) = %q, want ****", got)
	}
}

func TestInvoiceTransitions(t *testing.T) {
	inv := Invoice{PaymentStatus: PaymentUnpaid}
	if err := inv.CanSubmitProof(); err != nil {
		t.Fatalf("expected unpaid invoice to accept proof: %v", err)
	}
	if err := inv.CanVerify(); err == nil {
		t.Fatal("expected unpaid invoice to reject verify")
	}
	inv.PaymentStatus = PaymentPendingVerification
	if err := inv.CanVerify(); err != nil {
		t.Fatalf("expected pending_verification invoice to allow verify: %v", err)
	}
	inv.PaymentStatus = PaymentPaid
	if err := inv.CanCancel(); err == nil {
		t.Fatal("expected paid invoice to reject cancel")
	}
}

func TestMaintenanceTicketTransitions(t *testing.T) {
	tk := MaintenanceTicket{Status: TicketOpen}
	if err := tk.CanAssign(); err != nil {
		t.Fatalf("expected open ticket to allow assign: %v", err)
	}
	tk.Status = TicketAssigned
	if err := tk.CanTransitionTo(TicketInProgress); err != nil {
		t.Fatalf("expected assigned -> in_progress: %v", err)
	}
	if err := tk.CanTransitionTo(TicketClosed); err == nil {
		t.Fatal("expected assigned -> closed to be invalid")
	}
	tk.Status = TicketResolved
	if err := tk.CanTransitionTo(TicketClosed); err != nil {
		t.Fatalf("expected resolved -> closed: %v", err)
	}
}

func TestIsValidTokenNominal(t *testing.T) {
	for _, v := range []int64{50000, 100000, 200000, 500000} {
		if !IsValidTokenNominal(DecimalFromUnits(v)) {
			t.Fatalf("expected %d to be valid nominal", v)
		}
	}
	if IsValidTokenNominal(DecimalFromUnits(75000)) {
		t.Fatal("expected 75000 to be invalid nominal")
	}
}
