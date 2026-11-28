package postgres

import (
	"context"

	"residence-operations/api/internal/domain"

	"github.com/jackc/pgx/v5"
)

type PermitRepo struct{ db *DB }

func NewPermitRepo(db *DB) *PermitRepo { return &PermitRepo{db: db} }

const permitCols = `id, unit_id, permit_type, start_date::text, end_date::text, contractor_name, worker_count, deposit_amount::text, deposit_invoice_id, status, notes, created_at`

func scanPermit(row pgx.Row) (domain.Permit, error) {
	var p domain.Permit
	err := row.Scan(&p.ID, &p.UnitID, &p.Type, dateScan{&p.StartDate}, dateScan{&p.EndDate}, &p.ContractorName,
		&p.WorkerCount, decimalScan{&p.DepositAmount}, &p.DepositInvoiceID, &p.Status, &p.Notes, &p.CreatedAt)
	return p, err
}

func (r *PermitRepo) Create(ctx context.Context, p *domain.Permit) error {
	err := r.db.q(ctx).QueryRow(ctx,
		`INSERT INTO moving_renovation_permits (unit_id, permit_type, start_date, end_date, contractor_name, worker_count, deposit_amount, status, notes)
		 VALUES ($1,$2,$3::date,$4::date,$5,$6,$7,$8,$9) RETURNING id, created_at`,
		p.UnitID, string(p.Type), p.StartDate.String(), p.EndDate.String(), p.ContractorName, p.WorkerCount,
		p.DepositAmount.String(), string(p.Status), p.Notes).Scan(&p.ID, &p.CreatedAt)
	return mapErr(err, "permit")
}

func (r *PermitRepo) GetByID(ctx context.Context, id string) (*domain.Permit, error) {
	p, err := scanPermit(r.db.q(ctx).QueryRow(ctx, `SELECT `+permitCols+` FROM moving_renovation_permits WHERE id=$1`, id))
	if err != nil {
		return nil, mapErr(err, "permit")
	}
	return &p, nil
}

func (r *PermitRepo) Update(ctx context.Context, p *domain.Permit) error {
	tag, err := r.db.q(ctx).Exec(ctx,
		`UPDATE moving_renovation_permits SET deposit_amount=$2, deposit_invoice_id=$3, status=$4, notes=$5 WHERE id=$1`,
		p.ID, p.DepositAmount.String(), p.DepositInvoiceID, string(p.Status), p.Notes)
	if err != nil {
		return mapErr(err, "permit")
	}
	return requireAffected(tag, "permit")
}

func (r *PermitRepo) List(ctx context.Context, f domain.PermitFilter, p domain.PageRequest) (domain.Page[domain.Permit], error) {
	var w where
	if f.UnitID != "" {
		w.add("unit_id = ?", f.UnitID)
	}
	if f.Status != "" {
		w.add("status = ?", string(f.Status))
	}
	return listPage(ctx, r.db, `SELECT count(*) FROM moving_renovation_permits`,
		`SELECT `+permitCols+` FROM moving_renovation_permits`,
		"start_date DESC, id", &w, p, func(rows pgx.Rows) (domain.Permit, error) { return scanPermit(rows) })
}

type AlertRepo struct{ db *DB }

func NewAlertRepo(db *DB) *AlertRepo { return &AlertRepo{db: db} }

const alertCols = `id, unit_id, triggered_by, alert_type, status, handled_by, created_at, resolved_at`

func scanAlert(row pgx.Row) (domain.EmergencyAlert, error) {
	var a domain.EmergencyAlert
	err := row.Scan(&a.ID, &a.UnitID, &a.TriggeredBy, &a.AlertType, &a.Status, &a.HandledBy, &a.CreatedAt, &a.ResolvedAt)
	return a, err
}

func (r *AlertRepo) Create(ctx context.Context, a *domain.EmergencyAlert) error {
	err := r.db.q(ctx).QueryRow(ctx,
		`INSERT INTO emergency_alerts (unit_id, triggered_by, alert_type, status) VALUES ($1,$2,$3,$4) RETURNING id, created_at`,
		a.UnitID, a.TriggeredBy, string(a.AlertType), string(a.Status)).Scan(&a.ID, &a.CreatedAt)
	return mapErr(err, "emergency alert")
}

func (r *AlertRepo) GetByID(ctx context.Context, id string) (*domain.EmergencyAlert, error) {
	a, err := scanAlert(r.db.q(ctx).QueryRow(ctx, `SELECT `+alertCols+` FROM emergency_alerts WHERE id=$1`, id))
	if err != nil {
		return nil, mapErr(err, "emergency alert")
	}
	return &a, nil
}

func (r *AlertRepo) Update(ctx context.Context, a *domain.EmergencyAlert) error {
	tag, err := r.db.q(ctx).Exec(ctx,
		`UPDATE emergency_alerts SET status=$2, handled_by=$3, resolved_at=$4 WHERE id=$1`,
		a.ID, string(a.Status), a.HandledBy, a.ResolvedAt)
	if err != nil {
		return mapErr(err, "emergency alert")
	}
	return requireAffected(tag, "emergency alert")
}

func (r *AlertRepo) List(ctx context.Context, f domain.AlertFilter, p domain.PageRequest) (domain.Page[domain.EmergencyAlert], error) {
	var w where
	if f.UnitID != "" {
		w.add("unit_id = ?", f.UnitID)
	}
	if f.TriggeredBy != "" {
		w.add("triggered_by = ?", f.TriggeredBy)
	}
	if f.Status != "" {
		w.add("status = ?", string(f.Status))
	}
	if f.ActiveOnly {
		w.addRaw("status IN ('triggered','responding')")
	}
	return listPage(ctx, r.db, `SELECT count(*) FROM emergency_alerts`, `SELECT `+alertCols+` FROM emergency_alerts`,
		"created_at DESC, id", &w, p, func(rows pgx.Rows) (domain.EmergencyAlert, error) { return scanAlert(rows) })
}

func (r *AlertRepo) CountActive(ctx context.Context) (int, error) {
	var n int
	err := r.db.q(ctx).QueryRow(ctx, `SELECT count(*) FROM emergency_alerts WHERE status IN ('triggered','responding')`).Scan(&n)
	return n, err
}

type LostFoundRepo struct{ db *DB }

func NewLostFoundRepo(db *DB) *LostFoundRepo { return &LostFoundRepo{db: db} }

const lostFoundCols = `id, reported_by, type, item_name, category, location_found, photo_url, status, claimed_by, claimed_at, created_at`

func scanLostFound(row pgx.Row) (domain.LostFoundItem, error) {
	var i domain.LostFoundItem
	err := row.Scan(&i.ID, &i.ReportedBy, &i.Type, &i.ItemName, &i.Category, &i.LocationFound, &i.PhotoURL,
		&i.Status, &i.ClaimedBy, &i.ClaimedAt, &i.CreatedAt)
	return i, err
}

func (r *LostFoundRepo) Create(ctx context.Context, i *domain.LostFoundItem) error {
	err := r.db.q(ctx).QueryRow(ctx,
		`INSERT INTO lost_and_found (reported_by, type, item_name, category, location_found, photo_url, status)
		 VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id, created_at`,
		i.ReportedBy, string(i.Type), i.ItemName, string(i.Category), i.LocationFound, i.PhotoURL, string(i.Status)).
		Scan(&i.ID, &i.CreatedAt)
	return mapErr(err, "lost and found item")
}

func (r *LostFoundRepo) GetByID(ctx context.Context, id string) (*domain.LostFoundItem, error) {
	i, err := scanLostFound(r.db.q(ctx).QueryRow(ctx, `SELECT `+lostFoundCols+` FROM lost_and_found WHERE id=$1`, id))
	if err != nil {
		return nil, mapErr(err, "lost and found item")
	}
	return &i, nil
}

func (r *LostFoundRepo) Update(ctx context.Context, i *domain.LostFoundItem) error {
	tag, err := r.db.q(ctx).Exec(ctx,
		`UPDATE lost_and_found SET status=$2, claimed_by=$3, claimed_at=$4 WHERE id=$1`,
		i.ID, string(i.Status), i.ClaimedBy, i.ClaimedAt)
	if err != nil {
		return mapErr(err, "lost and found item")
	}
	return requireAffected(tag, "lost and found item")
}

func (r *LostFoundRepo) List(ctx context.Context, f domain.LostFoundFilter, p domain.PageRequest) (domain.Page[domain.LostFoundItem], error) {
	var w where
	if f.Type != "" {
		w.add("type = ?", string(f.Type))
	}
	if f.Category != "" {
		w.add("category = ?", string(f.Category))
	}
	if f.Status != "" {
		w.add("status = ?", string(f.Status))
	}
	if f.Search != "" {
		w.add("(item_name ILIKE ? OR location_found ILIKE ?)", like(f.Search))
	}
	return listPage(ctx, r.db, `SELECT count(*) FROM lost_and_found`, `SELECT `+lostFoundCols+` FROM lost_and_found`,
		"created_at DESC, id", &w, p, func(rows pgx.Rows) (domain.LostFoundItem, error) { return scanLostFound(rows) })
}

type AnnouncementRepo struct{ db *DB }

func NewAnnouncementRepo(db *DB) *AnnouncementRepo { return &AnnouncementRepo{db: db} }

const announcementCols = `id, author_id, title, content, category, is_published, created_at`

func scanAnnouncement(row pgx.Row) (domain.Announcement, error) {
	var a domain.Announcement
	err := row.Scan(&a.ID, &a.AuthorID, &a.Title, &a.Content, &a.Category, &a.IsPublished, &a.CreatedAt)
	return a, err
}

func (r *AnnouncementRepo) Create(ctx context.Context, a *domain.Announcement) error {
	err := r.db.q(ctx).QueryRow(ctx,
		`INSERT INTO announcements (author_id, title, content, category, is_published) VALUES ($1,$2,$3,$4,$5) RETURNING id, created_at`,
		a.AuthorID, a.Title, a.Content, string(a.Category), a.IsPublished).Scan(&a.ID, &a.CreatedAt)
	return mapErr(err, "announcement")
}

func (r *AnnouncementRepo) GetByID(ctx context.Context, id string) (*domain.Announcement, error) {
	a, err := scanAnnouncement(r.db.q(ctx).QueryRow(ctx, `SELECT `+announcementCols+` FROM announcements WHERE id=$1`, id))
	if err != nil {
		return nil, mapErr(err, "announcement")
	}
	return &a, nil
}

func (r *AnnouncementRepo) Update(ctx context.Context, a *domain.Announcement) error {
	tag, err := r.db.q(ctx).Exec(ctx,
		`UPDATE announcements SET title=$2, content=$3, category=$4, is_published=$5 WHERE id=$1`,
		a.ID, a.Title, a.Content, string(a.Category), a.IsPublished)
	if err != nil {
		return mapErr(err, "announcement")
	}
	return requireAffected(tag, "announcement")
}

func (r *AnnouncementRepo) List(ctx context.Context, f domain.AnnouncementFilter, p domain.PageRequest) (domain.Page[domain.Announcement], error) {
	var w where
	if f.Category != "" {
		w.add("category = ?", string(f.Category))
	}
	if f.PublishedOnly {
		w.addRaw("is_published")
	}
	return listPage(ctx, r.db, `SELECT count(*) FROM announcements`, `SELECT `+announcementCols+` FROM announcements`,
		"created_at DESC, id", &w, p, func(rows pgx.Rows) (domain.Announcement, error) { return scanAnnouncement(rows) })
}
