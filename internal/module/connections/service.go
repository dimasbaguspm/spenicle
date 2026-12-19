package connections

import (
	"context"
	"errors"
	"fmt"
	"time"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/common/seal"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

const accessHeadstart = time.Minute

type Service struct {
	store  Store
	sealer seal.Sealer
	oauth  OAuth
	clock  TimeSource
}

type TimeSource interface{ Now() time.Time }

func New(
	store Store,
	sealer seal.Sealer,
	oauth OAuth,
	clock TimeSource,
) *Service {
	return &Service{store: store, sealer: sealer, oauth: oauth, clock: clock}
}

var _ Contract = (*Service)(nil)

func (s *Service) Status(ctx context.Context) (entity.Connection, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Connections.Status")
	defer endSpan()

	return s.store.ConnectionByProvider(ctx, constant.ProviderGoogle)
}

func (s *Service) StartMailbox(
	ctx context.Context,
	redirectURL string,
) (entity.OAuthAuthorization, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Connections.StartMailbox")
	defer endSpan()

	return s.oauth.StartMailbox(ctx, redirectURL)
}

func (s *Service) Complete(ctx context.Context, in CompleteInput) (entity.Connection, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Connections.Complete")
	defer endSpan()

	grant, err := s.oauth.CompleteMailbox(ctx, in.Code, in.State, in.StateCookie, in.RedirectURL)
	if err != nil {
		return entity.Connection{}, err
	}

	now := s.clock.Now()

	existing, found, err := s.store.ConnectionByProvider(ctx, constant.ProviderGoogle)
	if err != nil {
		return entity.Connection{}, err
	}

	// A provider only returns the refresh token on the first consent, so a repeat
	// authorisation keeps the one already stored.
	refresh := grant.RefreshToken
	if refresh == "" && found {
		refresh = existing.RefreshToken
	}

	sealedRefresh, sealedAccess, err := s.sealTokens(ctx, refresh, grant.AccessToken)
	if err != nil {
		return entity.Connection{}, err
	}

	scopes := grant.Scopes
	if found {
		scopes = union(existing.Scopes, scopes)
	}

	connection := entity.Connection{
		Provider:        constant.ProviderGoogle,
		Account:         grant.Account,
		ExternalSub:     grant.Sub,
		Scopes:          scopes,
		RefreshToken:    sealedRefresh,
		AccessToken:     sealedAccess,
		AccessExpiresAt: now.Add(grant.ExpiresIn),
		Status:          constant.ConnectionStatusActive,
		LastRefreshedAt: now,
		CreatedAt:       now,
		UpdatedAt:       now,
	}

	if found {
		connection.Ref = existing.Ref
		connection.CreatedAt = existing.CreatedAt
	}

	return s.store.SaveConnection(ctx, connection)
}

func (s *Service) Token(ctx context.Context) (string, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Connections.Token")
	defer endSpan()

	connection, found, err := s.store.ConnectionByProvider(ctx, constant.ProviderGoogle)
	if err != nil {
		return "", err
	}

	if !found {
		return "", ErrNotConnected
	}

	if !connection.Usable() {
		return "", ErrReauthRequired
	}

	now := s.clock.Now()

	if connection.AccessToken != "" && connection.AccessExpiresAt.After(now.Add(accessHeadstart)) {
		return s.open(ctx, connection.AccessToken)
	}

	refresh, err := s.open(ctx, connection.RefreshToken)
	if err != nil {
		return "", err
	}

	grant, err := s.oauth.Refresh(ctx, refresh)
	if err != nil {
		if errors.Is(err, ErrReauthRequired) {
			s.markReauth(ctx, connection, now)
		}

		return "", err
	}

	sealedAccess, err := s.sealer.Seal(ctx, []byte(grant.AccessToken))
	if err != nil {
		return "", fmt.Errorf("seal access token: %w", err)
	}

	connection.AccessToken = sealedAccess
	connection.AccessExpiresAt = now.Add(grant.ExpiresIn)
	connection.LastRefreshedAt = now
	connection.UpdatedAt = now
	connection.Status = constant.ConnectionStatusActive

	if _, err := s.store.SaveConnection(ctx, connection); err != nil {
		return "", err
	}

	return grant.AccessToken, nil
}

func (s *Service) Revoke(ctx context.Context) (entity.Connection, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Connections.Revoke")
	defer endSpan()

	connection, found, err := s.store.ConnectionByProvider(ctx, constant.ProviderGoogle)
	if err != nil {
		return entity.Connection{}, err
	}

	if !found {
		return entity.Connection{}, fmt.Errorf("%w: %w", entity.ErrNotFound, ErrNotConnected)
	}

	if token, openErr := s.open(ctx, connection.RefreshToken); openErr == nil && token != "" {
		_ = s.oauth.Revoke(ctx, token)
	}

	revoked, found, err := s.store.RevokeConnection(ctx, connection.Ref, s.clock.Now())
	if err != nil {
		return entity.Connection{}, err
	}

	if !found {
		return entity.Connection{}, fmt.Errorf("%w: connection %s", entity.ErrNotFound,
			connection.Ref)
	}

	return revoked, nil
}

func (s *Service) markReauth(ctx context.Context, connection entity.Connection, at time.Time) {
	connection.Status = constant.ConnectionStatusReauthRequired
	connection.UpdatedAt = at

	_, _ = s.store.SaveConnection(ctx, connection)
}

func (s *Service) sealTokens(ctx context.Context, refresh, access string) (string, string, error) {
	if refresh == "" {
		return "", "", fmt.Errorf("%w: the provider returned no refresh token", ErrProviderFailed)
	}

	sealedRefresh, err := s.sealer.Seal(ctx, []byte(refresh))
	if err != nil {
		return "", "", fmt.Errorf("seal refresh token: %w", err)
	}

	sealedAccess := ""

	if access != "" {
		if sealedAccess, err = s.sealer.Seal(ctx, []byte(access)); err != nil {
			return "", "", fmt.Errorf("seal access token: %w", err)
		}
	}

	return sealedRefresh, sealedAccess, nil
}

func (s *Service) open(ctx context.Context, sealed string) (string, error) {
	if sealed == "" {
		return "", nil
	}

	plain, err := s.sealer.Open(ctx, sealed)
	if err != nil {
		return "", fmt.Errorf("open token: %w", err)
	}

	return string(plain), nil
}

func union(existing, added []string) []string {
	out := make([]string, 0, len(existing)+len(added))
	seen := make(map[string]bool, len(existing)+len(added))

	for _, scope := range append(append([]string{}, existing...), added...) {
		if scope == "" || seen[scope] {
			continue
		}

		seen[scope] = true
		out = append(out, scope)
	}

	return out
}
