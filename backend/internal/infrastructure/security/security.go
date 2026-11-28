package security

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"strings"
	"time"

	"golang.org/x/crypto/bcrypt"
)

type BcryptHasher struct{ Cost int }

func NewBcryptHasher() BcryptHasher { return BcryptHasher{Cost: bcrypt.DefaultCost} }

func (h BcryptHasher) Hash(password string) (string, error) {
	b, err := bcrypt.GenerateFromPassword([]byte(password), h.Cost)
	return string(b), err
}

func (h BcryptHasher) Compare(hash, password string) bool {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(password)) == nil
}

type JWTIssuer struct {
	secret []byte
	ttl    time.Duration
	now    func() time.Time
}

func NewJWTIssuer(secret string, ttl time.Duration) *JWTIssuer {
	return &JWTIssuer{secret: []byte(secret), ttl: ttl, now: time.Now}
}

var ErrInvalidToken = errors.New("invalid token")

type claims struct {
	Sub string `json:"sub"`
	Iat int64  `json:"iat"`
	Exp int64  `json:"exp"`
}

var jwtHeader = base64.RawURLEncoding.EncodeToString([]byte(`{"alg":"HS256","typ":"JWT"}`))

func (j *JWTIssuer) sign(payload string) string {
	m := hmac.New(sha256.New, j.secret)
	m.Write([]byte(jwtHeader + "." + payload))
	return base64.RawURLEncoding.EncodeToString(m.Sum(nil))
}

func (j *JWTIssuer) Issue(userID string) (string, time.Time, error) {
	now := j.now()
	exp := now.Add(j.ttl)
	raw, err := json.Marshal(claims{Sub: userID, Iat: now.Unix(), Exp: exp.Unix()})
	if err != nil {
		return "", time.Time{}, err
	}
	payload := base64.RawURLEncoding.EncodeToString(raw)
	return jwtHeader + "." + payload + "." + j.sign(payload), exp, nil
}

func (j *JWTIssuer) Verify(token string) (string, error) {
	parts := strings.Split(token, ".")
	if len(parts) != 3 || parts[0] != jwtHeader {
		return "", ErrInvalidToken
	}
	if !hmac.Equal([]byte(parts[2]), []byte(j.sign(parts[1]))) {
		return "", ErrInvalidToken
	}
	raw, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		return "", ErrInvalidToken
	}
	var c claims
	if err := json.Unmarshal(raw, &c); err != nil || c.Sub == "" {
		return "", ErrInvalidToken
	}
	if j.now().Unix() >= c.Exp {
		return "", ErrInvalidToken
	}
	return c.Sub, nil
}
