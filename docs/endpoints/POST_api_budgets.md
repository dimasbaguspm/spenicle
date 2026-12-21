# POST /api/budgets

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying `budgets:write`; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

Set one monthly limit on an expense category: "Food is Rp1.500.000 this month."

## Upstream

The new-budget form on `/manage/budgets/new`.

## Downstream

`Module.Budget.Create` validates the category and amount, resolves `starts_on` to the first
day of the current month when omitted, takes the base currency from settings and calls
`Repository.Sqlite.CreateBudget`. One `INSERT` and one `audit_log` row (`entity_kind =
budget`, action `create`) share the transaction.

## Path / query params

None.

## Body

| field | type | required | notes |
| --- | --- | --- | --- |
| `account_ref` | string | yes | a live `expense` category other than `Unsorted` |
| `amount_minor` | string | yes | positive integer minor units in the base currency |
| `starts_on` | `YYYY-MM-DD` | no | first day of a month, not in the future; defaults to the current month's first day |

There is no `period` or `rollover` field: every budget is monthly and resets each month.

## Response

**201** the budget summary, same shape as a row of `GET /api/budgets`, describing the
current month.

## Errors

`409 duplicate` when the category already holds a live budget; `422 invalid_request` when
the category is not an expense category, is `Unsorted`, is archived, does not exist, when
the amount is not positive, or when `starts_on` is not a month start or lies in the future.

## Limitations

The category and starting month are fixed once created; only the amount can change later.
The base currency is locked at setup, so the budget holds no currency choice.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Budget handler
    participant M as budget module
    participant DB as SQLite
    C->>H: POST /api/budgets {account_ref, amount_minor, starts_on?}
    H->>H: parse amount and date, validate body
    H->>M: Create(input)
    M->>DB: SELECT accounts WHERE ref = ?
    M->>DB: SELECT settings (base currency)
    M->>DB: INSERT budgets + audit_log (create)
    alt live budget already exists
        M-->>H: duplicate
        H-->>C: 409 duplicate
    else created
        M-->>H: summary
        H-->>C: 201 budget
    end
```
