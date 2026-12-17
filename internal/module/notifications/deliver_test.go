package notifications_test

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/notifications"
	"github.com/dimasbaguspm/spenicle/internal/repository/push"
	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

type fakeSender struct {
	results []push.Result
	errs    []error
	calls   int
	last    push.Subscription
	payload []byte
}

func (f *fakeSender) Send(
	_ context.Context,
	subscription push.Subscription,
	payload []byte,
) (push.Result, error) {
	index := f.calls
	f.calls++
	f.last = subscription
	f.payload = append([]byte(nil), payload...)

	var err error
	if index < len(f.errs) {
		err = f.errs[index]
	}

	result := push.Result{Status: 201}
	if index < len(f.results) {
		result = f.results[index]
	}

	return result, err
}

type deliveryFixture struct {
	store     *sqlite.Store
	service   *notifications.Service
	deliverer *notifications.Deliverer
	sender    *fakeSender
	session   entity.Session
	now       time.Time
}

func setupDelivery(t *testing.T) deliveryFixture {
	t.Helper()

	store, sealer, session := testStore(t)
	ctx := t.Context()
	now := time.Date(2026, time.December, 17, 10, 0, 0, 0, time.UTC)
	key, err := notifications.EnsureVAPID(ctx, store, sealer)
	requireNoError(t, err, "vapid")

	service := notifications.New(store, sealer, key, nil, fixedClock{at: now})
	endpoint, p256dh, auth := validSubscription(t)

	_, _, err = service.RegisterSubscription(ctx, notifications.RegisterInput{
		SessionRef: session.Ref, Endpoint: endpoint, P256dh: p256dh, Auth: auth,
	})
	requireNoError(t, err, "register")

	sender := &fakeSender{}

	return deliveryFixture{
		store:     store,
		service:   service,
		deliverer: notifications.NewDeliverer(store, sealer, sender),
		sender:    sender,
		session:   session,
		now:       now,
	}
}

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

func requireSummary(t *testing.T, got, want notifications.DeliverySummary) {
	t.Helper()

	if got != want {
		t.Fatalf("summary = %+v, want %+v", got, want)
	}
}

func TestDelivererSendsAndRecordsSuccess(t *testing.T) {
	fx := setupDelivery(t)
	ctx := t.Context()

	_, err := fx.service.SendTest(ctx, fx.session.Ref)
	requireNoError(t, err, "send test")

	summary, err := fx.deliverer.Run(ctx, fx.now.Add(time.Minute), 10)
	requireNoError(t, err, "deliver")
	requireSummary(t, summary, notifications.DeliverySummary{Sent: 1})
	requireEqual(t, "sender calls", fx.sender.calls, 1)
	requireTrue(t, "sender endpoint", fx.sender.last.Endpoint != "")
	requireTrue(t, "sender payload", len(fx.sender.payload) > 0)
	requireEqual(t, "outbox status", outboxStatus(t, fx.store), constant.NotificationStatusSent)

	var lastSuccess string
	err = fx.store.DB().QueryRowContext(ctx,
		`SELECT last_success_at FROM push_subscriptions`).Scan(&lastSuccess)
	requireNoError(t, err, "last_success_at")
	requireEqual(t, "last_success_at value", lastSuccess,
		fx.now.Add(time.Minute).Format(constant.TimestampLayout))
}

func TestDelivererPrunesTerminalRows(t *testing.T) {
	fx := setupDelivery(t)
	ctx := t.Context()

	_, err := fx.service.SendTest(ctx, fx.session.Ref)
	requireNoError(t, err, "send test")

	_, err = fx.deliverer.Run(ctx, fx.now.Add(time.Minute), 10)
	requireNoError(t, err, "deliver")

	pruned, err := fx.deliverer.Prune(ctx, fx.now.Add(notifications.PruneRetention+2*time.Minute))
	requireNoError(t, err, "prune")
	requireEqual(t, "pruned", pruned, 1)
	requireEqual(t, "outbox rows after prune", outboxCount(t, fx.store), 0)
}

func TestDelivererRetriesAndThenSends(t *testing.T) {
	fx := setupDelivery(t)
	ctx := t.Context()
	fx.sender.results = []push.Result{
		{Status: 503, RetryAfter: 5 * time.Second},
		{Status: 201},
	}

	_, err := fx.service.SendTest(ctx, fx.session.Ref)
	requireNoError(t, err, "send test")

	first, err := fx.deliverer.Run(ctx, fx.now.Add(time.Minute), 10)
	requireNoError(t, err, "first attempt")
	requireSummary(t, first, notifications.DeliverySummary{Retried: 1})
	requireEqual(t, "status after retry", outboxStatus(t, fx.store), constant.NotificationStatusQueued)

	early, err := fx.deliverer.Run(ctx, fx.now.Add(time.Minute+3*time.Second), 10)
	requireNoError(t, err, "early attempt")
	requireSummary(t, early, notifications.DeliverySummary{})

	second, err := fx.deliverer.Run(ctx, fx.now.Add(time.Minute+6*time.Second), 10)
	requireNoError(t, err, "second attempt")
	requireSummary(t, second, notifications.DeliverySummary{Sent: 1})
	requireEqual(t, "sender calls", fx.sender.calls, 2)
}

func TestDelivererRevokesGoneSubscription(t *testing.T) {
	fx := setupDelivery(t)
	ctx := t.Context()
	fx.sender.results = []push.Result{{Status: 410}}

	_, err := fx.service.SendTest(ctx, fx.session.Ref)
	requireNoError(t, err, "send test")

	summary, err := fx.deliverer.Run(ctx, fx.now.Add(time.Minute), 10)
	requireNoError(t, err, "deliver")
	requireSummary(t, summary, notifications.DeliverySummary{Failed: 1})
	requireEqual(t, "status", outboxStatus(t, fx.store), constant.NotificationStatusFailed)

	var revoked string
	err = fx.store.DB().QueryRowContext(ctx,
		`SELECT revoked_at FROM push_subscriptions`).Scan(&revoked)
	requireNoError(t, err, "revoked_at")
	requireTrue(t, "subscription revoked", revoked != "")
}

func TestDelivererFailsAfterMaxAttempts(t *testing.T) {
	fx := setupDelivery(t)
	ctx := t.Context()

	for range notifications.MaxAttempts {
		fx.sender.results = append(fx.sender.results, push.Result{Status: 503})
	}

	_, err := fx.service.SendTest(ctx, fx.session.Ref)
	requireNoError(t, err, "send test")

	for attempt := 1; attempt <= notifications.MaxAttempts; attempt++ {
		at := fx.now.Add(time.Hour * time.Duration(attempt*2))
		summary, runErr := fx.deliverer.Run(ctx, at, 10)
		requireNoError(t, runErr, "attempt")

		if attempt < notifications.MaxAttempts {
			requireSummary(t, summary, notifications.DeliverySummary{Retried: 1})
		} else {
			requireSummary(t, summary, notifications.DeliverySummary{Failed: 1})
		}
	}

	requireEqual(t, "sender calls", fx.sender.calls, notifications.MaxAttempts)
	requireEqual(t, "status", outboxStatus(t, fx.store), constant.NotificationStatusFailed)
}

func TestDelivererMarksExpiredRows(t *testing.T) {
	fx := setupDelivery(t)
	ctx := t.Context()

	_, err := fx.service.SendTest(ctx, fx.session.Ref)
	requireNoError(t, err, "send test")

	summary, err := fx.deliverer.Run(ctx, fx.now.Add(notifications.DefaultExpiry+time.Minute), 10)
	requireNoError(t, err, "deliver")
	requireSummary(t, summary, notifications.DeliverySummary{})
	requireEqual(t, "sender calls", fx.sender.calls, 0)
	requireEqual(t, "status", outboxStatus(t, fx.store), constant.NotificationStatusExpired)
}

func TestDelivererTreatsTransportErrorAsRetry(t *testing.T) {
	fx := setupDelivery(t)
	ctx := t.Context()
	fx.sender.errs = []error{errors.New("network down")}

	_, err := fx.service.SendTest(ctx, fx.session.Ref)
	requireNoError(t, err, "send test")

	summary, err := fx.deliverer.Run(ctx, fx.now.Add(time.Minute), 10)
	requireNoError(t, err, "deliver")
	requireSummary(t, summary, notifications.DeliverySummary{Retried: 1})
}

func outboxStatus(t *testing.T, store *sqlite.Store) string {
	t.Helper()

	var status string
	if err := store.DB().QueryRowContext(t.Context(),
		`SELECT status FROM notification_outbox ORDER BY id DESC LIMIT 1`).Scan(&status); err != nil {
		t.Fatalf("outbox status: %v", err)
	}

	return status
}

func outboxCount(t *testing.T, store *sqlite.Store) int {
	t.Helper()

	var count int
	if err := store.DB().QueryRowContext(t.Context(),
		`SELECT COUNT(*) FROM notification_outbox`).Scan(&count); err != nil {
		t.Fatalf("outbox count: %v", err)
	}

	return count
}
