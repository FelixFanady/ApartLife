package postgres

import (
	"context"

	"residence-operations/api/internal/domain"

	"github.com/jackc/pgx/v5"
)

type TariffRepo struct{ db *DB }

func NewTariffRepo(db *DB) *TariffRepo { return &TariffRepo{db: db} }

const tariffCols = `id, utility_type, rate_per_unit::text, admin_fee::text, updated_at`

func scanTariff(row pgx.Row) (domain.UtilityTariff, error) {
	var t domain.UtilityTariff
	err := row.Scan(&t.ID, &t.UtilityType, decimalScan{&t.RatePerUnit}, decimalScan{&t.AdminFee}, &t.UpdatedAt)
	return t, err
}

func (r *TariffRepo) Create(ctx context.Context, t *domain.UtilityTariff) error {
	err := r.db.q(ctx).QueryRow(ctx,
		`INSERT INTO utility_tariffs (utility_type, rate_per_unit, admin_fee) VALUES ($1,$2,$3) RETURNING id, updated_at`,
		string(t.UtilityType), t.RatePerUnit.String(), t.AdminFee.String()).Scan(&t.ID, &t.UpdatedAt)
	return mapErr(err, "tariff")
}

func (r *TariffRepo) GetByID(ctx context.Context, id string) (*domain.UtilityTariff, error) {
	t, err := scanTariff(r.db.q(ctx).QueryRow(ctx, `SELECT `+tariffCols+` FROM utility_tariffs WHERE id=$1`, id))
	if err != nil {
		return nil, mapErr(err, "tariff")
	}
	return &t, nil
}

func (r *TariffRepo) GetByType(ctx context.Context, tt domain.TariffType) (*domain.UtilityTariff, error) {
	t, err := scanTariff(r.db.q(ctx).QueryRow(ctx, `SELECT `+tariffCols+` FROM utility_tariffs WHERE utility_type=$1`, string(tt)))
	if err != nil {
		return nil, mapErr(err, "tariff")
	}
	return &t, nil
}

func (r *TariffRepo) Update(ctx context.Context, t *domain.UtilityTariff) error {
	err := r.db.q(ctx).QueryRow(ctx,
		`UPDATE utility_tariffs SET rate_per_unit=$2, admin_fee=$3 WHERE id=$1 RETURNING updated_at`,
		t.ID, t.RatePerUnit.String(), t.AdminFee.String()).Scan(&t.UpdatedAt)
	return mapErr(err, "tariff")
}

func (r *TariffRepo) List(ctx context.Context) ([]domain.UtilityTariff, error) {
	rows, err := r.db.q(ctx).Query(ctx, `SELECT `+tariffCols+` FROM utility_tariffs ORDER BY utility_type`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []domain.UtilityTariff{}
	for rows.Next() {
		t, err := scanTariff(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, t)
	}
	return out, rows.Err()
}

type InvoiceRepo struct{ db *DB }

func NewInvoiceRepo(db *DB) *InvoiceRepo { return &InvoiceRepo{db: db} }

const invoiceCols = `id, invoice_number, unit_id, invoice_type, total_amount::text, payment_status, payment_proof_url, due_date::text, paid_at, created_at`

func scanInvoice(row pgx.Row) (domain.Invoice, error) {
	var i domain.Invoice
	err := row.Scan(&i.ID, &i.InvoiceNumber, &i.UnitID, &i.Type, decimalScan{&i.TotalAmount}, &i.PaymentStatus,
		&i.PaymentProofURL, dateScan{&i.DueDate}, &i.PaidAt, &i.CreatedAt)
	return i, err
}

func (r *InvoiceRepo) Create(ctx context.Context, i *domain.Invoice) error {
	err := r.db.q(ctx).QueryRow(ctx,
		`INSERT INTO invoices (invoice_number, unit_id, invoice_type, total_amount, payment_status, due_date)
		 VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, created_at`,
		i.InvoiceNumber, i.UnitID, string(i.Type), i.TotalAmount.String(), string(i.PaymentStatus), i.DueDate.String()).
		Scan(&i.ID, &i.CreatedAt)
	return mapErr(err, "invoice")
}

func (r *InvoiceRepo) GetByID(ctx context.Context, id string) (*domain.Invoice, error) {
	i, err := scanInvoice(r.db.q(ctx).QueryRow(ctx, `SELECT `+invoiceCols+` FROM invoices WHERE id=$1`, id))
	if err != nil {
		return nil, mapErr(err, "invoice")
	}
	return &i, nil
}

func (r *InvoiceRepo) Update(ctx context.Context, i *domain.Invoice) error {
	tag, err := r.db.q(ctx).Exec(ctx,
		`UPDATE invoices SET payment_status=$2, payment_proof_url=$3, paid_at=$4 WHERE id=$1`,
		i.ID, string(i.PaymentStatus), i.PaymentProofURL, i.PaidAt)
	if err != nil {
		return mapErr(err, "invoice")
	}
	return requireAffected(tag, "invoice")
}

func (r *InvoiceRepo) List(ctx context.Context, f domain.InvoiceFilter, p domain.PageRequest) (domain.Page[domain.Invoice], error) {
	var w where
	if f.UnitID != "" {
		w.add("unit_id = ?", f.UnitID)
	}
	if f.Type != "" {
		w.add("invoice_type = ?", string(f.Type))
	}
	if f.Status != "" {
		w.add("payment_status = ?", string(f.Status))
	}
	if f.Overdue {
		w.addRaw("payment_status = 'unpaid' AND due_date < CURRENT_DATE")
	}
	if f.Search != "" {
		w.add("invoice_number ILIKE ?", like(f.Search))
	}
	return listPage(ctx, r.db, `SELECT count(*) FROM invoices`, `SELECT `+invoiceCols+` FROM invoices`,
		"created_at DESC, id", &w, p, func(rows pgx.Rows) (domain.Invoice, error) { return scanInvoice(rows) })
}

func (r *InvoiceRepo) NextSequence(ctx context.Context) (int64, error) {
	var n int64
	err := r.db.q(ctx).QueryRow(ctx, `SELECT nextval('invoice_number_seq')`).Scan(&n)
	return n, err
}

func (r *InvoiceRepo) Summary(ctx context.Context, today domain.Date) (domain.BillingSummary, error) {
	var s domain.BillingSummary
	err := r.db.q(ctx).QueryRow(ctx, `SELECT count(*),
		count(*) FILTER (WHERE payment_status='paid'),
		count(*) FILTER (WHERE payment_status='unpaid'),
		count(*) FILTER (WHERE payment_status='pending_verification'),
		count(*) FILTER (WHERE payment_status IN ('unpaid','pending_verification') AND due_date < $1::date),
		COALESCE(sum(total_amount) FILTER (WHERE payment_status IN ('unpaid','pending_verification')), 0)::text,
		COALESCE(sum(total_amount) FILTER (WHERE payment_status='paid'), 0)::text
		FROM invoices WHERE payment_status <> 'cancelled'`, today.String()).
		Scan(&s.Total, &s.Paid, &s.Unpaid, &s.PendingVerification, &s.Overdue,
			decimalScan{&s.OutstandingAmount}, decimalScan{&s.PaidAmount})
	return s, err
}

func (r *InvoiceRepo) OutstandingForUnit(ctx context.Context, unitID string) (int, domain.Decimal, error) {
	var n int
	var total domain.Decimal
	err := r.db.q(ctx).QueryRow(ctx,
		`SELECT count(*), COALESCE(sum(total_amount), 0)::text FROM invoices
		 WHERE unit_id=$1 AND payment_status IN ('unpaid','pending_verification')`, unitID).
		Scan(&n, decimalScan{&total})
	return n, total, err
}

type UtilityRecordRepo struct{ db *DB }

func NewUtilityRecordRepo(db *DB) *UtilityRecordRepo { return &UtilityRecordRepo{db: db} }

const recordCols = `id, unit_id, utility_type, initial_meter::text, final_meter::text, usage_total::text, reading_date::text, invoice_id, inputted_by`

func scanRecord(row pgx.Row) (domain.UtilityRecord, error) {
	var u domain.UtilityRecord
	err := row.Scan(&u.ID, &u.UnitID, &u.UtilityType, decimalScan{&u.InitialMeter}, decimalScan{&u.FinalMeter},
		decimalScan{&u.UsageTotal}, dateScan{&u.ReadingDate}, &u.InvoiceID, &u.InputtedBy)
	return u, err
}

func (r *UtilityRecordRepo) Create(ctx context.Context, u *domain.UtilityRecord) error {
	err := r.db.q(ctx).QueryRow(ctx,
		`INSERT INTO utility_records (unit_id, utility_type, initial_meter, final_meter, reading_date, invoice_id, inputted_by)
		 VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id, usage_total::text`,
		u.UnitID, string(u.UtilityType), u.InitialMeter.String(), u.FinalMeter.String(), u.ReadingDate.String(), u.InvoiceID, u.InputtedBy).
		Scan(&u.ID, decimalScan{&u.UsageTotal})
	return mapErr(err, "utility record")
}

func (r *UtilityRecordRepo) GetByID(ctx context.Context, id string) (*domain.UtilityRecord, error) {
	u, err := scanRecord(r.db.q(ctx).QueryRow(ctx, `SELECT `+recordCols+` FROM utility_records WHERE id=$1`, id))
	if err != nil {
		return nil, mapErr(err, "utility record")
	}
	return &u, nil
}

func (r *UtilityRecordRepo) List(ctx context.Context, f domain.UtilityRecordFilter, p domain.PageRequest) (domain.Page[domain.UtilityRecord], error) {
	var w where
	if f.UnitID != "" {
		w.add("unit_id = ?", f.UnitID)
	}
	if f.Type != "" {
		w.add("utility_type = ?", string(f.Type))
	}
	return listPage(ctx, r.db, `SELECT count(*) FROM utility_records`, `SELECT `+recordCols+` FROM utility_records`,
		"reading_date DESC, id", &w, p, func(rows pgx.Rows) (domain.UtilityRecord, error) { return scanRecord(rows) })
}

func (r *UtilityRecordRepo) LastFinalMeter(ctx context.Context, unitID string, t domain.MeterType) (domain.Decimal, bool, error) {
	var d domain.Decimal
	err := r.db.q(ctx).QueryRow(ctx,
		`SELECT final_meter::text FROM utility_records WHERE unit_id=$1 AND utility_type=$2
		 ORDER BY reading_date DESC, final_meter DESC LIMIT 1`, unitID, string(t)).Scan(decimalScan{&d})
	if err == pgx.ErrNoRows {
		return 0, false, nil
	}
	if err != nil {
		return 0, false, err
	}
	return d, true, nil
}

type TokenPurchaseRepo struct{ db *DB }

func NewTokenPurchaseRepo(db *DB) *TokenPurchaseRepo { return &TokenPurchaseRepo{db: db} }

const tokenCols = `id, unit_id, invoice_id, nominal::text, token_code, status, created_at`

func scanToken(row pgx.Row) (domain.TokenPurchase, error) {
	var t domain.TokenPurchase
	err := row.Scan(&t.ID, &t.UnitID, &t.InvoiceID, decimalScan{&t.Nominal}, &t.TokenCode, &t.Status, &t.CreatedAt)
	return t, err
}

func (r *TokenPurchaseRepo) Create(ctx context.Context, t *domain.TokenPurchase) error {
	err := r.db.q(ctx).QueryRow(ctx,
		`INSERT INTO token_purchases (unit_id, invoice_id, nominal, status) VALUES ($1,$2,$3,$4) RETURNING id, created_at`,
		t.UnitID, t.InvoiceID, t.Nominal.String(), string(t.Status)).Scan(&t.ID, &t.CreatedAt)
	return mapErr(err, "token purchase")
}

func (r *TokenPurchaseRepo) GetByID(ctx context.Context, id string) (*domain.TokenPurchase, error) {
	t, err := scanToken(r.db.q(ctx).QueryRow(ctx, `SELECT `+tokenCols+` FROM token_purchases WHERE id=$1`, id))
	if err != nil {
		return nil, mapErr(err, "token purchase")
	}
	return &t, nil
}

func (r *TokenPurchaseRepo) GetByInvoiceID(ctx context.Context, invoiceID string) (*domain.TokenPurchase, error) {
	t, err := scanToken(r.db.q(ctx).QueryRow(ctx, `SELECT `+tokenCols+` FROM token_purchases WHERE invoice_id=$1`, invoiceID))
	if err != nil {
		return nil, mapErr(err, "token purchase")
	}
	return &t, nil
}

func (r *TokenPurchaseRepo) Update(ctx context.Context, t *domain.TokenPurchase) error {
	tag, err := r.db.q(ctx).Exec(ctx, `UPDATE token_purchases SET token_code=$2, status=$3 WHERE id=$1`,
		t.ID, t.TokenCode, string(t.Status))
	if err != nil {
		return mapErr(err, "token purchase")
	}
	return requireAffected(tag, "token purchase")
}

func (r *TokenPurchaseRepo) List(ctx context.Context, f domain.TokenPurchaseFilter, p domain.PageRequest) (domain.Page[domain.TokenPurchase], error) {
	var w where
	if f.UnitID != "" {
		w.add("unit_id = ?", f.UnitID)
	}
	if f.Status != "" {
		w.add("status = ?", string(f.Status))
	}
	return listPage(ctx, r.db, `SELECT count(*) FROM token_purchases`, `SELECT `+tokenCols+` FROM token_purchases`,
		"created_at DESC, id", &w, p, func(rows pgx.Rows) (domain.TokenPurchase, error) { return scanToken(rows) })
}
