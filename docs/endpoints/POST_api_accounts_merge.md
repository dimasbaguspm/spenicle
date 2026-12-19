# POST /api/accounts/merge

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

Folds one account into another, and archives the one it folded. It moves the **future**, never the
history: postings keep the account they were written with, so every register, balance and reconciled
figure reads exactly as before the merge, and an audit finds the two rows by the ref they always had.

## Upstream

Manage → Accounts: "I made BCA and BCA Syariah, and one of them was a mistake."

## Downstream

`Repository.Sqlite.MergeAccounts`, one transaction:

| table | column |
| --- | --- |
| `payees` | `default_account_ref`, `default_category_ref` |
| `categorization_rules` | `account_ref` |
| `recurring_rules` | `account_ref`, `category_ref` |
| `accounts` | `parent_ref` of a child account |
| `import_rows` | `account_ref`, `category_ref` — drafts only (`import_batches.status = 'draft'`) |

then `accounts.archived_at` on the source and one
`audit_log` row of action `merge` carrying `{"into_ref": "<32 hex>", "rows": N}` on the source.

Balances are derived from postings on read, so neither account carries a figure to rebuild: the
source archives with no postings left and the target sums the postings it now holds.

## Body

| field | type | required | notes |
| --- | --- | --- | --- |
| `from_ref` | ref | yes | the account that goes away |
| `to_ref` | ref | yes | the account that keeps the name |

## Response

`{"moved":3,"from_ref":"<32 hex>","to_ref":"<32 hex>"}` — `moved` counts the references repointed.

## Errors

`404 not_found` for an unknown ref; `409 invalid_state` when the two refs are the same row, when
either is archived, or when the kinds differ (an asset never absorbs a liability); `422
invalid_request` for a ref that is not 32 lowercase hex.

## Limitations

A committed or rejected import batch keeps its rows: they describe a statement already filed, and
rewriting them would make a closed batch disagree with the ledger it posted. Postings are never
repointed — that is a merge of history, which this route deliberately does not offer.
