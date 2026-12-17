# GET /api/notifications

**Auth.** **The root credential only** — a session cookie or none. This route lives in the root-only group, so `Authorization: Bearer <token>` is `403 forbidden`. A request with no credential is `401 unauthorized`.

## Purpose

The Web Push configuration for the browser: the VAPID public key and the action preferences the settings screen renders.

## Upstream

The `/settings/notifications` screen and the service worker's `pushsubscriptionchange` handler.

## Downstream

`Module.Notifications.State` → `Repository.Sqlite.ListNotificationPreferences` and the sealed VAPID keypair loaded at boot.

## Path / query params

None.

## Body

None.

## Response

**200**

```json
{"vapid_public_key":"...","actions":[]}
```

`vapid_public_key` is the base64url uncompressed P-256 application-server key the browser needs for `pushManager.subscribe`. `actions` is always an array: the production registry is empty in this foundation, so it answers `[]`. Each future action is `{"kind":"…","enabled":false}` with the stored preference or the action's default.

## Errors

- `401 unauthorized` — no session.
- `403 forbidden` — a scoped token reached this root-only route.
- `500 internal_error` — the vault could not be read.

## Limitations

No action kind is seeded in this phase. The preference table starts empty; adding a kind is a code change to the action registry.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant UI as Settings screen
    participant H as Notifications handler
    participant M as notifications module
    participant DB as SQLite
    UI->>H: GET /api/notifications
    H->>M: State()
    M->>DB: SELECT notification_preferences
    M-->>H: public key + registered actions
    H-->>UI: 200 vapid_public_key, actions
```
