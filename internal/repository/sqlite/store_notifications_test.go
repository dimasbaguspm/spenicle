package sqlite_test

import (
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

func requireNoError(t *testing.T, err error, label string) {
	t.Helper()

	if err != nil {
		t.Fatalf("%s: %v", label, err)
	}
}

func requireEqual[T comparable](t *testing.T, label string, got, want T) {
	t.Helper()

	if got != want {
		t.Fatalf("%s = %v, want %v", label, got, want)
	}
}

func requireTrue(t *testing.T, label string, ok bool) {
	t.Helper()

	if !ok {
		t.Fatalf("%s is false", label)
	}
}

func requireRows(t *testing.T, store *sqlite.Store, query string, want int, args ...any) {
	t.Helper()

	var count int
	if err := store.DB().QueryRowContext(t.Context(), query, args...).Scan(&count); err != nil {
		t.Fatalf("count rows: %v", err)
	}

	requireEqual(t, query, count, want)
}

func seedSession(t *testing.T, store *sqlite.Store, name string) entity.Session {
	t.Helper()

	ctx := t.Context()
	user, found, err := store.User(ctx)
	requireNoError(t, err, "user")

	if !found {
		user, err = store.CreateUser(ctx, entity.User{PasswordHash: "hash", Name: "Owner"})
		requireNoError(t, err, "create user")
	}

	now := time.Date(2026, time.December, 17, 10, 0, 0, 0, time.UTC)
	session, err := store.InsertSession(ctx, entity.Session{
		UserRef:        user.Ref,
		CredentialHash: name,
		UserAgent:      name,
		CreatedAt:      now,
		ExpiresAt:      now.Add(24 * time.Hour),
	})
	requireNoError(t, err, "insert session")

	return session
}

func TestPushSubscriptionUpsertReactivateAndCascade(t *testing.T) {
	store := newStore(t)
	ctx := t.Context()
	firstSession := seedSession(t, store, "first-device-agent")
	secondSession := seedSession(t, store, "second-device-agent")
	now := time.Date(2026, time.December, 17, 10, 0, 0, 0, time.UTC)

	first, created, err := store.UpsertPushSubscription(ctx, entity.PushSubscription{
		SessionRef:   firstSession.Ref,
		EndpointHash: "endpoint-a",
		Secrets:      "sealed-a",
	}, now)
	requireNoError(t, err, "insert subscription")
	requireTrue(t, "created", created)
	requireTrue(t, "first ref", first.Ref != "")
	requireRows(t, store, `SELECT COUNT(*) FROM audit_log WHERE entity_kind = ?`,
		1, constant.AuditEntityPushSubscription)

	same, created, err := store.UpsertPushSubscription(ctx, entity.PushSubscription{
		SessionRef:   firstSession.Ref,
		EndpointHash: "endpoint-a",
		Secrets:      "sealed-b",
	}, now.Add(time.Minute))
	requireNoError(t, err, "upsert same")
	requireTrue(t, "same is not created", !created)
	requireEqual(t, "same ref", same.Ref, first.Ref)
	requireEqual(t, "same secrets", same.Secrets, "sealed-a")
	requireRows(t, store, `SELECT COUNT(*) FROM audit_log WHERE entity_kind = ?`,
		1, constant.AuditEntityPushSubscription)

	revoked, found, err := store.RevokePushSubscription(ctx, first.Ref, now.Add(2*time.Minute))
	requireNoError(t, err, "revoke")
	requireTrue(t, "find revoked", found)
	requireTrue(t, "revoked at", revoked.RevokedAt != nil)

	again, found, err := store.RevokePushSubscription(ctx, first.Ref, now.Add(3*time.Minute))
	requireNoError(t, err, "revoke again")
	requireTrue(t, "find revoked again", found)
	requireTrue(t, "revoked again at", again.RevokedAt != nil)
	requireRows(t, store, `SELECT COUNT(*) FROM audit_log WHERE entity_kind = ? AND action = ?`,
		1, constant.AuditEntityPushSubscription, constant.AuditActionRevoke)

	active, err := store.ListActivePushSubscriptions(ctx, firstSession.Ref)
	requireNoError(t, err, "list active after revoke")
	requireEqual(t, "active after revoke", len(active), 0)

	reactivated, created, err := store.UpsertPushSubscription(ctx, entity.PushSubscription{
		SessionRef:   secondSession.Ref,
		EndpointHash: "endpoint-a",
		Secrets:      "sealed-c",
	}, now.Add(4*time.Minute))
	requireNoError(t, err, "reactivate")
	requireTrue(t, "reactivated is not created", !created)
	requireEqual(t, "reactivated ref", reactivated.Ref, first.Ref)
	requireEqual(t, "reactivated session", reactivated.SessionRef, secondSession.Ref)
	requireTrue(t, "reactivated not revoked", reactivated.RevokedAt == nil)
	requireEqual(t, "reactivated secrets", reactivated.Secrets, "sealed-c")

	active, err = store.ListActivePushSubscriptions(ctx, secondSession.Ref)
	requireNoError(t, err, "list active for second")
	requireEqual(t, "active for second", len(active), 1)
	requireEqual(t, "active ref", active[0].Ref, first.Ref)

	_, sessionFound, err := store.RevokeSession(ctx, secondSession.Ref, now.Add(5*time.Minute))
	requireNoError(t, err, "revoke session")
	requireTrue(t, "session found", sessionFound)

	stored, found, err := store.PushSubscriptionByRef(ctx, first.Ref)
	requireNoError(t, err, "read subscription")
	requireTrue(t, "subscription found", found)
	requireTrue(t, "subscription revoked by cascade", stored.RevokedAt != nil)
}

func TestRevokeSessionsRevokesEveryPushSubscription(t *testing.T) {
	store := newStore(t)
	ctx := t.Context()
	firstSession := seedSession(t, store, "one-agent")
	secondSession := seedSession(t, store, "two-agent")
	now := time.Date(2026, time.December, 17, 10, 0, 0, 0, time.UTC)

	for index, session := range []entity.Session{firstSession, secondSession} {
		_, _, err := store.UpsertPushSubscription(ctx, entity.PushSubscription{
			SessionRef:   session.Ref,
			EndpointHash: "endpoint-" + string(rune('a'+index)),
			Secrets:      "sealed",
		}, now)
		requireNoError(t, err, "subscription")
	}

	user, _, err := store.User(ctx)
	requireNoError(t, err, "user")

	_, err = store.RevokeSessions(ctx, user.Ref, now.Add(time.Minute))
	requireNoError(t, err, "revoke all sessions")

	active, err := store.ListActivePushSubscriptions(ctx, "")
	requireNoError(t, err, "list active")
	requireEqual(t, "active after revoke all", len(active), 0)
}

func TestNotificationPreferencesStartEmptyAndAuditChanges(t *testing.T) {
	store := newStore(t)
	ctx := t.Context()
	now := time.Date(2026, time.December, 17, 10, 0, 0, 0, time.UTC)

	stored, err := store.ListNotificationPreferences(ctx)
	requireNoError(t, err, "list")
	requireEqual(t, "seeded preferences", len(stored), 0)

	first, err := store.SaveNotificationPreference(ctx, entity.NotificationPreference{
		Kind: "future.action", Enabled: true, UpdatedAt: now,
	})
	requireNoError(t, err, "save")
	requireTrue(t, "enabled", first.Enabled)
	requireTrue(t, "ref", first.Ref != "")
	requireRows(t, store, `SELECT COUNT(*) FROM audit_log WHERE entity_kind = ?`,
		1, constant.AuditEntityNotificationPreference)

	same, err := store.SaveNotificationPreference(ctx, entity.NotificationPreference{
		Kind: "future.action", Enabled: true, UpdatedAt: now.Add(time.Minute),
	})
	requireNoError(t, err, "save same")
	requireTrue(t, "still enabled", same.Enabled)
	requireEqual(t, "same ref", same.Ref, first.Ref)
	requireRows(t, store, `SELECT COUNT(*) FROM audit_log WHERE entity_kind = ?`,
		1, constant.AuditEntityNotificationPreference)

	updated, err := store.SaveNotificationPreference(ctx, entity.NotificationPreference{
		Kind: "future.action", Enabled: false, UpdatedAt: now.Add(2 * time.Minute),
	})
	requireNoError(t, err, "update")
	requireTrue(t, "disabled", !updated.Enabled)
	requireEqual(t, "updated ref", updated.Ref, first.Ref)
	requireRows(t, store, `SELECT COUNT(*) FROM audit_log WHERE entity_kind = ? AND action = ?`,
		1, constant.AuditEntityNotificationPreference, constant.AuditActionUpdate)

	listed, err := store.ListNotificationPreferences(ctx)
	requireNoError(t, err, "list after writes")
	requireEqual(t, "listed length", len(listed), 1)
	requireEqual(t, "listed kind", listed[0].Kind, "future.action")
	requireTrue(t, "listed disabled", !listed[0].Enabled)
}

func TestNotificationOutboxLifecycle(t *testing.T) {
	store := newStore(t)
	ctx := t.Context()
	session := seedSession(t, store, "outbox-agent")
	now := time.Date(2026, time.December, 17, 10, 0, 0, 0, time.UTC)

	subscription, _, err := store.UpsertPushSubscription(ctx, entity.PushSubscription{
		SessionRef: session.Ref, EndpointHash: "endpoint-outbox", Secrets: "sealed",
	}, now)
	requireNoError(t, err, "subscription")

	delivery := entity.NotificationDelivery{
		SubscriptionRef: subscription.Ref,
		Kind:            constant.NotificationKindTest,
		DedupeKey:       "test:dedupe",
		Payload:         `{"title":"Spenicle"}`,
		AvailableAt:     now,
		ExpiresAt:       now.Add(time.Hour),
		CreatedAt:       now,
	}

	inserted, err := store.EnqueueNotificationDeliveries(ctx, []entity.NotificationDelivery{delivery})
	requireNoError(t, err, "enqueue")
	requireEqual(t, "enqueued", inserted, 1)

	duplicate, err := store.EnqueueNotificationDeliveries(ctx, []entity.NotificationDelivery{delivery})
	requireNoError(t, err, "duplicate enqueue")
	requireEqual(t, "duplicate enqueued", duplicate, 0)

	recent, found, err := store.LatestTestCreatedAt(ctx, session.Ref)
	requireNoError(t, err, "latest test")
	requireTrue(t, "latest test found", found)
	requireTrue(t, "latest test time", recent.Equal(now))

	claimed, err := store.ClaimDueNotifications(ctx, now.Add(time.Minute), now, 10)
	requireNoError(t, err, "claim")
	requireEqual(t, "claimed", len(claimed), 1)
	requireEqual(t, "claimed status", claimed[0].Status, constant.NotificationStatusSending)
	requireEqual(t, "claimed attempts", claimed[0].Attempts, 1)

	next := now.Add(2 * time.Minute)
	requireNoError(t, store.MarkNotificationRetry(ctx, claimed[0].Ref, next, "503"), "retry")

	early, err := store.ClaimDueNotifications(ctx, now.Add(90*time.Second), now, 10)
	requireNoError(t, err, "early claim")
	requireEqual(t, "early claim rows", len(early), 0)

	reclaimed, err := store.ClaimDueNotifications(ctx, next, now, 10)
	requireNoError(t, err, "reclaim")
	requireEqual(t, "reclaimed rows", len(reclaimed), 1)
	requireEqual(t, "reclaimed attempts", reclaimed[0].Attempts, 2)

	requireNoError(t, store.MarkNotificationSent(ctx, reclaimed[0].Ref, next.Add(time.Second)), "sent")

	after, err := store.ClaimDueNotifications(ctx, next.Add(time.Minute), now, 10)
	requireNoError(t, err, "claim after sent")
	requireEqual(t, "claim after sent rows", len(after), 0)

	expired := delivery
	expired.DedupeKey = "test:expired"
	expired.ExpiresAt = now.Add(30 * time.Second)

	_, err = store.EnqueueNotificationDeliveries(ctx, []entity.NotificationDelivery{expired})
	requireNoError(t, err, "enqueue expired")

	stale, err := store.ClaimDueNotifications(ctx, now.Add(2*time.Hour), now, 10)
	requireNoError(t, err, "claim expired")
	requireEqual(t, "claim expired rows", len(stale), 0)
	requireRows(t, store, `SELECT COUNT(*) FROM notification_outbox WHERE status = ?`,
		1, constant.NotificationStatusExpired)

	pruned, err := store.PruneNotifications(ctx, next.Add(2*time.Hour))
	requireNoError(t, err, "prune")
	requireTrue(t, "pruned at least one row", pruned >= 1)
}
