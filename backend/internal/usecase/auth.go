package usecase

import (
	"context"
	"crypto/rand"
	"encoding/base32"
	"net/mail"
	"strings"
	"time"

	"residence-operations/api/internal/domain"
)

type PasswordHasher interface {
	Hash(password string) (string, error)
	Compare(hash, password string) bool
}

type TokenIssuer interface {
	Issue(userID string) (token string, expiresAt time.Time, err error)
	Verify(token string) (userID string, err error)
}

const minPasswordLength = 8

func validatePassword(p string) error {
	if len(p) < minPasswordLength {
		return domain.Invalid("password must be at least %d characters", minPasswordLength)
	}
	if len(p) > 72 {
		return domain.Invalid("password must be at most 72 characters")
	}
	return nil
}

func normalizeEmail(email string) (string, error) {
	addr, err := mail.ParseAddress(strings.TrimSpace(email))
	if err != nil {
		return "", domain.Invalid("email is not valid")
	}
	return strings.ToLower(addr.Address), nil
}

func randomPassword() (string, error) {
	b := make([]byte, 10)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return base32.StdEncoding.WithPadding(base32.NoPadding).EncodeToString(b), nil
}

type AuthService struct {
	users  domain.UserRepository
	hasher PasswordHasher
	tokens TokenIssuer
}

func NewAuthService(users domain.UserRepository, hasher PasswordHasher, tokens TokenIssuer) *AuthService {
	return &AuthService{users: users, hasher: hasher, tokens: tokens}
}

type LoginResult struct {
	Token     string       `json:"token"`
	ExpiresAt time.Time    `json:"expires_at"`
	User      *domain.User `json:"user"`
}

func (s *AuthService) Login(ctx context.Context, email, password string) (*LoginResult, error) {
	invalid := domain.Unauthorized("invalid email or password")

	acc, err := s.users.GetAccountByEmail(ctx, strings.TrimSpace(email))
	if err != nil {
		if domain.IsKind(err, domain.KindNotFound) {
			return nil, invalid
		}
		return nil, err
	}
	if !s.hasher.Compare(acc.PasswordHash, password) {
		return nil, invalid
	}
	if !acc.IsActive {
		return nil, domain.Forbidden("account is deactivated")
	}
	user, err := s.users.GetUser(ctx, acc.ID)
	if err != nil {
		return nil, err
	}
	token, exp, err := s.tokens.Issue(acc.ID)
	if err != nil {
		return nil, err
	}
	return &LoginResult{Token: token, ExpiresAt: exp, User: user}, nil
}

func (s *AuthService) Authenticate(ctx context.Context, token string) (domain.Principal, error) {
	id, err := s.tokens.Verify(token)
	if err != nil {
		return domain.Principal{}, domain.Unauthorized("invalid or expired token")
	}
	user, err := s.users.GetUser(ctx, id)
	if err != nil {
		if domain.IsKind(err, domain.KindNotFound) {
			return domain.Principal{}, domain.Unauthorized("invalid or expired token")
		}
		return domain.Principal{}, err
	}
	if !user.IsActive {
		return domain.Principal{}, domain.Forbidden("account is deactivated")
	}
	p := domain.Principal{UserID: user.ID, Role: user.Role}
	if user.UnitID != nil {
		p.UnitID = *user.UnitID
	}
	return p, nil
}

func (s *AuthService) Me(ctx context.Context, userID string) (*domain.User, error) {
	return s.users.GetUser(ctx, userID)
}

type UpdateMeInput struct {
	FullName    *string `json:"full_name"`
	PhoneNumber *string `json:"phone_number"`
}

func (s *AuthService) UpdateMe(ctx context.Context, userID string, in UpdateMeInput) (*domain.User, error) {
	user, err := s.users.GetUser(ctx, userID)
	if err != nil {
		return nil, err
	}
	if in.FullName != nil {
		user.FullName = strings.TrimSpace(*in.FullName)
	}
	if in.PhoneNumber != nil {
		user.PhoneNumber = strings.TrimSpace(*in.PhoneNumber)
	}
	if err := validateProfileText(user.FullName, user.PhoneNumber); err != nil {
		return nil, err
	}
	if err := s.users.UpdateProfile(ctx, &user.Profile); err != nil {
		return nil, err
	}
	return user, nil
}

func (s *AuthService) ChangePassword(ctx context.Context, userID, current, next string) error {
	user, err := s.users.GetUser(ctx, userID)
	if err != nil {
		return err
	}
	acc, err := s.users.GetAccountByEmail(ctx, user.Email)
	if err != nil {
		return err
	}
	if !s.hasher.Compare(acc.PasswordHash, current) {
		return domain.Unauthorized("current password is incorrect")
	}
	if err := validatePassword(next); err != nil {
		return err
	}
	hash, err := s.hasher.Hash(next)
	if err != nil {
		return err
	}
	return s.users.UpdatePasswordHash(ctx, userID, hash)
}

func (s *AuthService) BootstrapAdmin(ctx context.Context, email, password string) (created bool, err error) {
	n, err := s.users.CountByRole(ctx, domain.RoleAdmin)
	if err != nil || n > 0 {
		return false, err
	}
	if password == "" {
		return false, domain.Invalid("BOOTSTRAP_ADMIN_PASSWORD is required when no admin exists")
	}
	if err := validatePassword(password); err != nil {
		return false, err
	}
	norm, err := normalizeEmail(email)
	if err != nil {
		return false, err
	}
	hash, err := s.hasher.Hash(password)
	if err != nil {
		return false, err
	}
	acc := &domain.Account{Email: norm, PasswordHash: hash, IsActive: true}
	prof := &domain.Profile{FullName: "Administrator", PhoneNumber: "-", Role: domain.RoleAdmin}
	if err := s.users.CreateWithProfile(ctx, acc, prof); err != nil {
		return false, err
	}
	return true, nil
}

func validateProfileText(fullName, phone string) error {
	if fullName == "" || len(fullName) > 150 {
		return domain.Invalid("full_name is required and must be at most 150 characters")
	}
	if phone == "" || len(phone) > 20 {
		return domain.Invalid("phone_number is required and must be at most 20 characters")
	}
	return nil
}
