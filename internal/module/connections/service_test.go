package connections_test

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/seal"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/connections"
)

type fixedClock struct{ at time.Time }

func (c fixedClock) Now() time.Time { return c.at }

type fakeStore struct {
	connection entity.Connection
	found      bool
	saves      int
}

func (s *fakeStore) ConnectionByProvider(_ context.Context, _ string) (entity.Connection, bool, error) {
	return s.connection, s.found, nil
}

func (s *fakeStore) SaveConnection(
	_ context.Context,
	connection entity.Connection,
) (entity.Connection, error) {
	s.saves++
	s.found = true
	s.connection = connection

	return connection, nil
}

func (s *fakeStore) RevokeConnection(
	_ context.Context,
	ref string,
	at time.Time,
) (entity.Connection, bool, error) {
	if !s.found || s.connection.Ref != ref {
		return entity.Connection{}, false, nil
	}

	s.connection.RevokedAt = &at

	return s.connection, true, nil
}

type fakeOAuth struct {
	authorization entity.OAuthAuthorization
	grant         entity.OAuthGrant
	err           error
	refresh       int
	revoked       string
}

func (o *fakeOAuth) StartMailbox(
	_ context.Context,
	_ string,
) (entity.OAuthAuthorization, error) {
	return o.authorization, o.err
}

func (o *fakeOAuth) CompleteMailbox(
	_ context.Context, _, _, _, _ string,
) (entity.OAuthGrant, error) {
	return o.grant, o.err
}

func (o *fakeOAuth) Refresh(_ context.Context, _ string) (entity.OAuthGrant, error) {
	o.refresh++

	return o.grant, o.err
}

func (o *fakeOAuth) Revoke(_ context.Context, token string) error {
	o.revoked = token

	return nil
}

func newSealer(t *testing.T) *seal.AES {
	t.Helper()

	sealer, err := seal.New("0123456789abcdef0123456789abcdef")
	if err != nil {
		t.Fatalf("sealer: %v", err)
	}

	return sealer
}

func TestCompleteStoresTheSealedGrant(t *testing.T) {
	t.Parallel()

	now := time.Unix(1_700_000_000, 0).UTC()
	store := &fakeStore{}
	oauth := &fakeOAuth{grant: entity.OAuthGrant{
		RefreshToken: "refresh-token", AccessToken: "access-token", ExpiresIn: time.Hour,
		Sub: "sub-1", Account: "me@example.com", Scopes: []string{"scope:mail"},
	}}
	service := connections.New(store, newSealer(t), oauth, fixedClock{at: now})

	connection, err := service.Complete(context.Background(), connections.CompleteInput{
		Code: "code", State: "mailbox.1.n.m", StateCookie: "mailbox.1.n.m",
		RedirectURL: "https://x/cb",
	})
	if err != nil {
		t.Fatalf("complete: %v", err)
	}

	if connection.Account != "me@example.com" || connection.Status != constant.ConnectionStatusActive {
		t.Fatalf("connection = %+v, want an active grant for the account", connection)
	}

	if strings.Contains(connection.RefreshToken, "refresh-token") {
		t.Fatal("the refresh token was stored in plaintext")
	}
}

func TestTokenRefreshesAnExpiredAccessToken(t *testing.T) {
	t.Parallel()

	now := time.Unix(1_700_000_000, 0).UTC()
	sealer := newSealer(t)

	ctx := context.Background()

	refresh, err := sealer.Seal(ctx, []byte("refresh-token"))
	if err != nil {
		t.Fatalf("seal: %v", err)
	}

	access, err := sealer.Seal(ctx, []byte("stale-access"))
	if err != nil {
		t.Fatalf("seal: %v", err)
	}

	store := &fakeStore{found: true, connection: entity.Connection{
		Ref: "conn", Provider: constant.ProviderGoogle, RefreshToken: refresh,
		AccessToken: access, AccessExpiresAt: now.Add(-time.Minute),
		Status: constant.ConnectionStatusActive,
	}}
	oauth := &fakeOAuth{grant: entity.OAuthGrant{
		AccessToken: "fresh-access", ExpiresIn: time.Hour,
	}}
	service := connections.New(store, sealer, oauth, fixedClock{at: now})

	token, err := service.Token(ctx)
	if err != nil {
		t.Fatalf("token: %v", err)
	}

	if token != "fresh-access" {
		t.Fatalf("token = %q, want the refreshed one", token)
	}

	if oauth.refresh != 1 || store.saves != 1 {
		t.Fatalf("refreshes = %d, saves = %d, want one each", oauth.refresh, store.saves)
	}
}

func TestTokenPersistsReauthRequiredOnInvalidGrant(t *testing.T) {
	t.Parallel()

	now := time.Unix(1_700_000_000, 0).UTC()
	sealer := newSealer(t)

	ctx := context.Background()

	refresh, err := sealer.Seal(ctx, []byte("refresh-token"))
	if err != nil {
		t.Fatalf("seal: %v", err)
	}

	store := &fakeStore{found: true, connection: entity.Connection{
		Ref: "conn", Provider: constant.ProviderGoogle, RefreshToken: refresh,
		Status: constant.ConnectionStatusActive,
	}}
	service := connections.New(store, sealer,
		&fakeOAuth{err: entity.ErrOAuthReauthRequired}, fixedClock{at: now})

	if _, err := service.Token(ctx); !errors.Is(err, connections.ErrReauthRequired) {
		t.Fatalf("err = %v, want ErrReauthRequired", err)
	}

	if store.connection.Status != constant.ConnectionStatusReauthRequired {
		t.Fatalf("status = %q, want %q", store.connection.Status,
			constant.ConnectionStatusReauthRequired)
	}
}

func TestRevokeWithoutAConnectionIsNotFound(t *testing.T) {
	t.Parallel()

	service := connections.New(&fakeStore{}, newSealer(t), &fakeOAuth{},
		fixedClock{at: time.Unix(1_700_000_000, 0).UTC()})

	if _, err := service.Revoke(context.Background()); !errors.Is(err, entity.ErrNotFound) {
		t.Fatalf("err = %v, want ErrNotFound", err)
	}
}
