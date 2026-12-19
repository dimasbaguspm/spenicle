// Package connections owns the authorisation grant: the OAuth dance, the sealed
// tokens and the states that mean "usable", "re-authorise" or "disconnected". It
// is the only place that opens a token, so a consumer asks for one and never stores
// it. The Google OAuth client itself belongs to the google module.
package connections

import (
	"context"
	"errors"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/entity"
)

var (
	ErrClientMissing  = entity.ErrOAuthClientMissing
	ErrStateInvalid   = entity.ErrOAuthStateInvalid
	ErrReauthRequired = entity.ErrOAuthReauthRequired
	ErrNotConnected   = errors.New("no provider connection is stored")
	ErrProviderFailed = entity.ErrOAuthProviderFailed
	ErrSignInFailed   = entity.ErrOAuthSignInFailed
)

type Contract interface {
	Status(ctx context.Context) (entity.Connection, bool, error)
	StartMailbox(ctx context.Context, redirectURL string) (entity.OAuthAuthorization, error)
	Complete(ctx context.Context, in CompleteInput) (entity.Connection, error)
	Token(ctx context.Context) (string, error)
	Revoke(ctx context.Context) (entity.Connection, error)
}

type CompleteInput struct {
	Code        string
	State       string
	StateCookie string
	RedirectURL string
}

type OAuth interface {
	StartMailbox(ctx context.Context, redirectURL string) (entity.OAuthAuthorization, error)
	CompleteMailbox(
		ctx context.Context, code, state, stateCookie, redirectURL string,
	) (entity.OAuthGrant, error)
	Refresh(ctx context.Context, refreshToken string) (entity.OAuthGrant, error)
	Revoke(ctx context.Context, token string) error
}

type Store interface {
	ConnectionByProvider(ctx context.Context, provider string) (entity.Connection, bool, error)
	SaveConnection(ctx context.Context, connection entity.Connection) (entity.Connection, error)
	RevokeConnection(ctx context.Context, ref string, at time.Time) (entity.Connection, bool, error)
}
