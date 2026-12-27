# GET /api/dashboard

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

The landing screen in one request: the newest month with data in the requested window,
its month-by-month rollup, the number of captures received in that window and still
waiting for review, the biggest expense category in the same window, and the tightest
budget in the calendar month of `to` when the instance has one. Every tile is derived from
rows, so no counter can drift.

## Upstream

The home screen on first paint. The client chooses the window; the server never guesses
one from the clock.

## Downstream

`Settings.Load` for the base currency, `MonthlyTotals(from, to)` for the month tiles,
`CaptureCount(from, to, status)` for the queue, `CategoryTotals(from, to, kind)` for the
top category and `Module.Budget.List` for the tightest budget in the month of `to`.

## Path / query params

| name | type | required | meaning |
| --- | --- | --- | --- |
| `from` | `YYYY-MM-DD` | yes | first day of the window, inclusive |
| `to` | `YYYY-MM-DD` | yes | last day of the window, inclusive |

Both are required. `from` must not be after `to`, and the inclusive window must not span
more than 366 days. Dates are calendar days, not timestamps.

## Body

None.

## Response

**200**

```json
{"from":"2026-02-01","to":"2026-02-28","base_currency":"IDR","month":"2026-02",
 "spend_minor":"10000","income_minor":"0","net_minor":"-10000",
 "months":[{"month":"2026-02","spend_minor":"10000","income_minor":"0","net_minor":"-10000"}],
 "pending_captures":0,
 "top_category":{"account_ref":"…","account_name":"Unsorted","amount_minor":"10000"}}
```

`month`, `spend_minor`, `income_minor` and `net_minor` describe the newest month with data
inside the window; an empty window labels the month of `to` and answers zeroes. `months`
carries every month in the window, oldest first, with the same four fields per row — a
month with no postings is present with zeroes, so a chart drawn from it has no gaps. `pending_captures` counts captures with status `pending` whose `received_at` falls
in the window. `top_category` is the largest expense category in the window and is omitted
when there are no expenses. When the month of `to` has live budgets, the response adds
`budget_ref`, `budget_account_ref`, `budget_account_name`, `budget_left_minor` and
`budget_pct` for the budget with the highest `pct` (ties by account name); all five are
omitted when there is no live budget for that month.

## Errors

`422 invalid_request` when a date is missing or malformed, when `from` is after `to`, or
when the window spans more than 366 days.
`500 internal_error` for a local read failure.

## Limitations

One currency: tiles are base-currency minor units, no per-account split. Entries carrying an
  equity posting (opening balances) are excluded from spend, income and category tiles. The month shown
is the newest month with data in the requested window, not necessarily the current
calendar month. The window is capped at 366 days so the rollup cannot scan an unbounded
history. No caching; three analytics queries per call.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Dashboard handler
    participant DB as SQLite
    C->>H: GET /api/dashboard?from=2026-02-01&to=2026-02-28
    H->>H: validate and echo the window
    H->>DB: settings, monthly totals, capture count, category totals
    DB-->>H: rows
    H-->>C: 200 {from, to, base_currency, month, months, spend, income, net, pending, top_category}
```
