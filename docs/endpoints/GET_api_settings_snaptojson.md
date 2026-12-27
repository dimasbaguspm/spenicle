# GET /api/settings/snaptojson

**Auth.** **The root credential only** — a session cookie or none. This route lives in the root-only group, so `Authorization: Bearer <token>` is `403 forbidden`. A request with no credential is `401 unauthorized`.

## Purpose

The safe SnapToJSON status the legacy route reads: whether a SnapToJSON key and schema_id are saved. The endpoint is fixed on the server and the saved API key is never returned. It answers over the shared extraction provider map, independently of which provider is active.

## Upstream

The `/manage/integrations` screen.

## Downstream

`Module.Settings.LoadSnapToJSON` → `LoadExtraction` → the sealed `settings.extraction` row's `snaptojson` entry, falling back to the legacy sealed `settings.snaptojson` row; a missing entry answers `enabled: false`.

## Path / query params

None.

## Body

None.

## Response

**200**

```json
{"enabled":true,"schema_id":"0123456789abcdef0123456789abcdef"}
```

`enabled` is true when the extraction map holds a saved `snaptojson` key and schema_id, whether or not it is active. `schema_id` is omitted until one is saved.

## Errors

- `401 unauthorized` — no session.
- `403 forbidden` — a scoped token reached this root-only route.
- `500 internal_error` — the sealed row could not be read.

## Limitations

The API key never appears in this response, masked or otherwise. Clearing the key and schema_id is `DELETE /api/settings/snaptojson`; replacing them is `PATCH` with `api_key` and `schema_id`.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant UI as Integrations screen
    participant H as SnapToJSON handler
    participant S as Settings module
    participant DB as SQLite
    UI->>H: GET /api/settings/extraction (or legacy snaptojson)
    H->>S: LoadExtraction()
    S->>DB: SELECT sealed extraction setting (fallback snaptojson)
    S-->>H: provider map (keys not returned)
    H-->>UI: 200 enabled
```
