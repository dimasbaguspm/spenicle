package auth

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"strings"

	telemetry "github.com/dimasbaguspm/spenicle/internal/common/otel"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
)

const (
	credentialBytes = 32
	userAgentBudget = 512
	ipBudget        = 64
)

type Service struct {
	store    Store
	digestor Digestor
	clock    TimeSource
}

func New(store Store, digestor Digestor, clock TimeSource) *Service {
	return &Service{store: store, digestor: digestor, clock: clock}
}

var (
	_ Owner    = (*Service)(nil)
	_ Sessions = (*Service)(nil)
)

func (s *Service) HasUser(ctx context.Context) (bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Auth.HasUser")
	defer endSpan()

	_, found, err := s.store.User(ctx)

	return found, err
}

func (s *Service) Authenticate(ctx context.Context, password string) (entity.User, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Auth.Authenticate")
	defer endSpan()

	user, found, err := s.store.User(ctx)
	if err != nil {
		return entity.User{}, err
	}

	if !found {
		return entity.User{}, fmt.Errorf("%w: no password is set", entity.ErrNotFound)
	}

	if err := user.PasswordHash.Verify(strings.TrimSpace(password)); err != nil {
		return entity.User{}, err
	}

	return user, nil
}

// EnsureUser seeds the owner row on a boot that was handed a password. A real
// boot hands over nothing, so the row is born at POST /api/setup instead; a UAT
// fixture is the only caller that arrives with a password.
func (s *Service) EnsureUser(ctx context.Context, password string) (entity.User, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Auth.EnsureUser")
	defer endSpan()

	user, found, err := s.store.User(ctx)
	if err != nil || found {
		return user, false, err
	}

	trimmed := strings.TrimSpace(password)
	if trimmed == "" {
		return entity.User{}, false, nil
	}

	created, err := s.create(ctx, trimmed)
	if errors.Is(err, entity.ErrDuplicate) {
		// the other supervised process booted at the same time and won the write; its
		// password is the one printed, so this process adopts the row it found
		winner, _, readErr := s.store.User(ctx)

		return winner, false, readErr
	}

	if err != nil {
		return entity.User{}, false, err
	}

	return created, true, nil
}

// AdoptLegacyPassword takes over a hash an older build stored elsewhere, so the
// password an existing instance was claimed with keeps working after the upgrade.
func (s *Service) AdoptLegacyPassword(
	ctx context.Context,
	hash entity.PasswordHash,
) (entity.User, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Auth.AdoptLegacyPassword")
	defer endSpan()

	if hash == "" {
		return entity.User{}, false, nil
	}

	if _, found, err := s.store.User(ctx); err != nil || found {
		return entity.User{}, false, err
	}

	now := s.clock.Now()

	user, err := s.store.CreateUser(ctx, entity.User{
		PasswordHash:      hash,
		PasswordChangedAt: now,
		CreatedAt:         now,
	})
	if err != nil {
		return entity.User{}, false, err
	}

	return user, true, nil
}

func (s *Service) User(ctx context.Context) (entity.User, bool, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Auth.User")
	defer endSpan()

	return s.store.User(ctx)
}

// SetName renames the owner. The name identifies nobody, so it is not a credential
// change: no session is revoked and nothing is re-hashed.
func (s *Service) SetName(ctx context.Context, name string) (entity.User, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Auth.SetName")
	defer endSpan()

	if err := entity.ValidateName(name); err != nil {
		return entity.User{}, err
	}

	user, err := s.store.SetUserName(ctx, strings.TrimSpace(name),
		s.clock.Now().Format(constant.TimestampLayout))
	if err != nil {
		return entity.User{}, err
	}

	return user, nil
}

func (s *Service) SetPassword(ctx context.Context, current, next string) (entity.User, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Auth.SetPassword")
	defer endSpan()

	if _, err := s.Authenticate(ctx, current); err != nil {
		return entity.User{}, err
	}

	hash, err := entity.NewPasswordHash(strings.TrimSpace(next))
	if err != nil {
		return entity.User{}, err
	}

	now := s.clock.Now()

	user, err := s.store.SetUserPassword(ctx, hash, now)
	if err != nil {
		return entity.User{}, err
	}

	// a password that opens the door must also close the doors it opened
	if _, err := s.store.RevokeSessions(ctx, user.Ref, now); err != nil {
		return entity.User{}, err
	}

	return user, nil
}

func (s *Service) SignIn(
	ctx context.Context,
	password string,
	device Device,
) (entity.Session, string, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Auth.SignIn")
	defer endSpan()

	if _, err := s.Authenticate(ctx, password); err != nil {
		return entity.Session{}, "", err
	}

	return s.Issue(ctx, device)
}

// SyncPassword applies the instance password hash to a database's owner copy and revokes every
// session there; another database's owner change calls it so all databases keep the same password.
func (s *Service) SyncPassword(ctx context.Context, hash entity.PasswordHash) (entity.User, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Auth.SyncPassword")
	defer endSpan()

	now := s.clock.Now()

	user, err := s.store.SetUserPassword(ctx, hash, now)
	if err != nil {
		return entity.User{}, err
	}

	if _, err := s.store.RevokeSessions(ctx, user.Ref, now); err != nil {
		return entity.User{}, err
	}

	return user, nil
}

// Issue starts a session for a caller whose identity was proved another way:
// the setup wizard, which has just written the password it is signing in with.
func (s *Service) Issue(ctx context.Context, device Device) (entity.Session, string, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Auth.Issue")
	defer endSpan()

	user, found, err := s.store.User(ctx)
	if err != nil {
		return entity.Session{}, "", err
	}

	if !found {
		return entity.Session{}, "", fmt.Errorf("%w: no user to sign in", entity.ErrSetupRequired)
	}

	plain, err := newCredential()
	if err != nil {
		return entity.Session{}, "", err
	}

	now := s.clock.Now()

	session, err := s.store.InsertSession(ctx, entity.Session{
		UserRef:        user.Ref,
		CredentialHash: s.digestor.Digest(plain),
		UserAgent:      clip(device.UserAgent, userAgentBudget),
		IP:             clip(device.IP, ipBudget),
		CreatedAt:      now,
		ExpiresAt:      now.Add(SessionTTL),
	})
	if err != nil {
		return entity.Session{}, "", err
	}

	return session, plain, nil
}

// Verify answers the session behind a cookie credential. A revoked or expired
// session is not found: the row stays for the journal, the credential does not
// work. A session seen after TouchInterval slides forward, so a device that is
// used is never signed out mid-use.
func (s *Service) Verify(ctx context.Context, credential string) (Verification, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Auth.Verify")
	defer endSpan()

	trimmed := strings.TrimSpace(credential)
	if trimmed == "" {
		return Verification{}, nil
	}

	session, found, err := s.store.SessionByDigest(ctx, s.digestor.Digest(trimmed))
	if err != nil || !found {
		return Verification{}, err
	}

	now := s.clock.Now()
	if !session.Active(now) {
		return Verification{}, nil
	}

	refreshed := false

	if session.LastUsedAt == nil || now.Sub(*session.LastUsedAt) > TouchInterval {
		expires := now.Add(SessionTTL)
		if err := s.store.TouchSession(ctx, session.Ref, now, expires); err != nil {
			return Verification{}, err
		}

		session.LastUsedAt = &now
		session.ExpiresAt = expires
		refreshed = true
	}

	return Verification{Session: session, Found: true, Refreshed: refreshed}, nil
}

func (s *Service) List(
	ctx context.Context,
	filter entity.SessionFilter,
) ([]entity.Session, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Auth.List")
	defer endSpan()

	return s.store.ListSessions(ctx, filter)
}

func (s *Service) Revoke(ctx context.Context, ref string) (entity.Session, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Auth.Revoke")
	defer endSpan()

	session, found, err := s.store.RevokeSession(ctx, ref, s.clock.Now())
	if err != nil {
		return entity.Session{}, err
	}

	if !found {
		return entity.Session{}, fmt.Errorf("%w: session %s", entity.ErrNotFound, ref)
	}

	return session, nil
}

func (s *Service) RevokeAll(ctx context.Context) (int, error) {
	ctx, endSpan := telemetry.StartSpan(ctx, "Module.Auth.RevokeAll")
	defer endSpan()

	user, found, err := s.store.User(ctx)
	if err != nil || !found {
		return 0, err
	}

	return s.store.RevokeSessions(ctx, user.Ref, s.clock.Now())
}

func (s *Service) create(ctx context.Context, password string) (entity.User, error) {
	hash, err := entity.NewPasswordHash(password)
	if err != nil {
		return entity.User{}, err
	}

	now := s.clock.Now()

	return s.store.CreateUser(ctx, entity.User{
		PasswordHash:      hash,
		PasswordChangedAt: now,
		CreatedAt:         now,
	})
}

func newCredential() (string, error) {
	buf := make([]byte, credentialBytes)
	if _, err := rand.Read(buf); err != nil {
		return "", fmt.Errorf("session credential: %w", err)
	}

	return hex.EncodeToString(buf), nil
}

func clip(value string, limit int) string {
	trimmed := strings.TrimSpace(value)
	if len(trimmed) <= limit {
		return trimmed
	}

	return trimmed[:limit]
}
