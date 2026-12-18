# DELETE /api/settings/snaptojson

**Auth.** **The root credential only** — a session cookie or none. This route lives in the root-only group, so `Authorization: Bearer <token>` is `403 forbidden`.

## Purpose

Turn receipt reading off by clearing the saved SnapToJSON API key.

## Upstream

The confirmation-gated Remove button on Manage → Receipt reading (`/manage/reading`).

## Downstream

`Module.Settings.ClearSnapToJSON` writes the sealed disabled configuration under `settings.snaptojson`, which appends the existing `setting` update audit row (`SettingChanged`) without the key. The next request and worker pass see no configured rail through `config.NewRail`.

## Path / query params

None.

## Body

None.

## Response

**200**

```json
{"enabled":false}
```

## Errors

- `401 unauthorized` — no session.
- `403 forbidden` — a scoped token reached this root-only route.
- `500 internal_error` — the sealed row could not be written.

## Limitations

Clearing does not delete captures already in the review queue; they stay available for manual entry (or keep polling if they were already submitted while a key existed). The audit row records the change of the `snaptojson` setting key, never the key value.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant UI as Receipt reading screen
    participant H as SnapToJSON handler
    participant S as Settings module
    participant DB as SQLite
    UI->>H: DELETE /api/settings/snaptojson
    H->>S: ClearSnapToJSON()
    S->>DB: seal disabled default + SET settings.snaptojson + audit row
    H-->>UI: 200 enabled false
```
