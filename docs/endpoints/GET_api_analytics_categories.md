# GET /api/analytics/categories

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

The pie namespace: how much each category account moved in a range. Same date and entry
filters as `/api/analytics/months`, different grouping — accounts instead of calendar
months — plus an optional `compare=previous` totals block.

## Upstream

The category chart, the dashboard's "top category" tile, an agent summarising a month.

## Downstream

`Repository.Sqlite.CategoryTotals`: one grouped query over postings joined to entries and
accounts, filtered by `kind`, reversed entries and reversals excluded, carrying the earliest
and the latest `occurred_on` of the rows behind each total. With
`rollup=parent` the handler calls `Repository.Sqlite.CategoryTotalsByRoot` instead, which
walks every account up to its top-most ancestor in a recursive CTE and groups by that
root, so a child's amount lands on its root and the children drop out of the answer. With
`bucket=month` it calls `Repository.Sqlite.CategoryTotalsByMonth`, which groups by account
and `substr(occurred_on, 1, 7)` in one pass and folds the rows into one entry per account.
Every one of those reads takes the shared entry-level filter: OR within `account_ref`,
`category_ref`, `payee_ref` or `source`, AND across dimensions, reversed entries and their
reversals always excluded. With `compare=previous` on the totals shape, the handler runs the
same category read over the prior window of equal calendar-day length and returns its rows
as `previous_categories`.

## Path / query params

| name | type | required | notes |
| --- | --- | --- | --- |
| `from` | string | no | `YYYY-MM-DD` or `YYYY-MM-DDTHH:MM` (`:SS`, or full RFC3339), read in `APP_TIMEZONE`; defaults to the first of the month 11 months before `to` |
| `to` | string | no | `YYYY-MM-DD` or `YYYY-MM-DDTHH:MM` (`:SS`, or full RFC3339), read in `APP_TIMEZONE`; defaults to today *there* |
| `account_ref` | string | no | comma-separated account refs; includes entries with a posting on one |
| `category_ref` | string | no | comma-separated category refs; includes entries with a matching expense/income leg |
| `payee_ref` | string | no | comma-separated payee refs |
| `source` | string | no | comma-separated entry sources |
| `kind` | string | no | `expense` (default) or `income` |
| `rollup` | string | no | `parent` sums each child into its top-most ancestor and lists only roots; absent keeps one row per account |
| `bucket` | string | no | `month` answers one entry per account carrying a `months` array instead of one `amount_minor`; cannot be combined with `rollup` |
| `compare` | string | no | `previous` adds `previous_categories` on the totals shape; ignored when `bucket=month` |

## Body

None.

## Response

**200** `{"from":"2026-02-01","to":"2026-02-28","kind":"expense","categories":[{"account_ref":"…","account_name":"Unsorted","amount_minor":"25000","first_occurred_on":"2025-06-14","last_occurred_on":"2026-02-27"}]}`

Ordered by amount, descending; categories that net to zero are dropped. With
`rollup=parent` every `account_ref` is a root and `amount_minor` is the sum of the whole
subtree; without the flag the body is byte-identical to a build that has no hierarchy.
`first_occurred_on` and `last_occurred_on` are the earliest and the latest day behind that
total, `YYYY-MM-DD`, and both are omitted when the category has no row in the window.

With `bucket=month` the body carries a different shape:
`{"from":"2026-01-01","to":"2026-02-28","kind":"expense","bucket":"month","categories":[{"account_ref":"…","account_name":"Unsorted","months":[{"month":"2026-01","spend_minor":"25000"}]}]}`

One entry per account, ordered by account name, months ascending; a month that nets to
zero is dropped, and an empty window answers `"categories":[]`.

With `compare=previous` on the totals shape the body adds `previous_categories`, using the
same row shape and sign as `categories` for the prior window:

```json
{"from":"2026-02-01","to":"2026-02-28","kind":"expense",
 "categories":[{"account_ref":"…","account_name":"Unsorted","amount_minor":"15000"}],
 "previous_categories":[{"account_ref":"…","account_name":"Unsorted","amount_minor":"10000"}]}
```

`previous_categories` is omitted when `compare` is absent or when `bucket=month` is used.
Income rows keep the raw credit sign (negative `amount_minor`) just like `categories` on
this route.

## Errors

`422 invalid_request` for a malformed date, a `from` after `to`, a malformed ref list, an
unknown source in the list, a `kind` outside the two, a `rollup` other than `parent`, a
`bucket` other than `month`, a `compare` other than `previous`, or `bucket` combined with
`rollup` — the message names both params, because the shapes are exclusive.

## Limitations

Roll-up is one level of nesting in the answer, not in the data: a grandchild still lands
on the same root. `bucket=month` groups accounts directly, so it answers the accounts and
not the roots and refuses `rollup` instead of guessing; it also ignores `compare`, so a
monthly series needs a second totals read when deltas are wanted. Filters apply at entry
level: choosing one category includes every posting of the entries that touched it.
`compare` uses calendar-day length, not calendar-month length. No currency conversion in
either grouping — the number is always base-currency minor units.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Analytics handler
    participant DB as SQLite
    C->>H: GET /api/analytics/categories?from&to&filters&kind&rollup|bucket&compare
    H->>H: default window and kind, validate filters, build AnalyticsFilter
    alt bucket and rollup together
        H-->>C: 422 invalid_request, message names both params
    else bucket=month
        H->>DB: SELECT account, substr(occurred_on, 1, 7), SUM(base_amount) over filtered live entries GROUP BY both
    else rollup=parent
        H->>DB: recursive CTE up to the root, SUM(base_amount) over filtered live entries GROUP BY root
    else
        H->>DB: SELECT account, SUM(base_amount), MIN/MAX(occurred_on) over filtered live entries GROUP BY account
        opt compare=previous
            H->>DB: same SELECT over prior window
        end
    end
    DB-->>H: rows, zero rows dropped
    H-->>C: 200 {from, to, kind, categories[], previous_categories?}
```
