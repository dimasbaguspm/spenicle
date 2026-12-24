# DELETE /api/settings/snaptojson

**Auth.** **The root credential only** — a session cookie or none. This route lives in the root-only group, so `Authorization: Bearer <token>` is `403 forbidden`.

## Purpose

Turn receipt reading off by clearing the saved SnapToJSON API key and schema_id.

## Upstream

The confirmation-gated Remove button on Manage → Receipt reading (`/manage/reading`).

## Downstream

`Module.Settings.ClearSnapToJSON` removes only the `snaptojson` entry from the sealed `settings.extraction` provider map (clearing `active` when it named that provider), which appends the existing `setting` update audit row (`SettingChanged`) without the key. Other saved providers are untouched. The next request and worker pass see the change through `config.Router`.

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

- `401 unauthorized` - no session.
- `403 forbidden` - a scoped token reached this root-only route.
- `409 extraction_provider_in_use` - a capture is still extracting on this provider and needs its key to finish polling.
- `500 internal_error` - the sealed row could not be written.

## Limitations

Clearing does not delete captures already in the review queue; those with a `job_ref` still poll while their provider entry is kept, and an `extracting` capture blocks removal. Other saved providers stay available and the active provider becomes empty when it was the one removed. The audit row records a change of the `extraction` setting key, never a key or schema value.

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
    S->>DB: update sealed provider map (drop snaptojson) + SET settings.extraction + audit row
    H-->>UI: 200 enabled false
```
