# Notifications foundation — design

**Goal.** Make Web Push deliverable from the self-hosted worker to an installed PWA,
with per-session device subscriptions, a dormant generic action-preference store, and
a settings screen that shows the delivery status plus an action area marked **Soon**.
No notification triggers ship in this iteration.

## Intent

The next iterations — capture ready for review, spend threshold, daily/weekly/monthly
reports — must only register an action kind and enqueue a delivery. They must not
need a new migration, a new service worker, a new settings screen, or delivery
plumbing. This iteration proves the whole transport path with a test notification,
while leaving every feature integration untouched and unseeded.

## Non-goals

- No seeded action kinds, no action copy, no action toggle rows.
- No capture, spend-limit, report or scheduler integration in backend or frontend.
- No email/ntfy fallback, no device-management list, no notification inbox.

## Constraints

- One container, two processes, one SQLite file. HTTP registers subscriptions and
  enqueues test deliveries; the worker sends them. No new port or process.
- Refs only on the wire, sealed sensitive columns, audit user-visible state changes,
  minor-unit money rules do not apply here.
- Root credential only: the browser session cookie. Scoped tokens cannot reach these
  routes.
- PWA stays on Vite + `vite-plugin-pwa`; the service worker becomes a custom
  Workbox `injectManifest` worker that keeps the precache and update prompt.
- Web Push is outbound HTTPS from the worker. VAPID P-256 keypair is generated once
  and sealed under `APP_SECRET`; public key is exposed only to the authenticated
  client. No new environment variable.
- HTTPS required except localhost. iOS needs iOS 16.4+ and Home Screen install.
  Permission is requested only from an explicit user tap.

## Storage

Migration `0008_notifications.sql`:

- `push_subscriptions`: `id`, `ref`, `session_ref` → `sessions.ref`,
  `endpoint_hash` unique HMAC lookup, `secrets` sealed JSON bundle
  (`endpoint`, `p256dh`, `auth`), `created_at`, `last_success_at`, `revoked_at`.
  One active row per browser endpoint; re-registering reactivates the row under the
  current session. Revoked rows stay.
- `notification_preferences`: `id`, `ref`, `kind` unique, `enabled`, `updated_at`.
  No rows are seeded; the action registry in code is empty today.
- `notification_outbox`: one row per subscription target: `id`, `ref`,
  `subscription_ref`, `kind`, `dedupe_key`, `payload` JSON message, `status`
  (`queued|sending|sent|failed|expired`), `attempts`, `available_at`, `expires_at`,
  `claimed_at`, `last_error`, `created_at`, `sent_at`; unique
  `(dedupe_key, subscription_ref)` so a producer replay never sends twice to one
  device.

Session revoke and password change revoke that session's subscriptions in the same
transaction. Explicit preference changes and subscription create/revoke append audit
rows; cascade revocation rides the session audit.

## API (all root-only)

- `GET /api/notifications` → `{vapid_public_key, actions: [{kind, enabled}]}`;
  `actions` is `[]` today.
- `PATCH /api/notifications/preferences` → `{kind, enabled}`; rejects a kind not in
  the code registry with `422 invalid_request`. Production registry is empty.
- `POST /api/notifications/subscriptions` → `{endpoint, keys:{p256dh, auth}}`;
  validates HTTPS + known push-provider host, P-256 uncompressed public key and
  16-byte auth secret; upserts by endpoint hash; returns the ref.
- `POST /api/notifications/subscriptions/{ref}/revoke` → stamps `revoked_at`.
- `POST /api/notifications/test` → enqueues one test message per active
  subscription across every live session (every connected device); 30-second per-session
  rate limit on the calling session; `409 no_subscription` when none; `429 rate_limited`
  when too soon.

## Push protocol and worker

- `internal/repository/push` owns VAPID ES256 JWT, RFC 8291 aes128gcm encryption
  (stdlib `crypto/ecdh`, `crypto/hkdf`, AES-GCM), request headers, HTTP client with
  `otelhttp`, and response classification (2xx sent, 404/410 gone, 429/5xx/network
  retry, other 4xx permanent).
- Worker tick `NotificationEvery` (5s): claims due rows (requeues stale `sending`,
  expires past `expires_at`), opens subscription secrets, sends, marks sent; retries
  with capped exponential backoff up to 5 attempts; revokes a subscription on
  404/410; prunes terminal rows older than a week on the hourly tick. Metrics:
  `spenicle.notifications.delivery` counter and `JobNotifications` worker run.
- Delivery payload is a small JSON `{title, body, url, tag}`; clicks open an
  in-origin path, default `/settings/notifications`.

## Frontend

- `/settings/notifications` under the settings index, translated `en` + `id`.
- Device card reports browser support, HTTPS, iOS install requirement, permission
  state and active subscription. Enable requests permission and subscribes from the
  user tap with the server's VAPID key; disable unsubscribes locally and revokes the
  server row. A VAPID key change replaces a stale subscription.
- **Action notifications** panel shows a **Soon** state; when `actions` is non-empty
  in a future iteration it renders switches calling PATCH. No action names or copy
  are seeded now.
- Test button calls `POST /api/notifications/test` and reports queued/rate-limited
  errors with the shared error envelope.
- Service worker `src/sw.ts` handles `push`, `notificationclick` (same-origin only),
  `pushsubscriptionchange`; keeps precache and update prompt. Manifest gains 192/512
  PNG icons, maskable icon, notification badge and apple-touch-icon.

## Approaches considered

1. **Server Web Push + outbox + custom service worker (chosen).** Real background
   delivery, self-contained, future triggers only enqueue.
2. **Preferences UI only.** No transport proof; forces schema/delivery work later.
3. **Synchronous test send without outbox.** Simpler now but future triggers need a
   durable queue; retrofitting changes delivery semantics.

## Verification

Unit tests for push crypto/VAPID/HTTP classification, store CRUD/claim/retry/audit,
module registration/preferences/rate limit and worker delivery; handler validation
tests; UAT route scenarios + snapshots; web tests for permission/subscription/toggle
placeholder flows; `make lint`, `make test`, `make web-check`, `make uat`; docs,
OpenAPI, generated web types and alignment updated in the same commit.
