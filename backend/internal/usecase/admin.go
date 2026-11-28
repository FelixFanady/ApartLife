package usecase

import (
	"context"
	"strings"

	"residence-operations/api/internal/domain"
)

type AdminService struct {
	units  domain.UnitRepository
	users  domain.UserRepository
	hasher PasswordHasher
}

func NewAdminService(units domain.UnitRepository, users domain.UserRepository, hasher PasswordHasher) *AdminService {
	return &AdminService{units: units, users: users, hasher: hasher}
}

type CreateUnitInput struct {
	UnitNumber string            `json:"unit_number"`
	TowerBlock string            `json:"tower_block"`
	Floor      int               `json:"floor"`
	Status     domain.UnitStatus `json:"status"`
}

func validateUnit(u *domain.Unit) error {
	if u.UnitNumber == "" || len(u.UnitNumber) > 20 {
		return domain.Invalid("unit_number is required and must be at most 20 characters")
	}
	if u.TowerBlock == "" || len(u.TowerBlock) > 20 {
		return domain.Invalid("tower_block is required and must be at most 20 characters")
	}
	if !u.Status.Valid() {
		return domain.Invalid("status must be one of vacant, occupied, under_renovation")
	}
	return nil
}

func (s *AdminService) CreateUnit(ctx context.Context, in CreateUnitInput) (*domain.Unit, error) {
	if in.Status == "" {
		in.Status = domain.UnitVacant
	}
	u := &domain.Unit{
		UnitNumber: strings.TrimSpace(in.UnitNumber),
		TowerBlock: strings.TrimSpace(in.TowerBlock),
		Floor:      in.Floor,
		Status:     in.Status,
	}
	if err := validateUnit(u); err != nil {
		return nil, err
	}
	if err := s.units.Create(ctx, u); err != nil {
		return nil, err
	}
	return u, nil
}

func (s *AdminService) GetUnit(ctx context.Context, id string) (*domain.Unit, error) {
	return s.units.GetByID(ctx, id)
}

type UpdateUnitInput struct {
	UnitNumber *string            `json:"unit_number"`
	TowerBlock *string            `json:"tower_block"`
	Floor      *int               `json:"floor"`
	Status     *domain.UnitStatus `json:"status"`
}

func (s *AdminService) UpdateUnit(ctx context.Context, id string, in UpdateUnitInput) (*domain.Unit, error) {
	u, err := s.units.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if in.UnitNumber != nil {
		u.UnitNumber = strings.TrimSpace(*in.UnitNumber)
	}
	if in.TowerBlock != nil {
		u.TowerBlock = strings.TrimSpace(*in.TowerBlock)
	}
	if in.Floor != nil {
		u.Floor = *in.Floor
	}
	if in.Status != nil {
		u.Status = *in.Status
	}
	if err := validateUnit(u); err != nil {
		return nil, err
	}
	if err := s.units.Update(ctx, u); err != nil {
		return nil, err
	}
	return u, nil
}

func (s *AdminService) ListUnits(ctx context.Context, f domain.UnitFilter, p domain.PageRequest) (domain.Page[domain.Unit], error) {
	if f.Status != "" && !f.Status.Valid() {
		return domain.Page[domain.Unit]{}, domain.Invalid("status filter is not valid")
	}
	return s.units.List(ctx, f, p)
}

type CreateUserInput struct {
	Email        string               `json:"email"`
	Password     string               `json:"password"`
	FullName     string               `json:"full_name"`
	PhoneNumber  string               `json:"phone_number"`
	Role         domain.Role          `json:"role"`
	UnitID       *string              `json:"unit_id"`
	ResidentType *domain.ResidentType `json:"resident_type"`
}

type CreatedUser struct {
	User              *domain.User `json:"user"`
	TemporaryPassword string       `json:"temporary_password,omitempty"`
}

func (s *AdminService) validateAssignment(ctx context.Context, role domain.Role, unitID *string, rt *domain.ResidentType) error {
	if !role.Valid() {
		return domain.Invalid("role must be one of admin, resident, laundry_staff, security, technician")
	}
	if rt != nil && !rt.Valid() {
		return domain.Invalid("resident_type must be owner or tenant")
	}
	if role != domain.RoleResident && rt != nil {
		return domain.Invalid("resident_type is only allowed for residents")
	}
	if role == domain.RoleResident && unitID == nil {
		return domain.Invalid("a resident must be assigned to a unit")
	}
	if unitID != nil {
		if _, err := s.units.GetByID(ctx, *unitID); err != nil {
			if domain.IsKind(err, domain.KindNotFound) {
				return domain.Invalid("unit_id does not refer to an existing unit")
			}
			return err
		}
	}
	return nil
}

func (s *AdminService) CreateUser(ctx context.Context, in CreateUserInput) (*CreatedUser, error) {
	email, err := normalizeEmail(in.Email)
	if err != nil {
		return nil, err
	}
	fullName, phone := strings.TrimSpace(in.FullName), strings.TrimSpace(in.PhoneNumber)
	if err := validateProfileText(fullName, phone); err != nil {
		return nil, err
	}
	if in.UnitID != nil && *in.UnitID == "" {
		in.UnitID = nil
	}
	if err := s.validateAssignment(ctx, in.Role, in.UnitID, in.ResidentType); err != nil {
		return nil, err
	}

	password, temporary := in.Password, ""
	if password == "" {
		if password, err = randomPassword(); err != nil {
			return nil, err
		}
		temporary = password
	} else if err := validatePassword(password); err != nil {
		return nil, err
	}
	hash, err := s.hasher.Hash(password)
	if err != nil {
		return nil, err
	}

	acc := &domain.Account{Email: email, PasswordHash: hash, IsActive: true}
	prof := &domain.Profile{
		UnitID: in.UnitID, FullName: fullName, PhoneNumber: phone, Role: in.Role, ResidentType: in.ResidentType,
	}
	if err := s.users.CreateWithProfile(ctx, acc, prof); err != nil {
		return nil, err
	}
	user, err := s.users.GetUser(ctx, acc.ID)
	if err != nil {
		return nil, err
	}
	return &CreatedUser{User: user, TemporaryPassword: temporary}, nil
}

func (s *AdminService) GetUser(ctx context.Context, id string) (*domain.User, error) {
	return s.users.GetUser(ctx, id)
}

type UpdateUserInput struct {
	FullName     *string              `json:"full_name"`
	PhoneNumber  *string              `json:"phone_number"`
	Role         *domain.Role         `json:"role"`
	UnitID       *string              `json:"unit_id"`
	ResidentType *domain.ResidentType `json:"resident_type"`
	IsActive     *bool                `json:"is_active"`
}

func (s *AdminService) UpdateUser(ctx context.Context, actorID, id string, in UpdateUserInput) (*domain.User, error) {
	user, err := s.users.GetUser(ctx, id)
	if err != nil {
		return nil, err
	}
	if id == actorID && ((in.Role != nil && *in.Role != user.Role) || (in.IsActive != nil && !*in.IsActive)) {
		return nil, domain.InvalidState("you cannot change your own role or deactivate your own account")
	}
	if in.FullName != nil {
		user.FullName = strings.TrimSpace(*in.FullName)
	}
	if in.PhoneNumber != nil {
		user.PhoneNumber = strings.TrimSpace(*in.PhoneNumber)
	}
	if in.Role != nil {
		user.Role = *in.Role
	}
	if in.UnitID != nil {
		if *in.UnitID == "" {
			user.UnitID = nil
		} else {
			user.UnitID = in.UnitID
		}
	}
	if in.ResidentType != nil {
		user.ResidentType = in.ResidentType
	}
	if user.Role != domain.RoleResident {
		user.ResidentType = nil
	}
	if err := validateProfileText(user.FullName, user.PhoneNumber); err != nil {
		return nil, err
	}
	if err := s.validateAssignment(ctx, user.Role, user.UnitID, user.ResidentType); err != nil {
		return nil, err
	}
	if err := s.users.UpdateProfile(ctx, &user.Profile); err != nil {
		return nil, err
	}
	if in.IsActive != nil {
		if err := s.users.SetActive(ctx, id, *in.IsActive); err != nil {
			return nil, err
		}
	}
	return s.users.GetUser(ctx, id)
}

func (s *AdminService) ListUsers(ctx context.Context, f domain.UserFilter, p domain.PageRequest) (domain.Page[domain.User], error) {
	if f.Role != "" && !f.Role.Valid() {
		return domain.Page[domain.User]{}, domain.Invalid("role filter is not valid")
	}
	return s.users.List(ctx, f, p)
}
