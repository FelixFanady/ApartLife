package postgres

import (
	"context"

	"residence-operations/api/internal/domain"

	"github.com/jackc/pgx/v5"
)

type UnitRepo struct{ db *DB }

func NewUnitRepo(db *DB) *UnitRepo { return &UnitRepo{db: db} }

const unitCols = `id, unit_number, tower_block, floor, status, created_at`

func scanUnit(row pgx.Row) (domain.Unit, error) {
	var u domain.Unit
	err := row.Scan(&u.ID, &u.UnitNumber, &u.TowerBlock, &u.Floor, &u.Status, &u.CreatedAt)
	return u, err
}

func (r *UnitRepo) Create(ctx context.Context, u *domain.Unit) error {
	err := r.db.q(ctx).QueryRow(ctx,
		`INSERT INTO units (unit_number, tower_block, floor, status) VALUES ($1,$2,$3,$4) RETURNING id, created_at`,
		u.UnitNumber, u.TowerBlock, u.Floor, string(u.Status)).Scan(&u.ID, &u.CreatedAt)
	return mapErr(err, "unit")
}

func (r *UnitRepo) GetByID(ctx context.Context, id string) (*domain.Unit, error) {
	u, err := scanUnit(r.db.q(ctx).QueryRow(ctx, `SELECT `+unitCols+` FROM units WHERE id = $1`, id))
	if err != nil {
		return nil, mapErr(err, "unit")
	}
	return &u, nil
}

func (r *UnitRepo) Update(ctx context.Context, u *domain.Unit) error {
	tag, err := r.db.q(ctx).Exec(ctx,
		`UPDATE units SET unit_number=$2, tower_block=$3, floor=$4, status=$5 WHERE id=$1`,
		u.ID, u.UnitNumber, u.TowerBlock, u.Floor, string(u.Status))
	if err != nil {
		return mapErr(err, "unit")
	}
	return requireAffected(tag, "unit")
}

func (r *UnitRepo) List(ctx context.Context, f domain.UnitFilter, p domain.PageRequest) (domain.Page[domain.Unit], error) {
	var w where
	if f.Search != "" {
		w.add("(unit_number ILIKE ? OR tower_block ILIKE ?)", like(f.Search))
	}
	if f.TowerBlock != "" {
		w.add("tower_block = ?", f.TowerBlock)
	}
	if f.Status != "" {
		w.add("status = ?", string(f.Status))
	}
	return listPage(ctx, r.db, `SELECT count(*) FROM units`,
		`SELECT `+unitCols+` FROM units`, "tower_block, floor, unit_number", &w, p, func(rows pgx.Rows) (domain.Unit, error) { return scanUnit(rows) })
}

func (r *UnitRepo) Stats(ctx context.Context) (domain.UnitStats, error) {
	var s domain.UnitStats
	err := r.db.q(ctx).QueryRow(ctx, `SELECT count(*),
		count(*) FILTER (WHERE status='vacant'),
		count(*) FILTER (WHERE status='occupied'),
		count(*) FILTER (WHERE status='under_renovation') FROM units`).
		Scan(&s.Total, &s.Vacant, &s.Occupied, &s.UnderRenovation)
	return s, err
}

type UserRepo struct{ db *DB }

func NewUserRepo(db *DB) *UserRepo { return &UserRepo{db: db} }

const userSelect = `SELECT p.id, p.unit_id, p.full_name, p.phone_number, p.role, p.resident_type, p.created_at,
	a.email, a.is_active, u.unit_number
	FROM profiles p JOIN auth_users a ON a.id = p.id LEFT JOIN units u ON u.id = p.unit_id`

func scanUser(row pgx.Row) (domain.User, error) {
	var u domain.User
	err := row.Scan(&u.ID, &u.UnitID, &u.FullName, &u.PhoneNumber, &u.Role, &u.ResidentType, &u.CreatedAt,
		&u.Email, &u.IsActive, &u.UnitNumber)
	return u, err
}

func (r *UserRepo) CreateWithProfile(ctx context.Context, a *domain.Account, p *domain.Profile) error {
	return r.db.WithinTx(ctx, func(ctx context.Context) error {
		q := r.db.q(ctx)
		if err := q.QueryRow(ctx,
			`INSERT INTO auth_users (email, password_hash, is_active) VALUES ($1,$2,$3) RETURNING id, created_at`,
			a.Email, a.PasswordHash, a.IsActive).Scan(&a.ID, &a.CreatedAt); err != nil {
			return mapErr(err, "user email")
		}
		p.ID = a.ID
		err := q.QueryRow(ctx,
			`INSERT INTO profiles (id, unit_id, full_name, phone_number, role, resident_type)
			 VALUES ($1,$2,$3,$4,$5,$6) RETURNING created_at`,
			p.ID, p.UnitID, p.FullName, p.PhoneNumber, string(p.Role), p.ResidentType).Scan(&p.CreatedAt)
		return mapErr(err, "profile")
	})
}

func (r *UserRepo) GetUser(ctx context.Context, id string) (*domain.User, error) {
	u, err := scanUser(r.db.q(ctx).QueryRow(ctx, userSelect+` WHERE p.id = $1`, id))
	if err != nil {
		return nil, mapErr(err, "user")
	}
	return &u, nil
}

func (r *UserRepo) GetAccountByEmail(ctx context.Context, email string) (*domain.Account, error) {
	var a domain.Account
	err := r.db.q(ctx).QueryRow(ctx,
		`SELECT id, email, password_hash, is_active, created_at FROM auth_users WHERE LOWER(email) = LOWER($1)`, email).
		Scan(&a.ID, &a.Email, &a.PasswordHash, &a.IsActive, &a.CreatedAt)
	if err != nil {
		return nil, mapErr(err, "account")
	}
	return &a, nil
}

func (r *UserRepo) UpdateProfile(ctx context.Context, p *domain.Profile) error {
	tag, err := r.db.q(ctx).Exec(ctx,
		`UPDATE profiles SET unit_id=$2, full_name=$3, phone_number=$4, role=$5, resident_type=$6 WHERE id=$1`,
		p.ID, p.UnitID, p.FullName, p.PhoneNumber, string(p.Role), p.ResidentType)
	if err != nil {
		return mapErr(err, "profile")
	}
	return requireAffected(tag, "user")
}

func (r *UserRepo) SetActive(ctx context.Context, id string, active bool) error {
	tag, err := r.db.q(ctx).Exec(ctx, `UPDATE auth_users SET is_active=$2 WHERE id=$1`, id, active)
	if err != nil {
		return mapErr(err, "account")
	}
	return requireAffected(tag, "user")
}

func (r *UserRepo) UpdatePasswordHash(ctx context.Context, id, hash string) error {
	tag, err := r.db.q(ctx).Exec(ctx, `UPDATE auth_users SET password_hash=$2 WHERE id=$1`, id, hash)
	if err != nil {
		return mapErr(err, "account")
	}
	return requireAffected(tag, "user")
}

func (r *UserRepo) List(ctx context.Context, f domain.UserFilter, p domain.PageRequest) (domain.Page[domain.User], error) {
	var w where
	if f.Search != "" {
		w.add("(p.full_name ILIKE ? OR a.email ILIKE ? OR p.phone_number ILIKE ?)", like(f.Search))
	}
	if f.Role != "" {
		w.add("p.role = ?", string(f.Role))
	}
	if f.UnitID != "" {
		w.add("p.unit_id = ?", f.UnitID)
	}
	return listPage(ctx, r.db,
		`SELECT count(*) FROM profiles p JOIN auth_users a ON a.id = p.id`,
		userSelect, "p.created_at DESC, p.id", &w, p, func(rows pgx.Rows) (domain.User, error) { return scanUser(rows) })
}

func (r *UserRepo) CountByRole(ctx context.Context, role domain.Role) (int, error) {
	var n int
	err := r.db.q(ctx).QueryRow(ctx, `SELECT count(*) FROM profiles WHERE role = $1`, string(role)).Scan(&n)
	return n, err
}
