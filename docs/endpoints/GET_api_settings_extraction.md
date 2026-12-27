# GET /api/settings/extraction

**Auth.** **The root credential only** — a session cookie or none. This route lives in the root-only group, so `Authorization: Bearer <token>` is `403 forbidden`. A request with no credential is `401 unauthorized`.

## Purpose

The provider catalog plus which providers have a saved key, which one is active, and the saved schema_id (for SnapToJSON) or model (for OpenAI-compatible providers). The API key is never returned.

## Upstream

The `/manage/integrations` screen.

## Downstream

`Module.Settings.LoadExtraction` → the sealed `settings.extraction` row, or the legacy sealed `settings.snaptojson` row as a one-entry fallback.

## Path / query params

None.

## Body

None.

## Response

**200**

```json
{"active":"openai","providers":[{"id":"snaptojson","label":"SnapToJSON","kind":"snaptojson","models":[],"media":["image","text"],"saved":false,"active":false},{"id":"openai","label":"OpenAI","kind":"openai_compatible","models":["gpt-4o-mini","gpt-4o","gpt-4.1-mini"],"media":["image","text"],"saved":true,"active":true,"model":"gpt-4o-mini"}]}
```

`active` is omitted when receipt reading is off. `saved` says a key exists; `schema_id` is present for a saved SnapToJSON provider, and `model` is omitted for providers that do not use one.

## Errors

- `401 unauthorized` — no session.
- `403 forbidden` — a scoped token reached this root-only route.
- `500 internal_error` — the sealed row could not be read.

## Limitations

Keys never appear, masked or otherwise. Provider base URLs are server-side presets and are not published as editable fields.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant UI as Integrations screen
    participant H as Extraction handler
    participant S as Settings module
    participant DB as SQLite
    UI->>H: GET /api/settings/extraction
    H->>S: LoadExtraction()
    S->>DB: SELECT sealed extraction setting (fallback snaptojson)
    S-->>H: provider map (keys withheld)
    H-->>UI: 200 active + providers
```
