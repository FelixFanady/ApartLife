package domain

import (
	"context"
	"strings"
	"time"
)

type TowerBlock string

const (
	TowerB1 TowerBlock = "B1"
	TowerB2 TowerBlock = "B2"
	TowerB3 TowerBlock = "B3"
)

func (t TowerBlock) Valid() bool {
	return t == TowerB1 || t == TowerB2 || t == TowerB3
}

type UnitStatus string

const (
	UnitOccupied UnitStatus = "occupied"
	UnitVacant   UnitStatus = "vacant"
)

func (s UnitStatus) Valid() bool {
	return s == UnitOccupied || s == UnitVacant
}

type Unit struct {
	ID         int        `json:"id"`
	UnitNumber string     `json:"unit_number"`
	TowerBlock TowerBlock `json:"tower_block"`
	Floor      int        `json:"floor"`
	Status     UnitStatus `json:"status"`
}

type ResidentType string

const (
	ResidentDepositOnly        ResidentType = "Deposit Only"
	ResidentDepositMonthlyRent ResidentType = "Deposit + Monthly Rent"
)

func (rt ResidentType) Valid() bool {
	return rt == ResidentDepositOnly || rt == ResidentDepositMonthlyRent
}

type Profile struct {
	ID           string        `json:"id"`
	UnitID       *int          `json:"unit_id"`
	FullName     string        `json:"full_name"`
	Email        *string       `json:"email,omitempty"`
	PhoneNumber  string        `json:"phone_number"`
	Role         Role          `json:"role"`
	ResidentType *ResidentType `json:"resident_type"`
}

type AuthCredential struct {
	ProfileID    string
	Identifier   string
	PasswordHash string
	UpdatedAt    time.Time
}

type AccessCard struct {
	ID              string `json:"id"`
	UnitID          int    `json:"unit_id"`
	RFIDUID         string `json:"rfid_uid"`
	HolderName      string `json:"holder_name"`
	AuthorizedFloor int    `json:"authorized_floor"`
}

func MaskRFID(uid string) string {
	uid = strings.TrimSpace(uid)
	if len(uid) <= 4 {
		return "****"
	}
	return strings.Repeat("*", len(uid)-4) + uid[len(uid)-4:]
}

type UnitFilter struct {
	TowerBlock *TowerBlock
	Status     *UnitStatus
	Floor      *int
}

type ProfileFilter struct {
	Role   *Role
	UnitID *int
}

type AccessCardFilter struct {
	UnitID *int
}

type UnitRepository interface {
	List(ctx context.Context, f UnitFilter, p PageRequest) (Page[Unit], error)
	GetByID(ctx context.Context, id int) (Unit, error)
	ExistsByNumberAndTower(ctx context.Context, unitNumber string, tower TowerBlock, excludeID int) (bool, error)
	Create(ctx context.Context, u Unit) (Unit, error)
	Update(ctx context.Context, u Unit) (Unit, error)
	Delete(ctx context.Context, id int) error
}

type ProfileRepository interface {
	List(ctx context.Context, f ProfileFilter, p PageRequest) (Page[Profile], error)
	GetByID(ctx context.Context, id string) (Profile, error)
	Create(ctx context.Context, pr Profile) (Profile, error)
	Update(ctx context.Context, pr Profile) (Profile, error)
	Delete(ctx context.Context, id string) error
	NextID(ctx context.Context, prefix string) (string, error)
}

type AuthRepository interface {
	GetByIdentifier(ctx context.Context, identifier string) (AuthCredential, Profile, error)
	GetByProfileID(ctx context.Context, profileID string) (AuthCredential, error)
	Upsert(ctx context.Context, cred AuthCredential) error
	UpdatePassword(ctx context.Context, profileID, passwordHash string, now time.Time) error
}

type AccessCardRepository interface {
	List(ctx context.Context, f AccessCardFilter, p PageRequest) (Page[AccessCard], error)
	ListByUnit(ctx context.Context, unitID int) ([]AccessCard, error)
	GetByID(ctx context.Context, id string) (AccessCard, error)
	Create(ctx context.Context, c AccessCard) (AccessCard, error)
	Update(ctx context.Context, c AccessCard) (AccessCard, error)
	Delete(ctx context.Context, id string) error
	NextID(ctx context.Context) (string, error)
}
