# POST /api/notifications/subscriptions

**Auth.** **The root credential only** — a session cookie or none. A scoped token is `403 forbidden`.

## Purpose

Register one browser's Web Push subscription for the calling session. The endpoint and keys are sealed under `APP_SECRET`; only the masked ref leaves the server.

## Upstream

The Enable notifications button on `/settings/notifications` and the service worker's `pushsubscriptionchange` handler.

## Downstream

`Module.Notifications.RegisterSubscription` validates the HTTPS push-provider endpoint, uncompressed P-256 `p256dh` key and 16-byte `auth` secret, seals the bundle, and calls `Repository.Sqlite.UpsertPushSubscription`. Signing out or rotating the password revokes the session's subscriptions in the same transaction.

## Path / query params

None.

## Body

```json
{"endpoint":"https://fcm.googleapis.com/fcm/send/...","keys":{"p256dh":"...","auth":"..."}}
```

`endpoint` is up to 2048 characters, HTTPS on port 443 or default, and must be one of the known push services (`fcm.googleapis.com`, `updates.push.services.mozilla.com`, `web.push.apple.com`, or `*.notify.windows.com`). `p256dh` is the 65-byte uncompressed P-256 public point in base64url; `auth` is 16 bytes in base64url.

## Response

**201** for a new subscription, **200** when the same endpoint is reactivated under the current session:

```json
{"ref":"<32 hex>","created_at":"2026-12-17T10:00:00Z"}
```

A revoked response also carries `revoked_at`.

## Errors

- `400 invalid_json` — malformed JSON or an unknown field.
- `401 unauthorized` — no session.
- `403 forbidden` — a token on this root-only route.
- `422 invalid_request` — endpoint not HTTPS or not a known push provider, malformed/base64-invalid keys, or missing fields.
- `500 internal_error` — sealing or the write failed.

## Limitations

Only one live row per browser endpoint; registering a different session over the same endpoint reactivates that row under the new session. The endpoint and keys are never echoed. There is no subscription listing route.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant SW as Browser / SW
    participant H as Notifications handler
    participant M as notifications module
    participant DB as SQLite
    SW->>H: POST /api/notifications/subscriptions {endpoint, keys}
    H->>M: RegisterSubscription(session, endpoint, keys)
    M->>M: validate host + keys, seal bundle, hash endpoint
    M->>DB: upsert push_subscriptions + audit row
    M-->>H: subscription ref
    H-->>SW: 201/200 ref, created_at
```
