package usecase

import (
	"context"
	"crypto/rand"
	"fmt"
	"math/big"
	"net/url"
	"strings"
	"time"

	"residence-operations/api/internal/domain"
)

const (
	invoiceDueDays = 14
	cardFeeLost    = 50000
	cardFeeDamaged = 50000
	cardFeeNew     = 75000
	minTokenAmount = 20000
	maxTokenAmount = 5000000
)

func today(c domain.Clock) domain.Date { return domain.DateOf(c.Now()) }

func randomDigits(n int) (string, error) {
	var sb strings.Builder
	for i := 0; i < n; i++ {
		d, err := rand.Int(rand.Reader, big.NewInt(10))
		if err != nil {
			return "", err
		}
		sb.WriteByte(byte('0' + d.Int64()))
	}
	return sb.String(), nil
}

func randomCode(n int) (string, error) {
	const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
	var sb strings.Builder
	for i := 0; i < n; i++ {
		d, err := rand.Int(rand.Reader, big.NewInt(int64(len(alphabet))))
		if err != nil {
			return "", err
		}
		sb.WriteByte(alphabet[d.Int64()])
	}
	return sb.String(), nil
}

func cleanPtr(s *string) *string {
	if s == nil {
		return nil
	}
	v := strings.TrimSpace(*s)
	if v == "" {
		return nil
	}
	return &v
}

func requireText(name, v string, max int) (string, error) {
	v = strings.TrimSpace(v)
	if v == "" || len(v) > max {
		return "", domain.Invalid("%s is required and must be at most %d characters", name, max)
	}
	return v, nil
}

func optionalText(name string, v *string, max int) (*string, error) {
	v = cleanPtr(v)
	if v != nil && len(*v) > max {
		return nil, domain.Invalid("%s must be at most %d characters", name, max)
	}
	return v, nil
}

func validateURL(name string, raw string) (string, error) {
	raw = strings.TrimSpace(raw)
	u, err := url.Parse(raw)
	if err != nil || len(raw) > 2048 || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" {
		return "", domain.Invalid("%s must be a valid http(s) URL", name)
	}
	return raw, nil
}

func optionalURL(name string, raw *string) (*string, error) {
	raw = cleanPtr(raw)
	if raw == nil {
		return nil, nil
	}
	v, err := validateURL(name, *raw)
	if err != nil {
		return nil, err
	}
	return &v, nil
}

func residentUnit(p domain.Principal) (string, error) {
	if p.UnitID == "" {
		return "", domain.Forbidden("your account is not assigned to a unit")
	}
	return p.UnitID, nil
}

func ensureUnitAccess(p domain.Principal, unitID string) error {
	if p.Role == domain.RoleResident && p.UnitID != unitID {
		return domain.NotFound("record")
	}
	return nil
}

func scopeUnit(p domain.Principal, requested string) (string, error) {
	if p.Role != domain.RoleResident {
		return requested, nil
	}
	return residentUnit(p)
}

func issueInvoice(ctx context.Context, repo domain.InvoiceRepository, now time.Time, unitID string, t domain.InvoiceType, amount domain.Decimal, dueInDays int) (*domain.Invoice, error) {
	seq, err := repo.NextSequence(ctx)
	if err != nil {
		return nil, err
	}
	inv := &domain.Invoice{
		InvoiceNumber: fmt.Sprintf("INV-%s-%06d", now.Format("200601"), seq),
		UnitID:        unitID,
		Type:          t,
		TotalAmount:   amount,
		PaymentStatus: domain.PaymentUnpaid,
		DueDate:       domain.DateOf(now.AddDate(0, 0, dueInDays)),
	}
	if err := repo.Create(ctx, inv); err != nil {
		return nil, err
	}
	return inv, nil
}

func countOf[T any](page domain.Page[T], err error) (int, error) {
	return page.Total, err
}

var onePage = domain.PageRequest{Limit: 1}
