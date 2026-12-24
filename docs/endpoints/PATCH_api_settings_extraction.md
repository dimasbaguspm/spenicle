# PATCH /api/settings/extraction

**Auth.** **The root credential only** — a session cookie or none. This route lives in the root-only group, so `Authorization: Bearer <token>` is `403 forbidden`. A request with no credential is `401 unauthorized`.

## Purpose

Save or replace one provider's API key, its SnapToJSON schema_id, or its OpenAI-compatible model in the sealed extraction map, and make that provider active for new captures. Switching to an already-saved provider may omit `api_key`; a new provider needs one. A new SnapToJSON provider needs a `schema_id`; a model is required for OpenAI-compatible providers.

## Upstream

The Save button on Manage → Receipt reading (`/manage/reading`).

## Downstream

`Module.Settings.SaveExtraction` normalizes and validates the provider map, seals it into `settings.extraction`, and `Repository.Sqlite.SetSetting` appends one `setting` update audit row (`SettingChanged{key:"extraction"}`) without any value. The next request and worker pass resolve clients through `config.Router`.

## Path / query params

None.

## Body

| field | type | required | notes |
| --- | --- | --- | --- |
| `provider` | string | yes | one of `snaptojson`, `openai`, `openrouter`, `opencode_go` |
| `api_key` | string | for a new provider | 1-1024 characters after trimming; omitted when switching to or re-modelling an already-saved provider |
| `schema_id` | string | for SnapToJSON | 1-64 characters after trimming, the saved schema version ref; required on a new SnapToJSON provider and optional on later saves to keep the saved one; ignored for OpenAI-compatible providers |
| `model` | string | for `openai_compatible` | 1-200 characters; required for the OpenAI-compatible presets and ignored/refused for `snaptojson` |
| `active` | boolean | no | omitted or `true` saves the provider and makes it active; `false` turns receipt reading off without removing the saved key (only when `provider` is the active one) |

Unknown fields are `400 invalid_json`. An unknown provider is `422 extraction_provider_unknown`. A missing/empty/oversize key is `422 extraction_key_invalid`. A missing/empty/oversize SnapToJSON `schema_id` is `422 extraction_schema_invalid`. A missing model for an OpenAI-compatible provider is `422 extraction_model_invalid`.

## Response

**200** — the same shape as `GET /api/settings/extraction`. With `active:false` the saved provider stays in the list but `active` is empty and every `active` flag is false. No key is ever returned.

## Errors

- `400 invalid_json` — malformed JSON or an unknown field (for example a custom endpoint).
- `401 unauthorized` — no session.
- `403 forbidden` — a scoped token reached this root-only route.
- `422 extraction_provider_unknown` — `provider` is not in the catalog.
- `422 extraction_key_invalid` — a new provider was sent without a usable key, or the key exceeds 1024 characters.
- `422 extraction_schema_invalid` — a SnapToJSON provider has no usable schema_id or it exceeds 64 characters.
- `422 extraction_model_invalid` — an OpenAI-compatible provider was sent without a model.
- `500 internal_error` — the row could not be sealed or saved.

## Limitations

Provider base URLs are fixed server-side presets and cannot be set through the API. Saving a provider activates it; `active:false` turns reading off while keeping every saved key. Captures already submitted keep polling through the rail recorded on them.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant UI as Receipt reading screen
    participant H as Extraction handler
    participant S as Settings module
    participant DB as SQLite
    UI->>H: PATCH /api/settings/extraction {provider, api_key?, schema_id?, model?}
    H->>S: LoadExtraction() then SaveExtraction(map, active)
    S->>DB: seal provider map + SET settings.extraction + audit row
    S-->>H: saved config
    H-->>UI: 200 active + providers (no key)
```
