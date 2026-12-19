# F1 — Open the instance, then keep it closed

**Status** partial (bootstrap, the public boot probe and tokens live; OAuth state is stateless HMAC+TTL with no replay guard) · **Client** first-run wizard, sign-in screen, token screen, audit drawer
**Routes** `GET /healthz` · `GET /api/bootstrap` · `GET /api/openapi.json` · `POST /api/auth/sign-in` · `POST /api/auth/sign-out` · `GET /api/sessions` · `POST /api/sessions/{ref}/revoke` · `POST /api/setup` · `GET /api/settings` · `GET /api/meta` · `POST /api/password` · `POST /api/tokens` · `GET /api/tokens` · `POST /api/tokens/{ref}/revoke` · `GET /api/audit` · `GET /api/google` · `POST /api/google/client` · `POST /api/google/mailbox/authorize` · `POST /api/google/mailbox/revoke` · `POST /api/google/signin/link` · `POST /api/google/signin/unlink` · `GET /api/google/signin` · `GET /api/google/callback`

## 1. The job the user has

"I just started a container. Tell me it is alive, let me choose my currency, then make
sure nobody else can read my spending." Later, the same screen answers "which device
still has a credential?" and "who reversed that entry?".

## 2. Client journeys (multi-hit by design)

### 2.1 First run

| # | call | why it cannot be skipped |
| --- | --- | --- |
| 1 | `GET /healthz` | proves the process booted, migrated, and which build this is |
| 2 | `GET /api/bootstrap` | public, no credential: `setup_completed` is the only decision the shell makes before it holds anything — `false` sends it to the wizard at `/setup`, `true` sends it to the sign-in screen. Beside it: `base_currency`, `timezone`, `artifact_max_bytes`, the `currencies` list, the two capability flags and the boot state. It publishes nothing about who may walk in, because nobody may |
| 3 | `POST /api/auth/sign-in {"password":"…"}` | the plaintext password is the one the first boot printed, once, at `warn`, with the owner ref. Sign-in answers the device's own credential — an HttpOnly `spenicle_session` cookie (`SameSite=Lax`, 90-day sliding expiry, rewritten at most every five minutes) — and a session row per device |
| 4 | `POST /api/setup {"name":"…","password":"…","base_currency":"IDR","accounts":[…]}` | root-only, and the one write the wizard makes: it renames the owner row, replaces its hash, locks the currency and posts the optional opening balances in one transaction. `200` returns the settings payload |
| 5 | `GET /api/settings` | confirms the owner `name`, `base_currency` and `timezone`; whether onboarding finished lives in `/api/bootstrap`, not here |
| 6 | `POST /api/tokens {"name":"iphone-shortcut","scopes":["captures:write"]}` | this is an **agent's** credential, not the browser's: the shell keeps its session cookie and never holds a token |

Step 2 is the only decision the shell has to make before it holds anything: an instance
whose onboarding finished shows the sign-in screen, a fresh one shows the wizard. The wizard is
public client-side — a fresh instance has nothing else to show — and its first field takes the
password the boot printed to buy the session that steps 4 and 5 need. `GET /api/openapi.json`
is public too: the embedded OpenAPI 3.1 document lets an agent read every route and scope
before it holds a token.

**The tradeoff, stated once.** A fresh database is not open, but its password is not the
user's yet: the first boot writes the owner row with a generated password and prints it
**once**, to the process log at `warn`, with the owner ref beside it. That line is the
only place the plaintext exists. The wizard's first field takes that password and exchanges it
for a session; its second names the owner and replaces it with one the user chose, in the same
transaction that locks the base currency and posts the opening
balances. A boot that already has an owner row prints nothing. Lose the printed password
before finishing the wizard and the way back is a fresh database — which costs the sealed
receipts, so finish onboarding first.

Step 4 is root-only: no token can lock the base currency or post an opening balance, and
a legacy database that already has entries answers `409 base_currency_locked`, so the
wizard goes straight to the sign-in screen.

Step 3 is why the password is typed once per device: the session is revocable on its own
(`GET /api/sessions`, `POST /api/sessions/{ref}/revoke`), the password is not, and
`POST /api/password` rewrites the hash and revokes every session in the same
transaction. An explicit `Authorization: Bearer` outranks the cookie, so a request that
names a token is judged on that token instead of quietly falling back — which is what
makes a revoked token answer `401` while the browser is still signed in, and a malformed or
empty `Authorization` header is `401` rather than a cookie fallback. Password attempts share a
bounded in-memory limiter (5 failed attempts per IP and 15 overall per minute, max 2
concurrent PBKDF2 checks) and answer `429 rate_limited` with `Retry-After`.

### 2.2 Issue a credential for an agent

| # | call | notes |
| --- | --- | --- |
| 1 | `GET /api/tokens` | root-only; shows `preview` (`spl_ab12…9f3c`), `scopes`, `last_used_at`, `revoked_at` |
| 2 | `POST /api/tokens {"name":"iphone-shortcut","scopes":["captures:write","dashboard:read"]}` | `201` with `token` — the plaintext exists in this response and nowhere else |
| 3 | later: `GET /api/tokens?status=active&used=used` | `used=used` lists tokens with `last_used_at` set; `used=never` lists those with it unset |
| 4 | `POST /api/tokens/{ref}/revoke` | `200` with `revoked_at`; the row and its journal entry stay, and a second revoke is `404 not_found` |

A token can never mint another token or lock the ledger: `/api/setup`, `/api/tokens*`,
`/api/password`, `PATCH /api/settings`, `/api/intake*` and `/api/google*` live in
the root-only mux, so a token reaching them gets `403 forbidden` with "this route needs
the root credential".

The route scope is the floor, not the whole answer. Handlers check the data and side
effects before doing them: `approve` on a capture needs `entries:write` and, when it
learns a payee's default category, `payees:write`; `match` needs `entries:read`;
`commit` on an import needs `entries:write`; `/api/meta` needs all four read scopes for
the collections it embeds; an export download needs `entries:read` for the whole-ledger
document. A `captures:write` token therefore cannot approve a capture into the ledger.

Scope vocabulary (a token carries 1–20 of these; `admin` and `*` cover every scoped
route): `entries:read|write`, `captures:read|write`, `accounts:read|write`,
`payees:read|write`, `recurring:read|write`, `imports:read|write`,
`exports:read|write`, `analytics:read|write`, `audit:read`, `dashboard:read`,
`settings:read`, `rates:read`, `categorization:read|write`.

### 2.3 Authorise the mailbox (Google rail)

| # | call | notes |
| --- | --- | --- |
| 1 | `GET /api/google` | the `mailbox` object is `{"provider":"google","status":"disconnected"}` until one exists |
| 2 | `POST /api/google/client {client_id, client_secret}` | `200` combined status; `client.configured` becomes `true` |
| 3 | `POST /api/google/mailbox/authorize` | `201 {authorize_url, state}` with the state cookie; the client opens `authorize_url` |
| 4 | `GET /api/google/callback?code&state` | the provider redirect lands here and returns to `/manage/access/google?google=mailbox-linked`; the status mailbox carries `account`, `scopes`, `access_expires_at` |
| 5 | `POST /api/google/mailbox/revoke` | stamps `revoked_at`; the row stays, the credential stops working |

`status` is `active` or `reauth_required`; a provider refusal during refresh surfaces on
every intake call as `409 reauth_required` until the user authorises again.

### 2.4 Read the journal

`GET /api/audit?entity_kind=ledger_entry&entity_ref=<ref>` — one append-only row per
state change, filters `entity_kind`, `entity_ref`, `action`, `actor_kind`, `actor_ref`,
`from`, `to`, plus the shared cursor/limit. `actor_ref` names the credential that made the
change — a token's ref or a session's ref — so `?actor_ref=<ref>` is "everything this
credential wrote", which is what `/manage/access/token/{ref}` and
`/manage/access/session/{ref}` read. Reading is not journaled (usage stamps are the
documented exception), so a credential that only fetched leaves nothing there.
`from`/`to` are JSON objects, omitted when the change carried no payload.

## 3. Backend, end to end

```
GET /healthz        Handler.Health      → Repository.Sqlite.Ping (status + version only)
GET /api/bootstrap  Handler.Bootstrap   → Settings.Load + Setting(setup_completed_at)
                                        + SchemaVersion + Setting(worker_last_run_at)
POST /api/setup     Handler.Setup       → Module.Settings.Setup (one-shot guard, opening entries, re-seal)
GET /api/meta       Handler.Meta.Get    → Settings.Load + all account/payee/recurring pages + BalancesByAccount + entity.Currencies()
POST /api/password  Handler.Session.ChangePassword → Module.Auth.SetPassword (PBKDF2, owner row, every session revoked)
POST /api/tokens    Handler.Tokens.Create → Module.Tokens.Create (sealer.Digest, InsertToken + journal)
GET /api/audit      Handler.Audit.List  → Repository.Sqlite.ListAudit
```

- **Settings are one sealed row.** `entity.Settings` is AES-256-GCM under `APP_SECRET`;
  changing the secret is refused at boot (`settings.secret_fingerprint` mismatch), so
  the API can never serve a half-decrypted instance.
- **Nothing is a stored fact twice.** `base_currency` is here, `timezone` is here, the
  worker heartbeat (`worker_last_run_at`) is here — `GET /api/bootstrap` publishes them,
  it does not cache them.
- **The session cookie is the root credential.** `module/auth` verifies the password
  (PBKDF2, 600k rounds) once, at sign-in, and issues a `sessions` row per device; the
  cookie carries the credential and the row carries an HMAC digest of it under
  `APP_SECRET`. A password change rewrites the hash and revokes every session in one
  transaction, so the old credential cannot survive it. A token is the other transport,
  never the root one.
- **A token is a digest.** Only `HMAC-SHA256(APP_SECRET-derived key, "spenicle/token/v1\0"+token)`
  is stored, plus the masked preview. The identity middleware stamps `last_used_at`
  at most once a minute (best-effort, never failing the request), which is why the listing
  can filter `used|never`.
- **OAuth state is stateless.** `state` is a purpose, Unix stamp, nonce and an
  `APP_SECRET`-derived HMAC, bound to the `spenicle_google_state` cookie; the callback
  checks the signature, the cookie and a ±10-minute TTL (`stateTTL`). There is no
  pending-authorisation row or one-time replay guard; a valid `state` and cookie can be
  replayed inside the TTL.
- **Journal in the same transaction.** Every account/payee/rule/entry/capture/token/
  setting change appends its `audit_log` row inside the write transaction
  (`sqlite.appendAudit`), and every boot appends one `system`/`start` row with the
  service, build version, schema version and UTC start time. A client reading the audit
  does not need to reconcile: the journal cannot be missing a change that happened, or
  hold one that rolled back.
- **Boot order is a contract.** `config.Start` loads config (fails without
  `APP_SECRET`), opens SQLite (WAL retry, `busy_timeout`, `synchronous=FULL`), migrates,
  runs the advisory integrity check (a warning, never a refusal), seals, loads settings,
  then `EnsureBaseline` (fingerprint check, seed `Cash` + `Unsorted`) and `ensureOwner`,
  which writes the owner row and prints a generated password only when none exists, and
  records the `system`/`start` evidence.
  If any step fails the process exits instead of serving a half-ready API, so
  `/healthz` answering `ok` means all of it happened.

## 4. RRR

### Requirements

1. A cold container must answer `GET /healthz` before anything else is asked of it, and
   must answer `ok` only after migrations, sealing and the baseline seeds succeeded.
2. `POST /api/setup` succeeds exactly once. The completion marker locks the base
   currency even when the ledger is empty; a legacy database with entries is also locked.
   Reversing entries does not unlock it. Optional opening balances commit with that marker.
3. `timezone` is never writable through the API. It comes from `APP_TIMEZONE` at the
   first boot; a later boot that disagrees with the stored value refuses to start.
4. `GET /api/settings` and the `settings` object in `GET /api/meta` always carry
   `base_currency`, `timezone`, `extraction_enabled` and `ai_assistance` — no
   `omitempty`, so a client never guesses a default.
   `extraction_enabled` is the flag that matters: it says the active extraction provider has a saved key (Manage → Receipt reading).
   `ai_assistance` is reserved and always `false` — the field is published so a client's
   shape does not change when a chat endpoint lands
   ([F9](./09-gaps-and-next.md) G11), so nothing may gate a feature on it.
5. `GET /api/meta` is the complete cold-start payload: the shared settings, every
   account with its ledger balance, every payee, every recurring rule and every
   supported currency. Empty collections are `[]`, relationships carry refs only,
   and the server follows its own cursor pages rather than returning one truncated
   page.
6. A token's plaintext is returned by its creating `201` and by nothing else, ever.
7. Revoking is idempotent in effect: a second revoke is `404`, and every request
   carrying the revoked secret answers `401` from then on.
8. Root-only routes stay unreachable from a token, so escalation is impossible by
   construction.
9. Every state change on the journaled tables appends one audit row in its own
   transaction; the journal is readable but never writable by a client.

### Risks

| risk | why it hurts | mitigation |
| --- | --- | --- |
| a client keeps the *old* password after rotation | every request answers `401 unauthorized`, because the rotation revoked the session the client was holding | sign in again with the new password; `POST /api/password` returns no session, so the client must sign in before it paints the success screen |
| the printed password is lost before onboarding | the printed line is the only copy of the plaintext, so the instance cannot be signed into again | finish the wizard: `POST /api/setup` replaces it with the owner's own. Nothing short of that recovers it, and deleting the database costs the sealed receipts |
| a reachable unclaimed instance is an instance nobody configured | it is protected (no open mode, no anonymous read), but the password belongs to whoever holds the boot log | the [README](../../../README.md) says to claim it before publishing the port; `POST /api/setup` is the write that does it, and `GET /api/bootstrap` reports `setup_completed: false` until then |
| token sprawl | a leaked shortcut token can dump receipts or post entries | scopes are a closed set, the handler checks action scopes before side effects (`approve` needs `entries:write`), `last_used_at` makes an unused token visible, and revoke keeps the row so the history is intact |
| every device holds a 90-day session | a lost phone stays signed in until it is revoked | `GET /api/sessions` lists them with `last_used_at`, `POST /api/sessions/{ref}/revoke` ends one, and a password change ends all of them in the same transaction |
| OAuth callback is a public route | the provider redirect carries no bearer header, so the route skips auth entirely | `state` is a purpose, Unix stamp, nonce and an `APP_SECRET`-derived HMAC, matched against the HttpOnly state cookie; the callback checks signature, cookie and ±10-minute TTL and redirects to a safe failure code on a bad stamp. There is no pending-authorisation store or one-time replay guard; a valid `state` and cookie can be replayed inside the TTL |
| the bootstrap payload grows with every payee and rule | a cold start slows down as pickers accumulate | the server follows cursor pages and returns one complete response; the client caches it after sign-in and uses focused list routes for later refreshes |

### Rollout

1. **Ship the wizard first.** `bootstrap` → `sign-in` → `setup` → `settings` is the
   smallest client that is safe to expose; it needs no other route. The shell reads
   `meta` after onboarding.
2. **Then the token screen.** It is root-only, so it can ship after the wizard without
   touching agent tokens that do not exist yet.
3. **Do not ship a client that writes `base_currency` outside setup.** `PATCH
   /api/settings` takes one field — the owner's `name` — and refuses anything else:
   an unknown field is `400 invalid_json` and a body that names nothing is `422
   empty_patch`. The base currency and the timezone are not patchable.
4. Roll back by pinning the previous image tag; the schema is forward-only, and no
   route in this page writes a destructive migration.

## 5. Acceptance criteria

```gherkin
Scenario: A cold instance is healthy before it is used
  Given a running API with migrations applied
  When I send a GET to "/healthz"
  Then the response status is 200
  And the response JSON matches the snapshot "healthz"

Scenario: The base currency is chosen once
  Given an empty ledger
  When I send a POST to "/api/setup" with:
    """json
    {"base_currency":"USD"}
    """
  Then the response status is 200
  And the response body has base_currency "USD"
  When I send a POST to "/api/setup" with:
    """json
    {"base_currency":"EUR"}
    """
  Then the response status is 409
  And the error code is "base_currency_locked"

Scenario: Opening balances land with the currency lock
  Given an empty ledger
  When I send a POST to "/api/setup" with:
    """json
    {"base_currency":"USD","accounts":[
      {"name":"Bank","kind":"asset","opening_balance_minor":"500000"},
      {"name":"Card","kind":"liability","opening_balance_minor":"-75000"}
    ]}
    """
  Then the response status is 200
  And the store holds 2 "entries" rows
  And the account "Bank" carries base_amount_minor "500000"
  And the account "Card" carries base_amount_minor "-75000"

Scenario: The shell bootstraps from one complete payload
  Given a running API
  When I send a POST to "/api/payees" with:
    """
    {"name":"Kopi Kenangan","default_account_ref":"{{account:Cash}}","default_category_ref":"{{account:Unsorted}}"}
    """
  Then the response status is 201
  And the request body is:
    """
    {"payee_ref":"{{ref}}","account_ref":"{{account:Cash}}","category_ref":"{{account:Unsorted}}","amount_minor":"25000","currency":"IDR","cadence":"monthly","next_due_on":"2026-12-20"}
    """
  And I send a POST to "/api/recurring" with headers/query:
    | type   | key          | value            |
    | header | Content-Type | application/json |
  Then the response status is 201
  When I send a GET to "/api/meta"
  Then the response status is 200
  And the response JSON matches the snapshot "get_api_meta__payees_and_recurring_rules_arrive_with_the_bootstrap_payload"

Scenario: A weak password is refused and a good one rotates the root credential
  Given the instance password is "generated-password"
  When I sign in with the instance password
  And I send a POST to "/api/password" with:
    """json
    {"current_password":"generated-password","new_password":"short"}
    """
  Then the response status is 422
  And the error code is "weak_password"
  When I send a POST to "/api/password" with:
    """json
    {"current_password":"generated-password","new_password":"a-longer-secret-2026"}
    """
  Then the response status is 200
  And the response body has no "token", so the new password becomes the next bearer credential

Scenario: A token is issued once and cannot mint another
  When I sign in with the instance password
  And I send a POST to "/api/tokens" with:
    """json
    {"name":"iphone-shortcut","scopes":["captures:write","dashboard:read"]}
    """
  Then the response status is 201
  And the response body carries "token"
  When I use the issued token as the bearer credential
  And I send a POST to "/api/tokens" with:
    """json
    {"name":"escalation","scopes":["*"]}
    """
  Then the response status is 403
  And the error code is "forbidden"

Scenario: A revoked token stops answering at once and stays in the listing
  When I sign in with the instance password
  And I create a token "shortcut"
  And I revoke the token "shortcut"
  Then the response status is 200
  And the response body carries "revoked_at"
  When I use the revoked token as the bearer credential
  And I send a GET to "/api/dashboard"
  Then the response status is 401
  And the error code is "unauthorized"
  When I sign in with the instance password
  And I send a GET to "/api/tokens?status=revoked"
  Then the listing still carries the token "shortcut"

Scenario: A token without the scope is refused by name
  When I create a token with scopes "captures:write"
  And I use it to send a GET to "/api/entries"
  Then the response status is 403
  And the error message names "entries:read"

Scenario: A capture token cannot approve an entry
  When I create a token with scopes "captures:write"
  And I use it to send a PATCH to "/api/captures/00000000000000000000000000000001" with the approve action
  Then the response status is 403
  And the error message names "entries:write"
```

## 6. What this page does not promise

- No password history and no reuse check. Sign-out is per device (`POST /api/auth/sign-out`
  ends the one speaking, `POST /api/sessions/{ref}/revoke` ends another).
- No per-token rate limit and no un-revoke: `expires_at` is optional on `POST /api/tokens`,
  a token without it never expires, and a token past it answers `401 unauthorized`. Password
  checks (sign-in, password change, database confirmation) are limited in-process to 5 failures
  per IP and 15 overall per minute with at most 2 concurrent checks; over that is
  `429 rate_limited` with `Retry-After`.
- `PATCH /api/settings` changes the owner's `name` and nothing else: the base currency and
  the timezone are fixed at the first boot, and an unknown field is `400 invalid_json`.
- No `PATCH /api/accounts/{ref}` for `kind`; reparenting and the roll-up ship in [F4](./04-accounts-and-payees.md).
