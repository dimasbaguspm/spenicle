# Plan: collapse the duplication, split the files, and obey the linter

A proposal that becomes a change in stages. Every number below is measured against the tree
at the commit that adds this file: `wc -l`, `deadcode ./...`, `grep -c`, and the four lint
configs. Each stage ends with the gate that proves it worked.

## Where it stands

| stage | state |
| --- | --- |
| 1. dead code | **shipped** — 13 → 8, and the 8 are the reserved rail (stage 4) plus two documented test seams |
| 2. UAT refs, not ids | **shipped** — `tableColumns` drops `id`; 7 snapshots, 128 lines, nothing else moved |
| 3a. one unit of work | **shipped for 13 of 16 writes** — `withAudit` opens `Repository.Sqlite.WithAudit` inside the caller's own span, and `appendAudit` lives beside it in `audit_tx.go`. Converted: `accounts` ×2, `payees`, `users` ×3, `sessions` ×2, `tokens` ×2, `categorization` ×2, `merge` ×2. `entryCreatedRecord` and `recurringCreatedRecord` are producers now, so `CreateRecurring` converted too. `InsertEntry` converted too. Left are the four writes that append **two** rows in one transaction (`writeReplacement`, the capture approval) and the setup transaction: the helper takes one record, so they keep their own `appendAudit` calls and already cannot forget them |
| 3b. job engine | **shipped as far as it goes** — `jobq.go` (93 lines) holds the compare-and-swap family: `claim`, `requeue`, `enter`, `fail` and `affectedOne`. `exports` and `import_batches` both go through it, so the property that keeps two supervised processes safe is written once. What remains in `FinishExport` and the four expiry readers is per-table SQL on top of the shared `scanRows`; a generic over it would be a wrapper around the scanner, not an engine |
| 4. delete the reserved rail | **shipped** — the adapter, three env vars, the UAT mock route, `openai/openai-go` and its dependencies are gone; `ai_assistance` stays on the wire and is always `false` |
| 5. split the eight files | **shipped** — nothing under `cmd/` or `internal/` is over 600 lines. Was: `entries.go` 689 → `entries.go` 438 + `entries_write.go` 262; `imports.go` 679 → `imports.go` 556 + `imports_upload.go` 136; `captures.go` 610 → 435 + `captures_review.go` 185; `analytics.go` 584 → 414 + `analytics_overview.go` 183. The swagger block has to travel with its handler: `make openapi` proves it did |
| 6. one envelope, one pager | **shipped** — `pageQuery` (`lists.go`) is the one `{cursor,limit}` shape; `exportListRequest`, `auditQuery`, `tokenListQuery`, `mailMessageQuery`, `ruleListQuery` and `importListRequest` embed it, and the session listing binds it directly. `binding.Fill` walks an embedded struct, which is what makes the embed bind at all — it did not before, so the collapse would have left `cursor`/`limit` silently unbound |
| 7. validate once | **shipped for the boundary** — `StartInput` and `tokens.CreateInput` carry their shape as tags and are checked by `validating.Struct` once, where they are handed over. What remains in `internal/module` is not shape: the intake guards parse a mail body, `EnsureTimezone` compares an env value, and the ledger invariants (zero-sum, known currency, ref exists) can only be checked by something that can see the rows |
| 8. obey the linter | **shipped** — 57 → 27. The 14 `gochecknoglobals` are waived once, in `style.yml`, with the reason written there: a compiled pattern, a reflective type, an immutable table and a build stamp are package-level values that are written once and read forever, and a function around each would cost a call per use and tell the reader nothing. Two classes were then deleted outright: `dupl` on the two list routes, by moving the filter beside the query struct that binds it (`request.filter()`), and three of the four `nilnil`, because a nullable DATE or TIMESTAMP column now lands in the pointer the entity carries (`readDay(raw, &job.FromOn)`) instead of returning `(nil, nil)`. The 27 that remain each carry a falsifiable reason: 14 `gosec` (G101 on an environment variable *name*, G202 on a helper emitting only `?`, G120 with `MaxBytesReader`), the 4 `ireturn` and 2 `interfacebloat` the port/adapter contracts demand, and `nilnil` on `SelectRail`, whose nil extractor is the documented "captures stay manual" mode |
| 9. comments and names | **shipped** — a scan for a comment that starts with the name of the thing below it finds two hits: a generated mock, and `ClaimPolls`, whose line explains why it exists rather than what it does. The tree is 3.2 % comment lines and they are package docs and why-lines. Of the five names that were listed for a second opinion, three changed: `bridged` → `bridge` (a verb, and `fanout` beside it already names the type), `raced` → `resolveRace` (it resolves the row the other writer inserted, it does not race), and `null(column, set bool)` → `whereSet`/`whereUnset`, which deletes a boolean at six call sites. Two stay: `resumed` is the event name a client branches on, and `pending` is a local count |
| 10. `cmd/http` + `cmd/worker` | **shipped** — see below |

**The API contract does not move.** `openapi.json` must be byte-identical at the end of every
stage, `TestSpecMatchesRoutes` must stay green, and the UAT snapshots must not change except
in the one stage that changes what they assert.

## What is actually wrong

| measured | value |
| --- | --- |
| files over 600 lines (non-test) | 8 — `store_ledger` 1549, `imports/service` 1273, `store_imports` 1070, `captures/service` 862, `ledger/service` 716, `entries` handler 689, `imports` handler 679, `captures` handler 610 |
| `internal/repository/sqlite` | 10,739 lines over 30 files; 43 `WithTx(`, 37 `appendAudit(`, 31 `errors.Is(err, sql.ErrNoRows)` blocks, 12 `scanX`/`scanXRow` pairs |
| `cmd/http/handlers` | 7,242 lines, 107 structs, 8 copies of `{cursor,limit}`, 103 `writeClassified` sites |
| `//nolint` | 57 — 18 `gosec`, 16 `gochecknoglobals`, 9 `ireturn`, 4 `nilnil`, 2 `dupl`, 2 `interfacebloat`, 6 one-offs |
| unreachable functions | 13 in the main tree, including the whole `extraction/openai` adapter |
| manual validation in `internal/module` | 24 `TrimSpace`/length checks beside the 166 `validate` tags the handlers already carry |
| comment lines | 3.2 % of the tree; **897 of the handler package's 947 are `// @` swagger annotations**, 50 are prose |
| UAT asserting a schema id | 46 `"id": N` across 7 db snapshots |

Two facts that set the shape of the work. `make lint` already caps `cyclop` at 12 and
`gocognit` at 20, so **no function is deeply nested** — what the tree suffers from is length
and repetition, not branching. And the swagger annotations are the input to `openapi.json`,
so they are a build artefact, not commentary.

## What changes, and what does not

**File-level splits, no package renames.** Renaming `module` → `domain` and `repository` →
`port` changes zero behaviour, makes one unreviewable commit and invalidates every `git blame`
line at the exact moment we start deleting duplication. If the names are wanted, they land last
as a pure `git mv`, once, after the file set stops moving.

**One new seam, where a generic genuinely pays:** one job engine for `imports` and `exports`.
They already share the shape — idempotency key, queued row, claim, events, sweep, expiry — and
keeping two copies means a third job kind copies it again.

## Stages

### 1. Delete what nothing reaches

`deadcode ./...` answers 13 functions. Five of them are kept alive **only by their own test**,
which is the worst kind of dead code: the test is the only caller.

| function | what happens |
| --- | --- |
| `internal/module/export.Render` | deleted; `RenderFile` is the only entry and both share one `encode` core |
| `internal/common/idem.Valid` | deleted; the handlers mint and normalise, and no `validate` rule calls it |
| `internal/common/logging.Logger.With`, `.Debug` | deleted; nothing logs at `Debug` and no caller builds a child logger |
| `internal/common/validating.Var` | deleted; every rule is a tag on a struct |
| `internal/repository/sqlite.listQuery.like` | deleted with the one test case that used it |

The `extraction/openai` adapter is its own stage (4) because it deletes a dependency and three
environment variables with it.

**Gate:** `deadcode ./...` reports nothing outside `uat/` (whose steps are reached by godog
reflection, not by a call) and two documented test seams — `telemetry.RecordSpans`, which a test
needs to see a span tree, and `validating.Var`, which is how the tag rules are proven one at a
time. Both say so in one line above the function.

### 2. Assert refs, never schema ids

The contract already forbids an `id` on the wire — `uat/snapshot_compare.go` refuses the key in
an API body. A db snapshot that prints `"id": 1` asserts the seeding order and nothing a client
can observe. `tableColumns` drops `id`, and the seven snapshots shed 46 lines.

**Gate:** `grep -c '"id":' uat/snapshots` is 0, every other line identical.

### 3. One unit of work, one scanner

- `withAudit(tx, record, write)` replaces the 37 hand-assembled `WithTx` + `appendAudit` pairs:
  the transaction, the row write and the journal entry are one call, so a change that forgets
  to journal stops being expressible.
- `scanOne(row)` / `scanMany(rows)` replace the 12 `scanX` / `scanXRow` pairs — the only
  difference between them is `sql.ErrNoRows`, so the pair becomes one function returning
  `(T, bool, error)`.
- one `jobQueue` for imports and exports, with the two tables as thin adapters.

**Gate:** both packages compile against the same contract interfaces, `make test` unchanged,
`dupl` at 0.

### 4. Delete the reserved rail

`internal/repository/extraction/openai` is 142 lines that `config.SelectRail` never returns, plus
the `openai/openai-go` dependency, three environment variables and an `ai_assistance` flag that
can read `true` while no assistance is ever produced. Deleting it removes the lie: the field
stays in `GET /api/settings` and `GET /api/meta` (contract unchanged) and is always `false`.

**Gate:** `go build`, `make test`, `go mod tidy` drops the dependency, and no doc claims a rail
that does not exist.

### 5. Split the eight files

By aggregate, so a reader looking for a behaviour knows the file: `store_ledger.go` becomes
`ledger_entries.go` · `ledger_postings.go` · `ledger_balances.go` · `ledger_clash.go`, and the
same shape for `imports`, `captures` and the three route groups that outgrew a screen.

**Gate:** pure moves — `git log --follow` shows the history, no test changes, no line of logic
edited in the same commit.

### 6. One envelope, one pager, one refusal

`pageQuery{cursor, limit}` replaces 8 hand-rolled copies, `bindListParams` and `writeList` cover
the routes that still spell it out, and the 103 `writeClassified` blocks stay as they are —
that one is already one line per failure and collapsing it further would hide which errors a
route can answer.

**Gate:** `openapi.json` identical, `TestSpecMatchesRoutes` green.

### 7. Validate once, at the boundary

The 24 manual checks in `internal/module` move into `validate` tags on the input struct that the
handler already binds, checked by `validating.Struct`. A module keeps its invariants; it stops
re-checking the shape of what it was handed.

**Gate:** every `422` code and message unchanged, `TestFeatures` green.

### 8. Obey the linter

57 `//nolint` → about 15.

- **20 deletable by code:** `sync.OnceValue` for the 16 `gochecknoglobals` validators, a sentinel
  error for the 4 `nilnil`, and the `dupl`/`nilerr`/`sloglint`/`forbidigo`/`tagliatelle` sites
  fixed properly.
- **26 are true false positives** and keep a one-line reason: `gosec` G101 on environment
  variable *names*, G202 on a `placeholders()` helper that emits nothing but `?` and commas,
  G120 where `MaxBytesReader` is the mitigation, G201 on an allow-listed table name.
- **11 move from code into `tools/lint/style.yml`**: `ireturn` and `interfacebloat` cannot be
  obeyed without deleting the port/adapter contracts that `AGENTS.md` mandates. The exclusion is
  written once, in the config, with the invariant beside it — instead of 11 code comments that
  each claim a local exception.

**Gate:** `make lint` 0 issues on all four configs, and `grep -c '//nolint'` matches the count
this document predicts.

### 9. Comments and names

One line per exported package and per non-obvious decision, none per method — which is what the
tree already does outside `cmd/http/handlers`, where 50 prose lines carry the parts the type
system cannot. Where a comment explains *what* the code does, the fix is the rename the comment
was compensating for, not the comment.

**Gate:** `revive` exported-comment rule green, and a read-through where every remaining comment
answers *why*.

## The command packages, restructured

`cmd/http/handler.go` was 545 lines and knew about credentials, routing, the SPA, the
dependency graph and the listener. It is now four files, none over 150 lines:

- `handler.go` composes the chain (`Recover → Observe → Log → CORS → router`) and owns the
  listener. `router` reads as its own sentence: public mux, then the SPA, then one
  credential check around the two guarded muxes.
- `deps.go` is `BuildDeps`, the graph the HTTP side owns.
- `route.go` mounts the table and answers `Routes()`; `Route` is an alias, so the OpenAPI
  generator and the UAT contract test read the same type the router mounts.
- `routes/` is the table as data, one file per group, and the scoped surface split into
  `scoped.go` (what describes the instance) and `ledger.go` (what moves money). Each entry
  carries Method, Path, Scope, Group, Handler and its own Middlewares.
- `middlewares/` holds `Identify` (the two credentials, the 401s) and
  `RequireRoot`/`RequireScope`, which are mounted per route — so the rule a route obeys is
  written beside the route instead of inside a dispatcher's `if`.

The scope book that used to live on the group (`scopes map[string]string`) is gone: the
scope travels with the route, so `group.scopes[pattern]` and the `mayReach` lookup that read
it both disappeared. `cmd/worker` got the same treatment: `Serve` is the loop, `newRunner`
in `deps.go` is the graph.

**Gate, met:** `openapi.json` is byte-identical, `TestSpecMatchesRoutes` and the UAT suite are
green, and `cmd/http` has no file over 200 lines.

## What this does not touch

The route table, the wire shapes, the four credential rules, the money and ref invariants, the
schema (except stage 4's env vars, which are not schema), and the two-process model. A refactor
that changes behaviour is a feature request in disguise.

## Traps, recorded

- `-test` in `deadcode` and godog's reflection: unexported step functions look unreachable and
  are not. The gate is a run **without** `-test`, plus a manual check of anything in `uat/`.
- `//nolint` removal is only honest if the tool then passes for the right reason. Deleting a
  reason string to silence a warning re-introduces the finding on the next tool version.
- The swagger block stays. Deleting it does not delete a comment, it deletes the contract.
- A pure-move commit must not also fix anything: the moment a move changes a line, `--follow`
  stops being able to prove it was a move.
