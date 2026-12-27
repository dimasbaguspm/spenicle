# PATCH /api/accounts/{ref}

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

Change what an account says about itself: its name, its icon, its parent, its credit/facility
state block, or whether it is archived. Archiving hides it from pickers while every historical
posting keeps pointing at it — nothing is deleted, ever. The seeded `Unsorted` account cannot be
renamed and can be archived only while its balance is zero; the ledger still resolves it as the
system fallback category when archived. An account referenced by a non-ended recurring rule cannot
be archived.

## Upstream

"Rename account", the icon picker, "move under a parent", "archive" from the accounts
screen.

## Downstream

`Repository.Sqlite.AccountByRef` to load the row, then `UpdateAccount`: one `UPDATE` of
`name`, `icon`, `archived_at`, `parent_id`. A sent `parent_ref` is resolved in the same
transaction, which refuses a parent of another `kind`, a chain deeper than three levels
(the moved subtree counts) and a cycle.

## Path / query params

| name | type | required | notes |
| --- | --- | --- | --- |
| `ref` | string | yes | the account's dashless UUID |

## Body

| field | type | required | notes |
| --- | --- | --- | --- |
| `name` | string | no | ≤ 80 characters; leading and trailing whitespace is trimmed |
| `metadata` | object | no | arbitrary JSON object up to 16 KiB, preserved verbatim; `{}` or `null` clears it |
| `icon` | string | no | ≤ 32 characters, opaque to the API |
| `parent_ref` | ref | no | an account of the same `kind`; `""` clears the parent, an omitted field keeps it |
| `archived` | bool | no | `true` stamps `archived_at`, `false` clears it |
| `credit` | object | no | asset or liability only; replaces the facility state block stored in `metadata.credit`: `limit_minor`, `available_minor`, `on_hold_minor`, `used_minor`, `statement_balance_minor` (non-negative minor-unit strings), `statement_on`, `due_on` (`YYYY-MM-DD`); `{}` clears it |

An empty object `{}` is accepted and changes nothing — unlike `PATCH /api/settings`,
there is no "nothing to change" refusal, because the row is re-written as it is. A
zero-byte body decodes to nothing, so it is `400 invalid_json` instead: the body must
parse.

## Response

**200** the account detail: the row `POST /api/accounts` answers, plus `icon` and
`metadata` and the derived `credit` block (all omitted when unset). `credit.used_minor`
is echoed when saved, or derived as `limit_minor - available_minor - on_hold_minor` (on-hold
defaults to zero) when only the other states were provided.

## Errors

`404 not_found` when no account carries that `ref`; `409 in_use` when renaming `Unsorted`,
archiving `Unsorted` while its balance is non-zero, or when archiving an account still referenced
by a recurring rule in `active`, `paused` or `suggested` state; `422 invalid_request` for a name
or icon over the limit, `credit` on an equity/expense/income account or with a negative amount or bad
date, a parent of another `kind`, a move that would close a cycle, and a move that would push the
subtree below the third level; `422 unknown_reference` when `parent_ref` names no account; `409
duplicate` when a rename lands on an existing `name` + `kind`.

## Limitations

No kind change: `kind` is what the double-entry invariants and the past balances are
built on, so archive the account and create a new one instead. Reparenting is allowed
within one `kind` and stops at three levels (`child → parent → grandparent`). Pause or
end a recurring rule before archiving the account it uses; restore is always allowed.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Accounts handler
    participant DB as SQLite
    C->>H: PATCH /api/accounts/{ref} {name?, icon?, parent_ref?, archived?}
    H->>DB: SELECT accounts WHERE ref = ?
    alt no row
        H-->>C: 404 not_found
    else row
        H->>H: refuse Unsorted rename/archive and accounts used by live rules (409 in_use)
        H->>DB: SELECT the new parent's ancestor chain and the moved subtree
        H->>H: same kind, no cycle, depth ≤ 3 (else 422)
        H->>DB: UPDATE accounts SET name, icon, archived_at, parent_ref WHERE ref = ?
        H-->>C: 200 account
    end
```
