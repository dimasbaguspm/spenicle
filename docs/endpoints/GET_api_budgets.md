# GET /api/budgets

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying `budgets:read`; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

The monthly limits and where each one stands in a calendar month: budgeted, spent, left
and the whole percent spent. Every figure is derived from postings on read, so a late
entry, a correction, a reversal or a re-categorised entry moves the numbers immediately.

## Upstream

The `/manage/budgets` screen, the dashboard budget tile and an agent reading a category's
remaining allowance.

## Downstream

`Module.Budget.List` reads every version from `Repository.Sqlite.ListBudgetVersions`, picks
the version in force for the requested month by `starts_on`, and reads the month's spend
through `Repository.Sqlite.CategoryTotals(kind = expense)` over the live entries. No row is
written.

## Path / query params

| name | type | required | meaning |
| --- | --- | --- | --- |
| `month` | `YYYY-MM` | no | calendar month; defaults to the current month in the database timezone |
| `include_archived` | `true` \| `false` | no | include archived budgets; default `false` |

## Body

None.

## Response

**200**

```json
{"month":"2026-02","budgets":[{"ref":"…","account_ref":"…","account_name":"Food",
 "category_archived":false,"budgeted_minor":"1500000","currency":"IDR",
 "starts_on":"2026-02-01","archived":false,"created_at":"…","period_from":"2026-02-01",
 "period_to":"2026-02-28","spent_minor":"1200000","left_minor":"300000","pct":80}],
 "meta":{"limit":200,"has_more":false}}
```

Rows are ordered by account name. `budgeted_minor` is the version in force for that month;
`spent_minor` is the base-currency sum of postings on `expense` accounts for the month,
with reversed entries and reversals excluded. `left_minor` is `budgeted_minor - spent_minor`
and is negative when over budget; `pct` is `spent_minor / budgeted_minor` as a whole percent,
rounded half away from zero, and can be negative after a refund. A month before a budget's
`starts_on` omits it.

## Errors

`422 invalid_request` when `month` is malformed or `include_archived` is not `true` or `false`;
`500 internal_error` for a local read failure.

## Limitations

Monthly only: there is no weekly period and no rollover. A category can hold one live budget
at a time. The list is not cursor-paginated; `meta` carries the fixed 200-row limit. There
is no per-currency budget: spending is summed in the locked base currency.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Budget handler
    participant M as budget module
    participant DB as SQLite
    C->>H: GET /api/budgets?month=2026-02
    H->>M: List(month, include_archived)
    M->>DB: SELECT budget versions joined to accounts
    M->>DB: SELECT SUM(postings) per expense account in the month
    M-->>H: summaries with budgeted, spent, left, pct
    H-->>C: 200 month, budgets, meta
```
