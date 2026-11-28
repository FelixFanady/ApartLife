package postgres

import (
	"context"

	"residence-operations/api/internal/domain"

	"github.com/jackc/pgx/v5"
)

type TicketRepo struct{ db *DB }

func NewTicketRepo(db *DB) *TicketRepo { return &TicketRepo{db: db} }

const ticketCols = `id, unit_id, reported_by, assigned_technician_id, category, title, description, photo_url, priority, status, resolution_notes, created_at, resolved_at`

func scanTicket(row pgx.Row) (domain.MaintenanceTicket, error) {
	var t domain.MaintenanceTicket
	err := row.Scan(&t.ID, &t.UnitID, &t.ReportedBy, &t.AssignedTechnicianID, &t.Category, &t.Title, &t.Description,
		&t.PhotoURL, &t.Priority, &t.Status, &t.ResolutionNotes, &t.CreatedAt, &t.ResolvedAt)
	return t, err
}

func (r *TicketRepo) Create(ctx context.Context, t *domain.MaintenanceTicket) error {
	err := r.db.q(ctx).QueryRow(ctx,
		`INSERT INTO maintenance_tickets (unit_id, reported_by, category, title, description, photo_url, priority, status)
		 VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id, created_at`,
		t.UnitID, t.ReportedBy, string(t.Category), t.Title, t.Description, t.PhotoURL, string(t.Priority), string(t.Status)).
		Scan(&t.ID, &t.CreatedAt)
	return mapErr(err, "maintenance ticket")
}

func (r *TicketRepo) GetByID(ctx context.Context, id string) (*domain.MaintenanceTicket, error) {
	t, err := scanTicket(r.db.q(ctx).QueryRow(ctx, `SELECT `+ticketCols+` FROM maintenance_tickets WHERE id=$1`, id))
	if err != nil {
		return nil, mapErr(err, "maintenance ticket")
	}
	return &t, nil
}

func (r *TicketRepo) Update(ctx context.Context, t *domain.MaintenanceTicket) error {
	tag, err := r.db.q(ctx).Exec(ctx,
		`UPDATE maintenance_tickets SET assigned_technician_id=$2, priority=$3, status=$4, resolution_notes=$5, resolved_at=$6 WHERE id=$1`,
		t.ID, t.AssignedTechnicianID, string(t.Priority), string(t.Status), t.ResolutionNotes, t.ResolvedAt)
	if err != nil {
		return mapErr(err, "maintenance ticket")
	}
	return requireAffected(tag, "maintenance ticket")
}

func (r *TicketRepo) List(ctx context.Context, f domain.TicketFilter, p domain.PageRequest) (domain.Page[domain.MaintenanceTicket], error) {
	var w where
	if f.UnitID != "" {
		w.add("unit_id = ?", f.UnitID)
	}
	if f.ReportedBy != "" {
		w.add("reported_by = ?", f.ReportedBy)
	}
	if f.TechnicianID != "" {
		w.add("assigned_technician_id = ?", f.TechnicianID)
	}
	if f.Status != "" {
		w.add("status = ?", string(f.Status))
	}
	if f.Priority != "" {
		w.add("priority = ?", string(f.Priority))
	}
	if f.Category != "" {
		w.add("category = ?", string(f.Category))
	}
	return listPage(ctx, r.db, `SELECT count(*) FROM maintenance_tickets`, `SELECT `+ticketCols+` FROM maintenance_tickets`,
		`CASE priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END, created_at DESC, id`,
		&w, p, func(rows pgx.Rows) (domain.MaintenanceTicket, error) { return scanTicket(rows) })
}

func (r *TicketRepo) Stats(ctx context.Context, technicianID string) (domain.TicketStats, error) {
	var w where
	if technicianID != "" {
		w.add("assigned_technician_id = ?", technicianID)
	}
	var s domain.TicketStats
	err := r.db.q(ctx).QueryRow(ctx, `SELECT
		count(*) FILTER (WHERE status='open'),
		count(*) FILTER (WHERE status='assigned'),
		count(*) FILTER (WHERE status='in_progress'),
		count(*) FILTER (WHERE status='resolved'),
		count(*) FILTER (WHERE priority='urgent' AND status IN ('open','assigned','in_progress'))
		FROM maintenance_tickets`+w.clause(), w.args...).
		Scan(&s.Open, &s.Assigned, &s.InProgress, &s.Resolved, &s.Urgent)
	return s, err
}

type VisitorRepo struct{ db *DB }

func NewVisitorRepo(db *DB) *VisitorRepo { return &VisitorRepo{db: db} }

const visitorCols = `id, unit_id, visitor_name, visitor_phone, vehicle_number, pass_code, valid_date::text, check_in_time, check_out_time, status, created_at`

func scanVisitor(row pgx.Row) (domain.VisitorPass, error) {
	var v domain.VisitorPass
	err := row.Scan(&v.ID, &v.UnitID, &v.VisitorName, &v.VisitorPhone, &v.VehicleNumber, &v.PassCode,
		dateScan{&v.ValidDate}, &v.CheckInTime, &v.CheckOutTime, &v.Status, &v.CreatedAt)
	return v, err
}

func (r *VisitorRepo) Create(ctx context.Context, v *domain.VisitorPass) error {
	err := r.db.q(ctx).QueryRow(ctx,
		`INSERT INTO visitor_passes (unit_id, visitor_name, visitor_phone, vehicle_number, pass_code, valid_date, status)
		 VALUES ($1,$2,$3,$4,$5,$6::date,$7) RETURNING id, created_at`,
		v.UnitID, v.VisitorName, v.VisitorPhone, v.VehicleNumber, v.PassCode, v.ValidDate.String(), string(v.Status)).
		Scan(&v.ID, &v.CreatedAt)
	return mapErr(err, "visitor pass")
}

func (r *VisitorRepo) GetByID(ctx context.Context, id string) (*domain.VisitorPass, error) {
	v, err := scanVisitor(r.db.q(ctx).QueryRow(ctx, `SELECT `+visitorCols+` FROM visitor_passes WHERE id=$1`, id))
	if err != nil {
		return nil, mapErr(err, "visitor pass")
	}
	return &v, nil
}

func (r *VisitorRepo) GetByCode(ctx context.Context, code string) (*domain.VisitorPass, error) {
	v, err := scanVisitor(r.db.q(ctx).QueryRow(ctx, `SELECT `+visitorCols+` FROM visitor_passes WHERE pass_code=$1`, code))
	if err != nil {
		return nil, mapErr(err, "visitor pass")
	}
	return &v, nil
}

func (r *VisitorRepo) Update(ctx context.Context, v *domain.VisitorPass) error {
	tag, err := r.db.q(ctx).Exec(ctx,
		`UPDATE visitor_passes SET status=$2, check_in_time=$3, check_out_time=$4 WHERE id=$1`,
		v.ID, string(v.Status), v.CheckInTime, v.CheckOutTime)
	if err != nil {
		return mapErr(err, "visitor pass")
	}
	return requireAffected(tag, "visitor pass")
}

func (r *VisitorRepo) List(ctx context.Context, f domain.VisitorFilter, p domain.PageRequest) (domain.Page[domain.VisitorPass], error) {
	var w where
	if f.UnitID != "" {
		w.add("unit_id = ?", f.UnitID)
	}
	if f.Status != "" {
		w.add("status = ?", string(f.Status))
	}
	if f.Date != nil {
		w.add("valid_date = ?::date", f.Date.String())
	}
	return listPage(ctx, r.db, `SELECT count(*) FROM visitor_passes`, `SELECT `+visitorCols+` FROM visitor_passes`,
		"valid_date DESC, created_at DESC, id", &w, p, func(rows pgx.Rows) (domain.VisitorPass, error) { return scanVisitor(rows) })
}

func (r *VisitorRepo) ExpireBefore(ctx context.Context, day domain.Date) (int, error) {
	tag, err := r.db.q(ctx).Exec(ctx,
		`UPDATE visitor_passes SET status='expired' WHERE status='active' AND valid_date < $1::date`, day.String())
	if err != nil {
		return 0, err
	}
	return int(tag.RowsAffected()), nil
}

func (r *VisitorRepo) CountByStatusOn(ctx context.Context, day domain.Date) (map[domain.VisitorStatus]int, error) {
	rows, err := r.db.q(ctx).Query(ctx,
		`SELECT status, count(*) FROM visitor_passes WHERE valid_date = $1::date GROUP BY status`, day.String())
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := map[domain.VisitorStatus]int{}
	for rows.Next() {
		var s domain.VisitorStatus
		var n int
		if err := rows.Scan(&s, &n); err != nil {
			return nil, err
		}
		out[s] = n
	}
	return out, rows.Err()
}

type ParkingSlotRepo struct{ db *DB }

func NewParkingSlotRepo(db *DB) *ParkingSlotRepo { return &ParkingSlotRepo{db: db} }

const slotCols = `id, slot_code, zone, vehicle_type, is_occupied`

func scanSlot(row pgx.Row) (domain.ParkingSlot, error) {
	var s domain.ParkingSlot
	err := row.Scan(&s.ID, &s.SlotCode, &s.Zone, &s.VehicleType, &s.IsOccupied)
	return s, err
}

func (r *ParkingSlotRepo) Create(ctx context.Context, s *domain.ParkingSlot) error {
	err := r.db.q(ctx).QueryRow(ctx,
		`INSERT INTO parking_slots (slot_code, zone, vehicle_type, is_occupied) VALUES ($1,$2,$3,$4) RETURNING id`,
		s.SlotCode, s.Zone, string(s.VehicleType), s.IsOccupied).Scan(&s.ID)
	return mapErr(err, "parking slot")
}

func (r *ParkingSlotRepo) GetByID(ctx context.Context, id string) (*domain.ParkingSlot, error) {
	s, err := scanSlot(r.db.q(ctx).QueryRow(ctx, `SELECT `+slotCols+` FROM parking_slots WHERE id=$1`, id))
	if err != nil {
		return nil, mapErr(err, "parking slot")
	}
	return &s, nil
}

func (r *ParkingSlotRepo) Update(ctx context.Context, s *domain.ParkingSlot) error {
	tag, err := r.db.q(ctx).Exec(ctx,
		`UPDATE parking_slots SET slot_code=$2, zone=$3, vehicle_type=$4, is_occupied=$5 WHERE id=$1`,
		s.ID, s.SlotCode, s.Zone, string(s.VehicleType), s.IsOccupied)
	if err != nil {
		return mapErr(err, "parking slot")
	}
	return requireAffected(tag, "parking slot")
}

func (r *ParkingSlotRepo) List(ctx context.Context, f domain.ParkingSlotFilter, p domain.PageRequest) (domain.Page[domain.ParkingSlot], error) {
	var w where
	if f.Zone != "" {
		w.add("zone = ?", f.Zone)
	}
	if f.VehicleType != "" {
		w.add("vehicle_type = ?", string(f.VehicleType))
	}
	if f.Occupied != nil {
		w.add("is_occupied = ?", *f.Occupied)
	}
	return listPage(ctx, r.db, `SELECT count(*) FROM parking_slots`, `SELECT `+slotCols+` FROM parking_slots`,
		"zone, slot_code", &w, p, func(rows pgx.Rows) (domain.ParkingSlot, error) { return scanSlot(rows) })
}

type VehicleRepo struct{ db *DB }

func NewVehicleRepo(db *DB) *VehicleRepo { return &VehicleRepo{db: db} }

const vehicleCols = `id, unit_id, parking_slot_id, plate_number, vehicle_type, brand_model, status, created_at`

func scanVehicle(row pgx.Row) (domain.Vehicle, error) {
	var v domain.Vehicle
	err := row.Scan(&v.ID, &v.UnitID, &v.ParkingSlotID, &v.PlateNumber, &v.VehicleType, &v.BrandModel, &v.Status, &v.CreatedAt)
	return v, err
}

func (r *VehicleRepo) Create(ctx context.Context, v *domain.Vehicle) error {
	err := r.db.q(ctx).QueryRow(ctx,
		`INSERT INTO vehicles (unit_id, parking_slot_id, plate_number, vehicle_type, brand_model, status)
		 VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, created_at`,
		v.UnitID, v.ParkingSlotID, v.PlateNumber, string(v.VehicleType), v.BrandModel, string(v.Status)).
		Scan(&v.ID, &v.CreatedAt)
	return mapErr(err, "vehicle")
}

func (r *VehicleRepo) GetByID(ctx context.Context, id string) (*domain.Vehicle, error) {
	v, err := scanVehicle(r.db.q(ctx).QueryRow(ctx, `SELECT `+vehicleCols+` FROM vehicles WHERE id=$1`, id))
	if err != nil {
		return nil, mapErr(err, "vehicle")
	}
	return &v, nil
}

func (r *VehicleRepo) GetByPlate(ctx context.Context, plate string) (*domain.Vehicle, error) {
	v, err := scanVehicle(r.db.q(ctx).QueryRow(ctx, `SELECT `+vehicleCols+` FROM vehicles WHERE plate_number=$1`, plate))
	if err != nil {
		return nil, mapErr(err, "vehicle")
	}
	return &v, nil
}

func (r *VehicleRepo) Update(ctx context.Context, v *domain.Vehicle) error {
	tag, err := r.db.q(ctx).Exec(ctx,
		`UPDATE vehicles SET parking_slot_id=$2, plate_number=$3, vehicle_type=$4, brand_model=$5, status=$6 WHERE id=$1`,
		v.ID, v.ParkingSlotID, v.PlateNumber, string(v.VehicleType), v.BrandModel, string(v.Status))
	if err != nil {
		return mapErr(err, "vehicle")
	}
	return requireAffected(tag, "vehicle")
}

func (r *VehicleRepo) List(ctx context.Context, f domain.VehicleFilter, p domain.PageRequest) (domain.Page[domain.Vehicle], error) {
	var w where
	if f.UnitID != "" {
		w.add("unit_id = ?", f.UnitID)
	}
	if f.Status != "" {
		w.add("status = ?", string(f.Status))
	}
	if f.Plate != "" {
		w.add("plate_number ILIKE ?", like(f.Plate))
	}
	return listPage(ctx, r.db, `SELECT count(*) FROM vehicles`, `SELECT `+vehicleCols+` FROM vehicles`,
		"created_at DESC, id", &w, p, func(rows pgx.Rows) (domain.Vehicle, error) { return scanVehicle(rows) })
}
