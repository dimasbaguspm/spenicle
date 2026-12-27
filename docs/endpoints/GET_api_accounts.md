# GET /api/accounts

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

List every account and category with the balance the ledger implies, so a screen can render a picker or a balance column without a second call and without joining refs itself.

## Upstream

Account picker on the entry form, balances panel, the ledger screen's account filter, `skills/ai-integration`.

## Downstream

`Repository.Sqlite.ListAccounts` + `Repository.Sqlite.BalancesByAccount`, which sums each account's `postings.base_amount_minor` in one grouped query at read time - no balance column is stored, so the figure is always the ledger's. The handler joins the two.

## Path / query params

| name | type | default | notes |
| --- | --- | --- | --- |
| `kind` | string | all | `asset`, `liability`, `equity`, `expense`, `income` |
| `currency` | string | all | ISO 4217 of the account |
| `parent_ref` | ref | all | children of that account |
| `archived` | bool | all | `true` only archived, `false` only live |
| `query` | string | — | case-insensitive prefix of the account name |
| `refs` | string | — | comma-separated account refs |
| `cursor` | ref | — | accounts after the one with that ref, in `kind, name` order |
| `limit` | int | 50 | max 200 — a larger value is `422 invalid_request`, never clamped |

## Body

None.

## Response

`{"accounts":[{"ref":"<32 hex>","name":"Cash","kind":"asset","currency":"IDR","base_amount_minor":"-1500","reconciled_minor":"-500","parent_ref":"<32 hex>","icon":"<string>","archived":false}],"meta":{"limit":50,"has_more":false,"next_cursor":"<32 hex>"}}`

`base_amount_minor` is a signed string of minor units in the base currency; negative means the account owes. It sums the account's postings whose entry `occurred_on` is on or before today in `APP_TIMEZONE`, so future-dated entries stay planned until their day; `reconciled_minor` uses the same cutoff. `reconciled_minor` is the part of that balance whose entries are ticked off against a statement (`reconciled_at` set, and neither side of a reversal: the pair nets to zero in the book balance, so counting one of the two would invent a difference), derived on every read: `base_amount_minor - reconciled_minor` is what is still unaccounted for, and a tick never changes either figure. `parent_ref` is the account this one rolls up into, omitted at the top of the tree. `icon` is the legacy glyph, omitted when unset; `metadata` is the free-form JSON object, also omitted when unset. An asset or liability account may carry a first-class `credit` block (mirrors `metadata.credit`): `limit_minor`, `available_minor`, `on_hold_minor`, `used_minor` (derived as limit − available − on-hold when omitted), `statement_balance_minor`, `statement_on`, `due_on`; all fields are omitted when unset. Use it for credit cards, paylater, loans, lines of credit, or a bank account's available/on-hold states. `meta` is the block every list route answers: `limit` is the clamped page size, `has_more` is exact (the store fetches `limit + 1`, the handler trims) and `next_cursor` is the `ref` of the last returned account, omitted whenever there is no next page (`has_more` false), including a short non-empty page.

## Errors

`422 invalid_request` for a `kind` outside the enum, an `archived` that is not `true`/`false`, a `refs` member or `cursor` that is not a 32-hex ref, or a `limit` over 200 — the list params are validated, not clamped; `422 unknown_currency` for a `currency` this build does not know. `500 internal_error` with the generic message `internal error`; the cause is logged, never returned.

## Limitations

Paged like every list, but a personal ledger never needs the second page: the default 50 covers it. Per-pair balances (native currency) are not exposed yet — only the base amount, and it is the account's own postings, not its subtree: roll a tree up through `GET /api/analytics/categories?rollup=parent`. `query` matches the name only, as a case-insensitive prefix.

## Sequence

```mermaid
sequenceDiagram
  participant UI
  participant Handler
  participant Store
  UI->>Handler: GET /api/accounts?kind&currency&parent_ref&archived&query&refs&cursor&limit
  Handler->>Handler: bind and validate the params, build the filter
  Handler->>Store: ListAccounts(filter)
  Handler->>Store: BalancesByAccount
  Store-->>Handler: accounts + map[id]minor
  Handler->>Handler: trim to limit, meta{limit, has_more, next_cursor}
  Handler-->>UI: 200 {accounts:[{ref,name,kind,currency,base_amount_minor,icon}], meta}
```
