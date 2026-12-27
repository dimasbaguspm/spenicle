# GET /api/assistant

**Auth.** **The root credential only** — a session cookie or none. A scoped token is `403 forbidden`.

## Purpose

The assistant provider status: which saved OpenAI-compatible provider powers the built-in chat, whether it is enabled, and the saved providers to choose from. Keys are never echoed.

## Upstream

The `/assistant` screen and its provider selector.

## Downstream

`Module.Assistant.Status` → `Module.Settings.LoadAssistant` and `LoadExtraction` (the sealed provider map).

## Response

**200** `{"provider":"openai","enabled":true,"providers":[{"id":"openai","label":"OpenAI","model":"gpt-4o-mini","saved":true,"active":true}, ...]}`

Only OpenAI-compatible providers are listed (`openai`, `openrouter`, `opencode_go`). `enabled` is true only when the selected provider still has a saved key and model.

## Errors

- `401 unauthorized`, `403 forbidden`, `500 internal_error`.

## Sequence

```mermaid
sequenceDiagram
    participant UI as Assistant screen
    participant H as Assistant handler
    participant M as assistant module
    participant S as Settings
    UI->>H: GET /api/assistant
    H->>M: Status()
    M->>S: LoadAssistant + LoadExtraction
    M-->>H: provider status
    H-->>UI: 200 provider, enabled, providers
```
