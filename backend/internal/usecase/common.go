package usecase

import (
	"crypto/rand"
	"math/big"
	"net/url"
	"strings"

	"residence-operations/api/internal/domain"
)

const invoiceDueDays = 14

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

var allowedDataURLPrefixes = []string{
	"data:image/jpeg;base64,",
	"data:image/jpg;base64,",
	"data:image/png;base64,",
	"data:image/webp;base64,",
	"data:image/gif;base64,",
	"data:application/pdf;base64,",
}

func validateFileOrURL(name string, raw string) (string, error) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return "", domain.Invalid("%s is required", name)
	}
	if strings.HasPrefix(strings.ToLower(raw), "data:") {
		lower := strings.ToLower(raw)
		for _, prefix := range allowedDataURLPrefixes {
			if strings.HasPrefix(lower, prefix) {
				payload := raw[len(prefix):]
				if len(payload) == 0 || len(raw) > 8*1024*1024 {
					return "", domain.Invalid("%s data URL is empty or too large", name)
				}
				return raw, nil
			}
		}
		return "", domain.Invalid("%s must be a valid JPG, PNG, WebP, GIF, or PDF data URL", name)
	}
	if strings.Contains(raw, ":") {
		return validateURL(name, raw)
	}
	if len(raw) > 255 || strings.Contains(raw, "..") || strings.ContainsAny(raw, "<>\"'\n\r\t") {
		return "", domain.Invalid("%s must be a valid filename or http(s) URL", name)
	}
	return raw, nil
}

func optionalFileOrURL(name string, raw *string) (*string, error) {
	raw = cleanPtr(raw)
	if raw == nil {
		return nil, nil
	}
	v, err := validateFileOrURL(name, *raw)
	if err != nil {
		return nil, err
	}
	return &v, nil
}

func residentUnit(p domain.Principal) (int, error) {
	if p.UnitID == nil {
		return 0, domain.Forbidden("your account is not assigned to a unit")
	}
	return *p.UnitID, nil
}

func ensureUnitAccess(p domain.Principal, unitID int) error {
	if p.Role == domain.RoleResident {
		if p.UnitID == nil || *p.UnitID != unitID {
			return domain.NotFound("record")
		}
	}
	return nil
}

func scopeUnitFilter(p domain.Principal, requested *int) (*int, error) {
	if p.Role != domain.RoleResident {
		return requested, nil
	}
	uid, err := residentUnit(p)
	if err != nil {
		return nil, err
	}
	return &uid, nil
}
