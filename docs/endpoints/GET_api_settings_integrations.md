# GET /api/settings/integrations

**Auth.** **The root credential only** — a session cookie or none. A scoped token is `403 forbidden`.

## Purpose

The external integrations: which provider powers **receipt reading**, which powers **AI chat**, and every provider's saved-key state, model, schema_id and capability usage. Keys are never echoed.

## Upstream

The `/manage/integrations` screen and the assistant status link.

## Downstream

`Module.Settings.LoadExtraction` (the sealed `extraction` row, with the legacy `snaptojson` fallback) and `Module.Settings.LoadAssistant` (the sealed `assistant` row).

## Response

**200**

```json
{
  "receipt_reading": {"provider": "snaptojson", "enabled": true},
  "ai_chat": {"provider": "opencode_go", "enabled": true},
  "providers": [
    {"id": "snaptojson", "label": "SnapToJSON", "kind": "snaptojson", "models": [], "media": ["image", "text"], "saved": true, "schema_id": "…", "used_by": ["receipt_reading"]},
    {"id": "opencode_go", "label": "OpenCode Go", "kind": "openai_compatible", "models": ["deepseek-v4.1-flash"], "media": ["image", "text"], "saved": true, "model": "deepseek-v4.1-flash", "used_by": ["ai_chat"]}
  ]
}
```

`used_by` lists `receipt_reading` and/or `ai_chat`; SnapToJSON can only appear under `receipt_reading`. `enabled` is true only when the selected provider has a usable saved configuration.

## Errors

- `401 unauthorized`, `403 forbidden`, `500 internal_error`.

## Limitations

Provider base URLs are server-side presets. A saved key is shared by both capabilities; the selections are independent.

## Sequence

```mermaid
sequenceDiagram
    participant UI as Integrations screen
    participant H as Integrations handler
    participant S as Settings
    participant DB as SQLite
    UI->>H: GET /api/settings/integrations
    H->>S: LoadExtraction + LoadAssistant
    S->>DB: sealed extraction and assistant rows
    H-->>UI: 200 capabilities + providers
```
