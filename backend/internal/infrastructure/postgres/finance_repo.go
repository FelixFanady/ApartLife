package postgres

import (
	"context"
	"fmt"
	"time"

	"residence-operations/api/internal/domain"

	"github.com/jackc/pgx/v5"
)

type InvoiceRepo struct{ db *DB }

func NewInvoiceRepo(db *DB) *InvoiceRepo { return &InvoiceRepo{db: db} }

func scanInvoice(r pgx.Row) (domain.Invoice, error) {
	var inv domain.Invoice
	err := r.Scan(
		&inv.ID, &inv.InvoiceNumber, &inv.UnitID, &inv.InvoiceType,
		decimalScan{&inv.TotalAmount}, &inv.PaymentStatus, &inv.PaymentProofURL,
		dateScan{&inv.DueDate}, &inv.PaidAt,
	)
	return inv, err
}

func (r *InvoiceRepo) List(ctx context.Context, f domain.InvoiceFilter, p domain.PageRequest) (domain.Page[domain.Invoice], error) {
	w := &where{}
	if f.UnitID != nil {
		w.add("unit_id = ?", *f.UnitID)
	}
	if f.InvoiceType != nil {
		w.add("invoice_type = ?", string(*f.InvoiceType))
	}
	if f.PaymentStatus != nil {
		w.add("payment_status = ?", string(*f.PaymentStatus))
	}
	return listPage(ctx, r.db,
		`SELECT COUNT(*) FROM invoices`,
		`SELECT id, invoice_number, unit_id, invoice_type, total_amount::text, payment_status, payment_proof_url, due_date, paid_at FROM invoices`,
		`id DESC`, w, p, func(rows pgx.Rows) (domain.Invoice, error) { return scanInvoice(rows) })
}

func (r *InvoiceRepo) GetByID(ctx context.Context, id string) (domain.Invoice, error) {
	inv, err := scanInvoice(r.db.q(ctx).QueryRow(ctx,
		`SELECT id, invoice_number, unit_id, invoice_type, total_amount::text, payment_status, payment_proof_url, due_date, paid_at
		 FROM invoices WHERE id = $1`, id))
	return inv, mapErr(err, "invoice")
}

func (r *InvoiceRepo) HasActiveByUnit(ctx context.Context, unitID int) (bool, error) {
	var exists bool
	err := r.db.q(ctx).QueryRow(ctx,
		`SELECT EXISTS(
			SELECT 1 FROM invoices
			WHERE unit_id = $1 AND payment_status IN ('unpaid', 'pending_verification')
		)`, unitID).Scan(&exists)
	return exists, err
}

func (r *InvoiceRepo) Create(ctx context.Context, inv domain.Invoice) (domain.Invoice, error) {
	out, err := scanInvoice(r.db.q(ctx).QueryRow(ctx,
		`INSERT INTO invoices (id, invoice_number, unit_id, invoice_type, total_amount, payment_status, payment_proof_url, due_date, paid_at)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
		 RETURNING id, invoice_number, unit_id, invoice_type, total_amount::text, payment_status, payment_proof_url, due_date, paid_at`,
		inv.ID, inv.InvoiceNumber, inv.UnitID, string(inv.InvoiceType), inv.TotalAmount.String(),
		string(inv.PaymentStatus), inv.PaymentProofURL, inv.DueDate.Time(), inv.PaidAt))
	return out, mapErr(err, "invoice")
}

func (r *InvoiceRepo) Update(ctx context.Context, inv domain.Invoice) (domain.Invoice, error) {
	out, err := scanInvoice(r.db.q(ctx).QueryRow(ctx,
		`UPDATE invoices SET payment_status = $2, payment_proof_url = $3, paid_at = $4
		 WHERE id = $1
		 RETURNING id, invoice_number, unit_id, invoice_type, total_amount::text, payment_status, payment_proof_url, due_date, paid_at`,
		inv.ID, string(inv.PaymentStatus), inv.PaymentProofURL, inv.PaidAt))
	return out, mapErr(err, "invoice")
}

func (r *InvoiceRepo) NextIDAndNumber(ctx context.Context, now time.Time) (string, string, error) {
	r.db.lockIDGen(ctx, "invoices")
	var n int
	err := r.db.q(ctx).QueryRow(ctx,
		`SELECT COALESCE(MAX(NULLIF(regexp_replace(id, '[^0-9]', '', 'g'), '')::int), 0) + 1 FROM invoices`).Scan(&n)
	if err != nil {
		return "", "", err
	}
	return fmt.Sprintf("INV-%04d", n), fmt.Sprintf("INV/%s/%04d", now.Format("2006/01"), n), nil
}

type TariffRepo struct{ db *DB }

func NewTariffRepo(db *DB) *TariffRepo { return &TariffRepo{db: db} }

func scanTariff(r pgx.Row) (domain.UtilityTariff, error) {
	var t domain.UtilityTariff
	err := r.Scan(&t.ID, &t.UtilityType, decimalScan{&t.RatePerUnit}, decimalScan{&t.AdminFee})
	return t, err
}

func (r *TariffRepo) List(ctx context.Context) ([]domain.UtilityTariff, error) {
	rows, err := r.db.q(ctx).Query(ctx,
		`SELECT id, utility_type, rate_per_unit::text, admin_fee::text FROM utility_tariffs ORDER BY id ASC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []domain.UtilityTariff
	for rows.Next() {
		t, err := scanTariff(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, t)
	}
	return out, rows.Err()
}

func (r *TariffRepo) GetByID(ctx context.Context, id string) (domain.UtilityTariff, error) {
	t, err := scanTariff(r.db.q(ctx).QueryRow(ctx,
		`SELECT id, utility_type, rate_per_unit::text, admin_fee::text FROM utility_tariffs WHERE id = $1`, id))
	return t, mapErr(err, "utility_tariff")
}

func (r *TariffRepo) GetByType(ctx context.Context, ut domain.UtilityType) (domain.UtilityTariff, error) {
	t, err := scanTariff(r.db.q(ctx).QueryRow(ctx,
		`SELECT id, utility_type, rate_per_unit::text, admin_fee::text FROM utility_tariffs WHERE utility_type = $1`, string(ut)))
	return t, mapErr(err, "utility_tariff")
}

func (r *TariffRepo) Update(ctx context.Context, t domain.UtilityTariff) (domain.UtilityTariff, error) {
	out, err := scanTariff(r.db.q(ctx).QueryRow(ctx,
		`UPDATE utility_tariffs SET rate_per_unit = $2, admin_fee = $3
		 WHERE id = $1
		 RETURNING id, utility_type, rate_per_unit::text, admin_fee::text`,
		t.ID, t.RatePerUnit.String(), t.AdminFee.String()))
	return out, mapErr(err, "utility_tariff")
}

type UtilityRecordRepo struct{ db *DB }

func NewUtilityRecordRepo(db *DB) *UtilityRecordRepo { return &UtilityRecordRepo{db: db} }

func scanUtilityRecord(r pgx.Row) (domain.UtilityRecord, error) {
	var rec domain.UtilityRecord
	err := r.Scan(&rec.ID, &rec.UnitID, &rec.UtilityType,
		decimalScan{&rec.InitialMeter}, decimalScan{&rec.FinalMeter}, decimalScan{&rec.UsageTotal},
		&rec.ReadingDate, &rec.InvoiceID)
	return rec, err
}

func (r *UtilityRecordRepo) List(ctx context.Context, f domain.UtilityRecordFilter, p domain.PageRequest) (domain.Page[domain.UtilityRecord], error) {
	w := &where{}
	if f.UnitID != nil {
		w.add("unit_id = ?", *f.UnitID)
	}
	if f.UtilityType != nil {
		w.add("utility_type = ?", string(*f.UtilityType))
	}
	return listPage(ctx, r.db,
		`SELECT COUNT(*) FROM utility_records`,
		`SELECT id, unit_id, utility_type, initial_meter::text, final_meter::text, usage_total::text, reading_date, invoice_id FROM utility_records`,
		`reading_date DESC`, w, p, func(rows pgx.Rows) (domain.UtilityRecord, error) { return scanUtilityRecord(rows) })
}

func (r *UtilityRecordRepo) Create(ctx context.Context, rec domain.UtilityRecord) (domain.UtilityRecord, error) {
	out, err := scanUtilityRecord(r.db.q(ctx).QueryRow(ctx,
		`INSERT INTO utility_records (id, unit_id, utility_type, initial_meter, final_meter, usage_total, reading_date, invoice_id)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
		 RETURNING id, unit_id, utility_type, initial_meter::text, final_meter::text, usage_total::text, reading_date, invoice_id`,
		rec.ID, rec.UnitID, string(rec.UtilityType), rec.InitialMeter.String(), rec.FinalMeter.String(),
		rec.UsageTotal.String(), rec.ReadingDate, rec.InvoiceID))
	return out, mapErr(err, "utility_record")
}

func (r *UtilityRecordRepo) NextID(ctx context.Context) (string, error) {
	r.db.lockIDGen(ctx, "utility_records")
	var n int
	err := r.db.q(ctx).QueryRow(ctx,
		`SELECT COALESCE(MAX(NULLIF(regexp_replace(id, '[^0-9]', '', 'g'), '')::int), 0) + 1 FROM utility_records`).Scan(&n)
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("LOG-%04d", n), nil
}

type TokenPurchaseRepo struct{ db *DB }

func NewTokenPurchaseRepo(db *DB) *TokenPurchaseRepo { return &TokenPurchaseRepo{db: db} }

func scanTokenPurchase(r pgx.Row) (domain.TokenPurchase, error) {
	var tp domain.TokenPurchase
	err := r.Scan(&tp.ID, &tp.UnitID, &tp.InvoiceID, &tp.InvoiceNumber, decimalScan{&tp.Nominal}, &tp.TokenCode, &tp.Status)
	return tp, err
}

func (r *TokenPurchaseRepo) List(ctx context.Context, f domain.TokenPurchaseFilter, p domain.PageRequest) (domain.Page[domain.TokenPurchase], error) {
	w := &where{}
	if f.UnitID != nil {
		w.add("tp.unit_id = ?", *f.UnitID)
	}
	if f.Status != nil {
		w.add("tp.status = ?", string(*f.Status))
	}
	return listPage(ctx, r.db,
		`SELECT COUNT(*) FROM token_purchases tp`,
		`SELECT tp.id, tp.unit_id, tp.invoice_id, COALESCE(inv.invoice_number, ''), tp.nominal::text, tp.token_code, tp.status
		 FROM token_purchases tp
		 LEFT JOIN invoices inv ON inv.id = tp.invoice_id`,
		`tp.id DESC`, w, p, func(rows pgx.Rows) (domain.TokenPurchase, error) { return scanTokenPurchase(rows) })
}

func (r *TokenPurchaseRepo) GetByInvoiceID(ctx context.Context, invoiceID string) (domain.TokenPurchase, error) {
	tp, err := scanTokenPurchase(r.db.q(ctx).QueryRow(ctx,
		`SELECT tp.id, tp.unit_id, tp.invoice_id, COALESCE(inv.invoice_number, ''), tp.nominal::text, tp.token_code, tp.status
		 FROM token_purchases tp
		 LEFT JOIN invoices inv ON inv.id = tp.invoice_id
		 WHERE tp.invoice_id = $1`, invoiceID))
	return tp, mapErr(err, "token_purchase")
}

func (r *TokenPurchaseRepo) Create(ctx context.Context, tp domain.TokenPurchase) (domain.TokenPurchase, error) {
	out, err := scanTokenPurchase(r.db.q(ctx).QueryRow(ctx,
		`WITH inserted AS (
		   INSERT INTO token_purchases (id, unit_id, invoice_id, nominal, token_code, status)
		   VALUES ($1, $2, $3, $4, $5, $6)
		   RETURNING id, unit_id, invoice_id, nominal, token_code, status
		 )
		 SELECT i.id, i.unit_id, i.invoice_id, COALESCE(inv.invoice_number, ''), i.nominal::text, i.token_code, i.status
		 FROM inserted i
		 LEFT JOIN invoices inv ON inv.id = i.invoice_id`,
		tp.ID, tp.UnitID, tp.InvoiceID, tp.Nominal.String(), tp.TokenCode, string(tp.Status)))
	return out, mapErr(err, "token_purchase")
}

func (r *TokenPurchaseRepo) Update(ctx context.Context, tp domain.TokenPurchase) (domain.TokenPurchase, error) {
	out, err := scanTokenPurchase(r.db.q(ctx).QueryRow(ctx,
		`WITH updated AS (
		   UPDATE token_purchases SET token_code = $2, status = $3
		   WHERE id = $1
		   RETURNING id, unit_id, invoice_id, nominal, token_code, status
		 )
		 SELECT u.id, u.unit_id, u.invoice_id, COALESCE(inv.invoice_number, ''), u.nominal::text, u.token_code, u.status
		 FROM updated u
		 LEFT JOIN invoices inv ON inv.id = u.invoice_id`,
		tp.ID, tp.TokenCode, string(tp.Status)))
	return out, mapErr(err, "token_purchase")
}

func (r *TokenPurchaseRepo) NextID(ctx context.Context) (string, error) {
	r.db.lockIDGen(ctx, "token_purchases")
	var n int
	err := r.db.q(ctx).QueryRow(ctx,
		`SELECT COALESCE(MAX(NULLIF(regexp_replace(id, '[^0-9]', '', 'g'), '')::int), 0) + 1 FROM token_purchases`).Scan(&n)
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("TKN-%04d", n), nil
}
