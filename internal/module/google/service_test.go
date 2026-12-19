package google_test

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/seal"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	googlemod "github.com/dimasbaguspm/spenicle/internal/module/google"
)

type fixedClock struct{ at time.Time }

func (c fixedClock) Now() time.Time { return c.at }

type fakeSettings struct{ values map[string]string }

func (s *fakeSettings) Setting(_ context.Context, key string) (string, bool, error) {
	value, found := s.values[key]

	return value, found, nil
}

func (s *fakeSettings) SetSetting(_ context.Context, key, value string) error {
	s.values[key] = value

	return nil
}

type fakeAuthorizer struct {
	grant      entity.OAuthGrant
	err        error
	refreshed  int
	revoked    string
	authorized googlemod.AuthorizeParams
	exchanged  googlemod.ExchangeParams
}

func (a *fakeAuthorizer) Scopes() []string { return []string{"scope:mail"} }

func (a *fakeAuthorizer) Authorize(params googlemod.AuthorizeParams) string {
	a.authorized = params

	return "https://provider/auth?state=" + params.State
}

func (a *fakeAuthorizer) Exchange(
	_ context.Context,
	params googlemod.ExchangeParams,
) (entity.OAuthGrant, error) {
	a.exchanged = params

	return a.grant, a.err
}

func (a *fakeAuthorizer) Refresh(
	_ context.Context,
	_ googlemod.RefreshParams,
) (entity.OAuthGrant, error) {
	a.refreshed++

	return a.grant, a.err
}

func (a *fakeAuthorizer) Revoke(_ context.Context, token string) error {
	a.revoked = token

	return nil
}

func newService(
	t *testing.T,
	settings *fakeSettings,
	authorizer *fakeAuthorizer,
	at time.Time,
) *googlemod.Service {
	t.Helper()

	sealer, err := seal.New("0123456789abcdef0123456789abcdef")
	if err != nil {
		t.Fatalf("sealer: %v", err)
	}

	return googlemod.New(settings, sealer, authorizer, fixedClock{at: at})
}

func TestSaveClientRequiresBothFields(t *testing.T) {
	t.Parallel()

	service := newService(t, &fakeSettings{values: map[string]string{}},
		&fakeAuthorizer{}, time.Unix(1_700_000_000, 0).UTC())

	tests := []struct {
		name   string
		id     string
		secret string
	}{
		{name: "no client id", id: "", secret: "client-secret"},
		{name: "no secret", id: "client-id", secret: ""},
		{name: "short id", id: "short", secret: "client-secret"},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			t.Parallel()

			if _, err := service.SaveClient(context.Background(), test.id, test.secret); !errors.Is(err,
				googlemod.ErrClientMissing) {
				t.Fatalf("err = %v, want ErrClientMissing", err)
			}
		})
	}
}

func TestSaveClientSealsTheRecord(t *testing.T) {
	t.Parallel()

	settings := &fakeSettings{values: map[string]string{}}
	service := newService(t, settings, &fakeAuthorizer{}, time.Unix(1_700_000_000, 0).UTC())

	status, err := service.SaveClient(context.Background(), "client-id", "client-secret")
	if err != nil {
		t.Fatalf("save client: %v", err)
	}

	if !status.ClientConfigured {
		t.Fatal("client not reported as configured")
	}

	sealed := settings.values[constant.SettingGoogleClient]
	if !strings.HasPrefix(sealed, "v1:") {
		t.Fatalf("stored client = %q, want a sealed envelope", sealed)
	}
}

func TestStartMailboxSignsTheStateAndCarriesItInTheURL(t *testing.T) {
	t.Parallel()

	settings := &fakeSettings{values: map[string]string{}}
	authorizer := &fakeAuthorizer{}
	service := newService(t, settings, authorizer, time.Unix(1_700_000_000, 0).UTC())

	if _, err := service.SaveClient(context.Background(), "client-id", "client-secret"); err != nil {
		t.Fatalf("save client: %v", err)
	}

	authorization, err := service.StartMailbox(context.Background(), "https://x/api/google/callback")
	if err != nil {
		t.Fatalf("start mailbox: %v", err)
	}

	if !strings.Contains(authorization.AuthorizeURL, authorization.State) {
		t.Fatalf("authorize url %q does not carry the state", authorization.AuthorizeURL)
	}

	if authorizer.authorized.RedirectURL != "https://x/api/google/callback" {
		t.Fatalf("redirect = %q, want the callback", authorizer.authorized.RedirectURL)
	}

	if !strings.HasPrefix(authorization.State, "mailbox.") {
		t.Fatalf("state = %q, want a mailbox purpose prefix", authorization.State)
	}
}

func TestStartMailboxWithoutAClientIsRefused(t *testing.T) {
	t.Parallel()

	service := newService(t, &fakeSettings{values: map[string]string{}},
		&fakeAuthorizer{}, time.Unix(1_700_000_000, 0).UTC())

	if _, err := service.StartMailbox(context.Background(), "https://x/cb"); !errors.Is(err,
		googlemod.ErrClientMissing) {
		t.Fatalf("err = %v, want ErrClientMissing", err)
	}
}

func TestCompleteMailboxRefusesAForgedState(t *testing.T) {
	t.Parallel()

	settings := &fakeSettings{values: map[string]string{}}
	service := newService(t, settings, &fakeAuthorizer{grant: entity.OAuthGrant{
		RefreshToken: "refresh", AccessToken: "access", ExpiresIn: time.Hour,
	}}, time.Unix(1_700_000_000, 0).UTC())

	if _, err := service.SaveClient(context.Background(), "client-id", "client-secret"); err != nil {
		t.Fatalf("save client: %v", err)
	}

	if _, err := service.CompleteMailbox(context.Background(), "code",
		"mailbox.1700000000.forged", "mailbox.1700000000.forged", "https://x/cb"); !errors.Is(err,
		googlemod.ErrStateInvalid) {
		t.Fatalf("err = %v, want ErrStateInvalid", err)
	}
}

func TestCompleteMailboxExchangesTheCode(t *testing.T) {
	t.Parallel()

	now := time.Unix(1_700_000_000, 0).UTC()
	settings := &fakeSettings{values: map[string]string{}}
	authorizer := &fakeAuthorizer{grant: entity.OAuthGrant{
		RefreshToken: "refresh-token", AccessToken: "access-token", ExpiresIn: time.Hour,
		Sub: "sub-1", Account: "me@example.com",
	}}
	service := newService(t, settings, authorizer, now)

	if _, err := service.SaveClient(context.Background(), "client-id", "client-secret"); err != nil {
		t.Fatalf("save client: %v", err)
	}

	authorization, err := service.StartMailbox(context.Background(), "https://x/cb")
	if err != nil {
		t.Fatalf("start mailbox: %v", err)
	}

	grant, err := service.CompleteMailbox(context.Background(), "code",
		authorization.State, authorization.State, "https://x/cb")
	if err != nil {
		t.Fatalf("complete mailbox: %v", err)
	}

	if grant.Account != "me@example.com" || authorizer.exchanged.Code != "code" {
		t.Fatalf("grant = %+v, exchange = %+v", grant, authorizer.exchanged)
	}
}

func TestSignInRequiresTheBrowserBoundStateCookie(t *testing.T) {
	t.Parallel()

	now := time.Unix(1_700_000_000, 0).UTC()
	settings := &fakeSettings{values: map[string]string{}}
	service := newService(t, settings, &fakeAuthorizer{grant: entity.OAuthGrant{
		Sub: "sub-1", Account: "me@example.com",
	}}, now)

	if _, err := service.SaveClient(context.Background(), "client-id", "client-secret"); err != nil {
		t.Fatalf("save client: %v", err)
	}

	authorization, err := service.StartSignIn(context.Background(), "login", "https://x/cb")
	if err != nil {
		t.Fatalf("start sign-in: %v", err)
	}

	if _, completeErr := service.CompleteSignIn(context.Background(), googlemod.SignInCompleteInput{
		Code: "code", State: authorization.State, StateCookie: "other", Purpose: "login",
		RedirectURL: "https://x/cb",
	}); !errors.Is(completeErr, googlemod.ErrStateInvalid) {
		t.Fatalf("err = %v, want ErrStateInvalid", completeErr)
	}

	grant, err := service.CompleteSignIn(context.Background(), googlemod.SignInCompleteInput{
		Code: "code", State: authorization.State, StateCookie: authorization.State,
		Purpose: "login", RedirectURL: "https://x/cb",
	})
	if err != nil {
		t.Fatalf("complete sign-in: %v", err)
	}

	if grant.Sub != "sub-1" {
		t.Fatalf("sub = %q, want sub-1", grant.Sub)
	}
}

func TestSaveAndClearSignInUpdateTheStatus(t *testing.T) {
	t.Parallel()

	now := time.Unix(1_700_000_000, 0).UTC()
	settings := &fakeSettings{values: map[string]string{}}
	service := newService(t, settings, &fakeAuthorizer{}, now)

	if _, err := service.SaveSignIn(context.Background(), entity.OAuthGrant{
		Sub: "sub-1", Account: "owner@example.com",
	}); err != nil {
		t.Fatalf("save sign-in: %v", err)
	}

	status, err := service.Status(context.Background())
	if err != nil {
		t.Fatalf("status: %v", err)
	}

	if !status.Linked || status.Email != "owner@example.com" {
		t.Fatalf("status = %+v, want a linked account", status)
	}

	matched, err := service.SignInMatches(context.Background(), "sub-1")
	if err != nil || !matched {
		t.Fatalf("matches = %v err = %v, want true", matched, err)
	}

	if _, clearErr := service.ClearSignIn(context.Background()); clearErr != nil {
		t.Fatalf("clear sign-in: %v", clearErr)
	}

	status, err = service.Status(context.Background())
	if err != nil || status.Linked {
		t.Fatalf("status after clear = %+v err = %v, want unlinked", status, err)
	}
}

func TestStatePurposeReadsThePurposePrefix(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name  string
		state string
		want  string
	}{
		{name: "mailbox", state: "mailbox.1.n.m", want: "mailbox"},
		{name: "link", state: "link.1.n.m", want: "link"},
		{name: "login", state: "login.1.n.m", want: "login"},
		{name: "forged", state: "forged", want: "login"},
		{name: "unknown purpose", state: "other.1.n.m", want: "login"},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			t.Parallel()

			if got := googlemod.StatePurpose(test.state); got != test.want {
				t.Fatalf("purpose = %q, want %q", got, test.want)
			}
		})
	}
}
