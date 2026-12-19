// Package google owns the shared Google OAuth client, the authorisation state and
// the linked owner Google account used for sign-in. Mailbox grants stay in the
// connections module; it asks this module for the OAuth dance through a port.
package google

import (
	"context"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/entity"
)

var (
	ErrClientMissing  = entity.ErrOAuthClientMissing
	ErrStateInvalid   = entity.ErrOAuthStateInvalid
	ErrReauthRequired = entity.ErrOAuthReauthRequired
	ErrProviderFailed = entity.ErrOAuthProviderFailed
	ErrSignInFailed   = entity.ErrOAuthSignInFailed
)

const (
	purposeMailbox = "mailbox"
	purposeLogin   = "login"
	purposeLink    = "link"
)

type Status struct {
	ClientConfigured bool
	Linked           bool
	Email            string
	LinkedAt         string
}

type SignInCompleteInput struct {
	Code        string
	State       string
	StateCookie string
	Purpose     string
	RedirectURL string
}

//nolint:interfacebloat // one Google contract keeps the client, state and sign-in link together
type Contract interface {
	Status(ctx context.Context) (Status, error)
	ClientConfigured(ctx context.Context) (bool, error)
	SaveClient(ctx context.Context, clientID, clientSecret string) (Status, error)
	StartMailbox(ctx context.Context, redirectURL string) (entity.OAuthAuthorization, error)
	CompleteMailbox(
		ctx context.Context, code, state, stateCookie, redirectURL string,
	) (entity.OAuthGrant, error)
	Refresh(ctx context.Context, refreshToken string) (entity.OAuthGrant, error)
	Revoke(ctx context.Context, token string) error
	StartSignIn(ctx context.Context, purpose, redirectURL string) (entity.OAuthAuthorization, error)
	CompleteSignIn(ctx context.Context, in SignInCompleteInput) (entity.OAuthGrant, error)
	SignInMatches(ctx context.Context, sub string) (bool, error)
	SaveSignIn(ctx context.Context, grant entity.OAuthGrant) (Status, error)
	ClearSignIn(ctx context.Context) (Status, error)
}

type TimeSource interface{ Now() time.Time }

type Authorizer interface {
	Scopes() []string
	Authorize(params AuthorizeParams) string
	Exchange(ctx context.Context, params ExchangeParams) (entity.OAuthGrant, error)
	Refresh(ctx context.Context, params RefreshParams) (entity.OAuthGrant, error)
	Revoke(ctx context.Context, token string) error
}

type AuthorizeParams struct {
	ClientID    string
	RedirectURL string
	State       string
	Scopes      []string
	Login       bool
}

type ExchangeParams struct {
	ClientID     string
	ClientSecret string
	RedirectURL  string
	Code         string
}

type RefreshParams struct {
	ClientID     string
	ClientSecret string
	RefreshToken string
}

type SettingStore interface {
	Setting(ctx context.Context, key string) (string, bool, error)
	SetSetting(ctx context.Context, key, value string) error
}
