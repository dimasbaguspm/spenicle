# POST /api/payees/merge

**Auth.** `Authorization: Bearer <credential>`: the instance password, or a token carrying this route's scope. Open mode passes everything through; with a password set, a missing or wrong credential is `401 unauthorized`, and a token without the scope is `403 forbidden`.

## Purpose

Folds one payee into another and archives the source. Entries keep the merchant they were written
with, so a merged payee still reads on its own history; only what a *future* write would read moves.

## Upstream

Manage → Payees: "INDOMARET and Indomaret Point are the same shop."

## Downstream

`Repository.Sqlite.MergePayees`, one transaction:

| table | column |
| --- | --- |
| `recurring_rules` | `payee_ref` |
| `import_rows` | `payee_ref` — drafts only |

then `payees.archived_at` on the source and one `audit_log` row of action `merge` carrying
`{"into_ref": "<32 hex>", "rows": N}`.

`entries.payee_ref` is not touched: the ledger keeps what it recorded, which is what makes the merge
auditable.

## Body

| field | type | required | notes |
| --- | --- | --- | --- |
| `from_ref` | ref | yes | the payee that goes away |
| `to_ref` | ref | yes | the payee that keeps the name |

## Response

`{"moved":2,"from_ref":"<32 hex>","to_ref":"<32 hex>"}`.

## Errors

`404 not_found` for an unknown ref; `409 invalid_state` when the two refs are the same row or either
is archived; `422 invalid_request` for a ref that is not 32 lowercase hex.

## Limitations

No payee un-merge: the survivor keeps the merged rows, and the source stays archived — restoring it
does not give the references back.
