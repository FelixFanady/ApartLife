package postgres

import (
	"context"
	"fmt"
	"strings"
	"time"

	"residence-operations/api/internal/domain"

	"github.com/jackc/pgx/v5"
)

type UnitRepo struct{ db *DB }

func NewUnitRepo(db *DB) *UnitRepo { return &UnitRepo{db: db} }

func scanUnit(r pgx.Row) (domain.Unit, error) {
	var u domain.Unit
	err := r.Scan(&u.ID, &u.UnitNumber, &u.TowerBlock, &u.Floor, &u.Status)
	return u, err
}

func (r *UnitRepo) List(ctx context.Context, f domain.UnitFilter, p domain.PageRequest) (domain.Page[domain.Unit], error) {
	w := &where{}
	if f.TowerBlock != nil {
		w.add("tower_block = ?", string(*f.TowerBlock))
	}
	if f.Status != nil {
		w.add("status = ?", string(*f.Status))
	}
	if f.Floor != nil {
		w.add("floor = ?", *f.Floor)
	}
	return listPage(ctx, r.db,
		`SELECT COUNT(*) FROM units`,
		`SELECT id, unit_number, tower_block, floor, status FROM units`,
		`id ASC`, w, p, func(rows pgx.Rows) (domain.Unit, error) { return scanUnit(rows) })
}

func (r *UnitRepo) GetByID(ctx context.Context, id int) (domain.Unit, error) {
	u, err := scanUnit(r.db.q(ctx).QueryRow(ctx,
		`SELECT id, unit_number, tower_block, floor, status FROM units WHERE id = $1`, id))
	return u, mapErr(err, "unit")
}

func (r *UnitRepo) ExistsByNumberAndTower(ctx context.Context, unitNumber string, tower domain.TowerBlock, excludeID int) (bool, error) {
	var exists bool
	err := r.db.q(ctx).QueryRow(ctx,
		`SELECT EXISTS(
			SELECT 1 FROM units
			WHERE LOWER(unit_number) = LOWER($1) AND tower_block = $2 AND id <> $3
		)`, unitNumber, string(tower), excludeID).Scan(&exists)
	return exists, err
}

func (r *UnitRepo) Create(ctx context.Context, u domain.Unit) (domain.Unit, error) {
	out, err := scanUnit(r.db.q(ctx).QueryRow(ctx,
		`INSERT INTO units (unit_number, tower_block, floor, status)
		 VALUES ($1, $2, $3, $4)
		 RETURNING id, unit_number, tower_block, floor, status`,
		u.UnitNumber, string(u.TowerBlock), u.Floor, string(u.Status)))
	return out, mapErr(err, "unit")
}

func (r *UnitRepo) Update(ctx context.Context, u domain.Unit) (domain.Unit, error) {
	out, err := scanUnit(r.db.q(ctx).QueryRow(ctx,
		`UPDATE units SET unit_number = $2, tower_block = $3, floor = $4, status = $5
		 WHERE id = $1
		 RETURNING id, unit_number, tower_block, floor, status`,
		u.ID, u.UnitNumber, string(u.TowerBlock), u.Floor, string(u.Status)))
	return out, mapErr(err, "unit")
}

func (r *UnitRepo) Delete(ctx context.Context, id int) error {
	tag, err := r.db.q(ctx).Exec(ctx, `DELETE FROM units WHERE id = $1`, id)
	if err != nil {
		return mapErr(err, "unit")
	}
	return requireAffected(tag, "unit")
}

type ProfileRepo struct{ db *DB }

func NewProfileRepo(db *DB) *ProfileRepo { return &ProfileRepo{db: db} }

func scanProfile(r pgx.Row) (domain.Profile, error) {
	var pr domain.Profile
	var rt *string
	err := r.Scan(&pr.ID, &pr.UnitID, &pr.FullName, &pr.Email, &pr.PhoneNumber, &pr.Role, &rt)
	if rt != nil {
		v := domain.ResidentType(*rt)
		pr.ResidentType = &v
	}
	return pr, err
}

func (r *ProfileRepo) List(ctx context.Context, f domain.ProfileFilter, p domain.PageRequest) (domain.Page[domain.Profile], error) {
	w := &where{}
	if f.Role != nil {
		w.add("p.role = ?", string(*f.Role))
	}
	if f.UnitID != nil {
		w.add("p.unit_id = ?", *f.UnitID)
	}
	return listPage(ctx, r.db,
		`SELECT COUNT(*) FROM profiles p`,
		`SELECT p.id, p.unit_id, p.full_name, a.identifier, p.phone_number, p.role, p.resident_type
		 FROM profiles p
		 LEFT JOIN auth_credentials a ON a.profile_id = p.id`,
		`p.id ASC`, w, p, func(rows pgx.Rows) (domain.Profile, error) { return scanProfile(rows) })
}

func (r *ProfileRepo) GetByID(ctx context.Context, id string) (domain.Profile, error) {
	pr, err := scanProfile(r.db.q(ctx).QueryRow(ctx,
		`SELECT p.id, p.unit_id, p.full_name, a.identifier, p.phone_number, p.role, p.resident_type
		 FROM profiles p
		 LEFT JOIN auth_credentials a ON a.profile_id = p.id
		 WHERE p.id = $1`, id))
	return pr, mapErr(err, "profile")
}

func (r *ProfileRepo) Create(ctx context.Context, pr domain.Profile) (domain.Profile, error) {
	var rt *string
	if pr.ResidentType != nil {
		v := string(*pr.ResidentType)
		rt = &v
	}
	out, err := scanProfile(r.db.q(ctx).QueryRow(ctx,
		`INSERT INTO profiles (id, unit_id, full_name, phone_number, role, resident_type)
		 VALUES ($1, $2, $3, $4, $5, $6)
		 RETURNING id, unit_id, full_name, NULL::text, phone_number, role, resident_type`,
		pr.ID, pr.UnitID, pr.FullName, pr.PhoneNumber, string(pr.Role), rt))
	return out, mapErr(err, "profile")
}

func (r *ProfileRepo) Update(ctx context.Context, pr domain.Profile) (domain.Profile, error) {
	var rt *string
	if pr.ResidentType != nil {
		v := string(*pr.ResidentType)
		rt = &v
	}
	out, err := scanProfile(r.db.q(ctx).QueryRow(ctx,
		`WITH updated AS (
		   UPDATE profiles SET unit_id = $2, full_name = $3, phone_number = $4, role = $5, resident_type = $6
		   WHERE id = $1
		   RETURNING id, unit_id, full_name, phone_number, role, resident_type
		 )
		 SELECT u.id, u.unit_id, u.full_name, a.identifier, u.phone_number, u.role, u.resident_type
		 FROM updated u
		 LEFT JOIN auth_credentials a ON a.profile_id = u.id`,
		pr.ID, pr.UnitID, pr.FullName, pr.PhoneNumber, string(pr.Role), rt))
	return out, mapErr(err, "profile")
}

func (r *ProfileRepo) Delete(ctx context.Context, id string) error {
	tag, err := r.db.q(ctx).Exec(ctx, `DELETE FROM profiles WHERE id = $1`, id)
	if err != nil {
		return mapErr(err, "profile")
	}
	return requireAffected(tag, "profile")
}

func (r *ProfileRepo) NextID(ctx context.Context, prefix string) (string, error) {
	r.db.lockIDGen(ctx, "profiles:"+prefix)
	var n int
	err := r.db.q(ctx).QueryRow(ctx,
		`SELECT COALESCE(MAX(NULLIF(regexp_replace(id, '[^0-9]', '', 'g'), '')::int), 0) + 1
		 FROM profiles WHERE id LIKE $1`, prefix+"-%").Scan(&n)
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%s-%03d", strings.ToUpper(prefix), n), nil
}

type AuthRepo struct{ db *DB }

func NewAuthRepo(db *DB) *AuthRepo { return &AuthRepo{db: db} }

func (r *AuthRepo) GetByIdentifier(ctx context.Context, identifier string) (domain.AuthCredential, domain.Profile, error) {
	var c domain.AuthCredential
	var pr domain.Profile
	var rt *string
	err := r.db.q(ctx).QueryRow(ctx,
		`SELECT a.profile_id, a.identifier, a.password_hash, a.updated_at,
		        p.id, p.unit_id, p.full_name, p.phone_number, p.role, p.resident_type
		 FROM auth_credentials a
		 JOIN profiles p ON p.id = a.profile_id
		 WHERE LOWER(a.identifier) = LOWER($1)`, identifier).
		Scan(&c.ProfileID, &c.Identifier, &c.PasswordHash, &c.UpdatedAt,
			&pr.ID, &pr.UnitID, &pr.FullName, &pr.PhoneNumber, &pr.Role, &rt)
	pr.Email = &c.Identifier
	if rt != nil {
		v := domain.ResidentType(*rt)
		pr.ResidentType = &v
	}
	return c, pr, mapErr(err, "credentials")
}

func (r *AuthRepo) GetByProfileID(ctx context.Context, profileID string) (domain.AuthCredential, error) {
	var c domain.AuthCredential
	err := r.db.q(ctx).QueryRow(ctx,
		`SELECT profile_id, identifier, password_hash, updated_at
		 FROM auth_credentials WHERE profile_id = $1`, profileID).
		Scan(&c.ProfileID, &c.Identifier, &c.PasswordHash, &c.UpdatedAt)
	return c, mapErr(err, "credentials")
}

func (r *AuthRepo) Upsert(ctx context.Context, cred domain.AuthCredential) error {
	_, err := r.db.q(ctx).Exec(ctx,
		`INSERT INTO auth_credentials (profile_id, identifier, password_hash, updated_at)
		 VALUES ($1, $2, $3, $4)
		 ON CONFLICT (profile_id) DO UPDATE SET
		   identifier = EXCLUDED.identifier,
		   password_hash = EXCLUDED.password_hash,
		   updated_at = EXCLUDED.updated_at`,
		cred.ProfileID, cred.Identifier, cred.PasswordHash, cred.UpdatedAt)
	return mapErr(err, "credentials")
}

func (r *AuthRepo) UpdatePassword(ctx context.Context, profileID, passwordHash string, now time.Time) error {
	tag, err := r.db.q(ctx).Exec(ctx,
		`UPDATE auth_credentials SET password_hash = $2, updated_at = $3 WHERE profile_id = $1`,
		profileID, passwordHash, now)
	if err != nil {
		return mapErr(err, "credentials")
	}
	return requireAffected(tag, "credentials")
}

type AccessCardRepo struct{ db *DB }

func NewAccessCardRepo(db *DB) *AccessCardRepo { return &AccessCardRepo{db: db} }

func scanCard(r pgx.Row) (domain.AccessCard, error) {
	var c domain.AccessCard
	err := r.Scan(&c.ID, &c.UnitID, &c.RFIDUID, &c.HolderName, &c.AuthorizedFloor)
	return c, err
}

func (r *AccessCardRepo) List(ctx context.Context, f domain.AccessCardFilter, p domain.PageRequest) (domain.Page[domain.AccessCard], error) {
	w := &where{}
	if f.UnitID != nil {
		w.add("unit_id = ?", *f.UnitID)
	}
	return listPage(ctx, r.db,
		`SELECT COUNT(*) FROM access_cards`,
		`SELECT id, unit_id, rfid_uid, holder_name, authorized_floor FROM access_cards`,
		`id ASC`, w, p, func(rows pgx.Rows) (domain.AccessCard, error) { return scanCard(rows) })
}

func (r *AccessCardRepo) ListByUnit(ctx context.Context, unitID int) ([]domain.AccessCard, error) {
	rows, err := r.db.q(ctx).Query(ctx,
		`SELECT id, unit_id, rfid_uid, holder_name, authorized_floor
		 FROM access_cards WHERE unit_id = $1 ORDER BY id ASC`, unitID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []domain.AccessCard
	for rows.Next() {
		c, err := scanCard(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, c)
	}
	return out, rows.Err()
}

func (r *AccessCardRepo) GetByID(ctx context.Context, id string) (domain.AccessCard, error) {
	c, err := scanCard(r.db.q(ctx).QueryRow(ctx,
		`SELECT id, unit_id, rfid_uid, holder_name, authorized_floor FROM access_cards WHERE id = $1`, id))
	return c, mapErr(err, "access_card")
}

func (r *AccessCardRepo) Create(ctx context.Context, c domain.AccessCard) (domain.AccessCard, error) {
	out, err := scanCard(r.db.q(ctx).QueryRow(ctx,
		`INSERT INTO access_cards (id, unit_id, rfid_uid, holder_name, authorized_floor)
		 VALUES ($1, $2, $3, $4, $5)
		 RETURNING id, unit_id, rfid_uid, holder_name, authorized_floor`,
		c.ID, c.UnitID, c.RFIDUID, c.HolderName, c.AuthorizedFloor))
	return out, mapErr(err, "access_card")
}

func (r *AccessCardRepo) Update(ctx context.Context, c domain.AccessCard) (domain.AccessCard, error) {
	out, err := scanCard(r.db.q(ctx).QueryRow(ctx,
		`UPDATE access_cards SET unit_id = $2, holder_name = $3, authorized_floor = $4
		 WHERE id = $1
		 RETURNING id, unit_id, rfid_uid, holder_name, authorized_floor`,
		c.ID, c.UnitID, c.HolderName, c.AuthorizedFloor))
	return out, mapErr(err, "access_card")
}

func (r *AccessCardRepo) Delete(ctx context.Context, id string) error {
	tag, err := r.db.q(ctx).Exec(ctx, `DELETE FROM access_cards WHERE id = $1`, id)
	if err != nil {
		return mapErr(err, "access_card")
	}
	return requireAffected(tag, "access_card")
}

func (r *AccessCardRepo) NextID(ctx context.Context) (string, error) {
	r.db.lockIDGen(ctx, "access_cards")
	var n int
	err := r.db.q(ctx).QueryRow(ctx,
		`SELECT COALESCE(MAX(NULLIF(regexp_replace(id, '[^0-9]', '', 'g'), '')::int), 0) + 1 FROM access_cards`).Scan(&n)
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("CRD-%04d", n), nil
}
