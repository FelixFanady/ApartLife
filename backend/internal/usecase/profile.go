package usecase

import (
	"context"
	"strings"

	"residence-operations/api/internal/domain"
)

type ProfileService struct {
	tx       domain.Transactor
	clock    domain.Clock
	units    domain.UnitRepository
	profiles domain.ProfileRepository
	cards    domain.AccessCardRepository
	auth     domain.AuthRepository
	invoices domain.InvoiceRepository
	hasher   PasswordHasher
}

func NewProfileService(
	tx domain.Transactor,
	clock domain.Clock,
	units domain.UnitRepository,
	profiles domain.ProfileRepository,
	cards domain.AccessCardRepository,
	auth domain.AuthRepository,
	invoices domain.InvoiceRepository,
	hasher PasswordHasher,
) *ProfileService {
	return &ProfileService{
		tx: tx, clock: clock, units: units, profiles: profiles,
		cards: cards, auth: auth, invoices: invoices, hasher: hasher,
	}
}

func (s *ProfileService) ListUnits(ctx context.Context, f domain.UnitFilter, p domain.PageRequest) (domain.Page[domain.Unit], error) {
	return s.units.List(ctx, f, p)
}

func (s *ProfileService) GetUnit(ctx context.Context, principal domain.Principal, id int) (domain.Unit, error) {
	if err := ensureUnitAccess(principal, id); err != nil {
		return domain.Unit{}, err
	}
	return s.units.GetByID(ctx, id)
}

type UnitInput struct {
	UnitNumber string            `json:"unit_number"`
	TowerBlock domain.TowerBlock `json:"tower_block"`
	Floor      int               `json:"floor"`
	Status     domain.UnitStatus `json:"status"`
}

func (s *ProfileService) CreateUnit(ctx context.Context, in UnitInput) (domain.Unit, error) {
	num, err := requireText("unit_number", in.UnitNumber, 20)
	if err != nil {
		return domain.Unit{}, err
	}
	if !in.TowerBlock.Valid() {
		return domain.Unit{}, domain.Invalid("tower_block must be B1, B2, or B3")
	}
	if !in.Status.Valid() {
		return domain.Unit{}, domain.Invalid("status must be occupied or vacant")
	}
	dup, err := s.units.ExistsByNumberAndTower(ctx, num, in.TowerBlock, 0)
	if err != nil {
		return domain.Unit{}, err
	}
	if dup {
		return domain.Unit{}, domain.Conflict("unit %s di Tower %s sudah terdaftar", num, in.TowerBlock)
	}
	return s.units.Create(ctx, domain.Unit{
		UnitNumber: num,
		TowerBlock: in.TowerBlock,
		Floor:      in.Floor,
		Status:     in.Status,
	})
}

func (s *ProfileService) UpdateUnit(ctx context.Context, id int, in UnitInput) (domain.Unit, error) {
	existing, err := s.units.GetByID(ctx, id)
	if err != nil {
		return domain.Unit{}, err
	}
	if strings.TrimSpace(in.UnitNumber) != "" {
		num, err := requireText("unit_number", in.UnitNumber, 20)
		if err != nil {
			return domain.Unit{}, err
		}
		existing.UnitNumber = num
	}
	if in.TowerBlock != "" {
		if !in.TowerBlock.Valid() {
			return domain.Unit{}, domain.Invalid("tower_block must be B1, B2, or B3")
		}
		existing.TowerBlock = in.TowerBlock
	}
	if in.Floor != 0 {
		existing.Floor = in.Floor
	}
	if in.Status != "" {
		if !in.Status.Valid() {
			return domain.Unit{}, domain.Invalid("status must be occupied or vacant")
		}
		existing.Status = in.Status
	}
	dup, err := s.units.ExistsByNumberAndTower(ctx, existing.UnitNumber, existing.TowerBlock, existing.ID)
	if err != nil {
		return domain.Unit{}, err
	}
	if dup {
		return domain.Unit{}, domain.Conflict("unit %s di Tower %s sudah terdaftar", existing.UnitNumber, existing.TowerBlock)
	}
	return s.units.Update(ctx, existing)
}

func (s *ProfileService) DeleteUnit(ctx context.Context, id int) error {
	u, err := s.units.GetByID(ctx, id)
	if err != nil {
		return err
	}
	isOccupied := u.Status == domain.UnitOccupied
	if !isOccupied {
		residents, err := s.profiles.List(ctx, domain.ProfileFilter{UnitID: &id}, domain.PageRequest{Limit: 1})
		if err != nil {
			return err
		}
		isOccupied = residents.Total > 0
	}
	hasActiveInv, err := s.invoices.HasActiveByUnit(ctx, id)
	if err != nil {
		return err
	}
	switch {
	case isOccupied && hasActiveInv:
		return domain.Conflict("unit %s tidak dapat dihapus karena masih dihuni dan masih memiliki tagihan aktif", u.UnitNumber)
	case isOccupied:
		return domain.Conflict("unit %s tidak dapat dihapus karena masih dihuni", u.UnitNumber)
	case hasActiveInv:
		return domain.Conflict("unit %s tidak dapat dihapus karena masih memiliki tagihan aktif", u.UnitNumber)
	}
	return s.units.Delete(ctx, id)
}

func (s *ProfileService) ListProfiles(ctx context.Context, f domain.ProfileFilter, p domain.PageRequest) (domain.Page[domain.Profile], error) {
	return s.profiles.List(ctx, f, p)
}

func (s *ProfileService) GetProfile(ctx context.Context, id string) (domain.Profile, error) {
	return s.profiles.GetByID(ctx, id)
}

type CreateProfileInput struct {
	UnitID       *int                 `json:"unit_id"`
	FullName     string               `json:"full_name"`
	Email        *string              `json:"email"`
	PhoneNumber  string               `json:"phone_number"`
	Role         domain.Role          `json:"role"`
	ResidentType *domain.ResidentType `json:"resident_type"`
	Password     string               `json:"password"`
}

func (s *ProfileService) CreateProfile(ctx context.Context, in CreateProfileInput) (domain.Profile, error) {
	name, err := requireText("full_name", in.FullName, 120)
	if err != nil {
		return domain.Profile{}, err
	}
	phone, err := requireText("phone_number", in.PhoneNumber, 30)
	if err != nil {
		return domain.Profile{}, err
	}
	email, err := optionalText("email", in.Email, 120)
	if err != nil {
		return domain.Profile{}, err
	}
	if !in.Role.Valid() {
		return domain.Profile{}, domain.Invalid("role must be admin, resident, or technician")
	}
	if in.Role == domain.RoleResident {
		if in.ResidentType == nil || !in.ResidentType.Valid() {
			return domain.Profile{}, domain.Invalid("resident_type is required for resident role")
		}
	} else {
		in.UnitID = nil
		in.ResidentType = nil
	}
	pw := strings.TrimSpace(in.Password)
	if pw != "" && len(pw) < 8 {
		return domain.Profile{}, domain.Invalid("password must be at least 8 characters")
	}
	if email != nil && pw == "" {
		return domain.Profile{}, domain.Invalid("password is required when email is provided")
	}

	prefix := "STF"
	if in.Role == domain.RoleResident {
		prefix = "RES"
	}

	var out domain.Profile
	err = s.tx.WithinTx(ctx, func(ctx context.Context) error {
		id, err := s.profiles.NextID(ctx, prefix)
		if err != nil {
			return err
		}
		pr, err := s.profiles.Create(ctx, domain.Profile{
			ID:           id,
			UnitID:       in.UnitID,
			FullName:     name,
			PhoneNumber:  phone,
			Role:         in.Role,
			ResidentType: in.ResidentType,
		})
		if err != nil {
			return err
		}
		if pw != "" {
			hash, err := s.hasher.Hash(pw)
			if err != nil {
				return err
			}
			identifier := id
			if email != nil {
				identifier = *email
			}
			if err := s.auth.Upsert(ctx, domain.AuthCredential{
				ProfileID:    id,
				Identifier:   identifier,
				PasswordHash: hash,
				UpdatedAt:    s.clock.Now(),
			}); err != nil {
				return err
			}
			pr.Email = &identifier
		}
		out = pr
		return nil
	})
	return out, err
}

type UpdateProfileInput struct {
	UnitID       *int                 `json:"unit_id"`
	FullName     *string              `json:"full_name"`
	PhoneNumber  *string              `json:"phone_number"`
	Role         *domain.Role         `json:"role"`
	ResidentType *domain.ResidentType `json:"resident_type"`
}

func (s *ProfileService) UpdateProfile(ctx context.Context, id string, in UpdateProfileInput) (domain.Profile, error) {
	existing, err := s.profiles.GetByID(ctx, id)
	if err != nil {
		return domain.Profile{}, err
	}
	if in.FullName != nil {
		v, err := requireText("full_name", *in.FullName, 120)
		if err != nil {
			return domain.Profile{}, err
		}
		existing.FullName = v
	}
	if in.PhoneNumber != nil {
		v, err := requireText("phone_number", *in.PhoneNumber, 30)
		if err != nil {
			return domain.Profile{}, err
		}
		existing.PhoneNumber = v
	}
	if in.Role != nil {
		if !in.Role.Valid() {
			return domain.Profile{}, domain.Invalid("invalid role")
		}
		existing.Role = *in.Role
	}
	if in.UnitID != nil {
		existing.UnitID = in.UnitID
	}
	if in.ResidentType != nil {
		if !in.ResidentType.Valid() {
			return domain.Profile{}, domain.Invalid("invalid resident_type")
		}
		existing.ResidentType = in.ResidentType
	}
	if existing.Role == domain.RoleResident {
		if existing.ResidentType == nil || !existing.ResidentType.Valid() {
			return domain.Profile{}, domain.Invalid("resident_type is required for resident role")
		}
	} else {
		existing.UnitID = nil
		existing.ResidentType = nil
	}
	return s.profiles.Update(ctx, existing)
}

func (s *ProfileService) DeleteProfile(ctx context.Context, principal domain.Principal, id string) error {
	if principal.ProfileID == id {
		return domain.Invalid("cannot delete your own account")
	}
	return s.profiles.Delete(ctx, id)
}

func (s *ProfileService) ListAccessCards(ctx context.Context, principal domain.Principal, f domain.AccessCardFilter, p domain.PageRequest) (domain.Page[domain.AccessCard], error) {
	uid, err := scopeUnitFilter(principal, f.UnitID)
	if err != nil {
		return domain.Page[domain.AccessCard]{}, err
	}
	f.UnitID = uid
	page, err := s.cards.List(ctx, f, p)
	if err != nil {
		return page, err
	}
	if principal.Role != domain.RoleAdmin {
		for i := range page.Items {
			page.Items[i].RFIDUID = domain.MaskRFID(page.Items[i].RFIDUID)
		}
	}
	return page, nil
}

type CreateAccessCardInput struct {
	UnitID          int    `json:"unit_id"`
	RFIDUID         string `json:"rfid_uid"`
	HolderName      string `json:"holder_name"`
	AuthorizedFloor int    `json:"authorized_floor"`
}

func (s *ProfileService) CreateAccessCard(ctx context.Context, in CreateAccessCardInput) (domain.AccessCard, error) {
	rfid, err := requireText("rfid_uid", in.RFIDUID, 32)
	if err != nil {
		return domain.AccessCard{}, err
	}
	holder, err := requireText("holder_name", in.HolderName, 120)
	if err != nil {
		return domain.AccessCard{}, err
	}
	var out domain.AccessCard
	err = s.tx.WithinTx(ctx, func(ctx context.Context) error {
		id, err := s.cards.NextID(ctx)
		if err != nil {
			return err
		}
		c, err := s.cards.Create(ctx, domain.AccessCard{
			ID:              id,
			UnitID:          in.UnitID,
			RFIDUID:         rfid,
			HolderName:      holder,
			AuthorizedFloor: in.AuthorizedFloor,
		})
		if err != nil {
			return err
		}
		out = c
		return nil
	})
	return out, err
}

type UpdateAccessCardInput struct {
	UnitID          *int    `json:"unit_id"`
	HolderName      *string `json:"holder_name"`
	AuthorizedFloor *int    `json:"authorized_floor"`
}

func (s *ProfileService) UpdateAccessCard(ctx context.Context, id string, in UpdateAccessCardInput) (domain.AccessCard, error) {
	card, err := s.cards.GetByID(ctx, id)
	if err != nil {
		return domain.AccessCard{}, err
	}
	if in.UnitID != nil {
		card.UnitID = *in.UnitID
	}
	if in.HolderName != nil {
		v, err := requireText("holder_name", *in.HolderName, 120)
		if err != nil {
			return domain.AccessCard{}, err
		}
		card.HolderName = v
	}
	if in.AuthorizedFloor != nil {
		card.AuthorizedFloor = *in.AuthorizedFloor
	}
	return s.cards.Update(ctx, card)
}

func (s *ProfileService) DeleteAccessCard(ctx context.Context, id string) error {
	return s.cards.Delete(ctx, id)
}
