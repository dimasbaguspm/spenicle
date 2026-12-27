# POST /api/accounts

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

Create an account or a category. A category is not a table: it is an account whose
`kind` is `expense` or `income`, so the whole chart of accounts is one collection and
every posting target has one shape.

## Upstream

The setup wizard, the "add account" sheet, an agent seeding defaults.

## Downstream

`Repository.Sqlite.CreateAccountWithParent`: one `accounts` row with a fresh UUIDv7
`ref`, then the handler answers. When `parent_ref` is sent, the store walks the parent's
ancestor chain in the same transaction and refuses a parent of another `kind`, a chain
deeper than three levels, and a cycle. No ledger entry is written here — an account with
0 balance is a normal state; opening balances belong to `POST /api/setup`.

## Path / query params

None.

## Body

| field | type | required | notes |
| --- | --- | --- | --- |
| `name` | string | yes | ≤ 80 characters; unique per `kind`; leading and trailing whitespace is trimmed |
| `kind` | string | yes | `asset`, `liability`, `equity`, `expense`, `income` |
| `currency` | string | no | ISO 4217; defaults to the base currency |
| `parent_ref` | ref | no | an existing account of the same `kind`; the new account becomes its child |
| `metadata` | object | no | arbitrary JSON object up to 16 KiB, preserved verbatim (the web app keeps `appearance` here) |
| `credit_card` | object | no | liability only; card state block stored in `metadata.credit_card`: `limit_minor`, `available_minor`, `on_hold_minor`, `used_minor`, `statement_balance_minor` (non-negative minor-unit strings), `statement_on`, `due_on` (`YYYY-MM-DD`) |

## Response

**201** `{"ref":"…","name":"Groceries","kind":"expense","currency":"IDR","parent_ref":"…","credit_card":{…},"archived":false}` (`credit_card` is omitted when unset; a liability card carrying the block echoes the saved states and derives `used_minor` when only the other states were sent).

`ref` is the only identifier the client keeps: every request that mentions an account
sends this value. `parent_ref` is omitted when the account sits at the top of the tree.

## Errors

`422 invalid_request` when `name` is missing, `kind` is not one of the five, the parent
carries another `kind`, the new account would land below the third level, or the parent
would close a cycle; `422 unknown_currency` for a code this build does not know;
`422 unknown_reference` when `parent_ref` names no account.

## Limitations

No opening balance in this route - use `POST /api/setup` for opening balances, and
`PATCH /api/accounts/{ref}` to rename, set metadata or archive. Three levels is the
ceiling (`child → parent → grandparent`). A duplicate `name`+`kind` pair answers `409
duplicate`, not a `500`.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Accounts handler
    participant DB as SQLite
    C->>H: POST /api/accounts {name, kind, currency?, parent_ref?}
    H->>H: validate tags, default currency = base
    H->>DB: SELECT the parent's ancestor chain (when parent_ref is set)
    H->>H: same kind, no cycle, depth ≤ 3 (else 422)
    H->>DB: INSERT accounts (ref, name, kind, parent_id, currency, created_at)
    DB-->>H: id
    H-->>C: 201 {ref, name, kind, currency, parent_ref?, archived:false}
```
