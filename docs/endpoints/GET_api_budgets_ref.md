# GET /api/budgets/{ref}

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying `budgets:read`; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

One budget in the current month plus its month-by-month history, so a person can see how
the limit and the spending moved across the trailing windows.

## Upstream

The `/manage/budgets/{ref}` detail screen.

## Downstream

`Repository.Sqlite.BudgetByRef`, then `Repository.Sqlite.ListBudgetVersions` for the
category, `Repository.Sqlite.CategoryTotals` for the current month and
`Repository.Sqlite.CategoryTotalsByMonth` for the history range.

## Path / query params

| name | type | required | meaning |
| --- | --- | --- | --- |
| `ref` | string | yes | a budget version's 32 lowercase hex ref |
| `months` | int | no | trailing history months, default 12, max 60 |

## Body

None.

## Response

**200**

```json
{"budget":{"ref":"…","account_ref":"…","account_name":"Food","category_archived":false,
 "budgeted_minor":"1500000","currency":"IDR","starts_on":"2026-01-01","archived":false,
 "created_at":"…","period_from":"2026-02-01","period_to":"2026-02-28",
 "spent_minor":"1200000","left_minor":"300000","pct":80},
 "history":[{"period_from":"2026-01-01","period_to":"2026-01-31",
 "budgeted_minor":"1500000","spent_minor":"500000","left_minor":"1000000","pct":33}]}
```

`budget` describes the current month; if the requested ref is an old version, `archived`
is `true` and `ref` stays the requested ref while the current month's `budgeted_minor`
comes from the version in force. `history` is oldest first and omits months before the
budget started. Months keep the amount that was in force when they happened.

## Errors

`404 not_found` for an unknown ref; `422 invalid_request` when `months` exceeds 60 or is
not an integer; `500 internal_error` for a local read failure.

## Limitations

There is no stored snapshot: history is recomputed on every read, so a past correction
moves a past month's `spent_minor` and `left_minor`. Archived budgets remain readable here
but are hidden from the default list.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Budget handler
    participant M as budget module
    participant DB as SQLite
    C->>H: GET /api/budgets/{ref}?months=12
    H->>M: Detail(ref, months)
    M->>DB: SELECT budget JOIN account WHERE ref = ?
    M->>DB: SELECT budget versions for the account
    M->>DB: SELECT category totals for current month and history range
    M-->>H: summary + monthly history
    H-->>C: 200 budget, history
```
