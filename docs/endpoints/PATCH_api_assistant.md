# PATCH /api/assistant

**Auth.** **The root credential only** — a session cookie or none. A scoped token is `403 forbidden`.

## Purpose

Choose the saved OpenAI-compatible provider the assistant uses, or clear it to turn the assistant off without dropping any saved key.

## Body

`{"provider":"openai"}` — `provider` may be empty to disable. A provider must name a saved OpenAI-compatible provider from `GET /api/settings/extraction`.

## Response

**200** the same shape as `GET /api/assistant`.

## Errors

- `400 invalid_json` — malformed JSON or unknown field.
- `422 assistant_provider_invalid` — unknown provider, SnapToJSON, or no saved key/model.
- `401` / `403` / `500`.

## Sequence

```mermaid
sequenceDiagram
    participant UI as Assistant screen
    participant H as Assistant handler
    participant M as assistant module
    participant S as Settings
    UI->>H: PATCH /api/assistant {provider}
    H->>M: Configure(provider)
    M->>S: SaveAssistant(provider)
    S->>S: validate against saved extraction providers
    M-->>H: Status()
    H-->>UI: 200 provider, enabled, providers
```
