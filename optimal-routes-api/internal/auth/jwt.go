// Package auth valida los JWT (HS256) emitidos por el emisor común de Evolution.
package auth

import (
	"errors"
	"slices"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

var ErrInsufficientScope = errors.New("scope insuficiente")

type Config struct {
	Secret   []byte
	Issuer   string
	Audience string
}

// Principal es la identidad autenticada.
type Principal struct {
	Subject string
	Scopes  []string
}

func (p Principal) HasScope(scope string) bool { return slices.Contains(p.Scopes, scope) }

type claims struct {
	Scope string `json:"scope"`
	jwt.RegisteredClaims
}

type Verifier struct {
	cfg    Config
	parser *jwt.Parser
}

func NewVerifier(cfg Config) *Verifier {
	return &Verifier{
		cfg: cfg,
		parser: jwt.NewParser(
			jwt.WithValidMethods([]string{jwt.SigningMethodHS256.Alg()}),
			jwt.WithIssuer(cfg.Issuer),
			jwt.WithAudience(cfg.Audience),
			jwt.WithExpirationRequired(),
			jwt.WithLeeway(15*time.Second),
		),
	}
}

// Verify valida firma, algoritmo, iss, aud y expiración.
func (v *Verifier) Verify(token string) (Principal, error) {
	c := &claims{}
	if _, err := v.parser.ParseWithClaims(token, c, func(*jwt.Token) (any, error) { return v.cfg.Secret, nil }); err != nil {
		return Principal{}, err
	}
	return Principal{Subject: c.Subject, Scopes: strings.Fields(c.Scope)}, nil
}

// Sign emite un token (usado en pruebas y herramientas locales).
func Sign(cfg Config, subject string, scopes []string, ttl time.Duration) (string, error) {
	now := time.Now()
	return jwt.NewWithClaims(jwt.SigningMethodHS256, claims{
		Scope: strings.Join(scopes, " "),
		RegisteredClaims: jwt.RegisteredClaims{
			Issuer:    cfg.Issuer,
			Subject:   subject,
			Audience:  jwt.ClaimStrings{cfg.Audience},
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(now.Add(ttl)),
		},
	}).SignedString(cfg.Secret)
}
