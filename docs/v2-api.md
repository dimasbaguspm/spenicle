# Spenicle v2 — Data model & API

Companion to [`v2-design.md`](./v2-design.md). Operational docs: [`../README.md`](../README.md).

**32 tables plus `schema_migrations`, 112 operations over 87 paths.**

Base path `/api`. No version prefix: we are the only consumer, and an agent can adapt to a
change faster than a `/v2` namespace can justify itself. Dates `YYYY-MM-DD`, timestamps ISO
8601 UTC. Money crosses the wire as **minor-unit strings** (`"25000"`) plus a currency code,
never floats. Errors: `{"error":{"code":"...","message":"...","details":{}}}`. A `500` always
carries the generic message `internal error` plus the `trace_id` of the request: the cause
is written to the structured log, never to the client. Every response carries
`X-Request-Id`, the same id (`<32 hex>`): quote it and the span, the log lines and the
`trace_id` all resolve to the one request. Every response also carries `X-Content-Type-Options:
nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `Content-Security-Policy:
frame-ancestors 'none'` and `Permissions-Policy: camera=(self), microphone=(self),
geolocation=(self)`.

Implemented contract, one entry per live route with upstream/downstream, params, body,
limitations and a sequence diagram: [`endpoints.md`](./endpoints.md).

## Implementation status

Legend: **live** = shipped and covered by UAT, **partial** = some actions only,
**next** = designed, not written yet.

| # | endpoint | state |
| --- | --- | --- |
| 3 | `GET /api/meta` | live |
| 9 | `GET /api/entries` | live (filters, cursor, limit) |
| 9 | `GET /api/entries/{ref}` | live: one entry with its postings, `404` for an unknown ref |
| 10 | `POST /api/entries` | live |
| 11 | `PATCH /api/entries/{ref}` | live: `reverse` (writes the reversal; reversing the reversal undoes the pair), `reconciled`, and edits/corrections |
| — | `POST /api/entries/reclassify` | live: one transaction repoints the category legs of up to 200 live entries |
| - | `GET /api/notes/suggestions` | live: notes already used in live entries, most used first, for a note field |
| 12 | `GET /api/captures` | live (status or comma-separated statuses, refs, cursor, limit) |
| 12a | `POST /api/icons`, `GET /api/icons/{hash}` | live: local entity icon upload or public http(s) URL fetch and read, root only; account/payee `metadata` carries appearance |
| 13 | `POST /api/captures` | live: JSON text or multipart `file`, submitted to the active extraction provider in the request when configured, swept by the worker otherwise |
| 14 | `PATCH /api/captures/{ref}` | live: `approve`, `reject`, `retry`, `match`; an approved recurring capture resolves its rule from the sealed draft |
| 21 | `GET /healthz` | live |
| — | `GET /api/openapi.json` | live, public: the embedded OpenAPI 3.1 document, no credential |
| — | `GET /api/bootstrap` | live, public: `setup_completed` says whether the wizard still has to run, before a client holds a credential |
| 22 | `POST/GET /api/exports`, `GET /api/exports/{ref}`, `GET /api/exports/{ref}/events`, `GET /api/exports/{ref}/download` | live: the worker renders a job into one JSON document or a zip of CSV sheets plus `summary.json` and `manifest.json`, an append-only event log records every step, idempotent by `idempotency_key` |
| 25 | `POST/GET /api/imports`, `GET /api/imports/{ref}`, `PATCH /api/imports/{ref}/rows/{index}`, `PATCH /api/imports/{ref}`, `GET /api/imports/{ref}/events` | live: a CSV statement drafts rows, one review action (`commit` or `reject`) closes it, an append-only event log records every step, idempotent by `idempotency_key` |
| 1 | `POST /api/setup` | live: chooses the base currency once and optionally posts opening balances before setup completes |
| 2 | `POST /api/password` | live: password rotation; it rewrites the hash in `users` and revokes every session in the same transaction, and an optional `token` body still mints a scoped token in the same call |
| 4 | `GET/PATCH /api/settings`, `GET/PATCH/DELETE /api/settings/snaptojson`, `GET/PATCH/DELETE /api/settings/extraction` | `GET /api/settings` is live; `PATCH` changes the owner name, the extraction routes save several provider configs with one active (never echoing a key, with `schema_id` for SnapToJSON), and the snaptojson routes remain a SnapToJSON alias |
| 5, 6 | accounts create/patch | live |
| 7, 8 | payees | live |
| 15, 16 | recurring | live: a due rule queues a `captures` row and never posts the ledger; the approval posts it |
| 17, 18 | `GET /api/analytics/months`, dashboard | live |
| 19, 20 | `POST/GET /api/tokens`, `POST /api/tokens/{ref}/revoke` | live: root credential only, scoped Bearer credential, digest stored, masked preview, `last_used_at`, revoke never deletes |
| — | `GET/POST /api/databases`, `POST /api/databases/switch` | live root-only: one shared owner password/name; `default` plus named SQLite data trees under `./data/databases/<name>`, each with its own ledger, settings, files and worker; the `spenicle_db` HttpOnly cookie picks the active database and switching issues a session in the target database |
| — | `GET /api/audit` | live: the journal, filtered by kind, ref, action, actor and a day range |
| — | `GET/PATCH /api/intake`, `POST /api/intake/run`, `GET /api/intake/messages`, `GET /api/intake/messages/{ref}`, `POST /api/intake/messages/{ref}/refresh`, `POST /api/intake/messages/{ref}/capture` | live: a watchlist shapes the poll, each mail is stored with its subject, sender, body and the watch that brought it in, and one becomes a capture — by poll or on demand |
| — | `GET /api/google`, `POST /api/google/client`, `POST /api/google/mailbox/authorize`, `POST /api/google/mailbox/revoke`, `POST /api/google/signin/link`, `POST /api/google/signin/unlink`, `GET /api/google/signin`, `GET /api/google/callback` | live: one shared sealed Google client, one mailbox connection row, one linked Google sign-in subject and one browser callback for all three flows |
| — | `GET /api/notifications`, `PATCH /api/notifications/preferences`, `POST /api/notifications/subscriptions`, `POST /api/notifications/subscriptions/{ref}/revoke`, `POST /api/notifications/test` | live: Web Push subscriptions, test delivery, and the `capture_ready` / `entry_posted` triggers (both default off); spend/report triggers are not wired |
| — | `GET/PATCH /api/assistant`, `GET/POST /api/assistant/conversations`, `GET /api/assistant/conversations/{ref}`, `POST /api/assistant/conversations/{ref}/messages`, `POST /api/assistant/proposals/{ref}/apply|reject` | live: built-in chat over a saved OpenAI-compatible provider, read tools plus pending import-fix proposals confirmed by the owner (root only) |
| — | `GET/POST /api/categorization/rules`, `PATCH /api/categorization/rules/{ref}`, `GET /api/categorization/suggest` | live: deterministic rules suggest a category, the suggestion endpoint explains the tier and never posts |
| — | `GET/POST /api/budgets`, `GET/PATCH /api/budgets/{ref}` | live: monthly category limits, versioned by `starts_on`, with spent and left derived from postings on read; no weekly period and no rollover |

## Review rounds folded in

| was | now | why |
| --- | --- | --- |
| `inbox_items` | `captures` | names the thing, not the container |
| `extractions` table | `capture_payloads`, one sealed child row per capture | the capture keeps its state, the vendor payload stays 1:1 and never widens the queue row |
| `currencies` table | embedded ISO 4217 list | static data belongs in the binary |
| `periods`, `closed_periods`, `month_closes` | none | each attempt at a lock or snapshot got deleted; the ledger is the truth |
| 28 endpoints | 74 live routes | actions moved into the body, and more surfaces were added |
| token-only auth | a session cookie for the browser, `Authorization: Bearer` for a script; the instance password still answers the header | two transports, no third |
| plaintext captures and artifacts | sealed with `APP_SECRET` | bank emails and receipts are the sensitive part |
| `/api/v2/...` | `/api/...` | no version prefix |

## Runtime configuration

| env | default | effect |
| --- | --- | --- |
| `APP_SECRET` | **required** | seals capture payloads and artifacts; keys the root credential and the token digests |
| `APP_TIMEZONE` | `UTC` | the calendar every date decision uses; set once, at the first boot |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | unset | OTLP/HTTP collector for spans, metrics and logs; empty makes all three no-ops. The URL's port wins, else 443 for `https://` and 4318 for `http://` |
| `APP_TRUSTED_PROXIES` | unset | comma-separated proxy IPs or CIDRs whose `X-Forwarded-For` is trusted for client-IP rate limits; empty trusts only the direct peer |

Extraction is not an environment variable. The root-only `GET`/`PATCH`/`DELETE
/api/settings/extraction` routes store the saved providers in the sealed `settings.extraction`
row (keys, optional schema_id for SnapToJSON, optional model, active provider) and the root-only
`GET`/`PATCH`/`DELETE /api/settings/snaptojson` routes remain a SnapToJSON alias over the same
map. Provider base URLs are fixed server-side presets and cannot be set through the API.
Responses never carry a key.

Every limit has a default in `internal/common/config/config.go` and an override, so a
self-hoster can raise a cap without a rebuild:

| env | default | effect |
| --- | --- | --- |
| `APP_MAX_BODY_BYTES` | 1 MiB | the JSON body ceiling |
| `APP_ARTIFACT_MAX_BYTES` | 10 MiB | one artifact upload, and the capture multipart body. A rail that reads the file caps at its own 10 MiB, so a value above that only stores what the rail will refuse |
| `APP_IMPORT_MAX_BYTES` | 32 MiB | the statement upload, body and file |
| `APP_ARTIFACT_RETENTION` | `720h` | how long a rejected capture keeps its document |
| `APP_EXPORT_RETENTION` | `720h` | how long a ready export keeps its blob |
| `APP_WORKER_INTERVAL` | `1h` | how often the full worker run happens; the capture queue is worked every 5s (submit) and 20s (poll) regardless |
| `APP_HEALTH_TIMEOUT` | `2s` | `/healthz` database budget |
| `APP_IMPORT_COMMIT_CHUNK` | 500 | rows posted per commit chunk |

The listen address (`:8080`), the data directory (`./data`), the DB path, artifact/export/import
stores, retention and size caps, HTTP timeouts, shutdown budgets, health timeout, body and row
caps, pool sizes and the worker interval are **not** environment variables: they are constants
in `internal/common/config/config.go`, resolved into `entity.AppConfig`. The container works
in `/data`, which is the volume.

Names carry no prefix on purpose. If several self-hosted services share one `env_file`, qualify
them yourself — `spenicle.env` is the cheapest separator.
### What `APP_SECRET` seals

| sealed | how |
| --- | --- |
| the session cookie credential | HMAC-SHA256 over the credential the browser holds; the row keeps only the digest |
| `capture_payloads.raw_text`, `capture_payloads.draft_json`, `captures.resolution_note` | AES-256-GCM per row, `v1:` + base64 envelope |
| `artifacts/<sha256>` files | AES-256-GCM, key = HKDF-SHA256(secret, info `spenicle/artifact/v1`), sha256 as AAD |
| `api_tokens.token_hash` | HMAC-SHA256(secret, token), not bare sha256 |

Deliberately **not** sealed: `entries`, `postings`, `accounts`, `amounts`. Your
numbers stay readable with `sqlite3`, so a lost secret never costs you your financial history.

Consequences, stated plainly:

1. Losing the secret loses capture payloads and receipt images. The ledger survives. Back the
   secret up next to the database.
2. Changing the secret is refused at boot (`settings.secret_fingerprint` mismatch). Without the
   old secret there is no re-encryption path and no in-place reset: restore the original, or
   delete `spenicle.db` and start over. The ledger you keep is the one you backed up.
3. Whole-file encryption is **not** offered: `modernc.org/sqlite` has no codec, and SQLCipher
   needs cgo, which breaks the static single binary. Use LUKS on the volume if you want that.

## Auth

| credential | used by | transport |
| --- | --- | --- |
| a first-boot password | nobody but the operator, once | printed to the process log by the boot that generates it; signs in through `POST /api/auth/sign-in` and is replaced by `POST /api/setup`, never sent as a header |
| a session (root) | the browser | the `spenicle_session` cookie that `POST /api/auth/sign-in` sets: HttpOnly, `SameSite=Lax`, `Secure` over TLS, one row per device, 90 days sliding and rewritten at most every five minutes; the identity middleware verifies it by digest |
| API token | agents, scripts, cron | the `Authorization` header; the token store decides its scopes |

The password hash lives in `users`, not in the sealed settings row, and a session row keeps
only an HMAC of the credential the browser holds. `POST /api/password` rotates the password
and revokes every session in one transaction, so a leaked password cannot keep a device
signed in. `POST /api/auth/sign-out` ends one device; `GET /api/sessions` lists them and
`POST /api/sessions/{ref}/revoke` ends the one named.

An instance claimed by an older build keeps its password: on the first boot after the
upgrade `Module.Settings.MigratePassword` reads the hash out of the sealed settings blob and
rewrites that row without it, then `Module.Auth.AdoptLegacyPassword` writes the owner row
with the hash verbatim. Both are idempotent and keyed on `users` being empty.

Scopes: `entries:read|write`, `captures:read|write`, `accounts:read|write`, `payees:read|write`,
`recurring:read|write`, `imports:read|write`, `exports:read|write`, `analytics:read|write`,
`budgets:read|write`, `categorization:read|write`, `audit:read`, `dashboard:read`,
`settings:read`, `rates:read`, `admin`, plus `*`.

The route scope is the floor, not the whole answer: a handler declares any extra scope the
action needs. `PATCH /api/captures/{ref}` needs `entries:write` to approve, `entries:read` to
match, and `payees:write` when approval learns a payee's default category;
`PATCH /api/imports/{ref}` needs `entries:write` to commit; saved custom-query writes need
`analytics:write`; `GET /api/meta` needs every collection scope it returns; and an export
download needs `entries:read` because the artifact is a whole-ledger snapshot. A missing
action scope is `403 forbidden` before the effect happens. `POST /api/setup` is root-only:
its currency lock and opening entries are irreversible and no token can perform it.

Each endpoint declares its route scope when it is registered (`groups.scoped.route(scope, pattern, handler)` in `cmd/http/handler.go`); a subset returns
`403 forbidden`. `admin` and `*` cover every scoped route. Routes with **no** scope live in
their own mux that only the owner reaches — `/api/setup`, `/api/tokens*`, `/api/sessions*`,
`/api/password`, `PATCH /api/settings` and the connection/intake routes — so a token can
never mint another token, end a session or lock the currency. The typical capture agent token is
`captures:write` + `dashboard:read`: it can dump receipts and read the dashboard, but cannot
approve them without `entries:write`.

The plaintext token is returned exactly once, by the `201` that created it. Only
`HMAC-SHA256(APP_SECRET-derived key, "spenicle/token/v1\\x00" + token)` is stored, the same
way a password hash is stored. Revoking stamps `revoked_at`: the row stays (and its journal
entry stays), and the credential answers `401 unauthorized` at once. `last_used_at` is rewritten
at most once a minute, so an agent's reads do not turn into writes; a usage-stamp failure never
fails the request. A present but malformed or empty `Authorization` header is `401 unauthorized`
and never falls back to the session cookie. Password checks (sign-in, password change, database
confirmation) allow 5 failed attempts per client IP and 15 globally per minute, with at most 2
concurrent PBKDF2 checks; beyond that they answer `429 rate_limited` with `Retry-After`. The
limiter is in-memory and resets on restart; behind a reverse proxy every client shares the
proxy's `RemoteAddr`.

## Conventions

| concern | rule |
| --- | --- |
| idempotency | `idempotency_key` (≤ 64 chars) on creates, optional everywhere: when it is absent the server mints `<credential-ref>_<16 hex>` (`root` for the instance password) and echoes it, so a retry replays a key it never had to invent. A key the caller sends is honoured as sent |
| pagination | `?cursor=&limit=` (default 50, max 200), response carries `next_cursor` |
| soft delete | never. `archived_at`, `reversed_at`, `status='rejected'` |
| backdated writes | **always allowed**, any month, past or future |
| month close | no lock and no snapshot: the diff is computed from the ledger on every read |
| concurrency | SQLite `BEGIN IMMEDIATE` for writes, WAL for readers, `synchronous=FULL` for durable commits |
| deprecated verbs | approve/reject/retry/reverse/detect are **body actions** on `PATCH` |
| browser clients | `OPTIONS` preflight is answered with `204` before auth; only an `Origin` whose host is the host this process is serving is echoed, with `Vary: Origin`, `GET, POST, PATCH, OPTIONS` and `Authorization, Content-Type` allowed and `Content-Disposition, X-Request-Id` exposed. Any other origin gets no CORS headers, and an unsafe actual request (`POST`, `PATCH`, `PUT`, `DELETE`) with a foreign `Origin` is `403 forbidden`: with a session cookie in play, reflecting an arbitrary origin would be a cross-site write |

---

# 1. Tables

## 1.1 `settings`

| column | type | notes |
| --- | --- | --- |
| `id` | INTEGER PK | |
| `ref` | TEXT UNIQUE | dashless UUID |
| `k` | TEXT UNIQUE | |
| `v` | TEXT | raw; JSON when structured |

Keys: `app_settings` (a sealed JSON row with `base_currency` and `timezone`; the password used to
live here and is adopted out of it on the first boot after the upgrade),
`extraction` (a sealed JSON row with `active` and a `providers` map of id → `{api_key, schema_id?, model?}`;
saved and cleared through `/api/settings/extraction`; the legacy `snaptojson` sealed row with a
single `api_key` is read as fallback until the first new save; all provider endpoints are
server-side presets), `secret_fingerprint`,
`setup_completed_at`, `worker_last_run_at`,
`google_client` and `vapid_private_key` (the sealed P-256 VAPID keypair generated once at first
boot). `setup_completed_at` is the authoritative one-shot marker: once set, the base currency is
locked even when the ledger is empty. A legacy database with ledger entries but no marker is also
locked. `timezone` is pinned from `APP_TIMEZONE` at the first boot, and `extraction_enabled`
reflects whether the active provider has a saved key (and, for SnapToJSON, a saved `schema_id`).
The catalog is `snaptojson` (async multipart `schema_id` + `file`, `job_id` polling) plus
OpenAI-compatible presets `openai`, `openrouter` and `opencode_go` (one synchronous chat
completion, `ErrNoPolling`).


## 1.2 `users`

The owner row. One per instance, never deleted, and the only place a password hash lives.
The first boot writes it with a generated password printed once; the onboarding wizard
renames it and replaces the hash in place — it never inserts a second row.

| column | type | notes |
| --- | --- | --- |
| `id` | INTEGER PK | |
| `ref` | TEXT UNIQUE | dashless UUID |
| `name` | TEXT | the owner's display name, 1–80 characters; decorative, identifies nobody, and the only field `PATCH /api/settings` accepts |
| `password_hash` | TEXT | self-describing `pbkdf2-sha256$600000$salt$key`; changing the password rewrites it and revokes every session in the same transaction. The rule is stated once (`entity.ValidatePassword`): 8–200 characters, and all four of a lower case letter, an upper case letter, a digit and a symbol |
| `password_changed_at` | TEXT | |
| `created_at` | TEXT | |

## 1.3 `sessions`

One row per signed-in device. Revoking stamps `revoked_at`; the row stays for the journal.

| column | type | notes |
| --- | --- | --- |
| `id` | INTEGER PK | |
| `ref` | TEXT UNIQUE | dashless UUID |
| `user_ref` | TEXT → `users.ref` | |
| `credential_hash` | TEXT UNIQUE | HMAC-SHA256 under `APP_SECRET`; the plaintext is the cookie |
| `user_agent` | TEXT NULL | so a device can be told apart in the listing |
| `ip` | TEXT NULL | |
| `created_at` | TEXT | |
| `last_used_at` | TEXT NULL | rewritten at most every five minutes, with `expires_at` |
| `expires_at` | TEXT | 90 days from the last touch |
| `revoked_at` | TEXT NULL | signed out, never deleted |

## 1.4 `api_tokens`

| column | type | notes |
| --- | --- | --- |
| `id` | INTEGER PK | |
| `name` | TEXT | `laptop-agent`, `iphone-shortcut` |
| `token_preview` | TEXT | the mask the caller sees, `spl_ab12…9f3c` |
| `token_hash` | TEXT UNIQUE | HMAC-SHA256 under `APP_SECRET` |
| `scopes` | TEXT | space-separated |
| `created_at` | TEXT | |
| `last_used_at` | TEXT NULL | rewritten at most once a minute on authenticated use; a best-effort usage stamp |
| `revoked_at` | TEXT NULL | revoked, never deleted |
| `expires_at` | TEXT NULL | optional expiry, checked on authentication |

## 1.5 `fx_rates`

| column | type | notes |
| --- | --- | --- |
| `id` | INTEGER PK | |
| `ref` | TEXT UNIQUE | dashless UUID |
| `base` | TEXT | always `EUR` |
| `quote` | TEXT | ISO code |
| `on_date` | TEXT | TARGET business day |
| `rate` | TEXT | exact decimal, `big.Rat`, never REAL |
| `source` | TEXT | `ecb` \| `manual` |
| `fetched_at` | TEXT | |

`UNIQUE (base, quote, on_date)` is the natural key; the primary key is `id`.

No retention needed: ~30 pairs × ~250 business days ≈ 7,500 rows/year, under 1 MB/year. An
optional prune keeps only month-ends older than 5 years. Artifacts are the real disk cost, so
the worker prunes `artifacts/` instead: a rejected capture loses its document after
`ArtifactRetention` (`720h`), 200 rows per run, and the ledger is untouched.

## 1.6 `accounts`

Every table also has `id INTEGER PRIMARY KEY` (its own row identity: ordering and the
sweep cursors) and `ref TEXT NOT NULL UNIQUE` (a dashless UUID), except
`import_upload_chunks`, which is internal bookkeeping with an `id` and no `ref`. **A
relation is a `ref`**: `parent_ref`, `payee_ref`, `account_ref`, `entry_ref`, `batch_ref`,
`upload_ref`, `export_ref`, `capture_ref`, `reversal_of_ref`, `recurring_rule_ref`,
`resolved_entry_ref` point at the parent row's `ref`, never at its `id`. The API speaks
`ref` only: `account_ref`, `ref`, and never a number. No column ends in `_id` at all: the
idempotency key is `idempotency_key`, the capture grouping label is `group_label`, and
every relation between two rows is a `ref`.

| column | type | notes |
| --- | --- | --- |
| `id` | INTEGER PK | |
| `name` | TEXT | |
| `kind` | TEXT | `asset` \| `liability` \| `equity` \| `expense` \| `income` |
| `parent_ref` | TEXT NULL | the parent account's `ref`, same `kind`, three levels |
| `currency` | TEXT | ISO code, validated in code against the embedded list |
| `icon` | TEXT NULL | |
| `archived_at` | TEXT NULL | |
| `created_at` | TEXT | |

`UNIQUE(name, kind)`. Expense/income rows are what the UI calls "Categories".

## 1.7 `payees`

| column | type | notes |
| --- | --- | --- |
| `id` | INTEGER PK | |
| `name` | TEXT UNIQUE | |
| `default_account_ref` | TEXT NULL | the account's `ref`; prefills capture |
| `default_category_ref` | TEXT NULL | the account's `ref`; prefills capture |
| `archived_at` | TEXT NULL | |
| `created_at` | TEXT | |

## 1.8 `recurring_rules`

| column | type | notes |
| --- | --- | --- |
| `id` | INTEGER PK | |
| `payee_ref` | TEXT | the payee's `ref` |
| `account_ref` | TEXT | the account's `ref` |
| `category_ref` | TEXT NULL | the category account's `ref` |
| `amount_minor` | INTEGER | unsigned; what one occurrence costs |
| `currency` | TEXT | ISO code |
| `cadence` | TEXT | `daily` \| `weekly` \| `monthly` \| `yearly` |
| `interval_n` | INTEGER | default 1 |
| `day_of_month` | INTEGER NULL | 1–31 |
| `business_day_shift` | TEXT | `none` \| `next` \| `prev` |
| `next_due_on` | TEXT | drives generation |
| `ends_on` | TEXT NULL | |
| `occurrences` | INTEGER | how many times, `0` = forever |
| `occurrences_done` | INTEGER | captures queued so far; the worker compares it with `occurrences` |
| `split_total_minor` | INTEGER | the whole a split plan pays, `0` = not a split |
| `origin` | TEXT | `user` \| `detected` |
| `state` | TEXT | `suggested` \| `active` \| `paused` \| `ended` |
| `last_posted_on` | TEXT NULL | |
| `created_at` | TEXT | |

## 1.9 `entries`

| column | type | notes |
| --- | --- | --- |
| `id` | INTEGER PK | |
| `occurred_on` | TEXT | any month, no gate |
| `payee_ref` | TEXT NULL | the payee's `ref` |
| `note` | TEXT NULL | |
| `currency` | TEXT | ISO code of the postings |
| `source` | TEXT | `manual` \| `share` \| `email` \| `statement` \| `recurring` \| `adjustment` |
| `recurring_rule_ref` | TEXT NULL | the rule's `ref`, `UNIQUE(rule, occurred_on)` |
| `idempotency_key` | TEXT NULL | ≤ 64 chars, `UNIQUE` when set; the API mints `<credential-ref>_<16 hex>` when the caller sends none |
| `reversal_of_ref` | TEXT NULL | the reversed entry's `ref`, set on the reversal |
| `reversed_at` | TEXT NULL | set on the original |
| `reconciled_at` | TEXT NULL | ticked off against the statement; moves no money |
| `created_at` | TEXT | |

## 1.10 `postings`

| column | type | notes |
| --- | --- | --- |
| `id` | INTEGER PK | |
| `entry_ref` | TEXT | the entry's `ref` |
| `account_ref` | TEXT | the account's `ref` |
| `amount_minor` | INTEGER | signed, sums to 0 per entry |
| `base_amount_minor` | INTEGER | signed, sums to 0 per entry |
| `fx_rate` | TEXT | native→base, `'1'` for identity |
| `fx_rate_date` | TEXT NULL | |
| `fx_source` | TEXT | `ecb` \| `cached` \| `manual` \| `identity` |

## 1.11 `captures`

The single review queue. One row per thing captured, from any channel.

| column | type | notes |
| --- | --- | --- |
| `id` | INTEGER PK | |
| `kind` | TEXT | `share` \| `image` \| `email` \| `statement` \| `recurring` \| `manual` |
| `status` | TEXT | `extracting` \| `pending` \| `duplicate` \| `approved` \| `rejected` \| `failed` |
| `idempotency_key` | TEXT NULL | ≤ 64 chars, `UNIQUE` when set; the API mints `<credential-ref>_<16 hex>` when the caller sends none |
| `dedupe_key` | TEXT UNIQUE | cross-channel duplicate guard |
| `group_label` | TEXT NULL | a client label (≤ 64) grouping rows of one statement — free text, not a row reference |
| `artifact_hash` | TEXT NULL | `sha256`, the document lives at `artifacts/<hash[0:2]>/<hash[2:4]>/<hash>` |
| `extraction_job_ref` | TEXT NULL | rail job ref (SnapToJSON `job_id`) |
| `extraction_rail` | TEXT NULL | provider id that read the capture (`snaptojson`, `openai`, `openrouter`, `opencode_go`) |
| `extraction_model` | TEXT NULL | model reported by the rail |
| `resolved_entry_ref` | TEXT NULL | the entry produced, or the entry it matched |
| `resolution_note` | TEXT NULL | sealed |
| `received_at` | TEXT | |
| `resolved_at` | TEXT NULL | |

### `capture_payloads`

The sealed half of a capture lives in a 1:1 child table. `capture_ref` is `UNIQUE` and
references `captures(ref)`, so a payload can be replaced without rewriting queue state.

| column | type | notes |
| --- | --- | --- |
| `raw_text` | TEXT NULL | sealed |
| `draft_json` | TEXT NULL | sealed, per-field value + confidence |
| `extraction_error` | TEXT NULL | vendor failure, not a client error |

## 1.12 `audit_log`

The journal: one append-only row per state change, written in the same transaction as the
change. `entity_kind` is a bounded name, and `entity_ref` is the wire ref when the row has
one (a `setting` has none: its key travels in `to_json`, because a setting value can be the
sealed envelope).

| column | type | notes |
| --- | --- | --- |
| `id` | INTEGER PK | |
| `entity_kind` | TEXT | `account`, `payee`, `recurring_rule`, `ledger_entry`, `capture`, `categorization_rule`, `setting`, `api_token`, `system` |
| `entity_ref` | TEXT NULL | the row's ref, when it has one |
| `action` | TEXT | `create`, `update`, `reverse`, `approve`, `reject`, `retry`, `advance`, `generate`, `revoke`, `start` |
| `actor_kind` | TEXT | `user`, `worker`, `system` — CHECK-constrained; a token is `user` with its ref in `actor_ref` |
| `actor_ref` | TEXT NULL | the token's ref when a token made the change |
| `from_json` | TEXT NULL | what the change moved away from |
| `to_json` | TEXT NULL | what it moved to |
| `at` | TEXT | |

Imports and exports keep their own `import_events`/`export_events` rather than being
journaled twice; artifact rows are metadata of a capture and are not journaled at all.

## 1.13 `connections`

One row per provider (`UNIQUE (provider)`), so a second Google service re-authorises the same
credential instead of minting another.

- `provider` — `google` only today; widening it is a CHECK change, not a migration
- `account` / `external_sub` — the human address and the provider's stable subject claim
- `scopes` — JSON array, a union across services
- `refresh_token`, `access_token`, `access_expires_at` — sealed with `APP_SECRET`
- `status` — `active` \| `reauth_required`; `revoked_at` marks a disconnect, never a delete

## 1.14 `mail_messages`

The reference a mailbox poll leaves behind. No content: the body is sealed in
`capture_payloads.raw_text`, the same rule artifacts follow.

- `source` / `message_ref` — `imap` \| `gmail` and the re-fetch handle, unique together
- `thread_ref`, `message_id_header`, `provider_revision` — thread, RFC 5322 identity, provider
  revision
- `received_at` / `observed_at` — the mail's own date versus when the poll saw it
- `capture_ref`, `status`, `skip_reason` — what it became: `captured` \| `skipped` \| `failed` \|
  `gone`
- `attempts`, `last_error`, `last_synced_at`, `superseded_by` — retry and revision trail

## 1.15 `categorization_rules`

| column | type | notes |
| --- | --- | --- |
| `id` | INTEGER PK | |
| `pattern` | TEXT | trimmed and lowercased before it is stored, 2–80 characters |
| `field` | TEXT | `payee` \| `note` — which text the pattern looks at |
| `match_kind` | TEXT | `exact` \| `contains` \| `prefix` |
| `account_ref` | TEXT | the category account's `ref`, always an `expense` or `income` row |
| `priority` | INTEGER | default 0; higher wins inside a tier |
| `archived_at` | TEXT NULL | retired, never deleted |
| `created_at` | TEXT | |

`CREATE UNIQUE INDEX ux_rules_live ON categorization_rules (pattern, field, match_kind) WHERE
archived_at IS NULL`: a live rule is unique on the text it looks at and the way it compares,
so two spellings of `INDOMARET` cannot both exist. A rule is a **suggestion** source, never a
posting: the ledger still only changes through an approved entry. Resolution is pure and
ordered — payee default, exact rule on the payee name, `contains`/`prefix` rule on the payee
name, `contains`/`prefix` rule on the note, then `none` — and inside a tier it is decided by
`priority DESC`, pattern length `DESC`, `created_at ASC`.

## 1.16 `budgets`

| column | type | notes |
| --- | --- | --- |
| `id` | INTEGER PK | |
| `ref` | TEXT | 32 lowercase hex, the only wire identifier |
| `account_ref` | TEXT | the expense category's `ref` |
| `amount_minor` | INTEGER | positive minor units in the base currency |
| `currency` | TEXT | the locked base currency at creation |
| `starts_on` | TEXT | `YYYY-MM-DD`, first day of the month the version takes effect |
| `archived_at` | TEXT NULL | superseded or archived; never deleted |
| `created_at` | TEXT | |

`CREATE UNIQUE INDEX ux_budgets_live ON budgets (account_ref) WHERE archived_at IS NULL`:
one live budget per category. A budget is monthly only; there is no `period` or `rollover`
column in v1. Editing the amount archives the live row and inserts a new one starting on the
current month's first day, so completed months keep the version in force. `spent` is never
stored: it sums `postings.base_amount_minor` on `expense` accounts for the calendar month of
`occurred_on` with reversed entries and reversals excluded, so a past correction updates the
past month.

## 1.17 Canonical DDL

`internal/repository/sqlite/migrations/0001_init.sql` through `0011_covering_postings_index.sql`
(`//go:embed migrations/*.sql` in `migrate.go`) are the canonical DDL. They are embedded and
applied in order on boot. There are 29 domain tables plus `schema_migrations`, managed in Go;
`schema_version` is 11. `0001` is the ledger and the queues, `0002` adds `users` and `sessions`,
`0003` adds `users.name`, `0004` adds the payee's place (`lat_e6`/`lng_e6`, microdegrees as
integers), `0005` and `0006` add mail search and watch columns, `0007` adds free-form
`metadata` to accounts and payees, `0008` adds `push_subscriptions`,
`notification_preferences` and `notification_outbox` for the Web Push foundation,
`0009` drops `entry_balances` and the `accounts` balance cache columns so balances derive
from `postings` on read, `0010` adds `budgets` with one live version per expense category, and
`0011` rebuilds `ix_postings_account_ref` as `(account_ref, entry_ref, base_amount_minor)` so
account balance reads are covering.
The tables
and columns highlighted above are the API-facing subset: `capture_payloads`, `artifacts`, `import_batches`, `import_rows`, `import_events`,
`import_uploads`, `import_upload_chunks`, `exports`, `export_events`, `custom_queries`,
`push_subscriptions`, `notification_preferences`, `notification_outbox` and
`schema_migrations` are not expanded here. When prose and SQL disagree, the SQL wins.
An existing database whose recorded versions are not all embedded here is refused at boot
with `unsupported schema version`; there is no upgrade path from an older build — move the
old file aside and start fresh.

---

# 2. Endpoint map

Public routes first; the rest are root-only or require the route scope shown. A token with
`admin` or `*` reaches every scoped route. `GET /api/google/callback` is public because the
provider redirects a browser there; the signed `state` plus the state cookie are its capability
check.
`GET /api/openapi.json` is public by design so an agent can read the contract before it holds a
token.

| method | path | credential | purpose |
| --- | --- | --- | --- |
| GET | `/healthz` | public | liveness, build, schema and worker heartbeat |
| GET | `/api/openapi.json` | public | OpenAPI 3.1 document for this build |
| GET | `/api/google/signin` | public | start Google sign-in redirect when configured and linked |
| GET | `/api/google/callback` | public, signed `state` + state cookie | finish mailbox, login or link OAuth redirect |
| POST | `/api/auth/sign-in` | public | exchange the password for a session cookie |
| POST | `/api/auth/sign-out` | public | revoke this device's session, clear the cookie |
| GET | `/api/sessions` | root only | every device signed in, newest first |
| POST | `/api/sessions/{ref}/revoke` | root only | sign one device out |
| GET | `/api/databases` | root only | list databases and the active one |
| POST | `/api/databases` | root only | create an independent named database after password confirmation |
| POST | `/api/databases/switch` | root only | switch this browser's active database and session after password confirmation |
| POST | `/api/setup` | root only | one-shot base currency and optional opening balances |
| POST | `/api/password` | root only | rotate the instance password |
| PATCH | `/api/settings` | root only | rename the owner |
| GET | `/api/settings/snaptojson` | root only | legacy SnapToJSON status (`enabled`, `schema_id`), never the key |
| PATCH | `/api/settings/snaptojson` | root only | save the SnapToJSON key and schema_id and make it active |
| DELETE | `/api/settings/snaptojson` | root only | clear the saved SnapToJSON key and schema_id |
| GET | `/api/settings/integrations` | root only | receipt reading and AI chat providers, saved keys and usage |
| PATCH | `/api/settings/integrations` | root only | choose a capability provider or save a provider key without changing selections |
| DELETE | `/api/settings/integrations` | root only | remove a saved provider key and turn off selections using it |
| GET | `/api/settings/extraction` | root only | provider catalog, saved/active state, schema_id/model, never a key |
| PATCH | `/api/settings/extraction` | root only | save one provider's key/schema_id/model and make it active, or pass `active:false` to turn reading off |
| DELETE | `/api/settings/extraction` | root only | remove one saved provider (`?provider=`) or all; refuses while it still polls |
| GET | `/api/notifications` | root only | VAPID public key and the registered action preferences |
| PATCH | `/api/notifications/preferences` | root only | toggle one registered action preference |
| POST | `/api/notifications/subscriptions` | root only | register a sealed browser push subscription |
| POST | `/api/notifications/subscriptions/{ref}/revoke` | root only | revoke a push subscription and keep its row |
| POST | `/api/notifications/test` | root only | queue one test push for every subscribed device |
| GET | `/api/assistant` | root only | assistant provider status and saved OpenAI-compatible choices |
| PATCH | `/api/assistant` | root only | choose the assistant provider or turn the assistant off |
| GET | `/api/assistant/conversations` | root only | every assistant conversation, newest first |
| POST | `/api/assistant/conversations` | root only | start an assistant conversation |
| GET | `/api/assistant/conversations/{ref}` | root only | one conversation with messages and proposals |
| POST | `/api/assistant/conversations/{ref}/messages` | root only | send a message; provider tool loop proposes import fixes only |
| POST | `/api/assistant/proposals/{ref}/apply` | root only | apply a pending proposal through the imports module |
| POST | `/api/assistant/proposals/{ref}/reject` | root only | reject a pending proposal |
| GET | `/api/tokens` | root only | list issued tokens |
| POST | `/api/tokens` | root only | mint a scoped token, plaintext once |
| POST | `/api/tokens/{ref}/revoke` | root only | revoke without deleting |
| GET | `/api/google` | root only | combined Google client, sign-in and mailbox status |
| POST | `/api/google/client` | root only | save or replace the shared Google OAuth client |
| POST | `/api/google/mailbox/authorize` | root only | start Gmail mailbox authorisation |
| POST | `/api/google/mailbox/revoke` | root only | revoke the Gmail mailbox grant |
| POST | `/api/google/signin/link` | root only | start linking the owner Google account |
| POST | `/api/google/signin/unlink` | root only | unlink Google sign-in |
| GET | `/api/intake` | root only | watchlist and polling state |
| PATCH | `/api/intake` | root only | set `enabled` and replace the watchlist |
| POST | `/api/intake/run` | root only | poll the mailbox once |
| GET | `/api/intake/messages` | root only | polled mail, searchable by subject, sender and body |
| GET | `/api/intake/messages/{ref}` | root only | one mail with its body |
| POST | `/api/intake/messages/{ref}/refresh` | root only | refresh one mail reference |
| POST | `/api/intake/messages/{ref}/capture` | root only | turn a stored mail into a capture now |
| GET | `/api/settings` | `settings:read` | the in-app settings |
| GET | `/api/meta` | `settings:read` + collection reads | shell bootstrap |
| GET | `/api/analytics/months` | `analytics:read` | spend and income per month, filtered by entry dimensions |
| GET | `/api/analytics/categories` | `analytics:read` | spend per category, filtered, with optional prior window |
| GET | `/api/analytics/overview` | `analytics:read` | months, categories, payees, money accounts, stats and optional prior window in one read |
| GET | `/api/analytics/payees` | `analytics:read` | payees ranked with spend, income, frequency, average and optional prior window |
| GET | `/api/analytics/accounts` | `analytics:read` | filtered account flows, transfers and net-worth series |
| GET | `/api/analytics/habits` | `analytics:read` | weekday/day rhythm, source mix, recurring split and largest expenses |
| GET | `/api/analytics/focus` | `analytics:read` | one payee or account, month by month |
| POST | `/api/analytics/custom` | `analytics:write` | save a named query |
| PATCH | `/api/analytics/custom/{ref}` | `analytics:write` | edit a saved query |
| GET | `/api/analytics/custom/{ref}` | `analytics:read` | run a saved query |
| GET | `/api/dashboard` | `dashboard:read` | dashboard aggregates |
| GET | `/api/budgets` | `budgets:read` | monthly budgets with derived spent, left and percent |
| POST | `/api/budgets` | `budgets:write` | create a monthly budget on an expense category |
| GET | `/api/budgets/{ref}` | `budgets:read` | one budget with its trailing monthly history |
| PATCH | `/api/budgets/{ref}` | `budgets:write` | change the amount (new version) or archive |
| GET | `/api/categorization/rules` | `categorization:read` | list deterministic rules |
| POST | `/api/categorization/rules` | `categorization:write` | create a rule |
| PATCH | `/api/categorization/rules/{ref}` | `categorization:write` | edit a rule |
| GET | `/api/categorization/suggest` | `categorization:read` | explain a category suggestion |
| GET | `/api/accounts` | `accounts:read` | accounts with derived balances |
| POST | `/api/accounts` | `accounts:write` | create an account or category |
| PATCH | `/api/accounts/{ref}` | `accounts:write` | rename, reparent, archive |
| GET | `/api/payees` | `payees:read` | payees with defaults |
| POST | `/api/payees` | `payees:write` | create a payee |
| PATCH | `/api/payees/{ref}` | `payees:write` | edit a payee |
| GET | `/api/recurring` | `recurring:read` | rules, soonest due first |
| POST | `/api/recurring` | `recurring:write` | create a rule |
| PATCH | `/api/recurring/{ref}` | `recurring:write` | edit a rule |
| GET | `/api/entries` | `entries:read` | list entries and postings |
| GET | `/api/notes/suggestions` | `entries:read` | notes already used in live entries, for a note field |
| GET | `/api/entries/{ref}` | `entries:read` | one entry with postings |
| POST | `/api/entries` | `entries:write` | post a balanced entry |
| POST | `/api/entries/reconcile` | `entries:write` | tick a batch off against the statement |
| POST | `/api/entries/reclassify` | `entries:write` | move a batch of entries to one category |
| PATCH | `/api/entries/{ref}` | `entries:write` | correct, reverse, or undo a reversal pair |
| GET | `/api/captures` | `captures:read` | review queue |
| POST | `/api/captures` | `captures:write` | park an unconfirmed item |
| PATCH | `/api/captures/{ref}` | `captures:write` + action scope | approve, reject, retry, match |
| GET | `/api/captures/{ref}/artifact` | `captures:read` | stream a capture's document |
| GET | `/api/imports` | `imports:read` | statement batches |
| POST | `/api/imports` | `imports:write` | upload a CSV or one chunk |
| GET | `/api/imports/{ref}` | `imports:read` | one batch with rows |
| PATCH | `/api/imports/{ref}` | `imports:write` + `entries:write` on commit | commit or reject |
| GET | `/api/imports/{ref}/events` | `imports:read` | batch event log |
| PATCH | `/api/imports/{ref}/rows/{index}` | `imports:write` | edit, accept or skip a row |
| GET | `/api/exports` | `exports:read` | export jobs |
| POST | `/api/exports` | `exports:write` | queue an export |
| GET | `/api/exports/{ref}` | `exports:read` | one job |
| GET | `/api/exports/{ref}/events` | `exports:read` | job event log |
| GET | `/api/exports/{ref}/download` | `exports:read` + `entries:read` | stream the rendered document |
| GET | `/api/rates` | `rates:read` | one reference rate |
| GET | `/api/rates/sheet` | `rates:read` | one stored sheet in the instance base currency |
| GET | `/api/audit` | `audit:read` | the append-only journal |

## Removed, superseded and planned

| removed or superseded | what exists now |
| --- | --- |
| `PATCH /api/settings` with a currency field | no patchable field; `POST /api/setup` locks the currency once |
| `GET /accounts`, `/payees`, `/recurring` as the only bootstrap | those list routes still exist; `GET /api/meta` adds a complete bootstrap payload |
| `GET /accounts/{id}/register` | `GET /api/entries?account_ref=&with_balance=true` |
| integer `{id}` paths | `{ref}` everywhere on the wire |
| `POST /entries/{id}/void` | `PATCH /api/entries/{ref}` with `{"reverse":true,"reason":"..."}` |
| separate approve/reject/retry endpoints | `PATCH /api/captures/{ref}` with a body `action` |
| `POST /recurring/detect` | no HTTP detection route and no detection worker; create rules with `POST /api/recurring` |
| `POST /internal/extractions/{id}/callback` | no extraction-provider callback; `PATCH /api/captures/{ref}` with `action:"retry"` polls the rail that owns the capture's `job_ref` |
| `PATCH /api/tokens/{id}` | `POST /api/tokens/{ref}/revoke` |
| `GET /api/months/{year_month}` | `GET /api/analytics/months` returns monthly totals only |
| `raw/<sha256>` | `artifacts/`, `imports/` and `exports/` under `./data` |
| capture action `extracted` | not accepted; vendor output reaches a capture through `retry` |

Design ideas that are **not shipped** — a completeness gate, scheduled FX refresh with an HTML
fallback, detected recurring rules, a derived four-way month diff and a PWA/offline outbox —
are listed in [`endpoints/planned.md`](./endpoints/planned.md).

---

# 3. Endpoints

```json
{ "base_currency": "IDR",
  "accounts": [
    { "name": "BCA Tahapan", "kind": "asset", "opening_balance_minor": "12000000" },
    { "name": "Credit card", "kind": "liability", "opening_balance_minor": "-750000" }
  ] }
```

`accounts` is optional, capped at 100, and every balance is a nonzero integer money
string. A positive asset/expense amount and a negative liability/income amount follow
the ledger's signed-posting convention. Each requested account is created, or matched
by `name` + `kind` and reused, and receives one `adjustment` entry dated today in
`APP_TIMEZONE`; the opposite posting lands on a dedicated `Opening balance` equity
account. Accounts named `Opening balance` with kind `equity` are reserved. Setup,
including all accounts, entries, postings, settings and audit rows, commits atomically.

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant API as Setup handler
    participant DB as SQLite
    U->>API: POST setup with base currency and optional accounts
    API->>API: validate currency, account names, kinds and money strings
    API->>DB: BEGIN IMMEDIATE
    API->>DB: SELECT setup_completed_at and existing ledger entries
    alt setup already completed or legacy ledger has entries
        API->>DB: ROLLBACK
        API-->>U: 409 base_currency_locked
    else first run
        API->>DB: SELECT expected sealed app_settings
        API->>DB: create or reuse requested accounts and Opening balance equity
        API->>DB: INSERT balanced adjustment entries and postings
        API->>DB: INSERT typed audit rows, app_settings and setup_completed_at
        API->>DB: COMMIT
        API-->>U: 200 settings
    end
```

## 3.2 `GET /api/meta`

```json
{ "settings": { "base_currency":"IDR", "timezone":"UTC",
                "extraction_enabled":false, "ai_assistance":false },
  "accounts": [{ "ref":"00000000000000000000000000000003", "name":"BCA Tahapan",
                "kind":"asset", "currency":"IDR", "base_amount_minor":"9540000",
                "archived":false }],
  "payees": [{ "ref":"0000000000000000000000000000000c", "name":"Kopi Kenangan",
              "default_account_ref":"00000000000000000000000000000003",
              "archived":false, "created_at":"2026-02-14T08:00:00Z" }],
  "recurring": [{ "ref":"00000000000000000000000000000004",
                 "payee_ref":"0000000000000000000000000000000c",
                 "account_ref":"00000000000000000000000000000003",
                 "amount_minor":"25000", "currency":"IDR", "cadence":"monthly",
                 "interval_n":1, "business_day_shift":"none",
                 "next_due_on":"2026-03-02", "origin":"user", "state":"active",
                 "created_at":"2026-02-14T08:00:00Z" }],
  "currencies": [{ "code":"IDR", "minor_units":0, "symbol":"Rp" }],
  "scopes": ["*", "admin", "entries:read", "entries:write", "..."] }
```

The settings block is shared with `GET /api/settings` and carries the owner's display name.
Whether onboarding finished is not a setting: `GET /api/bootstrap` carries `setup_completed`
(the setup marker) before any credential exists. There is no `claimable` — the first boot
writes the owner row with a generated password it prints once, so there is no window in which
a reachable instance answers without a credential. It also
carries `currencies`: the codes the stored ECB sheet can price, which is exactly the set
`POST /api/setup` accepts as `base_currency` (`422 unsupported_currency` otherwise), and an empty
array when no sheet is stored yet. Every account, payee and recurring
rule is returned by following repository cursors internally; the list routes' 200-row
page cap does not truncate this payload. Empty collections are `[]`, and every entity
identifier is a 32-character lowercase hex ref.

```mermaid
sequenceDiagram
    autonumber
    participant SW as Service worker
    participant API as Meta handler
    participant DB as SQLite
    SW->>API: GET meta
    API->>DB: load sealed settings
    API->>DB: page accounts with SUM base_amount_minor per account
    API->>DB: page payees
    API->>DB: page recurring rules
    API->>API: attach embedded currency list
    API-->>SW: 200 complete bootstrap payload
```

## 3.3 `PATCH /api/settings`

No field is accepted yet. The base currency is chosen once by `POST /api/setup`; the
completion marker locks it even when the ledger is empty, and a legacy database with
entries is also locked (`409 base_currency_locked` on setup). The timezone is pinned at
boot from `APP_TIMEZONE`. Because the decoder refuses unknown fields, sending
`{"base_currency": "USD"}` here answers `400 invalid_json`; `{}` answers `422 empty_patch`.

```mermaid
sequenceDiagram
    autonumber
    participant UI as Settings
    participant API as Settings handler
    UI->>API: PATCH settings {"base_currency":"USD"}
    API-->>UI: 400 invalid_json (unknown field)
    UI->>API: PATCH settings {}
    API-->>UI: 422 empty_patch
```

## 3.4 `POST /api/accounts`

```mermaid
sequenceDiagram
    autonumber
    participant UI as Client
    participant API as Accounts handler
    participant DB as SQLite
    UI->>API: POST account with name, kind and optional parent_ref
    API->>API: validate kind, currency code and parent rules
    API->>DB: BEGIN IMMEDIATE
    API->>DB: INSERT accounts
    API->>DB: INSERT audit_log and COMMIT
    API-->>UI: 201 account
```

Opening balances are written only by `POST /api/setup`; account creation never posts
to the ledger.

## 3.5 `PATCH /api/accounts/{ref}`

```mermaid
sequenceDiagram
    autonumber
    participant UI as Client
    participant API as Accounts handler
    participant DB as SQLite
    UI->>API: PATCH account ref
    API->>DB: SELECT account
    alt kind change requested
        API-->>UI: 409 kind_immutable
    else allowed
        API->>API: reject parent cycle, archive keeps history
        API->>DB: BEGIN IMMEDIATE
        API->>DB: UPDATE accounts SET changed fields
        API->>DB: INSERT audit_log from_json to_json and COMMIT
        API-->>UI: 200 account
    end
```

## 3.6 `POST /api/payees`

```mermaid
sequenceDiagram
    autonumber
    participant UI as Client
    participant API as Payees handler
    participant DB as SQLite
    UI->>API: POST payee
    API->>DB: SELECT payees WHERE lower name equals
    alt exists
        API-->>UI: 200 existing payee, idempotent
    else new
        API->>DB: INSERT payees and audit_log
        API-->>UI: 201 payee
    end
```

## 3.7 `PATCH /api/payees/{ref}`

```mermaid
sequenceDiagram
    autonumber
    participant UI as Client
    participant API as Payees handler
    participant DB as SQLite
    UI->>API: PATCH payee ref
    API->>DB: BEGIN IMMEDIATE
    API->>DB: UPDATE payees SET name, defaults or archived_at
    API->>DB: INSERT audit_log and COMMIT
    API-->>UI: 200 payee
```

## 3.8 `GET /api/entries`

`?from&to&account_ref&payee_ref&source&currency&query&refs&reversed&amount_min&amount_max&cursor&with_balance&limit`

The ref filters and `source` take comma-separated unions (`payee_ref=a,b` is either payee),
`query` matches the note or the payee name, and `amount_min`/`amount_max` match any
posting's `ABS(base_amount_minor)` in the base currency. `with_balance=true` with exactly
one `account_ref` adds `running_balance_minor`, the balance of that account after each row
(one windowed `SUM(base_amount_minor)` query per page); without one account there is no
single balance to walk and the field is omitted.
[`endpoints/GET_api_entries.md`](./endpoints/GET_api_entries.md) is the current contract.

`GET /api/notes/suggestions?q&limit` is an `entries:read` scope read: live notes containing `q`
(case-insensitive), grouped by exact text, `uses` descending then `last_on` descending, default 8
and max 20. It backs the note field's combobox on the new, review and edit entry forms and writes
nothing; the contract is
[`endpoints/GET_api_notes_suggestions.md`](./endpoints/GET_api_notes_suggestions.md).

```mermaid
sequenceDiagram
    autonumber
    participant UI as Client
    participant API as Entries handler
    participant DB as SQLite
    UI->>API: GET entries with filters
    API->>DB: SELECT entries joined payee, paged by id desc
    API->>DB: SELECT postings with account names for returned ids
    API-->>UI: 200 entries and next_cursor
```

## 3.9 `POST /api/entries`

```json
{ "idempotency_key":"01924f7c-8f3a-7c11-9d0e-2b7f5a1c9e42",
  "occurred_on":"2025-09-14",
  "payee_ref":"0000000000000000000000000000000c", "note":"flat white",
  "currency":"IDR",
  "postings":[{ "account_ref":"00000000000000000000000000000015", "amount_minor":"25000" },
              { "account_ref":"00000000000000000000000000000003", "amount_minor":"-25000" }] }
```

Note the date: three months back. Any month is writable, because the ledger is the only truth.

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant API as Entries handler
    participant FX as Rate resolver
    participant DB as SQLite
    C->>API: POST entry with idempotency_key and postings
    API->>API: require scope entries:write
    API->>DB: SELECT entries WHERE idempotency_key equals
    alt replay
        API-->>C: 200 existing entry
    else new
        API->>API: validate zero sum
        API->>FX: rate native to base for occurred_on
        FX->>DB: SELECT fx_rates for that date or earlier
        FX-->>API: rate and fx_source, cached when carried forward
        API->>API: compute base_amount_minor with one rounding
        API->>API: assign rounding residual to largest posting, check both sums
        API->>DB: BEGIN IMMEDIATE
        API->>DB: INSERT entries
        API->>DB: INSERT postings
        API->>DB: INSERT audit_log
        API->>DB: COMMIT
        API->>API: no lock to consult, any month is writable
        API-->>C: 201 entry
    end
```

## 3.10 `PATCH /api/entries/{ref}`

```json
{ "note":"flat white, large", "payee_ref":"0000000000000000000000000000000d" }
{ "reverse": true, "reason": "duplicate of 811" }
```

```mermaid
sequenceDiagram
    autonumber
    participant UI as Client
    participant API as Entry handler
    participant DB as SQLite
    UI->>API: PATCH entry with fields or reverse flag
    API->>DB: SELECT entry and postings
    alt reverse requested and already reversed
        API-->>UI: 409 already_reversed
    else reverse requested
        API->>API: build and zero-sum-check the reversal before writing
        API->>DB: BEGIN IMMEDIATE
        API->>DB: INSERT reversal entry with reversal_of_ref set
        API->>DB: INSERT postings with negated amounts and same fx_rate
        API->>DB: UPDATE entries SET reversed_at
        API->>DB: INSERT audit_log action reverse and COMMIT
        API-->>UI: 200 reversal
    else field edit
        API->>DB: BEGIN IMMEDIATE
        API->>DB: UPDATE entries SET fields
        API->>DB: INSERT audit_log from_json to_json and COMMIT
        API-->>UI: 200 entry
    end
```

## 3.11 `GET /api/captures`

`?status=&refs=&cursor=&limit=`. Extracting first, then oldest pending. `group_label` is a
`POST` body field, not a list filter.

```mermaid
sequenceDiagram
    autonumber
    participant UI as Review screen
    participant API as Captures handler
    participant DB as SQLite
    UI->>API: GET captures with status and ref filters
    API->>DB: SELECT captures with resolved_entry_ref and batch info
    API->>API: decrypt sealed columns with APP_SECRET
    API->>API: order extracting first, then pending by received_at
    API-->>UI: 200 captures and next_cursor
```

## 3.12 `POST /api/captures`

```json
{ "idempotency_key":"01924f7c-...", "kind":"share",
  "raw_text":"BCA: Transaksi Rp25.000 di KOPI KENANGAN 14/02 08:12" }
```

`multipart/form-data` with `file` for images and statements. A new capture answers `202`;
a replayed `idempotency_key` or the same `dedupe_key` answers `200` with the existing row. With
extraction disabled the row stays `pending` with an empty draft and you type the fields.

```mermaid
sequenceDiagram
    autonumber
    participant C as Agent or share client
    participant API as Captures handler
    participant M as Captures module
    participant ST as Artifact store
    participant X as Extraction rail
    participant DB as SQLite
    C->>API: POST capture with idempotency_key and payload
    API->>API: require scope captures:write
    API->>M: Create input
    M->>DB: SELECT captures WHERE dedupe_key equals
    alt duplicate
        M-->>API: existing capture
        API-->>C: 200 existing capture
    else unique
        M->>ST: encrypt blob into artifacts/<sha[0:2]>/<sha[2:4]>/<sha>
        M->>DB: one TX: INSERT capture pending, sealed payload and artifact row
        opt extraction configured
            M->>X: submit or poll the job
            X-->>M: report
            M->>DB: update draft and status through an unresolved-only write
        end
        API-->>C: 202 accepted
    end
```

## 3.13 `PATCH /api/captures/{ref}`

```json
{ "action": "approve", "payee_ref":"0000000000000000000000000000000c",
  "occurred_on": "2025-09-14", "currency": "IDR",
  "postings": [{ "account_ref":"00000000000000000000000000000015", "amount_minor": "25000" },
               { "account_ref":"00000000000000000000000000000003", "amount_minor": "-25000" }] }
{ "action": "reject", "reason": "not my card" }
{ "action": "retry" }
{ "action": "match", "entry_ref":"00000000000000000000000000000329" }
```

`extracted` is **not** an accepted action: vendor output reaches a capture through
`retry`; an extraction-provider callback is not shipped. Resolved captures cannot be reopened.

```mermaid
sequenceDiagram
    autonumber
    participant UI as Review screen
    participant API as Capture handler
    participant X as Extraction rail
    participant FX as Rate resolver
    participant DB as SQLite
    UI->>API: PATCH capture with action and fields
    API->>DB: SELECT capture and refuse a resolved one
    alt action retry
        API->>X: poll the stored job_ref (job_id only)
        X-->>API: report
        API->>DB: update draft and status through an unresolved-only write
        API-->>UI: 200 capture
    else action reject
        API->>DB: UPDATE captures SET status rejected, resolution_note sealed, resolved_at
        API->>DB: INSERT audit_log action reject
        API-->>UI: 200 capture
    else action match
        API->>DB: UPDATE captures SET status duplicate, resolved_entry_ref
        API-->>UI: 200 capture
    else action approve
        API->>API: validate zero sum and status; failed/extracting normalize via pending
        API->>FX: resolve rate for occurred_on
        FX-->>API: rate and fx_source
        API->>DB: BEGIN IMMEDIATE
        API->>DB: INSERT entries with source from capture kind
        API->>DB: INSERT postings
        API->>DB: UPDATE captures SET status approved, resolved_entry_ref, resolved_at
        API->>DB: INSERT audit_log action approve and COMMIT
        API-->>UI: 201 entry, capture resolved
    end
```

## 3.14 `POST /api/recurring`

Create a rule directly. There is no `from_entry_id` promotion route and no detection route.

```mermaid
sequenceDiagram
    autonumber
    participant UI as Client
    participant API as Recurring handler
    participant DB as SQLite
    UI->>API: POST recurring with refs, amount and cadence
    API->>API: validate cadence, day_of_month and next_due_on
    API->>DB: BEGIN IMMEDIATE
    API->>DB: INSERT recurring_rules origin user state active
    API->>DB: INSERT audit_log and COMMIT
    API-->>UI: 201 rule
```

## 3.15 `PATCH /api/recurring/{ref}`

```mermaid
sequenceDiagram
    autonumber
    participant UI as Client
    participant API as Recurring handler
    participant DB as SQLite
    UI->>API: PATCH rule state or fields
    API->>DB: SELECT rule
    API->>DB: BEGIN IMMEDIATE
    API->>DB: UPDATE recurring_rules
    API->>DB: INSERT audit_log from_json to_json and COMMIT
    API-->>UI: 200 rule
```

## 3.16 `GET /api/analytics/months`

Derived, never stored: `{ "from":"YYYY-MM-DD", "to":"YYYY-MM-DD",
"months":[{"month":"YYYY-MM","spend_minor":"...","income_minor":"...","net_minor":"..."}] }`.
`from` and `to` are optional; the default is the trailing 12 months ending today in the
configured `APP_TIMEZONE`. There is no statement-balance input, four-way diff or adjustment
body: those belong to a planned month report, not to this route.

Every analytics aggregate accepts the same optional entry filters — comma-separated
`account_ref`, `category_ref`, `payee_ref` and `source` — applied at entry level (OR inside
one dimension, AND across dimensions), with reversed entries and their reversals excluded.
`overview`, `categories`, `payees` and `accounts` also accept `compare=previous`, which
runs the prior window of equal calendar-day length ending the day before `from`. The newer
reports are `GET /api/analytics/payees` (counterparty ranking and prior fields),
`GET /api/analytics/accounts` (flow rows, transfer entries and month-end net-worth points)
and `GET /api/analytics/habits` (weekday Monday=0..Sunday=6 buckets, day-of-month 1..31
buckets, source totals, recurring split, top expenses and integer average expense). All are
derived at read time from postings and live entries; none is materialised or cached.

```mermaid
sequenceDiagram
    autonumber
    participant UI as Client
    participant API as Analytics handler
    participant DB as SQLite
    UI->>API: GET analytics months with optional from, to and entry filters
    API->>API: require scope analytics:read, resolve window and refs
    API->>DB: SUM postings per month over live filtered entries
    API-->>UI: 200 from, to and months
```

## 3.17 `GET /api/dashboard`

```mermaid
sequenceDiagram
    autonumber
    participant UI as Dashboard
    participant API as Dashboard handler
    participant DB as SQLite
    UI->>API: GET dashboard?from=YYYY-MM-DD&to=YYYY-MM-DD
    API->>API: require scope dashboard:read, validate ordered window within 366 days
    API->>DB: SELECT settings
    API->>DB: SELECT monthly totals in the window
    API->>DB: SELECT pending captures received in the window
    API->>DB: SELECT top expense category in the window
    API-->>UI: 200 {from, to, base_currency, month, spend_minor, income_minor, net_minor, months, pending_captures, top_category?, budget_*?}
```

`from` and `to` are required, inclusive, and echoed in the response. The inclusive window
must not span more than 366 days. The month tile describes the newest month with data in
that window; an empty window uses the month of `to`. `months` carries every month in the
window, oldest first, zero-filled for months with no postings. `top_category` is omitted when the window has no
expense category; when present it carries `account_ref`, `account_name` and `amount_minor`.
When the month of `to` has live budgets the response also carries `budget_ref`,
`budget_account_ref`, `budget_account_name`, `budget_left_minor` and `budget_pct` for the
tightest budget (highest percent, ties by account name). There is no server-side default and
no safe-to-spend, forecast or month-pace field.

## 3.18 Budgets

`GET /api/budgets?month=YYYY-MM&include_archived=true|false` answers one row per live budget
(or archived budget when asked) with `budgeted_minor`, `spent_minor`, `left_minor`, `pct`,
`period_from` and `period_to`. `month` defaults to the current calendar month in the database
timezone. `POST /api/budgets` takes `{account_ref, amount_minor, starts_on?}`; the category
must be a live `expense` account other than `Unsorted`, `amount_minor` is positive, and
`starts_on` defaults to the current month's first day. A second live budget for one category
is `409 duplicate`. `GET /api/budgets/{ref}?months=12` adds `history` (oldest first, up to 60
months) and keeps archived versions readable. `PATCH /api/budgets/{ref}` takes either
`amount_minor` or `archived`: a new amount archives the live version and writes a new one
from the current month; archiving stamps `archived_at` and never deletes. Every write appends
its typed `budget` audit row in the same transaction. There is no weekly period, no rollover,
no stored spent counter and no DELETE.

```mermaid
sequenceDiagram
    autonumber
    participant UI as Budgets screen
    participant API as Budget handler
    participant B as budget module
    participant DB as SQLite
    UI->>API: GET /api/budgets?month=YYYY-MM
    API->>B: List(month, include_archived)
    B->>DB: SELECT budget versions and account
    B->>DB: SELECT SUM(expense postings) for the month
    B-->>API: summary rows
    API-->>UI: 200 month, budgets, meta
```

## 3.19 `POST /api/tokens`

Root-only. `{ "name":"laptop-agent", "scopes":["captures:write","dashboard:read"],
"expires_at":"2026-12-31T00:00:00Z" }`; `expires_at` is optional. Returns the token row
with `ref`, `name`, `preview`, `scopes`, `created_at`, optional `last_used_at`,
`revoked_at` and `expires_at`, plus `token` once. There is no integer `id` on the wire.

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant API as Tokens handler
    participant DB as SQLite
    U->>API: POST token with name, scopes and optional expiration
    API->>API: require the root credential and APP_SECRET for hashing
    API->>API: validate scopes, generate 32 byte secret
    API->>DB: BEGIN IMMEDIATE
    API->>DB: INSERT api_tokens with HMAC of secret and masked preview
    API->>DB: INSERT audit_log action create
    API->>DB: COMMIT
    API-->>U: 201 token row and plaintext secret shown once
```

## 3.20 `POST /api/tokens/{ref}/revoke`

Root-only. Revocation stamps `revoked_at`; the row and its journal entries remain and the
credential stops authenticating. The `200` response is the token row, never the secret.

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant API as Tokens handler
    participant DB as SQLite
    U->>API: POST token ref revoke
    API->>DB: BEGIN IMMEDIATE
    API->>DB: UPDATE api_tokens SET revoked_at
    API->>DB: INSERT audit_log action revoke
    API->>DB: COMMIT
    API-->>U: 200 token row, secret never returned again
```

## 3.21 `GET /healthz`

Public.
`200 {"status":"ok","version":"v0.1.1+e0d15ce"}`

```mermaid
sequenceDiagram
    autonumber
    participant M as Monitor
    participant API as Health handler
    participant DB as SQLite
    M->>API: GET healthz
    API->>DB: SELECT 1
    alt db ok
        API-->>M: 200 status and version
    else db failing or timed out
        API-->>M: 503 degraded with reason
    end
```

A probe and nothing else: `status` and `version`, no schema query and no settings read. The
boot state it used to publish — `started_at`, `schema_version`, `base_currency`, `timezone`,
`worker_last_run_at` and the capability flags — is on the public `GET /api/bootstrap`, and
the sealer's 16-hex fingerprint is on the credentialed `GET /api/meta`.

## 3.22 `GET /api/openapi.json`

Public, no credential.
`200` the embedded OpenAPI 3.1 document (`Content-Type: application/json; charset=utf-8`,
`Cache-Control: no-cache`).

```mermaid
sequenceDiagram
    autonumber
    participant A as Agent
    participant API as OpenAPI handler
    A->>API: GET /api/openapi.json
    API-->>A: 200 embedded openapi.json
```

The document is written from the handler annotations and the route table by `make openapi`
(both the root `openapi.json` and the embedded `cmd/http/handlers/openapi.json` copy) and
includes this route itself. It carries the group and scope of every operation, never instance
data or credentials.

`config.Start` also appends one `audit_log` row (`entity_kind=system`, `action=start`,
`actor_kind=system`) with the service name, build version, schema version and UTC start
time, so a restarted process's release evidence remains in the database.

---

# 4. Workers

`spenicle worker` runs one `Runner.Run` per tick, in this order:

1. Find due recurring rules (at most 100) and queue a capture for each, with a catch-up
   cap of 60. The worker never posts a ledger entry.
2. Reclaim artifacts of rejected captures older than `ArtifactRetention` and stamp
   `artifacts.deleted_at`; a blob shared with a live artifact or import batch is left on
   disk until the last reference is gone.
3. Drop expired import drafts (and only unreferenced statement blobs), then open import
   uploads older than 24 hours (removing the `.part` file before the rows).
4. Resume interrupted export jobs, claim up to 5 queued exports, render them and sweep
   stale `running` jobs; expired `ready` jobs lose their blob only when no other ready
   export references the same hash.
5. Poll the configured mailbox, queueing captures and never posting a ledger entry.
6. Clear mail bodies and snippets past `APP_MAIL_RETENTION` (the row and its evidence
   stay).
7. Prune delivered or expired Web Push outbox rows older than 7 days.
8. Refresh the ECB reference-rate sheet when the newest stored sheet is stale (at most
   one attempt a day, stamped in `settings.rates_checked_on`).
9. Refresh the query planner's statistics (`PRAGMA optimize`) and run the advisory
   `Store.IntegrityCheck` (`PRAGMA quick_check`, `foreign_key_check`, balanced entries
   and clean account balances); a failure logs a warning, never repairs or blocks.
10. Write `settings.worker_last_run_at` as the heartbeat.

Between the hourly runs the worker works the capture queue on its own cadences (submit
every 5 seconds, poll every 20 seconds), polls the mailbox every 15 minutes and delivers
due notifications every 5 seconds. Extraction is triggered inline by `Module.Captures`
during capture creation/retry and by the worker's sweep; there is no extraction-provider
callback. Detection of recurring rules is not implemented.
