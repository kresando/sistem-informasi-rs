package auth

import (
	"context"
	"errors"
	"strings"

	"github.com/coreos/go-oidc/v3/oidc"
)

var ErrUnauthorized = errors.New("unauthorized")

type Principal struct {
	Subject string
	Email   string
	Role    string
}

type TokenValidator interface {
	VerifyAccessToken(context.Context, string) (Principal, error)
}

type SupabaseValidator struct {
	verifier *oidc.IDTokenVerifier
}

type supabaseClaims struct {
	Email string `json:"email"`
	Role  string `json:"role"`
}

func NewSupabaseValidator(ctx context.Context, issuer string, audience string) (*SupabaseValidator, error) {
	if strings.TrimSpace(issuer) == "" {
		return nil, errors.New("supabase jwt issuer is required")
	}
	if strings.TrimSpace(audience) == "" {
		return nil, errors.New("supabase jwt audience is required")
	}

	provider, err := oidc.NewProvider(ctx, strings.TrimRight(issuer, "/"))
	if err != nil {
		return nil, err
	}

	return &SupabaseValidator{
		verifier: provider.Verifier(&oidc.Config{ClientID: audience}),
	}, nil
}

func (validator *SupabaseValidator) VerifyAccessToken(ctx context.Context, token string) (Principal, error) {
	if strings.TrimSpace(token) == "" {
		return Principal{}, ErrUnauthorized
	}

	idToken, err := validator.verifier.Verify(ctx, token)
	if err != nil {
		return Principal{}, ErrUnauthorized
	}

	var claims supabaseClaims
	if err := idToken.Claims(&claims); err != nil {
		return Principal{}, err
	}

	return Principal{
		Subject: idToken.Subject,
		Email:   claims.Email,
		Role:    claims.Role,
	}, nil
}
