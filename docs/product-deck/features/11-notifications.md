# F11 — Web Push foundation

**Status** partial (foundation plus two triggers: subscriptions, preferences, outbox, worker delivery, test push, `/manage/notifications`, `capture_ready` when a capture reaches pending and `entry_posted` when a new non-import entry is posted; spend and report triggers are not wired)
**Client** Manage / Notifications screen, service worker, installed PWA
**Routes** `GET /api/notifications` · `PATCH /api/notifications/preferences` · `POST /api/notifications/subscriptions` · `POST /api/notifications/subscriptions/{ref}/revoke` · `POST /api/notifications/test`

## 1. The job the user has

Have a trustworthy notification channel ready before features need it: enable push on this
device, see that it works, and later flip each action on or off without changing the channel.

## 2. Client journeys (multi-hit by design)

### 2.1 Turn this device on

| # | call | notes |
| --- | --- | --- |
| 1 | `GET /api/notifications` | public key and the two action switches |
| 2 | Browser permission + `pushManager.subscribe` | only from the explicit Enable tap |
| 3 | `POST /api/notifications/subscriptions` | sealed endpoint/keys tied to the current session |

The master switch shows on once subscribed. Signing out or rotating the password revokes the
browser session and its subscription rows in the same transaction. Turning it off revokes the
subscription and unsubscribes the browser.

### 2.2 Prove the path

| # | call | notes |
| --- | --- | --- |
| 1 | `POST /api/notifications/test` | enqueues one row per active subscription across every live session, so every connected device receives the test; meters at one request per 30s per session |
| 2 | Worker notification tick | delivers one outbox row per device, retries up to five attempts |
| 3 | Service worker `push` | renders title, short summary and up to two action buttons; tap or action opens its deep link |

### 2.3 The dormant action registry

`GET /api/notifications` returns the two registered actions, `capture_ready` and `entry_posted`,
both default off; the screen renders one `SwitchInput` per action and PATCHes `{kind, enabled}`.
Future actions register another kind in the same registry and screen without a migration.

## 3. Backend, end to end

`Handler.Notifications.*` → `Module.Notifications.Service` / `Deliverer` →
`Repository.Sqlite.*Notifications` + `Repository.Push.Send`.

- Sensitive subscription fields are sealed under `APP_SECRET`; the endpoint is hashed with
  `sealer.Digest` for idempotent upsert and validated against known HTTPS push hosts.
- VAPID P-256 keypair is generated once at boot and sealed in `settings.vapid_private_key`.
  Push encryption is RFC 8291 aes128gcm and RFC 8292 VAPID using the standard library.
- Triggers enqueue in the same write path once the action preference is on: a capture reaching
  `pending` enqueues `capture_ready:<capture_ref>`, and a direct or approved entry enqueues
  `entry_posted:<entry_ref>` (statement import rows are skipped to avoid a push per row).
- Payloads are small JSON `{kind, title, body, url, tag, actions}`: capture-ready shows the
  amount/merchant from the draft or raw snippet and offers `Review` / `Draft`; entry-posted
  shows amount, payee/note, category and account and offers `View` / `Edit`. The service worker
  uses `kind` for `en`/`id` title and action localisation, reads the device palette from
  IndexedDB for the matching icon and badge, and adds the notification timestamp. Deep links
  never mutate the ledger; Safari/iOS ignores action buttons and tap opens the default URL.
- `/manage/notifications` previews the notification in the current palette and animates its
  entrance with anime.js; action rows describe when each one fires.
- Outbox rows are queued per subscription with a unique `(dedupe_key, subscription_ref)` key.
  The test route targets every active subscription across all live sessions, so each connected
  device receives its own row.
  Worker tick: claim due rows, send, retry 429/5xx/network with capped backoff, revoke on 404/410,
  mark sent, expire rows past `expires_at`, prune terminal rows after 7 days.
- Every explicit preference or subscription change appends an `audit_log` row; session cascade
  revocation rides the session audit row.

## 4. RRR

**Requirements**

1. Two registered action kinds, both off by default; no spend/report trigger and no new environment variable.
2. Root credential only for all five routes; scoped tokens are `403 forbidden`.
3. Subscriptions are tied to a session and revoked by sign-out or password rotation.
4. Test delivery works app-closed through the worker; click URLs are same-origin paths only.
5. The PWA keeps its precache and update prompt while adding `push`, `notificationclick` and
   `pushsubscriptionchange`.

**Risks**

| risk | why it hurts | mitigation |
| --- | --- | --- |
| lock-screen detail | amount, payee and account are visible on a lock screen | payload is encrypted to the device keys; a hide-details preference can follow if needed |
| push provider relay sees metadata | the browser's provider carries timing/size even though payload is encrypted | payload stays short and small; body detail is encrypted end to end to the browser keys |
| iOS requires installed PWA | permission unavailable in a tab | status copy asks for Home Screen install before showing Enable |
| dead subscription | a revoked/expired endpoint would keep failing | 404/410 revokes the subscription row; session sign-out cascades |
| stale VAPID key | an old browser subscription fails to verify with a new key | the screen compares the server key with the existing subscription and resubscribes |

**Rollout**

1. Migration `0008` and the five root routes. Existing clients ignore them.
2. Worker notification tick and the custom service worker ship together with the screen.
3. Future action iterations add registry entries and trigger code; no migration or screen rework.

## 5. Acceptance criteria

```gherkin
Scenario: A fresh instance lists the registered actions
  Given a running API
  When I send a GET to "/api/notifications"
  Then the response status is 200
  And the response JSON matches the snapshot "get_api_notifications__a_fresh_instance_lists_registered_actions"

Scenario: A browser subscription is registered
  Given a running API
  When I send a POST to "/api/notifications/subscriptions" with:
    """json
    {"endpoint":"https://fcm.googleapis.com/fcm/send/uat-subscription","keys":{"p256dh":"…","auth":"…"}}
    """
  Then the response status is 201

Scenario: A second test within the window is rate limited
  Given a running API
  And the browser holds a registered subscription
  When I send a POST to "/api/notifications/test"
  Then the response status is 202
  When I send a POST to "/api/notifications/test"
  Then the response status is 429
```

## 6. What this page does not promise

- Only capture-ready and entry-posted fire; spend-limit and report notifications are not wired.
- Action buttons depend on platform support (up to two on Chrome/Edge/Android; ignored on Safari/iOS). Copy and button labels are English until server-side locale preferences exist.
- Statement import rows do not enqueue one entry-posted push per row; corrections/reversals do not.
- No email/ntfy fallback and no device-management list; a browser manages its own subscription.
- A pushed notification is best-effort: if the worker is down or the browser provider refuses,
  the outbox retries, expires and prunes; there is no inbox or read receipt.
