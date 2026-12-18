// Package connections owns the provider credentials: the OAuth dance, the sealed
// tokens and the states that mean "usable", "re-authorise" or "disconnected". It is
// the only place that opens a token, so a consumer asks for one and never stores it.
package connections

import (
	"context"
	"errors"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/entity"
)

var (
	ErrClientMissing  = errors.New("the provider client is not configured")
	ErrStateInvalid   = errors.New("authorisation state is missing, forged or expired")
	ErrReauthRequired = errors.New("the provider grant needs re-authorisation")
	ErrNotConnected   = errors.New("no provider connection is stored")
	ErrProviderFailed = errors.New("the provider refused the request")
	ErrSignInFailed   = errors.New("google sign-in could not be completed")
)

//nolint:interfacebloat // one provider contract keeps all Google connection methods together
type Contract interface {
	Status(ctx context.Context) (entity.Connection, bool, error)
	Start(ctx context.Context, in StartInput) (Authorization, error)
	Complete(ctx context.Context, in CompleteInput) (entity.Connection, error)
	Token(ctx context.Context) (string, error)
	Revoke(ctx context.Context) (entity.Connection, error)
	ClientConfigured(ctx context.Context) (bool, error)
	SaveClient(ctx context.Context, clientID, clientSecret string) error
	StartMailbox(ctx context.Context, redirectURL string) (Authorization, error)
	StartGoogleSignIn(ctx context.Context, purpose, redirectURL string) (Authorization, error)
	CompleteGoogleSignIn(ctx context.Context, in SignInCompleteInput) (Grant, error)
	GoogleSignInStatus(ctx context.Context) (GoogleSignInStatus, error)
	GoogleSignInMatches(ctx context.Context, sub string) (bool, error)
	SaveGoogleSignIn(ctx context.Context, grant Grant) (GoogleSignInStatus, error)
	ClearGoogleSignIn(ctx context.Context) (GoogleSignInStatus, error)
}

type SignInCompleteInput struct {
	Code        string
	State       string
	StateCookie string
	Purpose     string
	RedirectURL string
}

type GoogleSignInStatus struct {
	ClientConfigured bool
	Linked           bool
	Email            string
	LinkedAt         string
}

// StartInput is the OAuth client a household registers with the provider. The tags
// are the shape check: three non-empty strings, trimmed by the caller before it is
// handed over.
type StartInput struct {
	ClientID     string `validate:"required"`
	ClientSecret string `validate:"required"`
	RedirectURL  string `validate:"required,url"`
}

type Authorization struct {
	AuthorizeURL string
	State        string
}

type CompleteInput struct {
	Code  string
	State string
}

type Grant struct {
	RefreshToken string
	AccessToken  string
	Scopes       []string
	Sub          string
	Account      string
	ExpiresIn    time.Duration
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

type Authorizer interface {
	Name() string
	Scopes() []string
	Authorize(params AuthorizeParams) string
	Exchange(ctx context.Context, params ExchangeParams) (Grant, error)
	Refresh(ctx context.Context, params RefreshParams) (Grant, error)
	Revoke(ctx context.Context, token string) error
}

type Store interface {
	ConnectionByProvider(ctx context.Context, provider string) (entity.Connection, bool, error)
	SaveConnection(ctx context.Context, connection entity.Connection) (entity.Connection, error)
	RevokeConnection(ctx context.Context, ref string, at time.Time) (entity.Connection, bool, error)
}

type SettingStore interface {
	Setting(ctx context.Context, key string) (string, bool, error)
	SetSetting(ctx context.Context, key, value string) error
}
