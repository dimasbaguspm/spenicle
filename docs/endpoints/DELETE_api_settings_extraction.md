# DELETE /api/settings/extraction

**Auth.** **The root credential only** — a session cookie or none. This route lives in the root-only group, so `Authorization: Bearer <token>` is `403 forbidden`. A request with no credential is `401 unauthorized`.

## Purpose

Remove one saved provider, or every provider when `provider` is omitted. When the removed provider was active, `active` becomes empty and receipt reading turns off.

## Upstream

The confirmation-gated Remove button on Manage → Receipt reading (`/manage/reading`).

## Downstream

`Handler.Extraction.Delete` first asks `Module.Captures.AnyExtractingOnRail` whether any capture is still `extracting` on that provider. Only then does `Module.Settings.ClearExtractionProvider` rewrite the sealed `settings.extraction` row and append the `setting` audit row without a value.

## Path / query params

| field | required | notes |
| --- | --- | --- |
| `provider` | no | a catalog id; omitted clears every saved provider |

An unknown provider is `422 extraction_provider_unknown`.

## Body

None.

## Response

**200** — the extraction response after removal, with `active` empty when no provider remains active.

## Errors

- `401 unauthorized` — no session.
- `403 forbidden` — a scoped token reached this root-only route.
- `409 extraction_provider_in_use` — a capture is still extracting on that provider and needs its key to finish polling.
- `422 extraction_provider_unknown` — `provider` is not in the catalog.
- `500 internal_error` — the sealed row could not be read or written.

## Limitations

Removal never deletes captures; an in-flight poll blocks it instead. The audit row records the `extraction` setting change, never a key value.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant UI as Receipt reading screen
    participant H as Extraction handler
    participant C as Captures module
    participant S as Settings module
    participant DB as SQLite
    UI->>H: DELETE /api/settings/extraction?provider=openai
    H->>C: AnyExtractingOnRail(openai)
    C->>DB: EXISTS extracting capture on rail
    C-->>H: false
    H->>S: ClearExtractionProvider(openai)
    S->>DB: seal provider map + SET settings.extraction + audit row
    S-->>H: cleared config
    H-->>UI: 200 active + providers
```
