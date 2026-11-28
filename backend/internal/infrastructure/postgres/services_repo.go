package postgres

import (
	"context"

	"residence-operations/api/internal/domain"

	"github.com/jackc/pgx/v5"
)

type PackageRepo struct{ db *DB }

func NewPackageRepo(db *DB) *PackageRepo { return &PackageRepo{db: db} }

const packageCols = `id, unit_id, recipient_name, courier_name, receipt_number, package_photo_url, status, received_by_staff_id, collected_at, received_at`

func scanPackage(row pgx.Row) (domain.Package, error) {
	var p domain.Package
	err := row.Scan(&p.ID, &p.UnitID, &p.RecipientName, &p.CourierName, &p.ReceiptNumber, &p.PackagePhotoURL,
		&p.Status, &p.ReceivedByStaffID, &p.CollectedAt, &p.ReceivedAt)
	return p, err
}

func (r *PackageRepo) Create(ctx context.Context, p *domain.Package) error {
	err := r.db.q(ctx).QueryRow(ctx,
		`INSERT INTO packages (unit_id, recipient_name, courier_name, receipt_number, package_photo_url, status, received_by_staff_id)
		 VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id, received_at`,
		p.UnitID, p.RecipientName, p.CourierName, p.ReceiptNumber, p.PackagePhotoURL, string(p.Status), p.ReceivedByStaffID).
		Scan(&p.ID, &p.ReceivedAt)
	return mapErr(err, "package")
}

func (r *PackageRepo) GetByID(ctx context.Context, id string) (*domain.Package, error) {
	p, err := scanPackage(r.db.q(ctx).QueryRow(ctx, `SELECT `+packageCols+` FROM packages WHERE id=$1`, id))
	if err != nil {
		return nil, mapErr(err, "package")
	}
	return &p, nil
}

func (r *PackageRepo) Update(ctx context.Context, p *domain.Package) error {
	tag, err := r.db.q(ctx).Exec(ctx, `UPDATE packages SET status=$2, collected_at=$3 WHERE id=$1`,
		p.ID, string(p.Status), p.CollectedAt)
	if err != nil {
		return mapErr(err, "package")
	}
	return requireAffected(tag, "package")
}

func (r *PackageRepo) List(ctx context.Context, f domain.PackageFilter, p domain.PageRequest) (domain.Page[domain.Package], error) {
	var w where
	if f.UnitID != "" {
		w.add("unit_id = ?", f.UnitID)
	}
	if f.Status != "" {
		w.add("status = ?", string(f.Status))
	}
	if f.Search != "" {
		w.add("(recipient_name ILIKE ? OR courier_name ILIKE ? OR receipt_number ILIKE ?)", like(f.Search))
	}
	return listPage(ctx, r.db, `SELECT count(*) FROM packages`, `SELECT `+packageCols+` FROM packages`,
		"received_at DESC, id", &w, p, func(rows pgx.Rows) (domain.Package, error) { return scanPackage(rows) })
}

type LaundryRepo struct{ db *DB }

func NewLaundryRepo(db *DB) *LaundryRepo { return &LaundryRepo{db: db} }

const laundryCols = `id, unit_id, staff_id, invoice_id, service_type, weight_kg::text, item_count, total_cost::text, status, notes, created_at, completed_at`

func scanLaundry(row pgx.Row) (domain.LaundryOrder, error) {
	var o domain.LaundryOrder
	err := row.Scan(&o.ID, &o.UnitID, &o.StaffID, &o.InvoiceID, &o.ServiceType, nullDecimalScan{&o.WeightKg},
		&o.ItemCount, decimalScan{&o.TotalCost}, &o.Status, &o.Notes, &o.CreatedAt, &o.CompletedAt)
	return o, err
}

func (r *LaundryRepo) Create(ctx context.Context, o *domain.LaundryOrder) error {
	err := r.db.q(ctx).QueryRow(ctx,
		`INSERT INTO laundry_orders (unit_id, service_type, weight_kg, item_count, total_cost, status, notes)
		 VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id, created_at`,
		o.UnitID, string(o.ServiceType), decArg(o.WeightKg), o.ItemCount, o.TotalCost.String(), string(o.Status), o.Notes).
		Scan(&o.ID, &o.CreatedAt)
	return mapErr(err, "laundry order")
}

func (r *LaundryRepo) GetByID(ctx context.Context, id string) (*domain.LaundryOrder, error) {
	o, err := scanLaundry(r.db.q(ctx).QueryRow(ctx, `SELECT `+laundryCols+` FROM laundry_orders WHERE id=$1`, id))
	if err != nil {
		return nil, mapErr(err, "laundry order")
	}
	return &o, nil
}

func (r *LaundryRepo) Update(ctx context.Context, o *domain.LaundryOrder) error {
	tag, err := r.db.q(ctx).Exec(ctx,
		`UPDATE laundry_orders SET staff_id=$2, invoice_id=$3, weight_kg=$4, item_count=$5, total_cost=$6,
		 status=$7, notes=$8, completed_at=$9 WHERE id=$1`,
		o.ID, o.StaffID, o.InvoiceID, decArg(o.WeightKg), o.ItemCount, o.TotalCost.String(), string(o.Status), o.Notes, o.CompletedAt)
	if err != nil {
		return mapErr(err, "laundry order")
	}
	return requireAffected(tag, "laundry order")
}

func (r *LaundryRepo) List(ctx context.Context, f domain.LaundryFilter, p domain.PageRequest) (domain.Page[domain.LaundryOrder], error) {
	var w where
	if f.UnitID != "" {
		w.add("unit_id = ?", f.UnitID)
	}
	if f.Status != "" {
		w.add("status = ?", string(f.Status))
	}
	if f.From != nil {
		w.add("created_at::date >= ?::date", f.From.String())
	}
	if f.To != nil {
		w.add("created_at::date <= ?::date", f.To.String())
	}
	return listPage(ctx, r.db, `SELECT count(*) FROM laundry_orders`, `SELECT `+laundryCols+` FROM laundry_orders`,
		"created_at DESC, id", &w, p, func(rows pgx.Rows) (domain.LaundryOrder, error) { return scanLaundry(rows) })
}

func (r *LaundryRepo) Report(ctx context.Context, from, to domain.Date) (domain.LaundryReport, error) {
	rep := domain.LaundryReport{ByStatus: map[domain.LaundryStatus]int{}}
	err := r.db.q(ctx).QueryRow(ctx,
		`SELECT count(*), COALESCE(sum(total_cost) FILTER (WHERE status='completed'), 0)::text FROM laundry_orders
		 WHERE created_at::date BETWEEN $1::date AND $2::date`, from.String(), to.String()).
		Scan(&rep.TotalOrders, decimalScan{&rep.Revenue})
	if err != nil {
		return rep, err
	}
	rows, err := r.db.q(ctx).Query(ctx,
		`SELECT status, count(*) FROM laundry_orders WHERE created_at::date BETWEEN $1::date AND $2::date GROUP BY status`,
		from.String(), to.String())
	if err != nil {
		return rep, err
	}
	defer rows.Close()
	for rows.Next() {
		var s domain.LaundryStatus
		var n int
		if err := rows.Scan(&s, &n); err != nil {
			return rep, err
		}
		rep.ByStatus[s] = n
	}
	return rep, rows.Err()
}

func (r *LaundryRepo) CountByStatusOn(ctx context.Context, day domain.Date) (map[domain.LaundryStatus]int, error) {
	rows, err := r.db.q(ctx).Query(ctx,
		`SELECT status, count(*) FROM laundry_orders WHERE created_at::date = $1::date GROUP BY status`, day.String())
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := map[domain.LaundryStatus]int{}
	for rows.Next() {
		var s domain.LaundryStatus
		var n int
		if err := rows.Scan(&s, &n); err != nil {
			return nil, err
		}
		out[s] = n
	}
	return out, rows.Err()
}

type FacilityRepo struct{ db *DB }

func NewFacilityRepo(db *DB) *FacilityRepo { return &FacilityRepo{db: db} }

const facilityCols = `id, name, max_capacity, to_char(open_time,'HH24:MI'), to_char(close_time,'HH24:MI'), slot_duration_minutes, is_active`

func scanFacility(row pgx.Row) (domain.Facility, error) {
	var f domain.Facility
	err := row.Scan(&f.ID, &f.Name, &f.MaxCapacity, &f.OpenTime, &f.CloseTime, &f.SlotDurationMinutes, &f.IsActive)
	return f, err
}

func (r *FacilityRepo) Create(ctx context.Context, f *domain.Facility) error {
	err := r.db.q(ctx).QueryRow(ctx,
		`INSERT INTO facilities (name, max_capacity, open_time, close_time, slot_duration_minutes, is_active)
		 VALUES ($1,$2,$3::time,$4::time,$5,$6) RETURNING id`,
		f.Name, f.MaxCapacity, string(f.OpenTime), string(f.CloseTime), f.SlotDurationMinutes, f.IsActive).Scan(&f.ID)
	return mapErr(err, "facility")
}

func (r *FacilityRepo) GetByID(ctx context.Context, id string) (*domain.Facility, error) {
	f, err := scanFacility(r.db.q(ctx).QueryRow(ctx, `SELECT `+facilityCols+` FROM facilities WHERE id=$1`, id))
	if err != nil {
		return nil, mapErr(err, "facility")
	}
	return &f, nil
}

func (r *FacilityRepo) Update(ctx context.Context, f *domain.Facility) error {
	tag, err := r.db.q(ctx).Exec(ctx,
		`UPDATE facilities SET name=$2, max_capacity=$3, open_time=$4::time, close_time=$5::time,
		 slot_duration_minutes=$6, is_active=$7 WHERE id=$1`,
		f.ID, f.Name, f.MaxCapacity, string(f.OpenTime), string(f.CloseTime), f.SlotDurationMinutes, f.IsActive)
	if err != nil {
		return mapErr(err, "facility")
	}
	return requireAffected(tag, "facility")
}

func (r *FacilityRepo) List(ctx context.Context, onlyActive bool) ([]domain.Facility, error) {
	q := `SELECT ` + facilityCols + ` FROM facilities`
	if onlyActive {
		q += ` WHERE is_active`
	}
	rows, err := r.db.q(ctx).Query(ctx, q+` ORDER BY name`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []domain.Facility{}
	for rows.Next() {
		f, err := scanFacility(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, f)
	}
	return out, rows.Err()
}

type BookingRepo struct{ db *DB }

func NewBookingRepo(db *DB) *BookingRepo { return &BookingRepo{db: db} }

const bookingCols = `id, facility_id, user_id, booking_date::text, to_char(start_time,'HH24:MI'), to_char(end_time,'HH24:MI'), status, created_at`

func scanBooking(row pgx.Row) (domain.FacilityBooking, error) {
	var b domain.FacilityBooking
	err := row.Scan(&b.ID, &b.FacilityID, &b.UserID, dateScan{&b.BookingDate}, &b.StartTime, &b.EndTime, &b.Status, &b.CreatedAt)
	return b, err
}

func (r *BookingRepo) Create(ctx context.Context, b *domain.FacilityBooking) error {
	err := r.db.q(ctx).QueryRow(ctx,
		`INSERT INTO facility_bookings (facility_id, user_id, booking_date, start_time, end_time, status)
		 VALUES ($1,$2,$3::date,$4::time,$5::time,$6) RETURNING id, created_at`,
		b.FacilityID, b.UserID, b.BookingDate.String(), string(b.StartTime), string(b.EndTime), string(b.Status)).
		Scan(&b.ID, &b.CreatedAt)
	return mapErr(err, "facility booking")
}

func (r *BookingRepo) GetByID(ctx context.Context, id string) (*domain.FacilityBooking, error) {
	b, err := scanBooking(r.db.q(ctx).QueryRow(ctx, `SELECT `+bookingCols+` FROM facility_bookings WHERE id=$1`, id))
	if err != nil {
		return nil, mapErr(err, "facility booking")
	}
	return &b, nil
}

func (r *BookingRepo) Update(ctx context.Context, b *domain.FacilityBooking) error {
	tag, err := r.db.q(ctx).Exec(ctx, `UPDATE facility_bookings SET status=$2 WHERE id=$1`, b.ID, string(b.Status))
	if err != nil {
		return mapErr(err, "facility booking")
	}
	return requireAffected(tag, "facility booking")
}

func (r *BookingRepo) List(ctx context.Context, f domain.BookingFilter, p domain.PageRequest) (domain.Page[domain.FacilityBooking], error) {
	var w where
	if f.FacilityID != "" {
		w.add("facility_id = ?", f.FacilityID)
	}
	if f.UserID != "" {
		w.add("user_id = ?", f.UserID)
	}
	if f.Status != "" {
		w.add("status = ?", string(f.Status))
	}
	if f.Date != nil {
		w.add("booking_date = ?::date", f.Date.String())
	}
	return listPage(ctx, r.db, `SELECT count(*) FROM facility_bookings`, `SELECT `+bookingCols+` FROM facility_bookings`,
		"booking_date DESC, start_time DESC, id", &w, p, func(rows pgx.Rows) (domain.FacilityBooking, error) { return scanBooking(rows) })
}
