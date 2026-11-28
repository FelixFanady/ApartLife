package domain

import (
	"context"
	"time"
)

type UnitStatus string

const (
	UnitVacant          UnitStatus = "vacant"
	UnitOccupied        UnitStatus = "occupied"
	UnitUnderRenovation UnitStatus = "under_renovation"
)

func (s UnitStatus) Valid() bool {
	return s == UnitVacant || s == UnitOccupied || s == UnitUnderRenovation
}

type Unit struct {
	ID         string     `json:"id"`
	UnitNumber string     `json:"unit_number"`
	TowerBlock string     `json:"tower_block"`
	Floor      int        `json:"floor"`
	Status     UnitStatus `json:"status"`
	CreatedAt  time.Time  `json:"created_at"`
}

type UnitFilter struct {
	Search     string
	TowerBlock string
	Status     UnitStatus
}

type UnitStats struct {
	Total           int
	Vacant          int
	Occupied        int
	UnderRenovation int
}

type UnitRepository interface {
	Create(ctx context.Context, u *Unit) error
	GetByID(ctx context.Context, id string) (*Unit, error)
	Update(ctx context.Context, u *Unit) error
	List(ctx context.Context, f UnitFilter, p PageRequest) (Page[Unit], error)
	Stats(ctx context.Context) (UnitStats, error)
}

type ResidentType string

const (
	ResidentOwner  ResidentType = "owner"
	ResidentTenant ResidentType = "tenant"
)

func (t ResidentType) Valid() bool { return t == ResidentOwner || t == ResidentTenant }

type Account struct {
	ID           string
	Email        string
	PasswordHash string
	IsActive     bool
	CreatedAt    time.Time
}

type Profile struct {
	ID           string        `json:"id"`
	UnitID       *string       `json:"unit_id"`
	FullName     string        `json:"full_name"`
	PhoneNumber  string        `json:"phone_number"`
	Role         Role          `json:"role"`
	ResidentType *ResidentType `json:"resident_type"`
	CreatedAt    time.Time     `json:"created_at"`
}

type User struct {
	Profile
	Email      string  `json:"email"`
	IsActive   bool    `json:"is_active"`
	UnitNumber *string `json:"unit_number"`
}

type UserFilter struct {
	Search string
	Role   Role
	UnitID string
}

type UserRepository interface {
	CreateWithProfile(ctx context.Context, a *Account, p *Profile) error
	GetUser(ctx context.Context, id string) (*User, error)
	GetAccountByEmail(ctx context.Context, email string) (*Account, error)
	UpdateProfile(ctx context.Context, p *Profile) error
	SetActive(ctx context.Context, id string, active bool) error
	UpdatePasswordHash(ctx context.Context, id, hash string) error
	List(ctx context.Context, f UserFilter, p PageRequest) (Page[User], error)
	CountByRole(ctx context.Context, role Role) (int, error)
}

type CardStatus string

const (
	CardActive      CardStatus = "active"
	CardBlocked     CardStatus = "blocked"
	CardLost        CardStatus = "lost"
	CardDeactivated CardStatus = "deactivated"
)

func (s CardStatus) Valid() bool {
	switch s {
	case CardActive, CardBlocked, CardLost, CardDeactivated:
		return true
	}
	return false
}

type AccessCard struct {
	ID                string     `json:"id"`
	UnitID            string     `json:"unit_id"`
	RFIDUID           string     `json:"rfid_uid"`
	CardLabel         string     `json:"card_label"`
	HolderName        string     `json:"holder_name"`
	AuthorizedFloor   int        `json:"authorized_floor"`
	HasFacilityAccess bool       `json:"has_facility_access"`
	Status            CardStatus `json:"status"`
	IssuedAt          time.Time  `json:"issued_at"`
	BlockedAt         *time.Time `json:"blocked_at"`
	BlockReason       *string    `json:"block_reason"`
}

func MaskRFID(uid string) string {
	if len(uid) <= 4 {
		return "****"
	}
	return "****" + uid[len(uid)-4:]
}

type AccessCardFilter struct {
	Search string
	UnitID string
	Status CardStatus
}

type AccessCardRepository interface {
	Create(ctx context.Context, c *AccessCard) error
	GetByID(ctx context.Context, id string) (*AccessCard, error)
	GetByRFID(ctx context.Context, rfid string) (*AccessCard, error)
	Update(ctx context.Context, c *AccessCard) error
	List(ctx context.Context, f AccessCardFilter, p PageRequest) (Page[AccessCard], error)
}

type CardRequestType string

const (
	CardNewAdditional      CardRequestType = "new_additional"
	CardLostReplacement    CardRequestType = "lost_replacement"
	CardDamagedReplacement CardRequestType = "damaged_replacement"
)

func (t CardRequestType) Valid() bool {
	return t == CardNewAdditional || t == CardLostReplacement || t == CardDamagedReplacement
}

func (t CardRequestType) IsReplacement() bool { return t != CardNewAdditional }

type CardRequestStatus string

const (
	CardRequestPending        CardRequestStatus = "pending"
	CardRequestApproved       CardRequestStatus = "approved"
	CardRequestReadyForPickup CardRequestStatus = "ready_for_pickup"
	CardRequestCompleted      CardRequestStatus = "completed"
	CardRequestRejected       CardRequestStatus = "rejected"
)

func (s CardRequestStatus) Valid() bool {
	switch s {
	case CardRequestPending, CardRequestApproved, CardRequestReadyForPickup, CardRequestCompleted, CardRequestRejected:
		return true
	}
	return false
}

func (s CardRequestStatus) CanTransitionTo(next CardRequestStatus) bool {
	switch s {
	case CardRequestPending:
		return next == CardRequestApproved || next == CardRequestRejected
	case CardRequestApproved:
		return next == CardRequestReadyForPickup
	case CardRequestReadyForPickup:
		return next == CardRequestCompleted
	}
	return false
}

type CardRequest struct {
	ID          string            `json:"id"`
	UnitID      string            `json:"unit_id"`
	RequestedBy string            `json:"requested_by"`
	Type        CardRequestType   `json:"request_type"`
	LostCardID  *string           `json:"lost_card_id"`
	HolderName  string            `json:"holder_name"`
	Reason      *string           `json:"reason"`
	FeeAmount   Decimal           `json:"fee_amount"`
	Status      CardRequestStatus `json:"status"`
	ProcessedBy *string           `json:"processed_by"`
	CreatedAt   time.Time         `json:"created_at"`
	UpdatedAt   time.Time         `json:"updated_at"`
}

type CardRequestFilter struct {
	UnitID string
	Status CardRequestStatus
}

type CardRequestRepository interface {
	Create(ctx context.Context, r *CardRequest) error
	GetByID(ctx context.Context, id string) (*CardRequest, error)
	Update(ctx context.Context, r *CardRequest) error
	List(ctx context.Context, f CardRequestFilter, p PageRequest) (Page[CardRequest], error)
}
