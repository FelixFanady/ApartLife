package usecase

import (
	"context"
	"fmt"
	"time"

	"residence-operations/api/internal/domain"
)

type BillingService struct {
	tx       domain.Transactor
	clock    domain.Clock
	units    domain.UnitRepository
	invoices domain.InvoiceRepository
	tariffs  domain.TariffRepository
	records  domain.UtilityRecordRepository
	tokens   domain.TokenPurchaseRepository
}

func NewBillingService(
	tx domain.Transactor,
	clock domain.Clock,
	units domain.UnitRepository,
	invoices domain.InvoiceRepository,
	tariffs domain.TariffRepository,
	records domain.UtilityRecordRepository,
	tokens domain.TokenPurchaseRepository,
) *BillingService {
	return &BillingService{
		tx: tx, clock: clock, units: units, invoices: invoices,
		tariffs: tariffs, records: records, tokens: tokens,
	}
}

func (s *BillingService) ListInvoices(ctx context.Context, p domain.Principal, f domain.InvoiceFilter, pr domain.PageRequest) (domain.Page[domain.Invoice], error) {
	uid, err := scopeUnitFilter(p, f.UnitID)
	if err != nil {
		return domain.Page[domain.Invoice]{}, err
	}
	f.UnitID = uid
	return s.invoices.List(ctx, f, pr)
}

func (s *BillingService) GetInvoice(ctx context.Context, p domain.Principal, id string) (domain.Invoice, error) {
	inv, err := s.invoices.GetByID(ctx, id)
	if err != nil {
		return domain.Invoice{}, err
	}
	if err := ensureUnitAccess(p, inv.UnitID); err != nil {
		return domain.Invoice{}, err
	}
	return inv, nil
}

type CreateInvoiceInput struct {
	UnitID      int                `json:"unit_id"`
	InvoiceType domain.InvoiceType `json:"invoice_type"`
	TotalAmount domain.Decimal     `json:"total_amount"`
	DueDate     domain.Date        `json:"due_date"`
}

func (s *BillingService) CreateInvoice(ctx context.Context, in CreateInvoiceInput) (domain.Invoice, error) {
	if !in.InvoiceType.Valid() {
		return domain.Invoice{}, domain.Invalid("invalid invoice_type")
	}
	if in.TotalAmount.IsNegative() {
		return domain.Invoice{}, domain.Invalid("total_amount cannot be negative")
	}
	if in.DueDate.IsZero() {
		in.DueDate = domain.DateOf(s.clock.Now().AddDate(0, 0, invoiceDueDays))
	}
	if _, err := s.units.GetByID(ctx, in.UnitID); err != nil {
		return domain.Invoice{}, err
	}
	var out domain.Invoice
	err := s.tx.WithinTx(ctx, func(ctx context.Context) error {
		id, num, err := s.invoices.NextIDAndNumber(ctx, s.clock.Now())
		if err != nil {
			return err
		}
		inv, err := s.invoices.Create(ctx, domain.Invoice{
			ID:            id,
			InvoiceNumber: num,
			UnitID:        in.UnitID,
			InvoiceType:   in.InvoiceType,
			TotalAmount:   in.TotalAmount,
			PaymentStatus: domain.PaymentUnpaid,
			DueDate:       in.DueDate,
		})
		if err != nil {
			return err
		}
		out = inv
		return nil
	})
	return out, err
}

func (s *BillingService) SubmitPaymentProof(ctx context.Context, p domain.Principal, id, proofURL string) (domain.Invoice, error) {
	proofURL, err := validateFileOrURL("payment_proof_url", proofURL)
	if err != nil {
		return domain.Invoice{}, err
	}
	inv, err := s.invoices.GetByID(ctx, id)
	if err != nil {
		return domain.Invoice{}, err
	}
	if err := ensureUnitAccess(p, inv.UnitID); err != nil {
		return domain.Invoice{}, err
	}
	if err := inv.CanSubmitProof(); err != nil {
		return domain.Invoice{}, err
	}
	inv.PaymentProofURL = &proofURL
	inv.PaymentStatus = domain.PaymentPendingVerification
	return s.invoices.Update(ctx, inv)
}

func (s *BillingService) VerifyInvoice(ctx context.Context, id, action string) (domain.Invoice, error) {
	if action != "approve" && action != "reject" {
		return domain.Invoice{}, domain.Invalid("action must be approve or reject")
	}
	var out domain.Invoice
	err := s.tx.WithinTx(ctx, func(ctx context.Context) error {
		inv, err := s.invoices.GetByID(ctx, id)
		if err != nil {
			return err
		}
		if err := inv.CanVerify(); err != nil {
			return err
		}
		if action == "reject" {
			inv.PaymentStatus = domain.PaymentUnpaid
			out, err = s.invoices.Update(ctx, inv)
			return err
		}

		now := s.clock.Now()
		inv.PaymentStatus = domain.PaymentPaid
		inv.PaidAt = &now
		out, err = s.invoices.Update(ctx, inv)
		if err != nil {
			return err
		}

		if inv.InvoiceType == domain.InvoiceElectricityToken {
			tp, err := s.tokens.GetByInvoiceID(ctx, inv.ID)
			if err == nil && tp.Status == domain.TokenPending {
				code, err := generateTokenCode()
				if err != nil {
					return err
				}
				tp.TokenCode = &code
				tp.Status = domain.TokenSuccess
				if _, err := s.tokens.Update(ctx, tp); err != nil {
					return err
				}

				tariff, err := s.tariffs.GetByType(ctx, domain.TariffElectricityToken)
				if err == nil && tariff.RatePerUnit > 0 {
					kwh := domain.Decimal((int64(tp.Nominal) * 100) / int64(tariff.RatePerUnit))
					if kwh > 0 {
						elec := domain.RecordElectricity
						prevPage, err := s.records.List(ctx, domain.UtilityRecordFilter{
							UnitID:      &inv.UnitID,
							UtilityType: &elec,
						}, domain.PageRequest{Limit: 1, Offset: 0})
						if err == nil {
							var initMeter domain.Decimal
							if len(prevPage.Items) > 0 {
								initMeter = prevPage.Items[0].FinalMeter
							}
							recID, err := s.records.NextID(ctx)
							if err != nil {
								return err
							}
							if _, err := s.records.Create(ctx, domain.UtilityRecord{
								ID:           recID,
								UnitID:       inv.UnitID,
								UtilityType:  domain.RecordElectricity,
								InitialMeter: initMeter,
								FinalMeter:   initMeter + kwh,
								UsageTotal:   kwh,
								ReadingDate:  now,
								InvoiceID:    &inv.ID,
							}); err != nil {
								return err
							}
						}
					}
				}
			}
		}
		return nil
	})
	return out, err
}

func (s *BillingService) CancelInvoice(ctx context.Context, id string) (domain.Invoice, error) {
	inv, err := s.invoices.GetByID(ctx, id)
	if err != nil {
		return domain.Invoice{}, err
	}
	if err := inv.CanCancel(); err != nil {
		return domain.Invoice{}, err
	}
	inv.PaymentStatus = domain.PaymentCancelled
	return s.invoices.Update(ctx, inv)
}

func (s *BillingService) ListTariffs(ctx context.Context) ([]domain.UtilityTariff, error) {
	return s.tariffs.List(ctx)
}

type UpdateTariffInput struct {
	RatePerUnit *domain.Decimal `json:"rate_per_unit"`
	AdminFee    *domain.Decimal `json:"admin_fee"`
}

func (s *BillingService) UpdateTariff(ctx context.Context, id string, in UpdateTariffInput) (domain.UtilityTariff, error) {
	t, err := s.tariffs.GetByID(ctx, id)
	if err != nil {
		return domain.UtilityTariff{}, err
	}
	if in.RatePerUnit != nil {
		if in.RatePerUnit.IsNegative() {
			return domain.UtilityTariff{}, domain.Invalid("rate_per_unit cannot be negative")
		}
		t.RatePerUnit = *in.RatePerUnit
	}
	if in.AdminFee != nil {
		if in.AdminFee.IsNegative() {
			return domain.UtilityTariff{}, domain.Invalid("admin_fee cannot be negative")
		}
		t.AdminFee = *in.AdminFee
	}
	return s.tariffs.Update(ctx, t)
}

func (s *BillingService) ListUtilityRecords(ctx context.Context, p domain.Principal, f domain.UtilityRecordFilter, pr domain.PageRequest) (domain.Page[domain.UtilityRecord], error) {
	uid, err := scopeUnitFilter(p, f.UnitID)
	if err != nil {
		return domain.Page[domain.UtilityRecord]{}, err
	}
	f.UnitID = uid
	return s.records.List(ctx, f, pr)
}

type CreateUtilityRecordInput struct {
	UnitID          int                      `json:"unit_id"`
	UtilityType     domain.RecordUtilityType `json:"utility_type"`
	InitialMeter    domain.Decimal           `json:"initial_meter"`
	FinalMeter      domain.Decimal           `json:"final_meter"`
	ReadingDate     *time.Time               `json:"reading_date"`
	GenerateInvoice bool                     `json:"generate_invoice"`
}

func (s *BillingService) CreateUtilityRecord(ctx context.Context, in CreateUtilityRecordInput) (domain.UtilityRecord, error) {
	if !in.UtilityType.Valid() {
		return domain.UtilityRecord{}, domain.Invalid("utility_type must be electricity or water")
	}
	if in.InitialMeter.IsNegative() || in.FinalMeter < in.InitialMeter {
		return domain.UtilityRecord{}, domain.Invalid("final_meter must be >= initial_meter and non-negative")
	}
	usage := in.FinalMeter.Sub(in.InitialMeter)
	readingDate := s.clock.Now()
	if in.ReadingDate != nil {
		readingDate = *in.ReadingDate
	}

	var out domain.UtilityRecord
	err := s.tx.WithinTx(ctx, func(ctx context.Context) error {
		if _, err := s.units.GetByID(ctx, in.UnitID); err != nil {
			return err
		}
		var invoiceID *string
		if in.GenerateInvoice && in.UtilityType == domain.RecordWater {
			tariff, err := s.tariffs.GetByType(ctx, domain.TariffWater)
			if err != nil {
				return err
			}
			amount := usage.Mul(tariff.RatePerUnit).Add(tariff.AdminFee)
			invID, invNum, err := s.invoices.NextIDAndNumber(ctx, s.clock.Now())
			if err != nil {
				return err
			}
			inv, err := s.invoices.Create(ctx, domain.Invoice{
				ID:            invID,
				InvoiceNumber: invNum,
				UnitID:        in.UnitID,
				InvoiceType:   domain.InvoiceWater,
				TotalAmount:   amount,
				PaymentStatus: domain.PaymentUnpaid,
				DueDate:       domain.DateOf(s.clock.Now().AddDate(0, 0, invoiceDueDays)),
			})
			if err != nil {
				return err
			}
			invoiceID = &inv.ID
		}
		recID, err := s.records.NextID(ctx)
		if err != nil {
			return err
		}
		rec, err := s.records.Create(ctx, domain.UtilityRecord{
			ID:           recID,
			UnitID:       in.UnitID,
			UtilityType:  in.UtilityType,
			InitialMeter: in.InitialMeter,
			FinalMeter:   in.FinalMeter,
			UsageTotal:   usage,
			ReadingDate:  readingDate,
			InvoiceID:    invoiceID,
		})
		if err != nil {
			return err
		}
		out = rec
		return nil
	})
	return out, err
}

func (s *BillingService) ListTokenPurchases(ctx context.Context, p domain.Principal, f domain.TokenPurchaseFilter, pr domain.PageRequest) (domain.Page[domain.TokenPurchase], error) {
	uid, err := scopeUnitFilter(p, f.UnitID)
	if err != nil {
		return domain.Page[domain.TokenPurchase]{}, err
	}
	f.UnitID = uid
	return s.tokens.List(ctx, f, pr)
}

type TokenPurchaseResult struct {
	TokenPurchase domain.TokenPurchase `json:"token_purchase"`
	Invoice       domain.Invoice       `json:"invoice"`
}

func (s *BillingService) CreateTokenPurchase(ctx context.Context, p domain.Principal, nominal domain.Decimal) (TokenPurchaseResult, error) {
	unitID, err := residentUnit(p)
	if err != nil {
		return TokenPurchaseResult{}, err
	}
	if !domain.IsValidTokenNominal(nominal) {
		return TokenPurchaseResult{}, domain.Invalid("nominal must be one of 50000, 100000, 200000, 500000")
	}

	var res TokenPurchaseResult
	err = s.tx.WithinTx(ctx, func(ctx context.Context) error {
		tariff, err := s.tariffs.GetByType(ctx, domain.TariffElectricityToken)
		if err != nil {
			return err
		}
		total := nominal.Add(tariff.AdminFee)
		invID, invNum, err := s.invoices.NextIDAndNumber(ctx, s.clock.Now())
		if err != nil {
			return err
		}
		inv, err := s.invoices.Create(ctx, domain.Invoice{
			ID:            invID,
			InvoiceNumber: invNum,
			UnitID:        unitID,
			InvoiceType:   domain.InvoiceElectricityToken,
			TotalAmount:   total,
			PaymentStatus: domain.PaymentUnpaid,
			DueDate:       domain.DateOf(s.clock.Now().AddDate(0, 0, invoiceDueDays)),
		})
		if err != nil {
			return err
		}
		tpID, err := s.tokens.NextID(ctx)
		if err != nil {
			return err
		}
		tp, err := s.tokens.Create(ctx, domain.TokenPurchase{
			ID:        tpID,
			UnitID:    unitID,
			InvoiceID: inv.ID,
			Nominal:   nominal,
			Status:    domain.TokenPending,
		})
		if err != nil {
			return err
		}
		res = TokenPurchaseResult{TokenPurchase: tp, Invoice: inv}
		return nil
	})
	return res, err
}

func generateTokenCode() (string, error) {
	d, err := randomDigits(20)
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%s-%s-%s-%s-%s", d[0:4], d[4:8], d[8:12], d[12:16], d[16:20]), nil
}
