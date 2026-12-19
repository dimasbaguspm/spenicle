# Plan: provider-agnostic extraction with BYOK

**Status: shipped in this change** — stages 1–7 below landed with backend-owned prompt/schema,
the `openai_compatible` adapter, the multi-provider sealed map, rail-aware polling and the
additive API/UI. Custom base URLs and PDF forwarding remain deferred.

A proposal that turns the single-vendor SnapToJSON rail into a provider router. It builds on
the contract that already exists in `internal/repository/extraction` — every draft still
arrives as one `extraction.Report` and the ledger never learns which vendor read the receipt.

## Decisions taken

| question | answer |
| --- | --- |
| one key or several? | save several provider configs; exactly one is **active** for new submissions |
| does the active provider fall back to another on failure? | no — a failure is recorded on the capture as today |
| who owns the prompt and the draft schema? | the backend, embedded in the binary and versioned with the code; BYOK supplies credentials, model and provider only |
| custom base URL? | deferred. v1 ships fixed presets only; an arbitrary URL is an SSRF client and needs a public-address guard first |
| replace `/api/settings/snaptojson`? | no — add `/api/settings/extraction` and keep the old routes as a SnapToJSON alias (see `docs/stability.md`) |

## Where it stands

- `internal/repository/extraction/extraction.go` already defines `Extractor`
  (`Rail`, `Model`, `Submit`, `Poll`), `Provider.Current(ctx)` and `Report`.
- The only adapter is `internal/repository/extraction/snaptojson`. The old reserved OpenAI
  adapter was deleted in the architecture pass; `docs/v2-design.md` still claims a second rail
  exists and `docs/product-deck/features/09-gaps-and-next.md` still describes it as reserved.
- `internal/common/config/rail.go` resolves the sealed `snaptojson` row per pass and builds a
  SnapToJSON client. `settings.Contract` exposes only `Load/Save/ClearSnapToJSON`.
- `captures` already stores `extraction_rail`, `extraction_model`, `extraction_job_ref` and
  `extraction_error`; `module/captures` maps the neutral `Report` onto capture state.
- Two real gaps beyond the adapter:
  1. `PollExtracting` and `Retry` call the **current** extractor with the capture's
     `job_ref`. Switching provider while a SnapToJSON capture is `extracting` would poll the
     wrong vendor.
  2. The draft schema lives only in `docs/snaptojson-schema.json` — it is not embedded in the
     binary, so nothing validates a generic LLM's answer against it.

## Storage

One new sealed settings row, `extraction` (constant `SettingExtraction`), holding a JSON
document:

```json
{
  "active": "openai",
  "providers": {
    "snaptojson": { "api_key": "…" },
    "openai": { "api_key": "…", "model": "gpt-4o-mini" }
  }
}
```

- Keyed by provider id from the static catalog; one config per provider; saving a provider
  config with an `api_key` replaces that entry. Switching active without re-entering a key is
  allowed when the target entry already exists.
- Sealed with the existing `sealer` in one value, same as `snaptojson` today. No schema
  migration: settings rows are data, not schema. The key never appears in responses, logs,
  traces or the audit journal.
- **Legacy fallback:** when `extraction` is absent and `snaptojson` exists, load it as
  `{active: "snaptojson", providers: {"snaptojson": {"api_key": …}}}`. The first save writes
  `extraction`; leave the old row untouched (harmless, sealed) so a downgrade still works.
- Deleting a provider that still has captures with a non-empty `job_ref` in `extracting` is
  refused; those captures need its credential to finish polling.

```go
// internal/entity/extraction.go
type Extraction struct {
    Active    string                        `json:"active"`
    Providers map[string]ExtractionProvider `json:"providers"`
}
type ExtractionProvider struct {
    APIKey string `json:"api_key"`
    Model  string `json:"model,omitempty"`
}
```

Validation in `entity`: a known catalog id (the catalog is passed in or checked in the
settings module), bounded key length (1–1024), model length cap, active must reference a saved
provider.

## Provider catalog

Static in code (a package under `internal/repository/extraction` or `internal/common/config`),
published read-only so the UI renders the picker from one source:

| field | meaning |
| --- | --- |
| `id` | `snaptojson`, `openai`, `openrouter`, `opencode_go` (pending compatibility check) |
| `label` | display name |
| `kind` | `snaptojson` (async multipart) or `openai_compatible` (sync chat completion) |
| `base_url` | fixed server-side preset; never client-supplied in v1 |
| `auth` | bearer header (all current presets) |
| `models` | suggested model ids; a free-text model is accepted for OpenAI-compatible kinds |
| `media` | `image`, `text`, `pdf` — what the adapter can forward |

OpenRouter is OpenAI-compatible with its own base URL. OpenCode Go ships only if its endpoint
is confirmed OpenAI-compatible; otherwise it waits for its own adapter behind the same
`Extractor` contract. `ai_assistance` stays `false` and untouched.

## Prompt, schema and validation (backend-owned)

1. Move the draft schema into an embedded Go asset (e.g.
   `internal/repository/extraction/draft/schema.json`, `//go:embed`). Keep
   `docs/snaptojson-schema.json` and add a test that compares the two so the docs cannot drift.
2. A `draft` package owns:
   - the system prompt built from the schema plus the rules in `docs/snaptojson.md`
     (integer-string minor units, `YYYY-MM-DD`, omit rather than guess currency, JSON object
     only, unknown keys allowed);
   - a validator that turns a model answer into `extraction.Report{Data, Valid, Violations}`
     reusing the existing `pointer`/`error` shape the review screen already renders;
   - a `PromptVersion` constant. No per-instance prompt editing in v1 and no prompt text
     stored in the database.
3. Media handling: image artifacts go as an image content part (base64 data URL), text
   artifacts (`dictation.txt`) as a text part. PDFs are forwarded only by adapters whose
   catalog entry advertises `pdf`; otherwise the capture records a clear
   `extraction_error` and stays manual.
4. Response parsing: require a JSON object, strip a code fence if the provider wrapped one,
   validate with the standard library. Never coerce a float into minor units — a non-string
   or non-integer amount is a violation, not a rounded number.

## Adapter contract and routing

Keep `extraction.Extractor` as is. Two additions:

- `Submit` for an `openai_compatible` adapter returns `StatusCompleted` (or `StatusFailed`)
  immediately; `Poll` returns `extraction.ErrNoPolling`, which `module/captures` already
  handles.
- **Rail-aware polling:** the provider becomes a registry keyed by rail id. `Poll` and
  `Retry` resolve the adapter from `capture.ExtractionRail` (falling back to the active
  config only when the rail field is empty). New submissions use the active provider only.
  If the rail recorded on the capture has no saved credential, the call returns a classified
  error and the capture keeps its error for manual entry.

Replace `config.Rail` with an `extraction.Router` implementing `Provider` plus a
`For(rail string) (Extractor, error)` lookup, caching one client per `(rail, fingerprint)`
where the fingerprint hashes provider id, base URL preset, model and key. It still loads the
sealed row on each pass, so both processes pick up a UI change without a restart.

## Roles and journaling

The settings module still owns the write. `SaveExtraction` and `ClearExtractionProvider`
validate, seal and store in one call; `LoadExtraction` returns the merged config. No new
module imports: `captures` keeps depending only on the `extraction.Provider` port it already
has. The journal records a settings update without the key, matching the existing SnapToJSON
save path.

## Wire contract (additive)

| route | behaviour |
| --- | --- |
| `GET /api/settings/extraction` | root only. `{active, providers:[{id, enabled, model}]}` — never a key |
| `PATCH /api/settings/extraction` | root only. `{provider, api_key?, model?}` saves that provider and makes it active; when the provider already exists, `api_key` may be omitted to switch or change model. Unknown provider → 422. Missing key for a new provider → 422. Model required when the catalog marks it required → 422 |
| `DELETE /api/settings/extraction?provider=` | root only. Clears one saved provider; clears `active` when it was the active one. Refuses when captures are still `extracting` on that rail. Omitting `provider` clears all (kept only if the UI needs "turn off") |
| `GET /api/extraction/providers` | root only, or folded into `GET /api/settings/extraction` as `catalog` — one request is enough for the screen. Pick folded; no second route |

Existing routes stay and delegate to the same store: `GET /api/settings/snaptojson` returns
`{enabled}` for the saved `snaptojson` entry regardless of which provider is active;
`PATCH` saves `snaptojson` as active; `DELETE` clears only the `snaptojson` entry. That keeps
every promised request and response shape intact. `extraction_enabled` in bootstrap/settings
becomes "active provider has a key" (still one bool, same shape).

Validation lives in request structs with `validate` tags at the boundary; provider-domain
checks (known id, key bounds, active exists) live in `entity`/`settings` as today.

## Stages

Each stage ends with its gate; docs and OpenAPI move in the same commits.

1. **Schema and prompt package** — embed schema, prompt builder, validator, parity test with
   `docs/snaptojson-schema.json`. Gate: `go test ./internal/repository/extraction/...`.
   ~3h.
2. **Extraction settings** — `entity.Extraction`, `SettingExtraction`, load/save/clear with
   legacy `snaptojson` fallback, settings module tests for sealing, validation and fallback.
   Gate: `go test ./internal/module/settings/... ./internal/entity/...`. ~2h.
3. **OpenAI-compatible adapter** — sync `Submit`, `ErrNoPolling` from `Poll`, image/text/pdf
   parts, JSON parse and violation mapping, `httptest` tests, catalog entries for `openai`,
   `openrouter`, `opencode_go` pending confirmation. Gate: package tests + `go build ./...`.
   ~4h.
4. **Router and rail-aware polling** — replace `config.Rail`, add `For(rail)`, route
   `PollExtracting`/`Retry` by stored rail, switch test for a queued SnapToJSON capture
   polled after switching. Gate: `go test ./internal/common/config/... ./internal/module/captures/...`.
   ~3h.
5. **API** — additive handlers in `cmd/http/handlers` (`extraction.go` beside
   `snaptojson.go`), routes in `root.go`, regenerate `openapi.json` and the embedded copy,
   update UAT feature for the new route and the compatibility snapshot. Gate: `go test ./cmd/http/...`
   and `TestSpecMatchesRoutes`. ~3h.
6. **Screen and types** — `/manage/reading` gets a provider picker, model field where
   relevant, saved-provider list with active marker and Remove, using the catalog from the
   settings response; `pnpm -C web run types`, i18n keys in both catalogs. Gate:
   `pnpm -C web check`. ~4h.
7. **Docs** — `docs/v2-design.md` extraction section (fix the "two rails implemented" claim),
   `docs/v2-api.md`, `docs/endpoints/` for the new routes and changed settings pages,
   `docs/snaptojson.md` → keep the SnapToJSON contract page and add a provider-agnostic
   contract page (`docs/extraction.md`), `README.md`, `AGENTS.md`, `docs/alignment.md`,
   product-deck extraction pages. Gate: `openapi.json` diff matches routes; docs consistency
   check. ~3h.

Roughly **2 focused days**, 3–4 with UAT mock updates and full gates.

## Risks and open points

- **OpenCode Go compatibility must be verified** before it appears in the catalog; treat the
  catalog as three confirmed entries if it is not OpenAI-compatible.
- **Provider-specific quirks** (structured-output support, image detail limits, model aliases)
  belong inside the `openai_compatible` adapter, never in `captures`.
- **Cost and privacy**: only the active provider receives new artifacts; responses carry the
  saved provider list without keys, and no automatic vendor fallback exists.
- **Long receipts**: synchronous calls have a server-side timeout
  (`config.DefaultExtractionTimeout`, 60s).
- **Legacy row cleanup**: the old sealed `snaptojson` row is left in place; a later cleanup
  must not assume it is gone.
