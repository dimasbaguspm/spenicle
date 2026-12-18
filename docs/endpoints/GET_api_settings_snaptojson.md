# GET /api/settings/snaptojson

**Auth.** **The root credential only** — a session cookie or none. This route lives in the root-only group, so `Authorization: Bearer <token>` is `403 forbidden`. A request with no credential is `401 unauthorized`.

## Purpose

The safe receipt-reading status the Manage → Receipt reading screen reads: whether a SnapToJSON key is saved. The endpoint is fixed on the server and the saved API key is never returned.

## Upstream

The `/manage/reading` screen.

## Downstream

`Module.Settings.LoadSnapToJSON` → the sealed `settings.snaptojson` row; a missing row answers `enabled: false`.

## Path / query params

None.

## Body

None.

## Response

**200**

```json
{"enabled":true}
```

`enabled` is true when the saved row carries an API key.

## Errors

- `401 unauthorized` — no session.
- `403 forbidden` — a scoped token reached this root-only route.
- `500 internal_error` — the sealed row could not be read.

## Limitations

The API key never appears in this response, masked or otherwise. Clearing the key is `DELETE /api/settings/snaptojson`; replacing it is `PATCH` with `api_key`.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant UI as Receipt reading screen
    participant H as SnapToJSON handler
    participant S as Settings module
    participant DB as SQLite
    UI->>H: GET /api/settings/snaptojson
    H->>S: LoadSnapToJSON()
    S->>DB: SELECT sealed snaptojson setting
    S-->>H: saved key (not returned)
    H-->>UI: 200 enabled
```
