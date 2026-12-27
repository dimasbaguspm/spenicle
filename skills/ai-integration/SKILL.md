---
name: ai-integration
description: Point an agent, script or editor at a running Spenicle instance or at this repository, using its documented contracts instead of guesswork.
---

# AI / agent integration

Two directions: an agent **using** a running instance, and an agent **working on**
this repository. Both are constrained on purpose.

## A. Working on the repository

1. Read [`AGENTS.md`](../../AGENTS.md) first — invariants, layout, commands, traps.
   It is the map; skills are the step-by-step.
2. Load the matching skill: [`release`](../release/SKILL.md),
   [`observability`](../observability/SKILL.md),
   [`updates`](../updates/SKILL.md), [`contribute`](../contribute/SKILL.md).
3. Never invent an invariant. If a change seems to need one broken, the design doc
   changes first ([`docs/v2-design.md`](../../docs/v2-design.md)).
4. Prove it: `make test`, `make lint`, and a `/healthz` smoke run when wiring moved.
5. Report what was verified and what was not. "Should work" is not a result.

Editor wiring (any MCP/agent host): expose the repo root, point the tool at
`AGENTS.md`, and add `skills/` to its instruction folder. No credentials are needed
to read or test the repository: tests build their own SQLite file in a temp dir.

## B. Using a running instance

The HTTP API is the integration point; there is no plugin, no sidecar client. Every
route lives under `/api` except the probe, and the published schema is
[`openapi.json`](../../openapi.json) (OpenAPI 3.1). A running instance serves the same
document publicly at `GET /api/openapi.json`; fetch it first:

```bash
curl -s http://localhost:8080/api/openapi.json > openapi.json
```

### 1. Boot state — public, no credential

```bash
curl -s http://localhost:8080/healthz
# {"status":"ok","version":"<tag>+<sha7>"}

curl -s http://localhost:8080/api/bootstrap
# {"setup_completed":true,"base_currency":"IDR","timezone":"Asia/Jakarta",
#  "currencies":["IDR","USD",…],"extraction_enabled":false,"ai_assistance":false,
#  "version":"<tag>+<sha7>","started_at":"2026-02-14T09:00:00Z","schema_version":8,
#  "worker_last_run_at":"2026-02-14T09:41:12Z","artifact_max_bytes":10485760}
```

`setup_completed: false` means the wizard has not run. The instance is protected by the
password its first boot printed once (at `warn`, with the owner ref), and a client must
show the wizard before anything else. Do not write to it. `schema_version` is the
migration this build embeds — pin it, there is no version negotiation. `ai_assistance`
reports whether the built-in assistant has a saved OpenAI-compatible provider selected.

### 2. One credential

The instance password never travels as a header; it only buys a **session**:

```bash
curl -s -c jar -X POST http://localhost:8080/api/auth/sign-in \
  -H 'Content-Type: application/json' -d '{"password":"…"}'
# 200 {"ref":"<32 hex>","created_at":…,"expires_at":…}
# Set-Cookie: spenicle_session=…; HttpOnly; SameSite=Lax   (valid 90 days, sliding)
```

An agent should use a **token** instead: named, scoped, revocable, optionally expiring.
Minting one is root-only (`/api/tokens` refuses a token, so a token can never mint
another):

```bash
curl -s -b jar -X POST http://localhost:8080/api/tokens \
  -H 'Content-Type: application/json' \
  -d '{"name":"agent","scopes":["accounts:read","entries:read","entries:write"]}'
# 201 {"ref":"…","preview":"spl_ab12…9f3c","scopes":[…],"token":"<plaintext, only copy>"}
```

Every later call carries `Authorization: Bearer <token>`, which **outranks** a cookie —
a request that names a token is judged on that token. A missing credential, an unknown token
or a present but malformed/empty `Authorization` header is `401 unauthorized` (it never falls
back to the cookie); a token missing the route's scope is `403 forbidden` and the message
names the scope it wanted. Password sign-in is rate limited to 5 failures per IP and 15
overall per minute (`429 rate_limited` with `Retry-After`). Routes by scope:

| scope | opens |
| --- | --- |
| `accounts:read`, `payees:read`, `entries:read` | the chart of accounts, merchants, the register |
| `entries:write` | `POST /api/entries`, reverse/correct, reconcile; a `commit` also needs it |
| `captures:read`, `captures:write` | the capture queue and approvals (approving also needs `entries:write`) |
| `imports:read`, `imports:write`, `exports:read`, `exports:write` | statement drafts, export jobs |
| `analytics:read`, `dashboard:read`, `audit:read`, `settings:read` | insight and the journal |

`admin` and `*` cover every scoped route. A token cannot reach `/api/tokens`,
`/api/password`, `/api/settings` or `/api/setup`: those are the owner's.

### 3. Find the refs you need to post

```bash
curl -s -H "Authorization: Bearer $TOKEN" \
  'http://localhost:8080/api/accounts?kind=expense'
# {"accounts":[{"ref":"<32 hex>","name":"Coffee","kind":"expense","currency":"IDR",
#   "base_amount_minor":"-25000","reconciled_minor":"0","archived":false}],
#  "meta":{"limit":50,"has_more":false}}
```

Refs are 32 lowercase hex, and they are the only identifier the API speaks. An integer
id (`account_id`, `payee_id`, `entry_id`) is an unknown field: `400 invalid_json` on every
JSON route, `POST /api/captures` included (multipart capture accepts only its named form
fields) — send the ref anyway.

### 4. Post one balanced entry

```bash
curl -s -X POST http://localhost:8080/api/entries \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"idempotency_key":"coffee-2026-02-14-1",
       "occurred_on":"2026-02-14","currency":"IDR","note":"coffee",
       "postings":[{"account_ref":"<expense ref>","amount_minor":"-25000"},
                   {"account_ref":"<cash ref>","amount_minor":"25000"}]}'
# 201 the stored entry, 200 when that idempotency_key already stored one
```

A split is **one** entry: any number of category lines against one payment leg, all
summing to zero. Two different merchants are two entries.

### 5. Capture is not the ledger

```bash
curl -s -X POST http://localhost:8080/api/captures \
  -H "Authorization: Bearer $TOKEN" \
  -F file=@receipt.jpg -F kind=image -F idempotency_key=receipt-1
# 202 {"ref":"…","status":"extracting","job_ref":"…"}   when a rail is configured
# 202 {"ref":"…","status":"pending","draft_json":"…"}   with no saved SnapToJSON key in Manage → Receipt reading
```

Nothing is posted. The document goes to the extraction rail, the capture lands
`pending` with `draft_json`, and approving it is a second call that carries the
postings, `occurred_on` and `currency` you built:

```bash
curl -s -X PATCH http://localhost:8080/api/captures/<ref> \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"action":"approve","occurred_on":"2026-02-14","currency":"IDR",
       "postings":[…],"payee_ref":"…"}'
# 201 {"entry":…,"capture":…}
```

`GET /api/categorization/suggest?text=coffee&kind=expense` is the deterministic
suggestion, answering `tier` and `why`: the payee's own default first, then an exact
rule, then a `contains`/`prefix` rule, then `Unsorted`.

### 6. Ask what you wrote

Every write appends to the journal with the credential's ref as `actor_ref`, so an agent
can audit itself without a log file:

```bash
curl -s -H "Authorization: Bearer $TOKEN" \
  'http://localhost:8080/api/audit?actor_ref=<token ref>&limit=50'
```

### Rules an agent must respect

1. **Money is an integer string in minor units** (`"-25000"`), never a float, never
   `"25.00"`. `currency` is required and carries the minor-unit convention (IDR 0, USD 2).
2. **Postings sum to zero** natively and in base currency; anything else is `422
   postings_not_balanced`.
3. **Always send `idempotency_key`** (≤ 64 chars) on a create. A retry then answers `200`
   with the stored row instead of writing a second. The server mints one when you omit
   it and echoes it — store it, or your retry becomes a new row.
4. **Capture ≠ ledger.** Only an approval posts, and it needs postings. A create never
   does.
5. **No deletes.** `PATCH /api/entries/{ref}` with `{"reverse":true}` is the undo; the
   original row survives. Accounts archive, tokens revoke.
6. **The base currency is locked** at setup, and so is the timezone. Do not try to change
   them.
7. **A 5xx is not a verdict on your body.** The write is one transaction, so a refused
   write left nothing behind; a failed *response* may still have committed. Retry with
   the same `idempotency_key` and read the `200` as "already stored".

### The error envelope

```json
{"error":{"code":"postings_not_balanced","message":"postings do not sum to zero"}}
```

Branch on `code`, never on `message` (it is for a human). The ones an agent will hit:
`400 invalid_json` (unknown field, bad type), `401 unauthorized`, `403 forbidden`,
`404 not_found`, `409 duplicate|capture_resolved|invalid_state|import_conflict`,
`422 invalid_request|postings_not_balanced|invalid_postings|unknown_currency|invalid_rate|invalid_amount|archived`,
`500 internal_error`. Codes this file does not name are in
[`docs/product-deck/README.md`](../../docs/product-deck/README.md).

### Lists and paging

```json
{"entries":[…],"meta":{"limit":50,"has_more":true,"next_cursor":"<ref>"}}
```

`limit` defaults to 50, caps at 200 (a larger value is `422`, never clamped), `has_more`
is exact, and `next_cursor` goes back as `cursor`. Never page by offset. Multi-value
filters are comma-separated and widen (`payee_ref=a,b` is "either").

## C. Local instance for an agent to drive

```bash
cp .env.example .env  # set APP_SECRET
make dev              # listens on :8080, migrations and seeds run on boot
curl -s localhost:8080/healthz
```

`make dev` is the repo's entry point; on Windows (no `make`) the same thing is
`mise exec -- go run -tags web . all`.

The first boot prints the generated owner password **once**, at `warn`, with the owner
ref. A scratch database is the safe way to experiment: run the binary from an empty
directory (`cd "$(mktemp -d)" && /path/to/spenicle all`) so its `./data` lands there — a
fresh file, seeded with `Cash` and `Unsorted` accounts, and a password nobody has seen.

## Done means

- the agent read `AGENTS.md` before writing code, or `/api/bootstrap` before writing data
- a write carries `idempotency_key`, balances to zero, and names refs — not integer ids
- a retried write reused its `idempotency_key`, and the `200` was read as "already
  stored" instead of as a failure
- the change was verified (`make test` + `make lint`, or the endpoint's real response),
  and the report says which checks ran
