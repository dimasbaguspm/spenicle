package notifications_test

import (
	"crypto/ecdh"
	"crypto/rand"
	"encoding/base64"
	"errors"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/seal"
	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/notifications"
	"github.com/dimasbaguspm/spenicle/internal/repository/push"
	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

const testSecret = "notifications-test-secret-0123456789"

type fixedClock struct{ at time.Time }

func (c fixedClock) Now() time.Time { return c.at }

func testStore(t *testing.T) (*sqlite.Store, *seal.AES, entity.Session) {
	t.Helper()

	ctx := t.Context()
	store, err := sqlite.New(ctx, sqlite.Config{Path: filepath.Join(t.TempDir(), "test.db")})
	if err != nil {
		t.Fatalf("open store: %v", err)
	}

	t.Cleanup(func() { _ = store.Close(ctx) })

	if migrateErr := sqlite.Migrate(ctx, store.DB()); migrateErr != nil {
		t.Fatalf("migrate: %v", migrateErr)
	}

	sealer, err := seal.New(testSecret)
	if err != nil {
		t.Fatalf("sealer: %v", err)
	}

	user, err := store.CreateUser(ctx, entity.User{PasswordHash: "hash", Name: "Owner"})
	if err != nil {
		t.Fatalf("user: %v", err)
	}

	now := time.Date(2026, time.December, 17, 10, 0, 0, 0, time.UTC)
	session, err := store.InsertSession(ctx, entity.Session{
		UserRef:        user.Ref,
		CredentialHash: "credential-" + t.Name(),
		UserAgent:      "notifications-test",
		CreatedAt:      now,
		ExpiresAt:      now.Add(24 * time.Hour),
	})
	if err != nil {
		t.Fatalf("session: %v", err)
	}

	return store, sealer, session
}

func validSubscription(t *testing.T) (string, string, string) {
	t.Helper()

	key, err := ecdh.P256().GenerateKey(rand.Reader)
	if err != nil {
		t.Fatalf("key: %v", err)
	}

	auth := make([]byte, 16)
	if _, err := rand.Read(auth); err != nil {
		t.Fatalf("auth: %v", err)
	}

	return "https://fcm.googleapis.com/fcm/send/test-" + t.Name(),
		base64.RawURLEncoding.EncodeToString(key.PublicKey().Bytes()),
		base64.RawURLEncoding.EncodeToString(auth)
}

func testService(
	t *testing.T,
	store *sqlite.Store,
	sealer *seal.AES,
	actions []notifications.Action,
	at time.Time,
) (*notifications.Service, *push.KeyPair) {
	t.Helper()

	key, err := notifications.EnsureVAPID(t.Context(), store, sealer)
	if err != nil {
		t.Fatalf("vapid: %v", err)
	}

	return notifications.New(store, sealer, key, actions, fixedClock{at: at}), key
}

func TestEnsureVAPIDIsStableAndRegistryStartsEmpty(t *testing.T) {
	store, sealer, _ := testStore(t)
	ctx := t.Context()
	now := time.Date(2026, time.December, 17, 10, 0, 0, 0, time.UTC)

	first, err := notifications.EnsureVAPID(ctx, store, sealer)
	if err != nil {
		t.Fatalf("first vapid: %v", err)
	}

	second, err := notifications.EnsureVAPID(ctx, store, sealer)
	if err != nil {
		t.Fatalf("second vapid: %v", err)
	}

	if first.Public() != second.Public() {
		t.Fatalf("vapid key changed: %s vs %s", first.Public(), second.Public())
	}

	service := notifications.New(store, sealer, first, nil, fixedClock{at: now})
	state, err := service.State(ctx)
	if err != nil {
		t.Fatalf("state: %v", err)
	}

	if state.PublicKey != first.Public() {
		t.Fatal("state public key mismatch")
	}

	if state.Actions == nil || len(state.Actions) != 0 {
		t.Fatalf("production actions = %#v, want empty non-nil slice", state.Actions)
	}

	if _, err := service.SetPreference(ctx, "anything", true); !errors.Is(err, notifications.ErrUnknownAction) {
		t.Fatalf("unknown action error = %v", err)
	}
}

func TestPreferencesUseRegistryDefaults(t *testing.T) {
	store, sealer, _ := testStore(t)
	ctx := t.Context()
	now := time.Date(2026, time.December, 17, 10, 0, 0, 0, time.UTC)
	service, _ := testService(t, store, sealer, []notifications.Action{
		{Kind: "capture.ready", Default: true},
		{Kind: "report.daily", Default: false},
	}, now)

	state, err := service.State(ctx)
	requireNoError(t, err, "state")
	requireEqual(t, "actions count", len(state.Actions), 2)
	requireEqual(t, "capture.ready default", state.Actions[0].Enabled, true)
	requireEqual(t, "report.daily default", state.Actions[1].Enabled, false)

	saved, err := service.SetPreference(ctx, "report.daily", true)
	requireNoError(t, err, "save")
	requireEqual(t, "saved kind", saved.Kind, "report.daily")
	requireEqual(t, "saved enabled", saved.Enabled, true)
}

func TestPreferencesAuditChanges(t *testing.T) {
	store, sealer, _ := testStore(t)
	ctx := t.Context()
	now := time.Date(2026, time.December, 17, 10, 0, 0, 0, time.UTC)
	service, _ := testService(t, store, sealer, []notifications.Action{
		{Kind: "report.daily", Default: false},
	}, now)

	_, err := service.SetPreference(ctx, "report.daily", true)
	requireNoError(t, err, "save")
	requireEqual(t, "create audit", auditCount(t, store,
		constant.AuditEntityNotificationPreference, constant.AuditActionCreate), 1)

	_, err = service.SetPreference(ctx, "report.daily", true)
	requireNoError(t, err, "idempotent save")
	requireEqual(t, "no-op create audit", auditCount(t, store,
		constant.AuditEntityNotificationPreference, constant.AuditActionCreate), 1)

	_, err = service.SetPreference(ctx, "report.daily", false)
	requireNoError(t, err, "update save")
	requireEqual(t, "update audit", auditCount(t, store,
		constant.AuditEntityNotificationPreference, constant.AuditActionUpdate), 1)
}

func TestRegisterValidatesAndRevokes(t *testing.T) {
	store, sealer, session := testStore(t)
	ctx := t.Context()
	now := time.Date(2026, time.December, 17, 10, 0, 0, 0, time.UTC)
	service, _ := testService(t, store, sealer, nil, now)
	endpoint, p256dh, auth := validSubscription(t)

	invalid := []notifications.RegisterInput{
		{SessionRef: session.Ref, Endpoint: "https://example.com/push", P256dh: p256dh, Auth: auth},
		{SessionRef: session.Ref, Endpoint: endpoint, P256dh: "bad", Auth: auth},
		{SessionRef: session.Ref, Endpoint: endpoint, P256dh: p256dh, Auth: "bad"},
		{SessionRef: "", Endpoint: endpoint, P256dh: p256dh, Auth: auth},
	}

	for _, input := range invalid {
		if _, _, err := service.RegisterSubscription(ctx, input); !errors.Is(err, notifications.ErrInvalidSubscription) {
			t.Fatalf("input %+v error = %v, want invalid subscription", input, err)
		}
	}

	saved, _, err := service.RegisterSubscription(ctx, notifications.RegisterInput{
		SessionRef: session.Ref, Endpoint: endpoint, P256dh: p256dh, Auth: auth,
	})
	if err != nil {
		t.Fatalf("register: %v", err)
	}

	if saved.Ref == "" || saved.Secrets == "" || strings.Contains(saved.Secrets, endpoint) {
		t.Fatalf("saved subscription = %+v", saved)
	}

	revoked, err := service.RevokeSubscription(ctx, saved.Ref)
	if err != nil || revoked.RevokedAt == nil {
		t.Fatalf("revoke = %+v err=%v", revoked, err)
	}

	if _, err := service.RevokeSubscription(ctx, "ffffffffffffffffffffffffffffffff"); !errors.Is(err, entity.ErrNotFound) {
		t.Fatalf("unknown revoke error = %v", err)
	}
}

func TestSendTestRatesAndRequiresSubscription(t *testing.T) {
	store, sealer, session := testStore(t)
	ctx := t.Context()
	now := time.Date(2026, time.December, 17, 10, 0, 0, 0, time.UTC)
	keys, err := notifications.EnsureVAPID(ctx, store, sealer)
	if err != nil {
		t.Fatalf("vapid: %v", err)
	}

	clock := &mutableClock{at: now}
	service := notifications.New(store, sealer, keys, nil, clock)

	if _, sendErr := service.SendTest(ctx, session.Ref); !errors.Is(sendErr, notifications.ErrNoSubscription) {
		t.Fatalf("no subscription error = %v", sendErr)
	}

	endpoint, p256dh, auth := validSubscription(t)
	if _, _, registerErr := service.RegisterSubscription(ctx, notifications.RegisterInput{
		SessionRef: session.Ref, Endpoint: endpoint, P256dh: p256dh, Auth: auth,
	}); registerErr != nil {
		t.Fatalf("register: %v", registerErr)
	}

	queued, err := service.SendTest(ctx, session.Ref)
	if err != nil || queued != 1 {
		t.Fatalf("send test = %d err=%v", queued, err)
	}

	if _, err := service.SendTest(ctx, session.Ref); !errors.Is(err, notifications.ErrRateLimited) {
		t.Fatalf("rate limit error = %v", err)
	}

	clock.at = now.Add(notifications.TestRateLimit + time.Second)
	if queued, err := service.SendTest(ctx, session.Ref); err != nil || queued != 1 {
		t.Fatalf("send after window = %d err=%v", queued, err)
	}
}

func TestSendTestReachesEveryActiveDevice(t *testing.T) {
	store, sealer, firstSession := testStore(t)
	ctx := t.Context()
	now := time.Date(2026, time.December, 17, 10, 0, 0, 0, time.UTC)

	user, found, err := store.User(ctx)
	requireNoError(t, err, "user")
	requireTrue(t, "owner exists", found)

	secondSession, err := store.InsertSession(ctx, entity.Session{
		UserRef:        user.Ref,
		CredentialHash: "notifications-second-device",
		UserAgent:      "notifications-test-phone",
		CreatedAt:      now,
		ExpiresAt:      now.Add(24 * time.Hour),
	})
	requireNoError(t, err, "second session")

	service, _ := testService(t, store, sealer, nil, now)

	endpoint, p256dh, auth := validSubscription(t)
	first, _, err := service.RegisterSubscription(ctx, notifications.RegisterInput{
		SessionRef: firstSession.Ref, Endpoint: endpoint, P256dh: p256dh, Auth: auth,
	})
	requireNoError(t, err, "first subscription")

	second, _, err := service.RegisterSubscription(ctx, notifications.RegisterInput{
		SessionRef: secondSession.Ref, Endpoint: endpoint + "-other", P256dh: p256dh, Auth: auth,
	})
	requireNoError(t, err, "second subscription")

	queued, err := service.SendTest(ctx, firstSession.Ref)
	requireNoError(t, err, "send test")
	requireEqual(t, "queued rows", queued, 2)

	var targets int
	err = store.DB().QueryRowContext(ctx, `
		SELECT COUNT(DISTINCT subscription_ref) FROM notification_outbox
		WHERE kind = ? AND subscription_ref IN (?, ?)`,
		constant.NotificationKindTest, first.Ref, second.Ref).Scan(&targets)
	requireNoError(t, err, "outbox targets")
	requireEqual(t, "targeted subscriptions", targets, 2)

	if _, sendErr := service.SendTest(ctx, secondSession.Ref); !errors.Is(sendErr, notifications.ErrRateLimited) {
		t.Fatalf("second device rate limit error = %v", sendErr)
	}
}

func TestEnqueueRespectsPreferenceAndDedupe(t *testing.T) {
	store, sealer, session := testStore(t)
	ctx := t.Context()
	now := time.Date(2026, time.December, 17, 10, 0, 0, 0, time.UTC)
	service, _ := testService(t, store, sealer, []notifications.Action{
		{Kind: "spend.limit", Default: false},
	}, now)

	endpoint, p256dh, auth := validSubscription(t)
	if _, _, registerErr := service.RegisterSubscription(ctx, notifications.RegisterInput{
		SessionRef: session.Ref, Endpoint: endpoint, P256dh: p256dh, Auth: auth,
	}); registerErr != nil {
		t.Fatalf("register: %v", registerErr)
	}

	message := entity.NotificationMessage{Title: "Limit", Body: "Over limit", URL: "/analytics"}

	if queued, err := service.Notify(ctx, "spend.limit", "spend:category:2026-12", message); err != nil || queued != 0 {
		t.Fatalf("disabled notify = %d err=%v", queued, err)
	}

	if _, err := service.SetPreference(ctx, "spend.limit", true); err != nil {
		t.Fatalf("enable: %v", err)
	}

	if queued, err := service.Notify(ctx, "spend.limit", "spend:category:2026-12", message); err != nil || queued != 1 {
		t.Fatalf("enabled notify = %d err=%v", queued, err)
	}

	if queued, err := service.Notify(ctx, "spend.limit", "spend:category:2026-12", message); err != nil || queued != 0 {
		t.Fatalf("duplicate notify = %d err=%v", queued, err)
	}

	if _, err := service.Notify(ctx, "unknown", "key", message); !errors.Is(err, notifications.ErrUnknownAction) {
		t.Fatalf("unknown kind error = %v", err)
	}

	if _, err := service.Notify(ctx, "spend.limit", "", message); !errors.Is(err, notifications.ErrInvalidNotification) {
		t.Fatalf("empty dedupe error = %v", err)
	}
}

func auditCount(t *testing.T, store *sqlite.Store, kind, action string) int {
	t.Helper()

	var count int
	if err := store.DB().QueryRowContext(t.Context(),
		`SELECT COUNT(*) FROM audit_log WHERE entity_kind = ? AND action = ?`, kind, action,
	).Scan(&count); err != nil {
		t.Fatalf("count audit: %v", err)
	}

	return count
}

type mutableClock struct{ at time.Time }

func (c *mutableClock) Now() time.Time { return c.at }
