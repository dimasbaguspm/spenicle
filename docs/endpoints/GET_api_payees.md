# GET /api/payees

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

List every payee with its default account and category, so the entry form can suggest a payee and pre-fill the accounts that belong to it.

## Upstream

Payee picker, autofill on the entry form, merchant filters.

## Downstream

`Repository.Sqlite.ListPayees` (one query, `LEFT JOIN accounts` twice to return both defaults as refs, ordered by name).

## Path / query params

| name | type | default | notes |
| --- | --- | --- | --- |
| `archived` | bool | all | `true` only archived, `false` only live |
| `query` | string | — | case-insensitive prefix of the payee name |
| `refs` | string | — | comma-separated payee refs |
| `cursor` | ref | — | payees after the one with that ref, in name order |
| `limit` | int | 50 | max 200 — a larger value is `422 invalid_request`, never clamped |

Archived payees are included by default and flagged, so the client can hide them.

## Body

None.

## Response

`{"payees":[{"ref":"<32 hex>","name":"KOPI KENANGAN","default_account_ref":"<32 hex>","default_category_ref":"<32 hex>","archived":false,"created_at":"<iso 8601>"}],"meta":{"limit":50,"has_more":false,"next_cursor":"<32 hex>"}}`

`default_account_ref`, `default_category_ref` and `metadata` are omitted when unset. `meta` is the block every list route answers: `limit` is the clamped page size, `has_more` is exact (the store fetches `limit + 1`, the handler trims) and `next_cursor` is the `ref` of the last returned payee, omitted whenever there is no next page (`has_more` false), including a short non-empty page.

## Errors

`422 invalid_request` for a malformed list parameter — a `cursor` or `refs` member that is not a 32-hex ref, an `archived` that is not `true`/`false`, a `limit` over 200 — and `422 unknown_currency` for a `currency` this build does not know: the shared list params are validated even where they do not filter. `500 internal_error` with the generic message `internal error`; the cause is logged, never returned.

## Limitations

`query` is a case-insensitive prefix on the name only; there is no fuzzy match and no ranking. Payees are not created implicitly by an entry — `POST /api/payees` owns that.

## Sequence

```mermaid
sequenceDiagram
  participant UI
  participant Handler
  participant Store
  UI->>Handler: GET /api/payees?archived&query&refs&cursor&limit
  Handler->>Handler: bind and validate the params, build the filter
  Handler->>Store: ListPayees(filter)
  Store-->>Handler: rows (defaults joined to refs)
  Handler->>Handler: trim to limit, meta{limit, has_more, next_cursor}
  Handler-->>UI: 200 {payees:[{ref,name,default_*_ref}], meta}
```
