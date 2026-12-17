package notifications_test

import (
	"context"
	"encoding/json"
	"strings"
	"testing"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/constant"
	"github.com/dimasbaguspm/spenicle/internal/entity"
	"github.com/dimasbaguspm/spenicle/internal/module/captures"
	"github.com/dimasbaguspm/spenicle/internal/module/ledger"
	"github.com/dimasbaguspm/spenicle/internal/module/notifications"
	"github.com/dimasbaguspm/spenicle/internal/repository/sqlite"
)

type idrBase struct{}

func (idrBase) BaseCurrency(context.Context) (string, error) { return "IDR", nil }

type triggerFixture struct {
	store          *sqlite.Store
	notification   *notifications.Service
	ledger         ledger.Contract
	captures       captures.Contract
	asset, expense entity.Account
	session        entity.Session
}

func triggerServices(t *testing.T) triggerFixture {
	t.Helper()

	store, sealer, session := testStore(t)
	ctx := t.Context()
	now := time.Date(2026, 12, 17, 10, 0, 0, 0, time.UTC)
	key, err := notifications.EnsureVAPID(ctx, store, sealer)
	requireNoError(t, err, "vapid")

	notificationService := notifications.New(store, sealer, key, notifications.DefaultActions(), fixedClock{at: now})
	ledgerService := ledger.New(store, store, store, idrBase{}, nil, fixedClock{at: now}, notificationService)
	captureService := captures.New(store, ledgerService, sealer, nil, store, nil, store,
		fixedClock{at: now}, notificationService)

	asset, err := store.CreateAccountWithParent(ctx, "Cash", "asset", "IDR", "", "")
	requireNoError(t, err, "asset")
	expense, err := store.CreateAccountWithParent(ctx, "Food", "expense", "IDR", "", "")
	requireNoError(t, err, "expense")

	endpoint, p256dh, auth := validSubscription(t)
	_, _, err = notificationService.RegisterSubscription(ctx, notifications.RegisterInput{
		SessionRef: session.Ref, Endpoint: endpoint, P256dh: p256dh, Auth: auth,
	})
	requireNoError(t, err, "register")
	_, err = notificationService.SetPreference(ctx, constant.NotificationKindCaptureReady, true)
	requireNoError(t, err, "enable capture")
	_, err = notificationService.SetPreference(ctx, constant.NotificationKindEntryPosted, true)
	requireNoError(t, err, "enable entry")

	return triggerFixture{
		store: store, notification: notificationService, ledger: ledgerService,
		captures: captureService, asset: asset, expense: expense, session: session,
	}
}

func notificationRows(t *testing.T, store *sqlite.Store) []entity.NotificationDelivery {
	t.Helper()

	rows, err := store.DB().QueryContext(t.Context(),
		`SELECT kind, dedupe_key, payload FROM notification_outbox ORDER BY id`)
	requireNoError(t, err, "select outbox")
	defer func() { _ = rows.Close() }()

	out := make([]entity.NotificationDelivery, 0)
	for rows.Next() {
		var delivery entity.NotificationDelivery
		requireNoError(t, rows.Scan(&delivery.Kind, &delivery.DedupeKey, &delivery.Payload), "scan outbox")
		out = append(out, delivery)
	}
	requireNoError(t, rows.Err(), "iterate outbox")

	return out
}

func TestCaptureReadyNotificationEnqueuedWhenCaptureIsPending(t *testing.T) {
	fx := triggerServices(t)
	ctx := t.Context()

	capture, created, err := fx.captures.Create(ctx, captures.CreateInput{
		IdempotencyKey: "manual-1",
		Kind:           constant.CaptureKindManual,
		RawText:        "coffee",
	})
	requireNoError(t, err, "create capture")
	requireTrue(t, "created", created)

	rows := notificationRows(t, fx.store)
	requireEqual(t, "outbox rows", len(rows), 1)
	requireEqual(t, "kind", rows[0].Kind, constant.NotificationKindCaptureReady)
	requireEqual(t, "dedupe", rows[0].DedupeKey, constant.NotificationKindCaptureReady+":"+capture.Ref)
	requireTrue(t, "payload url", strings.Contains(rows[0].Payload, `/manage/captures/`+capture.Ref))

	var message entity.NotificationMessage
	requireNoError(t, json.Unmarshal([]byte(rows[0].Payload), &message), "decode capture payload")
	requireEqual(t, "capture body", message.Body, "coffee")
	requireEqual(t, "capture actions", len(message.Actions), 2)
	requireEqual(t, "capture review url", message.Actions[0].URL, "/manage/captures/"+capture.Ref)
	requireEqual(t, "capture draft url", message.Actions[1].URL,
		"/manage/captures/"+capture.Ref+"/draft")

	_, created, err = fx.captures.Create(ctx, captures.CreateInput{
		IdempotencyKey: "manual-1",
		Kind:           constant.CaptureKindManual,
		RawText:        "coffee",
	})
	requireNoError(t, err, "replay capture")
	requireTrue(t, "replay is not created", !created)
	requireEqual(t, "outbox rows after replay", len(notificationRows(t, fx.store)), 1)
}

func TestEntryPostedNotificationEnqueuedOnDirectPostAndApproval(t *testing.T) {
	fx := triggerServices(t)
	ctx := t.Context()
	day := time.Date(2026, 12, 17, 0, 0, 0, 0, time.UTC)

	payee, err := fx.store.CreatePayee(ctx, entity.Payee{Name: "Indomaret"})
	requireNoError(t, err, "create payee")

	entry, created, err := fx.ledger.Post(ctx, ledger.PostInput{
		IdempotencyKey: "entry-1",
		OccurredOn:     day,
		Currency:       "IDR",
		PayeeRef:       payee.Ref,
		Note:           "weekly shop",
		Postings: []ledger.PostingInput{
			{AccountRef: fx.expense.Ref, AmountMinor: 1200},
			{AccountRef: fx.asset.Ref, AmountMinor: -1200},
		},
	})
	requireNoError(t, err, "post")
	requireTrue(t, "created", created)

	rows := notificationRows(t, fx.store)
	requireEqual(t, "outbox rows", len(rows), 1)
	requireEqual(t, "kind", rows[0].Kind, constant.NotificationKindEntryPosted)
	requireEqual(t, "dedupe", rows[0].DedupeKey, constant.NotificationKindEntryPosted+":"+entry.Ref)
	requireTrue(t, "payload url", strings.Contains(rows[0].Payload, `/ledger/`+entry.Ref))

	var entryMessage entity.NotificationMessage
	requireNoError(t, json.Unmarshal([]byte(rows[0].Payload), &entryMessage), "decode entry payload")
	requireEqual(t, "entry body", entryMessage.Body, "Rp1.200 · Indomaret\nFood · Cash")
	requireEqual(t, "entry actions", len(entryMessage.Actions), 2)
	requireEqual(t, "entry view url", entryMessage.Actions[0].URL, "/ledger/"+entry.Ref)
	requireEqual(t, "entry edit url", entryMessage.Actions[1].URL, "/ledger/"+entry.Ref+"/edit")

	_, created, err = fx.ledger.Post(ctx, ledger.PostInput{
		IdempotencyKey: "entry-1",
		OccurredOn:     day,
		Currency:       "IDR",
		Postings: []ledger.PostingInput{
			{AccountRef: fx.expense.Ref, AmountMinor: 1200},
			{AccountRef: fx.asset.Ref, AmountMinor: -1200},
		},
	})
	requireNoError(t, err, "replay post")
	requireTrue(t, "replay not created", !created)
	requireEqual(t, "outbox rows after replay", len(notificationRows(t, fx.store)), 1)

	capture, _, err := fx.captures.Create(ctx, captures.CreateInput{
		IdempotencyKey: "manual-2",
		Kind:           constant.CaptureKindManual,
		RawText:        "lunch",
	})
	requireNoError(t, err, "create capture")

	approved, _, err := fx.captures.Approve(ctx, capture.Ref, captures.ApproveInput{
		OccurredOn: day,
		Currency:   "IDR",
		Postings: []captures.PostingInput{
			{AccountRef: fx.expense.Ref, AmountMinor: 2500},
			{AccountRef: fx.asset.Ref, AmountMinor: -2500},
		},
	})
	requireNoError(t, err, "approve capture")

	rows = notificationRows(t, fx.store)
	requireTrue(t, "approved entry ref", approved.Ref != "")
	requireEqual(t, "outbox rows after approval", len(rows), 3)
	requireEqual(t, "approval kind", rows[2].Kind, constant.NotificationKindEntryPosted)
	requireEqual(t, "approval dedupe", rows[2].DedupeKey,
		constant.NotificationKindEntryPosted+":"+approved.Ref)
}

func TestStatementSourceDoesNotNotifyEntryPosted(t *testing.T) {
	fx := triggerServices(t)
	ctx := t.Context()

	_, _, err := fx.ledger.Post(ctx, ledger.PostInput{
		IdempotencyKey: "import-1",
		OccurredOn:     time.Date(2026, 12, 17, 0, 0, 0, 0, time.UTC),
		Currency:       "IDR",
		Source:         constant.EntrySourceStatement,
		Postings: []ledger.PostingInput{
			{AccountRef: fx.expense.Ref, AmountMinor: 900},
			{AccountRef: fx.asset.Ref, AmountMinor: -900},
		},
	})
	requireNoError(t, err, "post import")

	requireEqual(t, "outbox rows", len(notificationRows(t, fx.store)), 0)
}
