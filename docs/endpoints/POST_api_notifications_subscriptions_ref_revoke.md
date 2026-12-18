# POST /api/notifications/subscriptions/{ref}/revoke

**Auth.** **The root credential only** — a session cookie or none. A scoped token is `403 forbidden`.

## Purpose

Revoke one browser push subscription. The row stays with `revoked_at` stamped; the delivery worker skips revoked rows immediately.

## Upstream

The Turn off on this device button and any cleanup of a stale local subscription ref.

## Downstream

`Module.Notifications.RevokeSubscription` → `Repository.Sqlite.RevokePushSubscription` appends one `push_subscription/revoke` audit row in the same transaction.

## Path / query params

| param | type | rules |
|---|---|---|
| `ref` | path | 32 lowercase hex characters |

## Body

None.

## Response

**200** `{"ref":"<32 hex>","created_at":"…","revoked_at":"…"}`; revoking an already-revoked ref is idempotent and keeps the first `revoked_at`.

## Errors

- `404 not_found` — no subscription has that ref.
- `401 unauthorized` / `403 forbidden` — credential group refusal.

## Limitations

No undelete route: a browser that wants push again registers a fresh subscription, which reactivates the same endpoint row under its current session.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant UI as Notifications screen
    participant H as Notifications handler
    participant M as notifications module
    participant DB as SQLite
    UI->>H: POST /api/notifications/subscriptions/{ref}/revoke
    H->>M: RevokeSubscription(ref)
    M->>DB: stamp revoked_at + audit row
    M-->>H: subscription row
    H-->>UI: 200 ref, created_at, revoked_at
```
