# Planned, not implemented

Every method and path in [`README.md`](./README.md) exists in the current tree. This page is the
list of things that are **not shipped**, so nobody reads them as live behaviour. It was re-checked
against the code on 2026-12-02, because three of the old entries had become false.

Product-level gaps live in [`../product-deck/features/09-gaps-and-next.md`](../product-deck/features/09-gaps-and-next.md).

## Capture and intake

- **Completeness gate.** `statement_meta.row_count`, `closing_balance - opening_balance` and an
  "unlogged items" banner are not read or computed anywhere in Go. Import review shows parsed rows
  and clashes only.
- **Capture action `extracted`.** `PATCH /api/captures/{ref}` accepts only `approve`, `reject`,
  `retry` and `match`. Vendor output reaches a capture through `retry` polling its `job_ref`; there
  is no extraction-provider callback route.
- **Offline capture.** The share target and the IndexedDB outbox from the original design have no
  implementation. The app is installable and its shell is cached, but a capture needs the network,
  and a client that is not a browser calls the documented HTTP routes directly.
- **Generic IMAP, and more providers.** `internal/repository/mailbox/gmail` is the only shipped
  mailbox adapter, and Google the only OAuth connector. A generic IMAP adapter, and a Calendar grant
  sharing one connection row, remain planned.

## Ledger, reports and rates

- **Integrity repair.** Boot and the hourly worker run the advisory `Store.IntegrityCheck`
  (`quick_check`, `foreign_key_check`, balanced entries and clean account balances) and log a
  warning on drift; nothing repairs or blocks serving automatically.
- **Four-way month close.** No lock, snapshot, `expected`/`tracked` diff or balancing adjustment.
  `GET /api/analytics/months` returns monthly totals derived from the ledger.
- **Dashboard derivations.** Safe-to-spend, a 30/60/90-day forecast, month pace and a top-payee tile
  do not exist. `GET /api/dashboard` returns only the fields it documents today.
- **Recurring detection and promotion.** The worker queues captures for rules that already exist; it
  does not infer a rule from your entries, and no HTTP route offers to.
- **ECB HTML fallback.** The worker refreshes the rate sheet on its own cadence
  (`cmd/worker/handlers/rates.go`), but the ECB adapter makes one XML GET: when that call fails there
  is no HTML fallback, and the day's rates are simply absent.

## Credentials and cross-process work

- **Per-token rate limit.** Tokens are scoped and revocable, but no quota or rate-limit field is
  enforced. A token still cannot reach the root-only mux or mint another credential.
- **Import-row learning.** Categorization rules are explicit and suggested, but accepted statement
  rows do not train a rule.
- **Spanning the worker's claim path.** Jobs resume the caller's trace: `exports.trace_parent` and
  `import_batches.trace_parent` are written by the request and extracted by the worker before the
  job's span. The mailbox poll and the recurring sweep have no caller, so they start their own root
  span.

## Superseded designs

- `GET /api/months/{year_month}` was replaced by `GET /api/analytics/months`,
  `GET /api/analytics/categories` and saved analytics views.
- `PATCH /api/tokens/{id}` was replaced by `POST /api/tokens/{ref}/revoke`; the better-auth plugin
  idea died with the Go backend.
- The old `POST /internal/extractions/{id}/callback` is gone. The live provider callback is
  `GET /api/connections/google/callback` for Google OAuth; extraction still uses `action:"retry"`.
- `raw/<sha256>` was replaced by `artifacts/`, `imports/` and `exports/` under `./data`.
- "This repository serves no frontend assets" was true until the SPA was embedded: `web/assets_web.go`
  is the `web` build tag, and the release image serves the app on the API's port.
