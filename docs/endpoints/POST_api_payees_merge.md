# POST /api/payees/merge

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

Folds one payee into another and archives the source. By default entries keep the merchant they
were written with, so a merged payee still reads on its own history; only what a *future* write
would read moves. `relabel_entries: true` also repoints existing entry history at the survivor,
which is how duplicate spellings are cleaned up.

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

`entries.payee_ref` is touched only when `relabel_entries` is `true`; otherwise the ledger keeps
what it recorded, which is what makes the merge auditable without rewriting history.

## Body

| field | type | required | notes |
| --- | --- | --- | --- |
| `from_ref` | ref | yes | the payee that goes away |
| `to_ref` | ref | yes | the payee that keeps the name |
| `relabel_entries` | bool | no | also repoint `entries.payee_ref` from `from_ref` to `to_ref`; default `false` |

## Response

`{"moved":2,"from_ref":"<32 hex>","to_ref":"<32 hex>"}`.

## Errors

`404 not_found` for an unknown ref; `409 invalid_state` when the two refs are the same row or either
is archived; `422 invalid_request` for a ref that is not 32 lowercase hex.

## Limitations

No payee un-merge: the survivor keeps the merged rows, and the source stays archived — restoring it
does not give the references back. `relabel_entries` rewrites entry history in place and has no
reverse operation of its own; merge the other way or edit entries to undo it.
