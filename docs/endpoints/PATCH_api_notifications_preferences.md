# PATCH /api/notifications/preferences

**Auth.** **The root credential only** — a session cookie or none. A scoped token is `403 forbidden`.

## Purpose

Store the global on/off preference for one registered notification action.

## Upstream

The action switches on `/settings/notifications` once a feature registers an action kind.

## Downstream

`Module.Notifications.SetPreference` → `Repository.Sqlite.SaveNotificationPreference`, which appends one `audit_log` row in the same transaction when the value changes.

## Path / query params

None.

## Body

| field | type | rules |
|---|---|---|
| `kind` | string | required, 1–64 characters, must be registered in the action registry |
| `enabled` | boolean | required; `false` is a value, not an absent field |

## Response

**200** `{"kind":"...","enabled":true}` — the stored preference.

## Errors

- `400 invalid_json` — malformed JSON or an unknown field.
- `422 invalid_request` — missing field or a kind the code registry does not know.
- `401 unauthorized` / `403 forbidden` — credential group refusal.

## Limitations

The production registry is empty today, so every kind is refused until an iteration registers one. Storing the same value again is a no-op and appends no row.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant S as Settings screen
    participant H as Notifications handler
    participant M as notifications module
    participant DB as SQLite
    S->>H: PATCH /api/notifications/preferences {kind, enabled}
    H->>M: SetPreference(kind, enabled)
    alt unknown kind
        M-->>H: ErrUnknownAction
        H-->>S: 422 invalid_request
    else registered
        M->>DB: upsert preference + audit row
        M-->>H: saved preference
        H-->>S: 200 kind, enabled
    end
```
