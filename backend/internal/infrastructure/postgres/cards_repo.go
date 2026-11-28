package postgres

import (
	"context"

	"residence-operations/api/internal/domain"

	"github.com/jackc/pgx/v5"
)

type AccessCardRepo struct{ db *DB }

func NewAccessCardRepo(db *DB) *AccessCardRepo { return &AccessCardRepo{db: db} }

const cardCols = `id, unit_id, rfid_uid, card_label, holder_name, authorized_floor, has_facility_access, status, issued_at, blocked_at, block_reason`

func scanCard(row pgx.Row) (domain.AccessCard, error) {
	var c domain.AccessCard
	err := row.Scan(&c.ID, &c.UnitID, &c.RFIDUID, &c.CardLabel, &c.HolderName, &c.AuthorizedFloor,
		&c.HasFacilityAccess, &c.Status, &c.IssuedAt, &c.BlockedAt, &c.BlockReason)
	return c, err
}

func (r *AccessCardRepo) Create(ctx context.Context, c *domain.AccessCard) error {
	err := r.db.q(ctx).QueryRow(ctx,
		`INSERT INTO access_cards (unit_id, rfid_uid, card_label, holder_name, authorized_floor, has_facility_access, status)
		 VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id, issued_at`,
		c.UnitID, c.RFIDUID, c.CardLabel, c.HolderName, c.AuthorizedFloor, c.HasFacilityAccess, string(c.Status)).
		Scan(&c.ID, &c.IssuedAt)
	return mapErr(err, "access card")
}

func (r *AccessCardRepo) GetByID(ctx context.Context, id string) (*domain.AccessCard, error) {
	c, err := scanCard(r.db.q(ctx).QueryRow(ctx, `SELECT `+cardCols+` FROM access_cards WHERE id=$1`, id))
	if err != nil {
		return nil, mapErr(err, "access card")
	}
	return &c, nil
}

func (r *AccessCardRepo) GetByRFID(ctx context.Context, rfid string) (*domain.AccessCard, error) {
	c, err := scanCard(r.db.q(ctx).QueryRow(ctx, `SELECT `+cardCols+` FROM access_cards WHERE rfid_uid=$1`, rfid))
	if err != nil {
		return nil, mapErr(err, "access card")
	}
	return &c, nil
}

func (r *AccessCardRepo) Update(ctx context.Context, c *domain.AccessCard) error {
	tag, err := r.db.q(ctx).Exec(ctx,
		`UPDATE access_cards SET card_label=$2, holder_name=$3, authorized_floor=$4, has_facility_access=$5,
		 status=$6, blocked_at=$7, block_reason=$8 WHERE id=$1`,
		c.ID, c.CardLabel, c.HolderName, c.AuthorizedFloor, c.HasFacilityAccess, string(c.Status), c.BlockedAt, c.BlockReason)
	if err != nil {
		return mapErr(err, "access card")
	}
	return requireAffected(tag, "access card")
}

func (r *AccessCardRepo) List(ctx context.Context, f domain.AccessCardFilter, p domain.PageRequest) (domain.Page[domain.AccessCard], error) {
	var w where
	if f.Search != "" {
		w.add("(rfid_uid ILIKE ? OR holder_name ILIKE ? OR card_label ILIKE ?)", like(f.Search))
	}
	if f.UnitID != "" {
		w.add("unit_id = ?", f.UnitID)
	}
	if f.Status != "" {
		w.add("status = ?", string(f.Status))
	}
	return listPage(ctx, r.db, `SELECT count(*) FROM access_cards`, `SELECT `+cardCols+` FROM access_cards`,
		"issued_at DESC, id", &w, p, func(rows pgx.Rows) (domain.AccessCard, error) { return scanCard(rows) })
}

type CardRequestRepo struct{ db *DB }

func NewCardRequestRepo(db *DB) *CardRequestRepo { return &CardRequestRepo{db: db} }

const cardReqCols = `id, unit_id, requested_by, request_type, lost_card_id, holder_name, reason, fee_amount::text, status, processed_by, created_at, updated_at`

func scanCardReq(row pgx.Row) (domain.CardRequest, error) {
	var c domain.CardRequest
	err := row.Scan(&c.ID, &c.UnitID, &c.RequestedBy, &c.Type, &c.LostCardID, &c.HolderName, &c.Reason,
		decimalScan{&c.FeeAmount}, &c.Status, &c.ProcessedBy, &c.CreatedAt, &c.UpdatedAt)
	return c, err
}

func (r *CardRequestRepo) Create(ctx context.Context, c *domain.CardRequest) error {
	err := r.db.q(ctx).QueryRow(ctx,
		`INSERT INTO card_requests (unit_id, requested_by, request_type, lost_card_id, holder_name, reason, fee_amount, status)
		 VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id, created_at, updated_at`,
		c.UnitID, c.RequestedBy, string(c.Type), c.LostCardID, c.HolderName, c.Reason, c.FeeAmount.String(), string(c.Status)).
		Scan(&c.ID, &c.CreatedAt, &c.UpdatedAt)
	return mapErr(err, "card request")
}

func (r *CardRequestRepo) GetByID(ctx context.Context, id string) (*domain.CardRequest, error) {
	c, err := scanCardReq(r.db.q(ctx).QueryRow(ctx, `SELECT `+cardReqCols+` FROM card_requests WHERE id=$1`, id))
	if err != nil {
		return nil, mapErr(err, "card request")
	}
	return &c, nil
}

func (r *CardRequestRepo) Update(ctx context.Context, c *domain.CardRequest) error {
	err := r.db.q(ctx).QueryRow(ctx,
		`UPDATE card_requests SET fee_amount=$2, status=$3, processed_by=$4 WHERE id=$1 RETURNING updated_at`,
		c.ID, c.FeeAmount.String(), string(c.Status), c.ProcessedBy).Scan(&c.UpdatedAt)
	return mapErr(err, "card request")
}

func (r *CardRequestRepo) List(ctx context.Context, f domain.CardRequestFilter, p domain.PageRequest) (domain.Page[domain.CardRequest], error) {
	var w where
	if f.UnitID != "" {
		w.add("unit_id = ?", f.UnitID)
	}
	if f.Status != "" {
		w.add("status = ?", string(f.Status))
	}
	return listPage(ctx, r.db, `SELECT count(*) FROM card_requests`, `SELECT `+cardReqCols+` FROM card_requests`,
		"created_at DESC, id", &w, p, func(rows pgx.Rows) (domain.CardRequest, error) { return scanCardReq(rows) })
}
