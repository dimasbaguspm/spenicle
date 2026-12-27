# GET /api/analytics/months

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

The first namespace of the analytics family: expense and income per calendar month,
derived from postings. It answers "how did each month go" for a timeseries or a bar
chart; nothing is stored per month, so a correction moves the number automatically. Every
route in the family shares the same optional entry-level filters (`account_ref`,
`category_ref`, `payee_ref`, `source`).

## Upstream

The charts screen, the month list, an agent summarising the year.

## Downstream

`Repository.Sqlite.MonthlyTotals`: one grouped query over `postings` joined to
`entries` and `accounts`, then one zero-filled slot per calendar month in the window.
Reversed entries and their reversal entries are both excluded, so a reversal leaves no
trace — and a month that never moved is still in the series. Filters narrow entries before
grouping: OR within a dimension, AND across dimensions; an account or category filter
checks for a posting on one of the named refs.

## Path / query params

| name | type | required | notes |
| --- | --- | --- | --- |
| `from` | string | no | `YYYY-MM-DD` or `YYYY-MM-DDTHH:MM` (`:SS`, or full RFC3339), read in `APP_TIMEZONE`; defaults to the first of the month 11 months before `to`, so the default answer is the 12 buckets ending with `to`'s month |
| `to` | string | no | `YYYY-MM-DD` or `YYYY-MM-DDTHH:MM` (`:SS`, or full RFC3339), read in `APP_TIMEZONE`; defaults to today *there*, so `APP_TIMEZONE` decides which day the window ends on |
| `account_ref` | string | no | comma-separated account refs; includes entries with a posting on one of them |
| `category_ref` | string | no | comma-separated category refs; includes entries with a posting on an expense or income account in the list |
| `payee_ref` | string | no | comma-separated payee refs |
| `source` | string | no | comma-separated entry sources: `manual`, `share`, `email`, `statement`, `recurring`, `adjustment` |

## Body

None.

## Response

**200**

```json
{"from":"2026-01-01","to":"2026-02-28","months":[
  {"month":"2026-01","spend_minor":"10000","income_minor":"0","net_minor":"-10000"}
]}
```

`spend_minor` sums `base_amount_minor` on `expense` accounts, `income_minor` negates it
on `income` accounts, `net_minor` is income minus spend. All are strings: money never
travels as a float.

## Errors

`422 invalid_request` for a malformed `from`/`to`, a `from` after `to`, a malformed ref
list, or an unknown source in the list.

## Limitations

No timezone or fiscal-month offset (months are calendar months in the entry's date).
Entries that carry an equity posting (opening balances) are excluded from every analytics read;
those entries stay in account balances and the net-worth series. On boot, legacy adjustment
accounts named `Penyesuaian Saldo`, `Balance Setup`, `Balance adjustment` or `Saldo Awal` whose
kind was `income` or `expense` are migrated to `equity`, so old balance setup entries also stay
out of income and spend.
Filters apply at entry level, so an entry is either wholly in or out of the scope: selecting
one category of a split entry still counts the whole entry. Filtered per-category and
per-payee breakdowns live on `/api/analytics/categories` and `/api/analytics/payees`; habits
live on `/api/analytics/habits`; an unbounded range is allowed and the default window is 12
months.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Analytics handler
    participant DB as SQLite
    C->>H: GET /api/analytics/months?from&to&filters
    H->>H: default the window (last 12 months), validate refs and sources
    H->>DB: SELECT month, SUM(expense), SUM(income) over live filtered entries GROUP BY month
    DB-->>H: one row per month
    H->>H: zero-fill every calendar month in the window
    H-->>C: 200 {from, to, months[]}
```
