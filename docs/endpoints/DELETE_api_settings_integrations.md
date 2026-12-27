# DELETE /api/settings/integrations

**Auth.** **The root credential only**.

## Purpose

Remove one provider's saved key (or every key when `provider` is omitted) and clear every capability that selected a removed provider.

## Query params

- `provider` optional provider id; omit to remove every saved provider.

## Response

**200** the same payload as `GET /api/settings/integrations`.

## Errors

- `409 extraction_provider_in_use` while a capture still polls that provider.
- `422 extraction_provider_unknown`, `401`, `403`, `500`.

## Sequence

```mermaid
sequenceDiagram
    participant UI as Integrations screen
    participant H as Integrations handler
    participant S as Settings
    participant C as Captures
    UI->>H: DELETE /api/settings/integrations?provider=openai
    H->>C: AnyExtractingOnRail(openai)
    H->>S: ClearExtractionProvider(openai)
    S-->>H: cleared map; selections using it cleared
    H-->>UI: 200 updated integrations
```
