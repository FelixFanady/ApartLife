package postgres

import (
	"context"
	"fmt"

	"residence-operations/api/internal/domain"

	"github.com/jackc/pgx/v5"
)

// --- TicketRepo ---

type TicketRepo struct{ db *DB }

func NewTicketRepo(db *DB) *TicketRepo { return &TicketRepo{db: db} }

func scanTicket(r pgx.Row) (domain.MaintenanceTicket, error) {
	var tk domain.MaintenanceTicket
	err := r.Scan(
		&tk.ID, &tk.UnitID, &tk.ReportedBy, &tk.AssignedTechnicianID,
		&tk.Category, &tk.Title, &tk.Description, &tk.PhotoURL,
		&tk.Priority, &tk.Status, &tk.ResolutionNotes, &tk.CreatedAt, &tk.ResolvedAt,
	)
	return tk, err
}

func (r *TicketRepo) List(ctx context.Context, f domain.TicketFilter, p domain.PageRequest) (domain.Page[domain.MaintenanceTicket], error) {
	w := &where{}
	if f.Status != nil {
		w.add("status = ?", string(*f.Status))
	}
	if f.Priority != nil {
		w.add("priority = ?", string(*f.Priority))
	}
	if f.Category != nil {
		w.add("category = ?", string(*f.Category))
	}
	if f.UnitID != nil {
		w.add("unit_id = ?", *f.UnitID)
	}
	if f.ReportedBy != nil {
		w.add("reported_by = ?", *f.ReportedBy)
	}
	if f.AssignedTechnicianID != nil {
		w.add("assigned_technician_id = ?", *f.AssignedTechnicianID)
	}
	return listPage(ctx, r.db,
		`SELECT COUNT(*) FROM maintenance_tickets`,
		`SELECT id, unit_id, reported_by, assigned_technician_id, category, title, description, photo_url, priority, status, resolution_notes, created_at, resolved_at FROM maintenance_tickets`,
		`created_at DESC`, w, p, func(rows pgx.Rows) (domain.MaintenanceTicket, error) { return scanTicket(rows) })
}

func (r *TicketRepo) GetByID(ctx context.Context, id string) (domain.MaintenanceTicket, error) {
	tk, err := scanTicket(r.db.q(ctx).QueryRow(ctx,
		`SELECT id, unit_id, reported_by, assigned_technician_id, category, title, description, photo_url, priority, status, resolution_notes, created_at, resolved_at
		 FROM maintenance_tickets WHERE id = $1`, id))
	return tk, mapErr(err, "maintenance_ticket")
}

func (r *TicketRepo) Create(ctx context.Context, tk domain.MaintenanceTicket) (domain.MaintenanceTicket, error) {
	out, err := scanTicket(r.db.q(ctx).QueryRow(ctx,
		`INSERT INTO maintenance_tickets (id, unit_id, reported_by, assigned_technician_id, category, title, description, photo_url, priority, status, resolution_notes, created_at, resolved_at)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
		 RETURNING id, unit_id, reported_by, assigned_technician_id, category, title, description, photo_url, priority, status, resolution_notes, created_at, resolved_at`,
		tk.ID, tk.UnitID, tk.ReportedBy, tk.AssignedTechnicianID, string(tk.Category),
		tk.Title, tk.Description, tk.PhotoURL, string(tk.Priority), string(tk.Status),
		tk.ResolutionNotes, tk.CreatedAt, tk.ResolvedAt))
	return out, mapErr(err, "maintenance_ticket")
}

func (r *TicketRepo) Update(ctx context.Context, tk domain.MaintenanceTicket) (domain.MaintenanceTicket, error) {
	out, err := scanTicket(r.db.q(ctx).QueryRow(ctx,
		`UPDATE maintenance_tickets SET assigned_technician_id = $2, status = $3, resolution_notes = $4, resolved_at = $5
		 WHERE id = $1
		 RETURNING id, unit_id, reported_by, assigned_technician_id, category, title, description, photo_url, priority, status, resolution_notes, created_at, resolved_at`,
		tk.ID, tk.AssignedTechnicianID, string(tk.Status), tk.ResolutionNotes, tk.ResolvedAt))
	return out, mapErr(err, "maintenance_ticket")
}

func (r *TicketRepo) NextID(ctx context.Context) (string, error) {
	var n int
	err := r.db.q(ctx).QueryRow(ctx,
		`SELECT COALESCE(MAX(NULLIF(regexp_replace(id, '[^0-9]', '', 'g'), '')::int), 0) + 1 FROM maintenance_tickets`).Scan(&n)
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("TCK-%04d", n), nil
}

// --- FacilityRepo ---

type FacilityRepo struct{ db *DB }

func NewFacilityRepo(db *DB) *FacilityRepo { return &FacilityRepo{db: db} }

func scanFacility(r pgx.Row) (domain.Facility, error) {
	var fac domain.Facility
	err := r.Scan(&fac.ID, &fac.Name, &fac.MaxCapacity, timeOfDayScan{&fac.OpenTime}, timeOfDayScan{&fac.CloseTime}, &fac.SlotDurationMinutes, &fac.IsActive)
	return fac, err
}

func (r *FacilityRepo) List(ctx context.Context, f domain.FacilityFilter, p domain.PageRequest) (domain.Page[domain.Facility], error) {
	w := &where{}
	if f.IsActive != nil {
		w.add("is_active = ?", *f.IsActive)
	}
	if f.Query != "" {
		w.add("name ILIKE ?", like(f.Query))
	}
	return listPage(ctx, r.db,
		`SELECT COUNT(*) FROM facilities`,
		`SELECT id, name, max_capacity, open_time::text, close_time::text, slot_duration_minutes, is_active FROM facilities`,
		`id ASC`, w, p, func(rows pgx.Rows) (domain.Facility, error) { return scanFacility(rows) })
}

func (r *FacilityRepo) GetByID(ctx context.Context, id string) (domain.Facility, error) {
	fac, err := scanFacility(r.db.q(ctx).QueryRow(ctx,
		`SELECT id, name, max_capacity, open_time::text, close_time::text, slot_duration_minutes, is_active FROM facilities WHERE id = $1`, id))
	return fac, mapErr(err, "facility")
}

func (r *FacilityRepo) Create(ctx context.Context, fac domain.Facility) (domain.Facility, error) {
	out, err := scanFacility(r.db.q(ctx).QueryRow(ctx,
		`INSERT INTO facilities (id, name, max_capacity, open_time, close_time, slot_duration_minutes, is_active)
		 VALUES ($1, $2, $3, $4, $5, $6, $7)
		 RETURNING id, name, max_capacity, open_time::text, close_time::text, slot_duration_minutes, is_active`,
		fac.ID, fac.Name, fac.MaxCapacity, string(fac.OpenTime), string(fac.CloseTime), fac.SlotDurationMinutes, fac.IsActive))
	return out, mapErr(err, "facility")
}

func (r *FacilityRepo) Update(ctx context.Context, fac domain.Facility) (domain.Facility, error) {
	out, err := scanFacility(r.db.q(ctx).QueryRow(ctx,
		`UPDATE facilities SET name = $2, max_capacity = $3, open_time = $4, close_time = $5, slot_duration_minutes = $6, is_active = $7
		 WHERE id = $1
		 RETURNING id, name, max_capacity, open_time::text, close_time::text, slot_duration_minutes, is_active`,
		fac.ID, fac.Name, fac.MaxCapacity, string(fac.OpenTime), string(fac.CloseTime), fac.SlotDurationMinutes, fac.IsActive))
	return out, mapErr(err, "facility")
}

func (r *FacilityRepo) NextID(ctx context.Context) (string, error) {
	var n int
	err := r.db.q(ctx).QueryRow(ctx,
		`SELECT COALESCE(MAX(NULLIF(regexp_replace(id, '[^0-9]', '', 'g'), '')::int), 0) + 1 FROM facilities`).Scan(&n)
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("FAC-%03d", n), nil
}

// --- BookingRepo ---

type BookingRepo struct{ db *DB }

func NewBookingRepo(db *DB) *BookingRepo { return &BookingRepo{db: db} }

func scanBooking(r pgx.Row) (domain.FacilityBooking, error) {
	var b domain.FacilityBooking
	err := r.Scan(&b.ID, &b.FacilityID, &b.UserID, dateScan{&b.BookingDate},
		timeOfDayScan{&b.StartTime}, timeOfDayScan{&b.EndTime}, &b.Status, &b.CreatedAt)
	return b, err
}

func (r *BookingRepo) List(ctx context.Context, f domain.BookingFilter, p domain.PageRequest) (domain.Page[domain.FacilityBooking], error) {
	w := &where{}
	if f.FacilityID != nil {
		w.add("facility_id = ?", *f.FacilityID)
	}
	if f.UserID != nil {
		w.add("user_id = ?", *f.UserID)
	}
	if f.BookingDate != nil {
		w.add("booking_date = ?", f.BookingDate.Time())
	}
	if f.Status != nil {
		w.add("status = ?", string(*f.Status))
	}
	return listPage(ctx, r.db,
		`SELECT COUNT(*) FROM facility_bookings`,
		`SELECT id, facility_id, user_id, booking_date, start_time::text, end_time::text, status, created_at FROM facility_bookings`,
		`booking_date DESC, start_time ASC`, w, p, func(rows pgx.Rows) (domain.FacilityBooking, error) { return scanBooking(rows) })
}

func (r *BookingRepo) GetByID(ctx context.Context, id string) (domain.FacilityBooking, error) {
	b, err := scanBooking(r.db.q(ctx).QueryRow(ctx,
		`SELECT id, facility_id, user_id, booking_date, start_time::text, end_time::text, status, created_at
		 FROM facility_bookings WHERE id = $1`, id))
	return b, mapErr(err, "facility_booking")
}

func (r *BookingRepo) CountOverlapping(ctx context.Context, facilityID string, date domain.Date, start, end domain.TimeOfDay) (int, error) {
	var count int
	err := r.db.q(ctx).QueryRow(ctx,
		`SELECT COUNT(*) FROM facility_bookings
		 WHERE facility_id = $1 AND booking_date = $2 AND status = 'confirmed'
		   AND start_time < $4::time AND end_time > $3::time`,
		facilityID, date.Time(), string(start), string(end)).Scan(&count)
	return count, err
}

func (r *BookingRepo) ListConfirmedByDate(ctx context.Context, facilityID string, date domain.Date) ([]domain.FacilityBooking, error) {
	rows, err := r.db.q(ctx).Query(ctx,
		`SELECT id, facility_id, user_id, booking_date, start_time::text, end_time::text, status, created_at
		 FROM facility_bookings
		 WHERE facility_id = $1 AND booking_date = $2 AND status = 'confirmed'
		 ORDER BY start_time ASC`, facilityID, date.Time())
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []domain.FacilityBooking
	for rows.Next() {
		b, err := scanBooking(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, b)
	}
	return out, rows.Err()
}

func (r *BookingRepo) Create(ctx context.Context, b domain.FacilityBooking) (domain.FacilityBooking, error) {
	out, err := scanBooking(r.db.q(ctx).QueryRow(ctx,
		`INSERT INTO facility_bookings (id, facility_id, user_id, booking_date, start_time, end_time, status, created_at)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
		 RETURNING id, facility_id, user_id, booking_date, start_time::text, end_time::text, status, created_at`,
		b.ID, b.FacilityID, b.UserID, b.BookingDate.Time(), string(b.StartTime), string(b.EndTime), string(b.Status), b.CreatedAt))
	return out, mapErr(err, "facility_booking")
}

func (r *BookingRepo) Update(ctx context.Context, b domain.FacilityBooking) (domain.FacilityBooking, error) {
	out, err := scanBooking(r.db.q(ctx).QueryRow(ctx,
		`UPDATE facility_bookings SET status = $2
		 WHERE id = $1
		 RETURNING id, facility_id, user_id, booking_date, start_time::text, end_time::text, status, created_at`,
		b.ID, string(b.Status)))
	return out, mapErr(err, "facility_booking")
}

func (r *BookingRepo) NextID(ctx context.Context) (string, error) {
	var n int
	err := r.db.q(ctx).QueryRow(ctx,
		`SELECT COALESCE(MAX(NULLIF(regexp_replace(id, '[^0-9]', '', 'g'), '')::int), 0) + 1 FROM facility_bookings`).Scan(&n)
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("BKG-%04d", n), nil
}
