package usecase

import (
	"context"

	"residence-operations/api/internal/domain"
)

type BillingService struct {
	tx       domain.Transactor
	clock    domain.Clock
	units    domain.UnitRepository
	invoices domain.InvoiceRepository
	tariffs  domain.UtilityTariffRepository
	records  domain.UtilityRecordRepository
	tokens   domain.TokenPurchaseRepository
}

func NewBillingService(tx domain.Transactor, clock domain.Clock, units domain.UnitRepository, invoices domain.InvoiceRepository,
	tariffs domain.UtilityTariffRepository, records domain.UtilityRecordRepository, tokens domain.TokenPurchaseRepository) *BillingService {
	return &BillingService{tx: tx, clock: clock, units: units, invoices: invoices, tariffs: tariffs, records: records, tokens: tokens}
}

func (s *BillingService) ListTariffs(ctx context.Context) ([]domain.UtilityTariff, error) {
	return s.tariffs.List(ctx)
}

type UpdateTariffInput struct {
	RatePerUnit *domain.Decimal `json:"rate_per_unit"`
	AdminFee    *domain.Decimal `json:"admin_fee"`
}

func (s *BillingService) UpdateTariff(ctx context.Context, id string, in UpdateTariffInput) (*domain.UtilityTariff, error) {
	t, err := s.tariffs.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if in.RatePerUnit != nil {
		t.RatePerUnit = *in.RatePerUnit
	}
	if in.AdminFee != nil {
		t.AdminFee = *in.AdminFee
	}
	if t.RatePerUnit.IsNegative() || t.AdminFee.IsNegative() {
		return nil, domain.Invalid("rate_per_unit and admin_fee must not be negative")
	}
	if err := s.tariffs.Update(ctx, t); err != nil {
		return nil, err
	}
	return t, nil
}

type CreateInvoiceInput struct {
	UnitID      string             `json:"unit_id"`
	Type        domain.InvoiceType `json:"invoice_type"`
	TotalAmount *domain.Decimal    `json:"total_amount"`
	DueDate     *domain.Date       `json:"due_date"`
}

func (s *BillingService) CreateInvoice(ctx context.Context, in CreateInvoiceInput) (*domain.Invoice, error) {
	if !in.Type.Valid() {
		return nil, domain.Invalid("invoice_type is not valid")
	}
	if in.Type == domain.InvoiceElectricityToken {
		return nil, domain.Invalid("electricity token invoices are created through token purchases")
	}
	if _, err := s.units.GetByID(ctx, in.UnitID); err != nil {
		if domain.IsKind(err, domain.KindNotFound) {
			return nil, domain.Invalid("unit_id does not refer to an existing unit")
		}
		return nil, err
	}
	var amount domain.Decimal
	switch {
	case in.TotalAmount != nil:
		amount = *in.TotalAmount
	case in.Type == domain.InvoiceIPL:
		t, err := s.tariffs.GetByType(ctx, domain.TariffIPL)
		if err != nil {
			return nil, err
		}
		amount = t.RatePerUnit.Add(t.AdminFee)
	default:
		return nil, domain.Invalid("total_amount is required")
	}
	if amount <= 0 {
		return nil, domain.Invalid("total_amount must be greater than zero")
	}
	now := s.clock.Now()
	days := invoiceDueDays
	if in.DueDate != nil {
		if in.DueDate.Time().Before(today(s.clock).Time()) {
			return nil, domain.Invalid("due_date must not be in the past")
		}
		days = int(in.DueDate.Time().Sub(today(s.clock).Time()).Hours() / 24)
	}
	return issueInvoice(ctx, s.invoices, now, in.UnitID, in.Type, amount, days)
}

func (s *BillingService) GetInvoice(ctx context.Context, p domain.Principal, id string) (*domain.Invoice, error) {
	inv, err := s.invoices.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if err := ensureUnitAccess(p, inv.UnitID); err != nil {
		return nil, domain.NotFound("invoice")
	}
	return inv, nil
}

func (s *BillingService) ListInvoices(ctx context.Context, p domain.Principal, f domain.InvoiceFilter, pg domain.PageRequest) (domain.Page[domain.Invoice], error) {
	unit, err := scopeUnit(p, f.UnitID)
	if err != nil {
		return domain.Page[domain.Invoice]{}, err
	}
	f.UnitID = unit
	if f.Type != "" && !f.Type.Valid() {
		return domain.Page[domain.Invoice]{}, domain.Invalid("invoice_type filter is not valid")
	}
	if f.Status != "" && !f.Status.Valid() {
		return domain.Page[domain.Invoice]{}, domain.Invalid("payment_status filter is not valid")
	}
	return s.invoices.List(ctx, f, pg)
}

func (s *BillingService) SubmitProof(ctx context.Context, p domain.Principal, id, proofURL string) (*domain.Invoice, error) {
	inv, err := s.GetInvoice(ctx, p, id)
	if err != nil {
		return nil, err
	}
	u, err := validateURL("payment_proof_url", proofURL)
	if err != nil {
		return nil, err
	}
	if err := inv.SubmitProof(u); err != nil {
		return nil, err
	}
	if err := s.invoices.Update(ctx, inv); err != nil {
		return nil, err
	}
	return inv, nil
}

func (s *BillingService) VerifyInvoice(ctx context.Context, id string, approve bool) (*domain.Invoice, error) {
	var inv *domain.Invoice
	err := s.tx.WithinTx(ctx, func(ctx context.Context) error {
		var err error
		if inv, err = s.invoices.GetByID(ctx, id); err != nil {
			return err
		}
		if err = inv.Verify(approve, s.clock.Now()); err != nil {
			return err
		}
		if err = s.invoices.Update(ctx, inv); err != nil {
			return err
		}
		if approve && inv.Type == domain.InvoiceElectricityToken {
			return s.completeToken(ctx, inv.ID)
		}
		return nil
	})
	return inv, err
}

func (s *BillingService) completeToken(ctx context.Context, invoiceID string) error {
	tp, err := s.tokens.GetByInvoiceID(ctx, invoiceID)
	if err != nil {
		return err
	}
	if tp.Status != domain.TokenPending {
		return nil
	}
	code, err := randomDigits(20)
	if err != nil {
		return err
	}
	tp.TokenCode = &code
	tp.Status = domain.TokenSuccess
	return s.tokens.Update(ctx, tp)
}

func (s *BillingService) CancelInvoice(ctx context.Context, id string) (*domain.Invoice, error) {
	var inv *domain.Invoice
	err := s.tx.WithinTx(ctx, func(ctx context.Context) error {
		var err error
		if inv, err = s.invoices.GetByID(ctx, id); err != nil {
			return err
		}
		if err = inv.Cancel(); err != nil {
			return err
		}
		if err = s.invoices.Update(ctx, inv); err != nil {
			return err
		}
		if inv.Type != domain.InvoiceElectricityToken {
			return nil
		}
		tp, err := s.tokens.GetByInvoiceID(ctx, inv.ID)
		if err != nil || tp.Status != domain.TokenPending {
			return err
		}
		tp.Status = domain.TokenFailed
		return s.tokens.Update(ctx, tp)
	})
	return inv, err
}

func (s *BillingService) Summary(ctx context.Context) (domain.BillingSummary, error) {
	return s.invoices.Summary(ctx, today(s.clock))
}

type CreateRecordInput struct {
	UnitID       string           `json:"unit_id"`
	UtilityType  domain.MeterType `json:"utility_type"`
	InitialMeter *domain.Decimal  `json:"initial_meter"`
	FinalMeter   domain.Decimal   `json:"final_meter"`
	ReadingDate  *domain.Date     `json:"reading_date"`
}

type RecordResult struct {
	Record  *domain.UtilityRecord `json:"record"`
	Invoice *domain.Invoice       `json:"invoice"`
}

func (s *BillingService) CreateRecord(ctx context.Context, p domain.Principal, in CreateRecordInput) (*RecordResult, error) {
	if !in.UtilityType.Valid() {
		return nil, domain.Invalid("utility_type must be water or electricity")
	}
	if _, err := s.units.GetByID(ctx, in.UnitID); err != nil {
		if domain.IsKind(err, domain.KindNotFound) {
			return nil, domain.Invalid("unit_id does not refer to an existing unit")
		}
		return nil, err
	}
	reading := today(s.clock)
	if in.ReadingDate != nil {
		reading = *in.ReadingDate
	}
	if reading.Time().After(today(s.clock).Time()) {
		return nil, domain.Invalid("reading_date must not be in the future")
	}

	res := &RecordResult{}
	err := s.tx.WithinTx(ctx, func(ctx context.Context) error {
		last, found, err := s.records.LastFinalMeter(ctx, in.UnitID, in.UtilityType)
		if err != nil {
			return err
		}
		initial := last
		if !found && in.InitialMeter != nil {
			initial = *in.InitialMeter
		}
		if initial.IsNegative() || in.FinalMeter < initial {
			return domain.Invalid("final_meter must be greater than or equal to the previous meter reading (%s)", initial)
		}
		rec := &domain.UtilityRecord{
			UnitID: in.UnitID, UtilityType: in.UtilityType, InitialMeter: initial, FinalMeter: in.FinalMeter,
			UsageTotal: in.FinalMeter.Sub(initial), ReadingDate: reading, InputtedBy: p.UserID,
		}
		if in.UtilityType == domain.MeterWater && rec.UsageTotal > 0 {
			tariff, err := s.tariffs.GetByType(ctx, domain.TariffWater)
			if err != nil {
				return err
			}
			amount := rec.UsageTotal.Mul(tariff.RatePerUnit).Add(tariff.AdminFee)
			inv, err := issueInvoice(ctx, s.invoices, s.clock.Now(), in.UnitID, domain.InvoiceWater, amount, invoiceDueDays)
			if err != nil {
				return err
			}
			rec.InvoiceID = &inv.ID
			res.Invoice = inv
		}
		if err := s.records.Create(ctx, rec); err != nil {
			return err
		}
		res.Record = rec
		return nil
	})
	if err != nil {
		return nil, err
	}
	return res, nil
}

func (s *BillingService) ListRecords(ctx context.Context, p domain.Principal, f domain.UtilityRecordFilter, pg domain.PageRequest) (domain.Page[domain.UtilityRecord], error) {
	unit, err := scopeUnit(p, f.UnitID)
	if err != nil {
		return domain.Page[domain.UtilityRecord]{}, err
	}
	f.UnitID = unit
	if f.Type != "" && !f.Type.Valid() {
		return domain.Page[domain.UtilityRecord]{}, domain.Invalid("utility_type filter is not valid")
	}
	return s.records.List(ctx, f, pg)
}

type BuyTokenInput struct {
	Nominal domain.Decimal `json:"nominal"`
}

type TokenResult struct {
	Purchase *domain.TokenPurchase `json:"purchase"`
	Invoice  *domain.Invoice       `json:"invoice"`
}

func (s *BillingService) BuyToken(ctx context.Context, p domain.Principal, in BuyTokenInput) (*TokenResult, error) {
	unit, err := residentUnit(p)
	if err != nil {
		return nil, err
	}
	if in.Nominal < domain.DecimalFromUnits(minTokenAmount) || in.Nominal > domain.DecimalFromUnits(maxTokenAmount) {
		return nil, domain.Invalid("nominal must be between %d and %d", minTokenAmount, maxTokenAmount)
	}
	tariff, err := s.tariffs.GetByType(ctx, domain.TariffElectricityToken)
	if err != nil {
		return nil, err
	}
	res := &TokenResult{}
	err = s.tx.WithinTx(ctx, func(ctx context.Context) error {
		inv, err := issueInvoice(ctx, s.invoices, s.clock.Now(), unit, domain.InvoiceElectricityToken, in.Nominal.Add(tariff.AdminFee), 1)
		if err != nil {
			return err
		}
		tp := &domain.TokenPurchase{UnitID: unit, InvoiceID: inv.ID, Nominal: in.Nominal, Status: domain.TokenPending}
		if err := s.tokens.Create(ctx, tp); err != nil {
			return err
		}
		res.Purchase, res.Invoice = tp, inv
		return nil
	})
	if err != nil {
		return nil, err
	}
	return res, nil
}

func (s *BillingService) GetToken(ctx context.Context, p domain.Principal, id string) (*domain.TokenPurchase, error) {
	tp, err := s.tokens.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if err := ensureUnitAccess(p, tp.UnitID); err != nil {
		return nil, domain.NotFound("token purchase")
	}
	return tp, nil
}

func (s *BillingService) ListTokens(ctx context.Context, p domain.Principal, f domain.TokenPurchaseFilter, pg domain.PageRequest) (domain.Page[domain.TokenPurchase], error) {
	unit, err := scopeUnit(p, f.UnitID)
	if err != nil {
		return domain.Page[domain.TokenPurchase]{}, err
	}
	f.UnitID = unit
	return s.tokens.List(ctx, f, pg)
}
