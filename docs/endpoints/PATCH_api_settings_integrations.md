# PATCH /api/settings/integrations

**Auth.** **The root credential only**.

## Purpose

Set one capability's provider, save a provider's key/model/schema, or turn a capability off. Saving a key never changes either capability selection.

## Body

Send exactly one action:

- `{"receipt_reading":"snaptojson"}` — choose a saved provider for receipt reading, or `""` to turn it off.
- `{"ai_chat":"opencode_go"}` — choose a saved OpenAI-compatible provider for AI chat, or `""` to turn it off. SnapToJSON is refused.
- `{"provider":"openai","api_key":"…","model":"gpt-4o-mini"}` — save or update one provider's credentials. Omitting `api_key` on an already-saved provider keeps it. SnapToJSON takes `schema_id` instead of `model`.

## Response

**200** the same payload as `GET /api/settings/integrations`.

## Errors

- `400 invalid_json`, `422 invalid_request` (zero or more than one action), `422 extraction_*` / `assistant_provider_invalid`, `401`, `403`, `500`.

## Sequence

```mermaid
sequenceDiagram
    participant UI as Integrations screen
    participant H as Integrations handler
    participant S as Settings
    participant DB as SQLite
    UI->>H: PATCH /api/settings/integrations {action}
    alt capability
        H->>S: SaveExtraction / SaveAssistant
    else provider credentials
        H->>S: SaveExtraction without changing Active
    end
    S->>DB: sealed row
    H-->>UI: 200 updated integrations
```
