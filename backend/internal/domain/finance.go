package domain

import (
	"context"
	"time"
)

type TariffType string

const (
	TariffElectricityToken TariffType = "electricity_token"
	TariffWater            TariffType = "water"
	TariffIPL              TariffType = "ipl"
)

func (t TariffType) Valid() bool {
	return t == TariffElectricityToken || t == TariffWater || t == TariffIPL
}

type UtilityTariff struct {
	ID          string     `json:"id"`
	UtilityType TariffType `json:"utility_type"`
	RatePerUnit Decimal    `json:"rate_per_unit"`
	AdminFee    Decimal    `json:"admin_fee"`
	UpdatedAt   time.Time  `json:"updated_at"`
}

type UtilityTariffRepository interface {
	Create(ctx context.Context, t *UtilityTariff) error
	GetByID(ctx context.Context, id string) (*UtilityTariff, error)
	GetByType(ctx context.Context, t TariffType) (*UtilityTariff, error)
	Update(ctx context.Context, t *UtilityTariff) error
	List(ctx context.Context) ([]UtilityTariff, error)
}

type InvoiceType string

const (
	InvoiceIPL              InvoiceType = "ipl"
	InvoiceWater            InvoiceType = "water"
	InvoiceElectricityToken InvoiceType = "electricity_token"
	InvoiceLaundry          InvoiceType = "laundry"
	InvoiceCardReplacement  InvoiceType = "card_replacement"
	InvoicePermitDeposit    InvoiceType = "permit_deposit"
)

func (t InvoiceType) Valid() bool {
	switch t {
	case InvoiceIPL, InvoiceWater, InvoiceElectricityToken, InvoiceLaundry, InvoiceCardReplacement, InvoicePermitDeposit:
		return true
	}
	return false
}

type PaymentStatus string

const (
	PaymentUnpaid              PaymentStatus = "unpaid"
	PaymentPendingVerification PaymentStatus = "pending_verification"
	PaymentPaid                PaymentStatus = "paid"
	PaymentCancelled           PaymentStatus = "cancelled"
)

func (s PaymentStatus) Valid() bool {
	return s == PaymentUnpaid || s == PaymentPendingVerification || s == PaymentPaid || s == PaymentCancelled
}

type Invoice struct {
	ID              string        `json:"id"`
	InvoiceNumber   string        `json:"invoice_number"`
	UnitID          string        `json:"unit_id"`
	Type            InvoiceType   `json:"invoice_type"`
	TotalAmount     Decimal       `json:"total_amount"`
	PaymentStatus   PaymentStatus `json:"payment_status"`
	PaymentProofURL *string       `json:"payment_proof_url"`
	DueDate         Date          `json:"due_date"`
	PaidAt          *time.Time    `json:"paid_at"`
	CreatedAt       time.Time     `json:"created_at"`
}

func (i *Invoice) SubmitProof(url string) error {
	if i.PaymentStatus != PaymentUnpaid {
		return InvalidState("invoice is %s, payment proof can only be submitted for unpaid invoices", i.PaymentStatus)
	}
	i.PaymentProofURL = &url
	i.PaymentStatus = PaymentPendingVerification
	return nil
}

func (i *Invoice) Verify(approve bool, now time.Time) error {
	if i.PaymentStatus != PaymentPendingVerification {
		return InvalidState("invoice is %s, only pending_verification invoices can be verified", i.PaymentStatus)
	}
	if approve {
		i.PaymentStatus = PaymentPaid
		i.PaidAt = &now
		return nil
	}
	i.PaymentStatus = PaymentUnpaid
	i.PaymentProofURL = nil
	return nil
}

func (i *Invoice) Cancel() error {
	if i.PaymentStatus == PaymentPaid {
		return InvalidState("a paid invoice cannot be cancelled")
	}
	i.PaymentStatus = PaymentCancelled
	return nil
}

func (i Invoice) IsOverdue(today Date) bool {
	return (i.PaymentStatus == PaymentUnpaid || i.PaymentStatus == PaymentPendingVerification) &&
		i.DueDate.Time().Before(today.Time())
}

type InvoiceFilter struct {
	UnitID string
	Type   InvoiceType
	Status PaymentStatus
	// Overdue restricts the result to unpaid invoices whose due date is before today.
	Overdue bool
	Search  string
}

type BillingSummary struct {
	Total               int     `json:"total_invoices"`
	Paid                int     `json:"paid"`
	Unpaid              int     `json:"unpaid"`
	PendingVerification int     `json:"pending_verification"`
	Overdue             int     `json:"overdue"`
	OutstandingAmount   Decimal `json:"outstanding_amount"`
	PaidAmount          Decimal `json:"paid_amount"`
}

type InvoiceRepository interface {
	Create(ctx context.Context, i *Invoice) error
	GetByID(ctx context.Context, id string) (*Invoice, error)
	Update(ctx context.Context, i *Invoice) error
	List(ctx context.Context, f InvoiceFilter, p PageRequest) (Page[Invoice], error)
	NextSequence(ctx context.Context) (int64, error)
	Summary(ctx context.Context, today Date) (BillingSummary, error)
	OutstandingForUnit(ctx context.Context, unitID string) (count int, total Decimal, err error)
}

type MeterType string

const (
	MeterWater       MeterType = "water"
	MeterElectricity MeterType = "electricity"
)

func (t MeterType) Valid() bool { return t == MeterWater || t == MeterElectricity }

type UtilityRecord struct {
	ID           string    `json:"id"`
	UnitID       string    `json:"unit_id"`
	UtilityType  MeterType `json:"utility_type"`
	InitialMeter Decimal   `json:"initial_meter"`
	FinalMeter   Decimal   `json:"final_meter"`
	UsageTotal   Decimal   `json:"usage_total"`
	ReadingDate  Date      `json:"reading_date"`
	InvoiceID    *string   `json:"invoice_id"`
	InputtedBy   string    `json:"inputted_by"`
}

type UtilityRecordFilter struct {
	UnitID string
	Type   MeterType
}

type UtilityRecordRepository interface {
	Create(ctx context.Context, r *UtilityRecord) error
	GetByID(ctx context.Context, id string) (*UtilityRecord, error)
	List(ctx context.Context, f UtilityRecordFilter, p PageRequest) (Page[UtilityRecord], error)
	LastFinalMeter(ctx context.Context, unitID string, t MeterType) (Decimal, bool, error)
}

type TokenStatus string

const (
	TokenPending TokenStatus = "pending"
	TokenSuccess TokenStatus = "success"
	TokenFailed  TokenStatus = "failed"
)

type TokenPurchase struct {
	ID        string      `json:"id"`
	UnitID    string      `json:"unit_id"`
	InvoiceID string      `json:"invoice_id"`
	Nominal   Decimal     `json:"nominal"`
	TokenCode *string     `json:"token_code"`
	Status    TokenStatus `json:"status"`
	CreatedAt time.Time   `json:"created_at"`
}

type TokenPurchaseFilter struct {
	UnitID string
	Status TokenStatus
}

type TokenPurchaseRepository interface {
	Create(ctx context.Context, t *TokenPurchase) error
	GetByID(ctx context.Context, id string) (*TokenPurchase, error)
	GetByInvoiceID(ctx context.Context, invoiceID string) (*TokenPurchase, error)
	Update(ctx context.Context, t *TokenPurchase) error
	List(ctx context.Context, f TokenPurchaseFilter, p PageRequest) (Page[TokenPurchase], error)
}
