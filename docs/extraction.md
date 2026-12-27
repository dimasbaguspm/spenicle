# What Spenicle asks any extraction provider for

Spenicle reads a receipt through one provider at a time. The provider owns the document read;
Spenicle owns the ledger. Every provider — SnapToJSON, OpenAI, OpenRouter, OpenCode Go — answers
the same `extraction.Report` and is validated against the same draft contract described in
[`snaptojson.md`](./snaptojson.md) and [`snaptojson-schema.json`](./snaptojson-schema.json).

## Provider kinds

| kind | members | submit | poll |
| --- | --- | --- | --- |
| `snaptojson` | `snaptojson` | multipart `schema_id` + `file` to the partner route, returns a `job_id` immediately or a terminal report | `job_id=<job_ref>` read-back (alone) |
| `openai_compatible` | `openai`, `openrouter`, `opencode_go` | one synchronous `POST .../chat/completions` with the backend system prompt and the document (image as a data URL or text inline), `response_format: json_object` | none (`ErrNoPolling`)

Base URLs, model suggestions and accepted media are fixed in the server's provider catalog
(`internal/entity`); the client cannot set a custom endpoint in v1. Every OpenAI-compatible
provider goes through the shared `internal/repository/llm` chat-completions client. OpenCode Go
requests identify Spenicle with its own user agent and send a stable `X-Opencode-Session` per
assistant conversation (or one per client for extraction) so Go can route and cache prompts.

## Backend-owned prompt and validation

`internal/repository/extraction/draft` embeds `schema.json` (kept byte-identical to the docs
schema by a test), exposes `draft.Version = "draft-v1"` and `draft.SystemPrompt()`, and validates
every answer. Valid JSON that breaks the rules is stored as the rail answered it with
`valid: false` and pointer-addressed `violations`; a non-JSON answer is a failed extraction, and a
transport/API error leaves the capture retryable. The model's answer is never rewritten or
coerced — a float amount stays visible as a violation rather than being rounded.

## Stored configuration and secrets

One sealed settings row, `extraction`, holds `{active, providers: {id: {api_key, schema_id?, model?}}}`.
`api_key` is required for every saved provider, `model` for OpenAI-compatible providers, and
`schema_id` for SnapToJSON. Several providers may be saved; only the active one receives new
captures, turning the active switch off leaves every key saved and falls back to manual entry, and
failures never fall back to another vendor. A legacy `snaptojson` row with only a key is still read
as fallback, but stays off until a `schema_id` is saved. Keys are sealed under `APP_SECRET`, never
returned by any route, never logged and never written to the journal. Removing a saved provider is
refused while a capture on that rail is still `extracting`. On `/manage/integrations` each provider row
has its own mutually exclusive switch and a `Set up key` / `Edit key` dialog holds the credential
form, the SnapToJSON schema ID, model suggestions and the confirmation-gated remove action.

`extraction_rail` and `extraction_model` on the capture record which provider answered, and
polling/retry resolves the adapter by that stored rail, so switching the active provider does not
misroute an in-flight job. See [`plan/extraction-providers.md`](./plan/extraction-providers.md).
