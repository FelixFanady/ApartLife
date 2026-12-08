package usecase

import (
	"context"
	"errors"
	"strings"
	"time"

	"residence-operations/api/internal/domain"
)

type PasswordHasher interface {
	Hash(password string) (string, error)
	Compare(hash, password string) bool
}

type TokenIssuer interface {
	Issue(profileID string) (string, time.Time, error)
	Verify(token string) (string, error)
}

type AuthService struct {
	tx       domain.Transactor
	clock    domain.Clock
	profiles domain.ProfileRepository
	auth     domain.AuthRepository
	units    domain.UnitRepository
	cards    domain.AccessCardRepository
	hasher   PasswordHasher
	tokens   TokenIssuer
}

func NewAuthService(
	tx domain.Transactor,
	clock domain.Clock,
	profiles domain.ProfileRepository,
	auth domain.AuthRepository,
	units domain.UnitRepository,
	cards domain.AccessCardRepository,
	hasher PasswordHasher,
	tokens TokenIssuer,
) *AuthService {
	return &AuthService{
		tx: tx, clock: clock, profiles: profiles, auth: auth,
		units: units, cards: cards, hasher: hasher, tokens: tokens,
	}
}

type LoginResult struct {
	AccessToken string         `json:"access_token"`
	ExpiresAt   time.Time      `json:"expires_at"`
	Profile     domain.Profile `json:"profile"`
}

type MeResult struct {
	Profile     domain.Profile      `json:"profile"`
	Unit        *domain.Unit        `json:"unit,omitempty"`
	AccessCards []domain.AccessCard `json:"access_cards,omitempty"`
}

func (s *AuthService) Login(ctx context.Context, identifier, password string) (LoginResult, error) {
	identifier = strings.TrimSpace(identifier)
	if identifier == "" || password == "" {
		return LoginResult{}, domain.Invalid("identifier and password are required")
	}
	cred, profile, err := s.auth.GetByIdentifier(ctx, identifier)
	if err != nil {
		if domain.IsKind(err, domain.KindNotFound) {
			return LoginResult{}, domain.Unauthorized("invalid credentials")
		}
		return LoginResult{}, err
	}
	if !s.hasher.Compare(cred.PasswordHash, password) {
		return LoginResult{}, domain.Unauthorized("invalid credentials")
	}
	tok, exp, err := s.tokens.Issue(profile.ID)
	if err != nil {
		return LoginResult{}, err
	}
	return LoginResult{AccessToken: tok, ExpiresAt: exp, Profile: profile}, nil
}

func (s *AuthService) Authenticate(ctx context.Context, token string) (domain.Principal, error) {
	profileID, err := s.tokens.Verify(token)
	if err != nil {
		return domain.Principal{}, domain.Unauthorized("invalid or expired token")
	}
	profile, err := s.profiles.GetByID(ctx, profileID)
	if err != nil {
		if domain.IsKind(err, domain.KindNotFound) {
			return domain.Principal{}, domain.Unauthorized("account not found")
		}
		return domain.Principal{}, err
	}
	return domain.Principal{
		ProfileID: profile.ID,
		Role:      profile.Role,
		UnitID:    profile.UnitID,
	}, nil
}

func (s *AuthService) Me(ctx context.Context, p domain.Principal) (MeResult, error) {
	profile, err := s.profiles.GetByID(ctx, p.ProfileID)
	if err != nil {
		return MeResult{}, err
	}
	res := MeResult{Profile: profile}
	if profile.UnitID != nil {
		u, err := s.units.GetByID(ctx, *profile.UnitID)
		if err == nil {
			res.Unit = &u
		}
		cards, err := s.cards.ListByUnit(ctx, *profile.UnitID)
		if err == nil {
			if p.Role != domain.RoleAdmin {
				for i := range cards {
					cards[i].RFIDUID = domain.MaskRFID(cards[i].RFIDUID)
				}
			}
			res.AccessCards = cards
		}
	}
	return res, nil
}

func (s *AuthService) UpdateMe(ctx context.Context, p domain.Principal, fullName, phoneNumber *string) (domain.Profile, error) {
	profile, err := s.profiles.GetByID(ctx, p.ProfileID)
	if err != nil {
		return domain.Profile{}, err
	}
	if fullName != nil {
		v, err := requireText("full_name", *fullName, 120)
		if err != nil {
			return domain.Profile{}, err
		}
		profile.FullName = v
	}
	if phoneNumber != nil {
		v, err := requireText("phone_number", *phoneNumber, 30)
		if err != nil {
			return domain.Profile{}, err
		}
		profile.PhoneNumber = v
	}
	return s.profiles.Update(ctx, profile)
}

func (s *AuthService) ChangePassword(ctx context.Context, p domain.Principal, currentPassword, newPassword string) error {
	if len(newPassword) < 8 {
		return domain.Invalid("new_password must be at least 8 characters")
	}
	cred, err := s.auth.GetByProfileID(ctx, p.ProfileID)
	if err != nil {
		return err
	}
	if !s.hasher.Compare(cred.PasswordHash, currentPassword) {
		return domain.Unauthorized("current password is incorrect")
	}
	hash, err := s.hasher.Hash(newPassword)
	if err != nil {
		return err
	}
	return s.auth.UpdatePassword(ctx, p.ProfileID, hash, s.clock.Now())
}

func (s *AuthService) BootstrapAdmin(ctx context.Context, identifier, password string) (bool, error) {
	identifier = strings.TrimSpace(identifier)
	if identifier == "" || password == "" {
		return false, nil
	}
	_, _, err := s.auth.GetByIdentifier(ctx, identifier)
	if err == nil {
		return false, nil
	}
	if !domain.IsKind(err, domain.KindNotFound) && !errors.Is(err, context.Canceled) {
		return false, err
	}
	hash, err := s.hasher.Hash(password)
	if err != nil {
		return false, err
	}
	var created bool
	err = s.tx.WithinTx(ctx, func(ctx context.Context) error {
		id, err := s.profiles.NextID(ctx, "STF")
		if err != nil {
			return err
		}
		pr := domain.Profile{
			ID:          id,
			FullName:    "Admin Pengelola",
			PhoneNumber: "0000000000",
			Role:        domain.RoleAdmin,
		}
		if _, err := s.profiles.Create(ctx, pr); err != nil {
			return err
		}
		if err := s.auth.Upsert(ctx, domain.AuthCredential{
			ProfileID:    id,
			Identifier:   identifier,
			PasswordHash: hash,
			UpdatedAt:    s.clock.Now(),
		}); err != nil {
			return err
		}
		created = true
		return nil
	})
	return created, err
}

func (s *AuthService) BootstrapAccount(
	ctx context.Context,
	identifier, password, fullName, phone string,
	role domain.Role,
	ensureUnit bool,
) (bool, error) {
	identifier = strings.TrimSpace(identifier)
	if identifier == "" || password == "" {
		return false, nil
	}
	_, _, err := s.auth.GetByIdentifier(ctx, identifier)
	if err == nil {
		return false, nil
	}
	if !domain.IsKind(err, domain.KindNotFound) && !errors.Is(err, context.Canceled) {
		return false, err
	}
	hash, err := s.hasher.Hash(password)
	if err != nil {
		return false, err
	}
	var created bool
	err = s.tx.WithinTx(ctx, func(ctx context.Context) error {
		var unitID *int
		if ensureUnit {
			units, err := s.units.List(ctx, domain.UnitFilter{}, domain.PageRequest{Limit: 1, Offset: 0})
			if err != nil {
				return err
			}
			if len(units.Items) > 0 {
				id := units.Items[0].ID
				unitID = &id
			} else {
				u, err := s.units.Create(ctx, domain.Unit{
					UnitNumber: "B1-0802",
					TowerBlock: domain.TowerB1,
					Floor:      8,
					Status:     domain.UnitOccupied,
				})
				if err != nil {
					return err
				}
				unitID = &u.ID
			}
		}

		prefix := "RES"
		if role == domain.RoleAdmin || role == domain.RoleTechnician {
			prefix = "STF"
		}
		id, err := s.profiles.NextID(ctx, prefix)
		if err != nil {
			return err
		}
		var resType *domain.ResidentType
		if role == domain.RoleResident {
			rt := domain.ResidentDepositMonthlyRent
			resType = &rt
		}
		pr := domain.Profile{
			ID:           id,
			UnitID:       unitID,
			FullName:     fullName,
			PhoneNumber:  phone,
			Role:         role,
			ResidentType: resType,
		}
		if _, err := s.profiles.Create(ctx, pr); err != nil {
			return err
		}
		if err := s.auth.Upsert(ctx, domain.AuthCredential{
			ProfileID:    id,
			Identifier:   identifier,
			PasswordHash: hash,
			UpdatedAt:    s.clock.Now(),
		}); err != nil {
			return err
		}
		created = true
		return nil
	})
	return created, err
}
