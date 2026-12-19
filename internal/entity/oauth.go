package entity

import (
	"errors"
	"time"
)

var (
	ErrOAuthClientMissing  = errors.New("the provider client is not configured")
	ErrOAuthStateInvalid   = errors.New("authorisation state is missing, forged or expired")
	ErrOAuthReauthRequired = errors.New("the provider grant needs re-authorisation")
	ErrOAuthProviderFailed = errors.New("the provider refused the request")
	ErrOAuthSignInFailed   = errors.New("google sign-in could not be completed")
)

type OAuthAuthorization struct {
	AuthorizeURL string
	State        string
}

type OAuthGrant struct {
	RefreshToken string
	AccessToken  string
	Scopes       []string
	Sub          string
	Account      string
	ExpiresIn    time.Duration
}
