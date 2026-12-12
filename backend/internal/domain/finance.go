package domain

import (
	"context"
	"time"
)

type InvoiceType string

const (
	InvoiceElectricityToken InvoiceType = "electricity_token"
	InvoiceWater            InvoiceType = "water"
	InvoiceIPL              InvoiceType = "ipl"
	InvoicePermitDeposit    InvoiceType = "permit_deposit"
	InvoiceCardReplacement  InvoiceType = "card_replacement"
	InvoiceLaundry          InvoiceType = "laundry"
)

func (t InvoiceType) Valid() bool {
	switch t {
	case InvoiceElectricityToken, InvoiceWater, InvoiceIPL,
		InvoicePermitDeposit, InvoiceCardReplacement, InvoiceLaundry:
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
	switch s {
	case PaymentUnpaid, PaymentPendingVerification, PaymentPaid, PaymentCancelled:
		return true
	}
	return false
}

type Invoice struct {
	ID              string        `json:"id"`
	InvoiceNumber   string        `json:"invoice_number"`
	UnitID          int           `json:"unit_id"`
	InvoiceType     InvoiceType   `json:"invoice_type"`
	TotalAmount     Decimal       `json:"total_amount"`
	PaymentStatus   PaymentStatus `json:"payment_status"`
	PaymentProofURL *string       `json:"payment_proof_url"`
	DueDate         Date          `json:"due_date"`
	PaidAt          *time.Time    `json:"paid_at"`
}

func (inv Invoice) CanSubmitProof() error {
	if inv.PaymentStatus != PaymentUnpaid {
		return InvalidState("payment proof can only be submitted for unpaid invoices")
	}
	return nil
}

func (inv Invoice) CanVerify() error {
	if inv.PaymentStatus != PaymentPendingVerification {
		return InvalidState("only pending_verification invoices can be verified")
	}
	return nil
}

func (inv Invoice) CanCancel() error {
	if inv.PaymentStatus != PaymentUnpaid && inv.PaymentStatus != PaymentPendingVerification {
		return InvalidState("only unpaid or pending_verification invoices can be cancelled")
	}
	return nil
}

type UtilityType string

const (
	TariffElectricityToken UtilityType = "electricity_token"
	TariffWater            UtilityType = "water"
	TariffIPL              UtilityType = "ipl"
)

func (t UtilityType) Valid() bool {
	return t == TariffElectricityToken || t == TariffWater || t == TariffIPL
}

type UtilityTariff struct {
	ID          string      `json:"id"`
	UtilityType UtilityType `json:"utility_type"`
	RatePerUnit Decimal     `json:"rate_per_unit"`
	AdminFee    Decimal     `json:"admin_fee"`
}

type RecordUtilityType string

const (
	RecordElectricity RecordUtilityType = "electricity"
	RecordWater       RecordUtilityType = "water"
)

func (t RecordUtilityType) Valid() bool {
	return t == RecordElectricity || t == RecordWater
}

type UtilityRecord struct {
	ID           string            `json:"id"`
	UnitID       int               `json:"unit_id"`
	UtilityType  RecordUtilityType `json:"utility_type"`
	InitialMeter Decimal           `json:"initial_meter"`
	FinalMeter   Decimal           `json:"final_meter"`
	UsageTotal   Decimal           `json:"usage_total"`
	ReadingDate  time.Time         `json:"reading_date"`
	InvoiceID    *string           `json:"invoice_id"`
}

type TokenStatus string

const (
	TokenPending TokenStatus = "pending"
	TokenSuccess TokenStatus = "success"
	TokenFailed  TokenStatus = "failed"
)

type TokenPurchase struct {
	ID            string      `json:"id"`
	UnitID        int         `json:"unit_id"`
	InvoiceID     string      `json:"invoice_id"`
	InvoiceNumber string      `json:"invoice_number,omitempty"`
	Nominal       Decimal     `json:"nominal"`
	TokenCode     *string     `json:"token_code"`
	Status        TokenStatus `json:"status"`
}

func IsValidTokenNominal(n Decimal) bool {
	switch n.Hundredths() {
	case 5000000, 10000000, 20000000, 50000000:
		return true
	}
	return false
}

type InvoiceFilter struct {
	UnitID        *int
	InvoiceType   *InvoiceType
	PaymentStatus *PaymentStatus
}

type UtilityRecordFilter struct {
	UnitID      *int
	UtilityType *RecordUtilityType
}

type TokenPurchaseFilter struct {
	UnitID *int
	Status *TokenStatus
}

type InvoiceRepository interface {
	List(ctx context.Context, f InvoiceFilter, p PageRequest) (Page[Invoice], error)
	GetByID(ctx context.Context, id string) (Invoice, error)
	HasActiveByUnit(ctx context.Context, unitID int) (bool, error)
	Create(ctx context.Context, inv Invoice) (Invoice, error)
	Update(ctx context.Context, inv Invoice) (Invoice, error)
	NextIDAndNumber(ctx context.Context, now time.Time) (id string, number string, err error)
}

type TariffRepository interface {
	List(ctx context.Context) ([]UtilityTariff, error)
	GetByID(ctx context.Context, id string) (UtilityTariff, error)
	GetByType(ctx context.Context, t UtilityType) (UtilityTariff, error)
	Update(ctx context.Context, tariff UtilityTariff) (UtilityTariff, error)
}

type UtilityRecordRepository interface {
	List(ctx context.Context, f UtilityRecordFilter, p PageRequest) (Page[UtilityRecord], error)
	Create(ctx context.Context, r UtilityRecord) (UtilityRecord, error)
	NextID(ctx context.Context) (string, error)
}

type TokenPurchaseRepository interface {
	List(ctx context.Context, f TokenPurchaseFilter, p PageRequest) (Page[TokenPurchase], error)
	GetByInvoiceID(ctx context.Context, invoiceID string) (TokenPurchase, error)
	Create(ctx context.Context, tp TokenPurchase) (TokenPurchase, error)
	Update(ctx context.Context, tp TokenPurchase) (TokenPurchase, error)
	NextID(ctx context.Context) (string, error)
}
