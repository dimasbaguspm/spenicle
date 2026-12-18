# Docs alignment

The docs are checked against the code, never the other way round: a page is aligned when
every route, field, limit, status code and error code it names is what the tree actually
does. A check is recorded here once, with the commit it was run on and a release verdict.
Append a row per check; never rewrite a past one.

| checked (UTC) | commit | branch | checked by | scope | verdict |
| --- | --- | --- | --- | --- | --- |
| 2026-11-27T04:08Z | `2fdf1ef3f3293eed8f43da32b277ed9779fe08dc` | `main` | Dimas Mukti (PI-Desktop agent) | every file under `docs/`, plus `README.md` and `AGENTS.md` | **GO** |
| 2026-11-27T11:35Z | `2fdf1ef3` + the code fixes in this change | `main` | Dimas Mukti (PI-Desktop agent) | the ten product-deck features against the code and the UAT suite | **GO** |
| 2026-11-27T15:20Z | `59ee5c9` + the ledger-group refactor and the new scenarios in this change | `main` | Dimas Mukti (PI-Desktop agent) | every deck clause that was listed as "untested", one UAT scenario each | **GO** |
| 2026-11-27T16:40Z | `ec127d1` + the captures-group refactor in this change | `main` | Dimas Mukti (PI-Desktop agent) | captures, payloads, artifacts and mail messages by ref, plus the mail→capture link | **GO** |
| 2026-11-27T17:30Z | `de7d06b` + the imports/exports/journal refactor in this change | `main` | Dimas Mukti (PI-Desktop agent) | the last integer relations: import rows, import/export events, upload chunks, `audit_log.entity_id` | **GO** |
| 2026-11-27T18:10Z | `ad2a822` + the `idempotency_key` rename in this change | `main` | Dimas Mukti (PI-Desktop agent) | no `*_id` column left in the schema, wire and code (Google OAuth `client_id` excepted: it is Google's field) | **GO** |
| 2026-11-27T19:05Z | `ec2237c` + the limits, currencies and index pass in this change | `main` | Dimas Mukti (PI-Desktop agent) | the eight limit overrides, the full ISO 4217 table, the index audit | **GO** |
| 2026-11-27T19:40Z | `ebf4347` + the request-id and date-parser pass in this change | `main` | Dimas Mukti (PI-Desktop agent) | one date parser for every `from`/`to`, `X-Request-Id` on every response, `trace_id` on `5xx` | **GO** |
| 2026-11-27T20:05Z | `d61a15b` + the frozen-rate test and the suggestion memo | `main` | Dimas Mukti (PI-Desktop agent) | a locked posting keeps its rate; one lookup per draft for the fallback category | **GO** |
| 2026-11-27T22:05Z | uncommitted (the OpenAPI document in this change) | `main` | Dimas Mukti (PI-Desktop agent) | `openapi.json` against the 59 routes in `cmd/http/handler.go`, the group and scope of each, and the `validate`, `pattern`, `format` and `enums` tags on the structs it publishes | **GO** |
| 2026-11-27T17:40Z | `2e3b59d` + the rename, balance and `Match`-fold pass in this change | `main` | Dimas Mukti (PI-Desktop agent) | every page that names a table, column, query parameter or body action: `entries`/`postings`/`entry_balances`, `reversed_at`/`reversal_of_ref`, `group_label`, `?reversed=`, `{"reverse":true}`, `accounts.balance_minor` as a derived column, and `match` as an `Approve` with an `entry_ref` | **GO** |
| 2026-11-28T02:20Z | uncommitted (the first-boot claim pass in this change) | `main` | Dimas Mukti (PI-Desktop agent) | the new public `GET /api/bootstrap` page and route row, the `token` field and deletion note on `POST /api/password`, the claim file in `README.md`/`AGENTS.md`/F1, and the SPA `/setup` screen | **GO** |
| 2026-11-28T08:10Z | uncommitted (the open-boot pass in this change) | `main` | Dimas Mukti (PI-Desktop agent) | the generated password and the claim file are gone: `POST /api/setup` carries `password`, `GET /api/bootstrap` carries only `setup_completed`, and every page that described the gate, the claim file or `password_must_change` was rewritten — endpoints, `v2-api`, `v2-design`, the deck, `README.md`, `AGENTS.md` | **GO** |
| 2026-12-13T00:00Z | uncommitted (the mail watchlist in this change) | `main` | Dimas Mukti (PI-Desktop agent) | the six intake endpoint pages rebuilt on the watchlist shape, `v2-api`'s route rows (both tables) and live-routes line, `v2-design` §Email intake, the deck's §2.4 and its risk/rollout rows, `schema_version: 5` in every snapshot that publishes it, `APP_MAIL_RETENTION` in `README.md`, `AGENTS.md` and `.env.example`, and `openapi.json` against the 74 unchanged routes | **GO** |
| 2026-12-13T03:30Z | uncommitted (the mailbox screens pass in this change) | `main` | Dimas Mukti (PI-Desktop agent) | one panel per screen: `/settings/mailbox`, `/settings/watchlist`, `/manage/messages` and `/manage/messages/{ref}`; `AGENTS.md`'s screen list, the mail-detail page's added `attempts`/`last_error`/`attachment` fields, and the new `GET_api_intake_messages_ref` feature with its snapshot | **GO** |
| 2026-12-13T04:00Z | uncommitted (the watch rows and manual capture in this change) | `main` | Dimas Mukti (PI-Desktop agent) | `PATCH /api/intake` now carries a per-watch `enabled`, `GET /api/intake/messages` filters by `watch` and both mail shapes return the watch that filed a row, the new `POST /api/intake/messages/{ref}/capture` page and its route rows, and `schema_version: 6` in every snapshot that publishes it | **GO** |
| 2026-12-15T14:30Z | uncommitted (the mail workspace pass in this change) | `main` | OpenCode agent | `/manage/mail`, `/manage/mail/messages`, `/manage/mail/messages/{ref}`, the endpoint pages that named the old settings screens, `AGENTS.md`'s screen list, and the product-deck watchlist risk row | **GO** |
| 2026-12-15T15:15Z | uncommitted (the captures review desk pass in this change) | `main` | OpenCode agent | `/manage/captures`, `/manage/captures/{ref}`, `/manage/captures/{ref}/draft`, the dashboard waiting-captures panel, `GET /api/captures` comma-separated statuses, `docs/snaptojson.md`'s prefill table, and `AGENTS.md`'s captures screen list | **GO** |
| 2026-12-15T16:20Z | uncommitted (the entity appearance pass in this change) | `main` | OpenCode agent | account/category/payee `metadata` (0007), `POST /api/icons` and `GET /api/icons/{hash}`, the appearance picker on create/edit forms, tiles in lists/headers/pickers, `AGENTS.md`'s screen and migration notes, the endpoint pages and route table, and `schema_version: 7` in every snapshot that publishes it | **GO** |

| 2026-11-28T18:07Z | uncommitted (the analytics brief in this change) | `main` | Dimas Mukti (PI-Desktop agent) | the new `GET /api/analytics/overview` page, its route-table row in `docs/endpoints/README.md` and `docs/v2-api.md`, the three repository reads it added, and the web page that now makes one call instead of four | **GO** |

| 2026-11-30T11:55Z | uncommitted (the auth foundation in this change) | `main` | Dimas Mukti (PI-Desktop agent) | `users`/`sessions` in the canonical DDL, the `password_hash` leaving `app_settings`, the Auth table in `v2-api` and the credential paragraph in `AGENTS.md`; the sign-in routes are not wired yet and both pages say so | **GO** |

| 2026-11-30T13:20Z | uncommitted (the cookie sign-in pass in this change) | `main` | Dimas Mukti (PI-Desktop agent) | four new pages (`POST /api/auth/sign-in`, `POST /api/auth/sign-out`, `GET /api/sessions`, `POST /api/sessions/{ref}/revoke`) and their index rows, the rewritten credential sections in `docs/endpoints/README.md`, `v2-api` and the deck, the schema_version 1→2 bumps, and `openapi.json` against the 74 routes the tree serves; `TestSpecMatchesRoutes` and `TestFeatures` hold both directions | **GO** |

| 2026-11-30T15:05Z | uncommitted (the no-open-mode pass in this change) | `main` | Dimas Mukti (PI-Desktop agent) | the `claimable` field and every open-mode sentence in `docs/`, `README.md` and `AGENTS.md`; the 70 `**Auth.**` lines rewritten to the two-transport model; `users.name`, `POST /api/setup`'s `name`, `PATCH /api/settings` as a rename, the 0003 migration and `schema_version: 3` | **GO** |

| 2026-11-30T16:40Z | uncommitted (the dead-code and snapshot pass in this change) | `main` | Dimas Mukti (PI-Desktop agent) | the seven db snapshots that asserted a schema `id`, and the `AGENTS.md` paragraph that describes what a snapshot normalises | **GO** |

| 2026-11-30T18:10Z | uncommitted (the `cmd/http` and `cmd/worker` restructure in this change) | `main` | Dimas Mukti (PI-Desktop agent) | the 74 patterns moved out of `handler.go` into `cmd/http/routes/`, unchanged one by one; the credential guard moved into `cmd/http/middlewares/`; `openapi.json` byte-identical and `TestSpecMatchesRoutes` green | **GO** |

| 2026-11-30T19:05Z | uncommitted (the reserved-rail removal in this change) | `main` | Dimas Mukti (PI-Desktop agent) | the three `OPENAI_*` variables out of `README.md`, `AGENTS.md`, `.env.example`, `v2-api` and the deck; `ai_assistance` still published by `GET /api/settings` and `GET /api/meta` and documented as reserved; `openapi.json` differs only in that one sentence | **GO** |

| 2026-11-30T20:15Z | uncommitted (the deck and boot-state read-through in this change) | `main` | Dimas Mukti (PI-Desktop agent) | `docs/product-deck/` read against the two-transport credential model, `GET /api/bootstrap` against `GET /healthz`, the capture submit path, and the three migrations: F1's `claimable`/open-mode section, the deck's "the password answers the header" line, `worker_last_run_at` on `/healthz`, `/api/settings`' unknown-field status, `v2-api` §1.16 and §3.20, and `AGENTS.md`'s known traps | **GO** |
| 2026-12-02T09:30Z | uncommitted (the `en` + `id` foundation in this change) | `main` | Dimas Mukti (PI-Desktop agent) | `docs/plan/i18n.md` against the tree: the 1,379 literals, the five hidden catalogs, the 33 error mappings over 26 codes, the 27 currency labels; `AGENTS.md`'s `/settings/appearance` sentence, the `src/providers/` sentence and the plan index | **GO** |
| 2026-12-02T09:45Z | uncommitted (the door in `en` + `id` in this change) | `main` | Dimas Mukti (PI-Desktop agent) | the sign-in screen, the four-step wizard and `/welcome` against their catalog keys; `lib/currencies.ts` reduced to 27 codes behind `Intl.DisplayNames`; `passwordProblem`'s new shape and its two call sites; `hooks/use-api-error.ts` over 23 codes | **GO** |
| 2026-12-02T10:15Z | uncommitted (the daily path in `en` + `id` in this change) | `main` | Dimas Mukti (PI-Desktop agent) | the register, one entry, the filter rail and chips, the compose form, the three intakes and the capture queue against their catalog keys; `monthGroups` taking a language, `directions` and `reversedChoices` holding keys, `languageName` taking one, and `useOptionalApiError` | **GO** |
| 2026-12-02T10:40Z | uncommitted (accounts, categories and payees in `en` + `id` in this change) | `main` | Dimas Mukti (PI-Desktop agent) | the two account indexes, one account with its reconcile batch, the rename form, the manage hub and every payee screen against their catalog keys; `moneyGroups`/`categoryGroups` holding keys and `payeeCaption`/`auditCaption` taking a `TFunction` | **GO** |
| 2026-12-02T11:20Z | uncommitted (recurring and rules in `en` + `id` in this change) | `main` | Dimas Mukti (PI-Desktop agent) | the two lists, one schedule, the rule form and the playground; `valueModes`, `cadenceOptions`, `ruleFieldOptions` and `ruleMatchOptions` holding keys, and `recurringRow`/`ruleRow` taking a `TFunction` | **GO** |
| 2026-12-02T11:45Z | uncommitted (imports and exports in `en` + `id` in this change) | `main` | Dimas Mukti (PI-Desktop agent) | both queues and their detail screens; `exportWindows`, the clash kinds and `exportRow`/`batchRow`/`statementRow` | **GO** |
| 2026-12-02T12:05Z | uncommitted (access and the mailbox in `en` + `id` in this change) | `main` | Dimas Mukti (PI-Desktop agent) | the access index, sessions, tokens, mint, both credential details, and the mailbox with its grant summary; `messageRow` taking a `TFunction` and the intake skip reasons holding keys | **GO** |
| 2026-12-02T12:35Z | uncommitted (analytics, settings and the tour in `en` + `id` in this change) | `main` | Dimas Mukti (PI-Desktop agent) | the dashboard, analytics, the entity report, the month panel, activity, password, token minting, the command palette and the fourteen tours; `lib/tour.ts` reduced to ids with `tour.<id>.point1..3` in the catalog, and `PageHeader` resolving them | **GO** |
| 2026-12-02T13:10Z | uncommitted (the failures and the resolvers in `en` + `id` in this change) | `main` | Dimas Mukti (PI-Desktop agent) | every remaining `error.message` call site against `useApiError`/`useOptionalApiError`; the six Effect Schema resolvers returning `invalidFormKey` and the four field keys, with `Form` and the six `*Field` primitives as the only translators | **GO** |
| 2026-12-02T13:45Z | uncommitted (the landing page and the licence in this change) | `main` | Dimas Mukti (PI-Desktop agent) | `LICENSE` replaced with PolyForm Strict 1.0.0 and every claim it makes checked against that text; the new `site/` one-pager against `README.md`, `docs/v2-design.md` and `docs/screens/`; the `AGENTS.md` layout row and the README licence note | **GO** |
| 2026-12-02T14:30Z | uncommitted (the scene and the copy arc in this change) | `main` | Dimas Mukti (PI-Desktop agent) | the `site/` row in `AGENTS.md` against `site/vite.config.js`, `package.json` and the workflow; the page restructured around problem, why, how, run, result | **GO** |
| 2026-12-02T15:20Z | uncommitted (the plain-language pass, the dust and the two languages in this change) | `main` | Dimas Mukti (PI-Desktop agent) | the `site/` row in `AGENTS.md` against `site/src/i18n.js` (113 keys, both languages, no unused or missing), `site/src/ledger.js` and the workflow; the page's five sections, the feature grid and the highlights checked against `docs/product-deck/` and the live routes | **GO** |
| 2026-12-02T16:10Z | `e0f37e5` + the README, `planned.md` and `stability.md` in this change | `main` | Dimas Mukti (PI-Desktop agent) | every factual claim in `README.md` against the tree (docker targets, the `users` row, merge routes, the rates routes, the thirteen environment variables, no safe-to-spend), the three corrected rows in `planned.md`, and the new `docs/stability.md` against the tests that hold each promise | **GO** |
| 2026-12-10T12:30Z | uncommitted (the wizard as the front door in this change) | `main` | Dimas Mukti (PI-Desktop agent) | `/setup` reachable without a session and its first field signing in, against `cmd/http/routes/root.go` (still root-only), `cmd/http/handlers/session.go` and `setup.go`; `GET /api/bootstrap`'s `setup_completed` sentence, `POST /api/setup`'s Limitations, `POST /api/auth/sign-in`'s Upstream, the deck's F1 paragraphs, `docs/endpoints/README.md`, `README.md` and `AGENTS.md` | **GO** |
| 2026-12-12T00:00Z | uncommitted (the split-entry pass in this change) | `main` | Dimas Mukti (PI-Desktop agent) | `POST /api/entries`, `PATCH /api/entries/{ref}` and `PATCH /api/captures/{ref}` against the split they now document: `postings` still `min=2` with no ceiling, one kind of money leg, `samePostings` order-insensitive, and the payee's learned category now taken only from a single-category approval; `AGENTS.md`'s capture invariant and `/ledger/new` row | **GO** |
| 2026-12-12T20:05Z | uncommitted (the agent skill, deck re-check and list-schema fix in this change) | `main` | Dimas Mukti (OpenCode agent) | `skills/ai-integration/SKILL.md` rewritten against the two-transport credential, `idempotency_key`, refs-only bodies, `201` vs `200`, `GET /api/bootstrap` and the capture/approve split; the deck's cross-cutting README and F1–F10 against `/healthz` vs `GET /api/bootstrap`, the worker's eight steps, the in-place day/note edit, `recurring_rule_ref`/`resolved_entry_ref`/`capture_ref`, the merge routes, per-payee import learning, and `password_change_required` as a code nothing emits (removed from the SPA, both catalogs and the login redirect); 13 list `@Success` annotations changed from a flat `limit/has_more/next_cursor` to `meta=list.Meta`, matching the wire and the SPA's `Paged<>` (no route, status or body on the wire moved — only the published schema was wrong); `uat/mock_test.go` builds its container binary with `GOOS=linux`, so the suite runs on a Windows host. Four lint groups `0 issues` on a cold cache, `go build ./...`, every non-UAT package, `go test ./uat`, and `pnpm -C web` typecheck/lint/fmt:check/test (111) green | **GO** |
| 2026-12-17T07:25Z | uncommitted (the persistence hardening in this change) | `fix/persistence-hardening` | OpenCode agent | the backup recipe and upgrade note gain `icons/`; import row keys are `import:<file_hash>:<batch_ref>:<row_index>` and chunk parts land at `<sha256(idempotency_key)>.part` with crash alignment; worker docs and the deck name ten steps including the advisory `IntegrityCheck`; `v2-api`/`v2-design`/`planned.md` no longer claim no integrity job; capture create documents bytes-first plus one-transaction capture/artifact insert; mail refresh documents purged-body preservation; settings plan notes the 1h cache is gone; export download notes shared-blob reference checks | **GO** |
| 2026-12-18T03:56Z | uncommitted (the analytics workspace in this change) | `feat/analytics-workspace` | OpenCode agent | six aggregate analytics routes (`months`, `categories`, `overview`, `payees`, `accounts`, `habits`) with shared entry-level `account_ref`/`category_ref`/`payee_ref`/`source` filters and `compare=previous`; three new endpoint pages and index rows, `v2-api` route/behavior notes, filtered and previous-window UAT snapshots, F7 workspace catalog, README/AGENTS/web README screen and copy notes, and the `/analytics` workspace with seven desktop/mobile reports. Four lint groups `0 issues`, `make test`, `make uat`, `make web-check` (239 tests), `make openapi`/`web-types`, and local desktop + mobile browser checks | **GO** |
| 2026-12-18T04:12Z | uncommitted (the stacked month-by-month category reports in this change) | `feat/analytics-workspace` | OpenCode agent | Spending and Income now draw every category as one stacked month-by-month chart with a legend and full per-category tooltip total; the ranking list is static and no category selection remains. `categoryMonthSeries` test, `CategoryBars` simplification, web README and F7 deck wording; `make web-check` (240 tests), `make lint` 0 issues and local browser verification of both tabs | **GO** |
| 2026-12-18T04:15Z | uncommitted (the tabbed entity analytics pages in this change) | `feat/analytics-workspace` | OpenCode agent | payee/account/category analytics pages now have a scrollable tab strip with one-sentence hints, scope-specific subtitles, Compare toggle and tabbed variations over the shared report components (Overview, Cash flow, Spending/Income, Payees, Balance & flows, Habits as applicable), all pinned to the entity filter; `entity-tabs.tsx`, rewritten `entity-analytics.tsx`, scope copy in en/id, page prop updates, web README/AGENTS/F7 wording; `pnpm` typecheck/lint/format/size/tests (240), local desktop checks of all account/payee/category tabs and compare, and build + local server restart | **GO** |
| 2026-12-18T04:22Z | uncommitted (the Bars/Lines category chart toggle in this change) | `feat/analytics-workspace` | OpenCode agent | Spending and Income month-by-month panel gains a Bars/Lines `SegmentGroup`; Bars keeps the all-category stacked chart, Lines uses `categoryLineSeries` for top five categories plus Other; six dedicated `--ref-chart-*`/`--app-chart-*`/`--feature-analytics-category-*` colours added to every palette with a distinct-and-contrast token test; model tests, tooltip/legend updates and web README/F7 wording. `pnpm` typecheck/lint/format/size/tests (253), build + local server restart and desktop browser check of both modes | **GO** |
| 2026-12-18T04:28Z | uncommitted (the entity analytics CTA and toolbar alignment in this change) | `feat/analytics-workspace` | OpenCode agent | payee/account/category analytics headers reduced to one subtle Back CTA (Open in Analytics removed), with range pills (`12M/24M/36M/60M`, URL values unchanged) and Compare moved into `EntityToolbar` matching the general analytics toolbar styling; unused `openWorkspace` copy removed, web README/F7/AGENTS updated; `pnpm` typecheck/lint/format/size/tests (253) and local build verification | **GO** |











## What a check covers

1. **Routes, one by one.** The table in `cmd/http/routes/` against
   `docs/endpoints/README.md` and its pages: same method, same path, same group, same
   scope. The table is also what the OpenAPI generator reads, so `TestSpecMatchesRoutes`
   holds the same fact mechanically. No phantom route, no undocumented one.
2. **Request shapes.** Every body, query and path field against the `validate:"…"` tags
   on the structs the handlers bind — names, required-ness, minima, maxima, enums.
3. **Responses.** Every documented status code and JSON key against the response structs
   and the recorded bodies in `uat/snapshots/api/`.
4. **Errors.** Every `code` string against `writeInvalid`, the validation code table in
   `internal/common/validating` and `errorMappings` in `cmd/http/handlers/entries.go`.
5. **Limitations.** Retention windows, caps, chunk sizes, state machines and "not
   shipped" claims against the modules, the worker and `internal/common/config`.
6. **Everything else.** `docs/v2-api.md` (schema and target API against the migrations),
   `docs/v2-design.md`, `docs/observability.md` (spans, metrics, attributes), the product
   deck, `README.md`, `AGENTS.md` and `.env.example`.

## What the 2026-11-27 check found

- Route coverage was already exact: 59 routes, 59 index rows, 59 files, 1:1.
- 53 files disagreed with the code in at least one place; all corrected in the same
  change, and not one line of Go touched. The recurring defects, by kind:
  - a `limit` described as "clamped" where the binder rejects a value over 200 with `422`;
  - `next_cursor` described as "omitted on an empty page" where it is omitted whenever
    there is no next page;
  - `422 invalid_request` where the promoted code is `unknown_currency`, and the reverse;
  - missing `409 duplicate` on the three routes whose SQL carries a unique index;
  - a duplicate-name collision documented as `500` where the mapper answers `409`;
  - the `entry_balances` derivation and `CheckZeroSum` ordering described as something
    the code does not do;
  - `POST /api/recurring` claiming the scheduler is unimplemented when the worker
    advances `next_due_on` every tick;
  - imports: the real 11 MiB multipart ceiling, the `committing` batch state and its
    events, and the fixed order of `edited_fields`;
  - captures: `capture_resolved` vs `invalid_state`, and the payee lookup sitting in the
    handler after approval, not in the module;
  - top-level: a `spn_` token prefix (real prefix `spl_`), four of eight environment
    variables, an inert `ai_assistance` that is in fact computed and served, a worker
    described as one stage when it runs six, a `settings`/`fx_rates` DDL that does not
    match the migration, and a dashboard promising a safe-to-spend tile that is not
    shipped.
- Since the shared answers were missing from every page, the credential groups, open
  mode and the `409 password_change_required` gate now live once in
  [`docs/endpoints/README.md`](./endpoints/README.md).

## Verdict rules

- **GO** — no doc statement contradicts the code, the four lint groups are clean and the
  test suite passes on that commit. The row above records exactly that: `make lint` and
  `make test` green on `2fdf1ef3` with these edits applied (the edits are Markdown only,
  so they cannot move either result). What is planned but unshipped is listed in
  [`docs/endpoints/planned.md`](./endpoints/planned.md) and
  [`docs/product-deck/features/09-gaps-and-next.md`](./product-deck/features/09-gaps-and-next.md),
  not hidden in an endpoint page.
- **NO GO** — a route, field, status or code in a doc that the code does not do; or a
  shipped capability the docs still call planned. Fix the page (or the code and the page
  together), then run the check again and append a new row.

## Re-running it

```bash
git switch main && git pull --ff-only
git rev-parse HEAD                      # the commit the row records
grep -rcE '"(GET|POST|PATCH) ' cmd/http/routes/       # routes, against the index rows
make lint && make test && make uat
```

The four lint groups and the two test suites prove the commit itself is sound; the row
above is only worth reading next to a green tree. `make uat` needs Docker: run it before a
release, not after every docs edit.

## Feature readiness — the ten features

Each row is one page of [`docs/product-deck/features/`](./product-deck/features/README.md).
"Proven" means a committed UAT scenario asserts the clause; "untested" means the code does
it and nothing fails if it stops doing it.

| # | feature | state | proven | untested clause |
| --- | --- | --- | --- | --- |
| F1 | access and bootstrap | **GO** | 9 of 9 clauses — setup, currency lock, password gate, tokens, revoke, and the `403` that names the scope a token lacks (`post_api_tokens__a_capture_token_cannot_approve`) | the `?status=revoked` listing filter |
| F2 | capture inbox | **GO** | approve, reject, retry, match, dedupe, intake allowlist, the artifact answering `410` once the worker reclaims it (`get_api_captures_artifact__a_reclaimed_artifact_answers_410`), and a captured mail naming its capture (`get_api_intake_messages__a_captured_mail_names_its_capture`) | the journal row's `action` is asserted by kind only |
| F3 | ledger | **GO** | 8 of 8 — zero-sum, FX, reverse writes its reversal, balances hold as a stored column (`entry_created` and `post_api_setup__opening_balances` dump `accounts.balance_minor` beside the postings that produce it), and the journal records both entries by ref (`patch_api_entries_:ref__reversing_writes_a_reversal_and_keeps_the_original`) | the entry body still does not carry `reversal_of_ref`; the journal does |
| F4 | accounts and payees | **GO** | create, archive, rename, defaults, `409 duplicate`, and a `kind` change answered `400 invalid_json` (`patch_api_accounts_:ref__a_kind_change_is_refused_as_unknown`) | archiving keeps the posting on its entry (no step) |
| F5 | recurring | **GO** | queue, dedupe, catch-up cap, pause, and the rule that survives in the capture's `draft_json` | the entry cannot name the rule: it is a ref on the capture, not on the entry |
| F6 | statement import | **GO** | clash kinds, commit, reject, chunk assembly, suggestions on both upload paths, and the reject reason kept on the event (`get_api_imports_ref_events__a_reject_keeps_its_reason`) | nothing |
| F7 | insights | **GO** | dashboard tiles, month series, saved views, window validation, and an empty window omitting the `months` key (`get_api_analytics_custom_ref__a_window_with_no_rows_omits_months`) | category ordering on a tie |
| F8 | export | **GO** | queue, worker render, download, events, retention | the per-file `sha256` in the manifest |
| F9 | gaps and next | **re-checked** | the list itself. The 2026-12-02 pass found three rows that had become false (no frontend assets, no FX stage, no `trace_parent` on jobs) and corrected them in `planned.md`. Every remaining row was checked against the tree again | — |
| F10 | categories | **GO** | tiers, archived-category skip, rule caps, suggestions | the archived-category scenario asserts the wrong tier |

Two entry fields the deck used to promise (`reverses_entry_id`, `recurring_rule_id`) do not
exist and must not: they would be integer ids. The deck now states what the code does, and
[`docs/plan/refs-and-idempotency.md`](./plan/refs-and-idempotency.md) is where the ref-shaped
replacement lands.
| 2026-12-17T10:30Z | uncommitted (the notifications foundation in this change) | `feat/notifications-foundation` | OpenCode agent | the five root notification routes and endpoint pages, `0008_notifications.sql` tables and schema_version 8, `/settings/notifications` with its Soon panel, AGENTS screen/worker/migration/observability notes, `v2-api` route rows and DDL paragraph, `openapi.json` and generated web types against the unchanged UAT routes, and snapshots publishing schema_version 8 or the sealed VAPID setting | **GO** |
| 2026-12-17T11:30Z | uncommitted (the notification triggers in this change) | `feat/notification-triggers` | OpenCode agent | `capture_ready` and `entry_posted` registered and wired, the `notifications_triggers` UAT scenarios and snapshots, `GET_api_notifications` / `PATCH_api_notifications_preferences` / `POST_api_notifications_test` pages, AGENTS screen/migration notes, README, F11, `v2-api` and `v2-design` | **GO** |
| 2026-12-17T12:00Z | uncommitted (the enriched notification payloads in this change) | `feat/notification-triggers` | OpenCode agent | notification payload `actions` and rich capture/entry summaries, service worker action routing, `POST_api_notifications_test.md`, F11, `v2-design` and module tests | **GO** |
| 2026-12-17T06:35Z | uncommitted (frontend feature-slice restructure) | `refactor/web-feature-slices` | OpenCode agent | `web/src` moved to `app/` + `features/` + `shared/`, feature public indexes and oxlint boundaries, shared API `unwrap` helper and no hand-written file over 300 lines, lazy route groups in `app/router/`, refreshed `web/README.md`, `docs/plan/web-client.md`, `docs/plan/i18n.md` and `AGENTS.md`; `make web-check` (including size cap), `make lint`, `make test` and `make uat` | **GO** |
| 2026-12-17T08:02Z | uncommitted (the palette theme and component-token pass in this change) | `feat/theme-palettes` | OpenCode agent | the four-layer token system in `web/src/styles/` (`--ref-*` palette reference, `--app-*` semantic, `--ui-*` shared component and `--feature-*` analytics tokens), independent device-local mode and palette choices (`spenicle.theme` + `spenicle.palette`, `data-theme` + `data-palette`, pre-paint bootstrap), Spenicle/Dracula/Nord/Solarized presets in both modes with token completeness and contrast tests, the Appearance mode + palette cards painted from `ThemePreview`, and the primitive/chart cleanup removing raw ramp classes and hardcoded elevation; `web/README.md`, `AGENTS.md`, `README.md`, `docs/plan/web-client.md` and `make web-check` | **GO** |
| 2026-12-17T08:35Z | uncommitted (the named palette swap in this change) | `feat/theme-palettes` | OpenCode agent | menu palette ids become `spenicle|dracula|catppuccin|gruvbox`, with Catppuccin (Mocha/Latte) and Gruvbox (Dark/Light) replacing the placeholder Nord/Solarized presets in CSS, catalog, bootstrap allowlist, en/id copy, tests and docs; `make web-check` (169 tests) and Vite/PWA build | **GO** |
| 2026-12-17T08:42Z | uncommitted (the palette-only appearance and language separation in this change) | `feat/theme-palettes` | OpenCode agent | mode is removed completely: one canonical palette per preset (`spenicle`, `dracula`, `catppuccin` Mocha, `gruvbox` Dark), `data-palette` only, `PaletteProvider` + `spenicle.palette`, palette previews and CSS blocks single-theme; `/settings/appearance` is palette-only and language moves to its own `/settings/language` screen/route/index row with updated en/id copy, `AGENTS.md`, `README.md`, `web/README.md` and plan notes; `make web-check` (172 tests) and Vite/PWA build | **GO** |
| 2026-12-17T08:45Z | uncommitted (the appearance and language polish in this change) | `feat/theme-palettes` | OpenCode agent | removed the explanatory panels from `/settings/appearance` (where/cost) and the live status/note copy from language; language cards now sit in a balanced three-column grid; `make web-check` (172 tests) and Vite/PWA build | **GO** |
| 2026-12-17T09:03Z | uncommitted (the Signature living-ledger pass in this change) | `feat/living-ledger` | OpenCode agent | palette-specific motion/ornament/glow/elevation tokens in all four presets, `ShellAtmosphere`, palette-switch View Transition, ornamented panels/palette cards/previews, dialog/drawer/menu/select/toast/empty/nav/button/chart motion classes with `prefers-reduced-motion` guard, updated `AGENTS.md` and `web/README.md`, token-contract tests and `make web-check` (172 tests) + Vite/PWA build | **GO** |
| 2026-12-17T09:18Z | uncommitted (the eight-palette expansion in this change) | `feat/living-ledger` | OpenCode agent | added Nord, Solarized, Rosé Pine and Tokyo Night with their own token sets, contrast coverage, ornament patterns, glow/shadow character and motion timing; catalog/bootstrap allowlist/en-id copy, picker grid, `AGENTS.md`, `README.md`, `web/README.md`; `make web-check` (184 tests) and Vite/PWA build | **GO** |
| 2026-12-17T09:31Z | uncommitted (the hide-balance toggle in this change) | `feat/balance-visibility` | OpenCode agent | `BalanceVisibilityProvider` + `spenicle.balances-hidden`, desktop header and mobile balance-page eye toggle, `BalanceValue`/`maskBalance` masking only balance figures (Dashboard Assets, account totals/rows, account heading/audit caption, running/reconciled column, reconcile dialog), category/payee/flow/transaction amounts untouched, en/id copy, `web/README.md`/`AGENTS.md`/`README.md`, provider/mask/component tests; `make web-check` (191 tests) | **GO** |
| 2026-12-17T09:57Z | uncommitted (the ledger clarity pass in this change) | `feat/ledger-clarity` | OpenCode agent | removed the desktop 20% filter rail for the full-width `EntryFilterBar` (debounced search, date presets, active chips, desktop Filters disclosure with a wide 3-column form, mobile sheet), clarified register rows/month Net and non-manual source/Reconciled labels, rebuilt entry detail into plain-language summary + Accounts/Categories Money movement + History + folded Technical details (raw refs/postings/FX), humanized FX/source copy and tour text; `web/README.md`, `AGENTS.md`, i18n en/id and `make web-check` (191 tests) | **GO** |
| 2026-12-18T08:34Z | uncommitted (the brand mark replacement in this change) | `feat/brand-mark` | OpenCode agent | canonical transparent `web/public/favicon.svg` 1024 mark (regular red open hexagon, gold/beige identical 180°-rotated ribbons, centred gold dot) and transparent PNGs regenerated from the same geometry for icon-192/512, maskable-512 safe zone, apple-touch-icon and badge-96; `site/index.html` header loads the canonical favicon; app `Brand` now renders the mark inline via palette tokens (`primary`/`accent`/`text`) and drops the visible `Spenicle.` wordmark in header/footer/splash; brand asset + Brand tests, `web/README.md` and `AGENTS.md` notes; `make web-check` (198 tests), web Vite build and site Vite build | **GO** |
| 2026-12-18T09:05Z | uncommitted (the living palettes and palette-aware notifications pass in this change) | `feat/living-palettes` | OpenCode agent | four new palettes (Kanagawa Wave, Everforest, Monokai Pro, Ayu Mirage) to twelve with full tokens, contrast tests, en/id copy, pre-paint allowlist and unique ornaments; lazy-loaded three.js `ShellAtmosphere` scenes (kept subtle and opacity-scaled, using only the logo's primary/accent/text trio) with CSS aura fallback, reduced-motion and hidden-tab guards; per-palette transparent favicon/PNG/manifest sets under `web/public/palettes/<id>/` and `PaletteProvider`/pre-paint link swapping; service-worker IDB palette/locale preferences, palette icon/badge, timestamp/renotify and en/id localisation from optional `kind` in `NotificationMessage`; anime.js notification preview card and action descriptions in `/settings/notifications`; shared palette scene registry/tests, `README.md`, `web/README.md`, `AGENTS.md` and notifications deck; `make web-check`, web/site builds, `make lint`, `make test`, `make uat` | **GO** |
| 2026-12-18T09:28Z | uncommitted (the centered shell and floating glass desk bar pass in this change) | `feat/living-palettes` | OpenCode agent | signed-in header/main/footer share one centered `max-w-7xl` column with `px-4 sm:px-8` gutters while the atmosphere fills the viewport; desktop header is a sticky rounded-2xl translucent glass bar 10px below the top (`--desk-bar-top`/`--desk-bar-height`/`--desk-sticky-offset` in base.css), active tab inside, mobile bottom bar matching glass, register month sticky top follows the bar, footer default `max-w-7xl`; `web/README.md` and `AGENTS.md`; `make web-check` (230 tests), `make lint`, production web build and local `:8080` restart | **GO** |
| 2026-12-18T09:45Z | uncommitted (the entries rename, ledger views and mobile dashboard pass in this change) | `feat/entries-views-dashboard` | OpenCode agent | renamed the user-facing Register/Catatan labels to Entries/Entri across nav, breadcrumbs, command palette, dashboard, capture copy and token scopes while keeping `/ledger` routes; added three device-local `/ledger` views (List/`EntryRegister`, Compact, Cards) with `EntryViewSwitch` beside the row count, persisted in `spenicle.ledger-view`, sharing filters/paging/month Net and split expansion; reworked mobile dashboard spacing, stat tiles with percentages, simplified ratio band, collapsed six-month chart with In/Out legend, shortened waiting title, aligned header actions, compact cards and min-width fix; added view model tests, `web/README.md`, `README.md`, `AGENTS.md`, ledger deck and alignment notes; `make web-check` (232 tests), web build and local `:8080` restart | **GO** |
