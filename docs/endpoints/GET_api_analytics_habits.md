# GET /api/analytics/habits

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

The habits report: weekday and day-of-month spending rhythm, source mix, the recurring
share, and the biggest single expense entries against a typical expense.

## Upstream

`/analytics` → Habits; the Spending report reuses `largest` and `average_expense_minor`
for its largest-expenses panel.

## Downstream

`Repository.Sqlite.HabitReport` runs five grouped reads over the same filtered live-entry
scope (reversed entries, reversals and entries carrying an equity posting excluded):

- weekday spend and distinct expense entries, bucketed Monday=0 through Sunday=6 from the
  stored entry date;
- day-of-month spend and entries for days 1–31;
- source totals: spend and income magnitudes plus distinct entries per `entries.source`;
- `largest`: the eight biggest positive expense entries, each with its biggest expense
  category leg's ref and name and its payee name;
- `average_expense_minor`: sum of positive per-entry expense totals divided by their count,
  rounded half away from zero, zero when there are none.

The handler derives the recurring split from `sources`: `source=recurring` is recurring,
every other source is one-off.

## Path / query params

| name | type | required | notes |
| --- | --- | --- | --- |
| `from` | string | no | window start, RFC3339 or date, in `APP_TIMEZONE` |
| `to` | string | no | window end; defaults to today there |
| `account_ref` | string | no | comma-separated account refs; entry must touch one |
| `category_ref` | string | no | comma-separated category refs; entry must have a matching category leg |
| `payee_ref` | string | no | comma-separated payee refs |
| `source` | string | no | comma-separated entry sources |

OR within one dimension, AND across dimensions.

## Body

None.

## Response

**200**

```json
{"from":"2026-01-01","to":"2026-01-31",
 "weekdays":[{"weekday":0,"spend_minor":"15000","entries":2}],
 "days":[{"day":5,"spend_minor":"15000","entries":2}],
 "sources":[{"source":"manual","spend_minor":"10000","income_minor":"0","entries":1}],
 "recurring":{"spend_minor":"5000","other_spend_minor":"17000","entries":1,"other_entries":2},
 "largest":[{"entry_ref":"<32 hex>","occurred_on":"2026-01-05",
             "category_ref":"<32 hex>","category_name":"Unsorted",
             "source":"manual","amount_minor":"10000"}],
 "average_expense_minor":"7333"}
```

Every amount is base-currency minor units as a string. `weekdays` always carries seven
slots and `days` always 31, zero-filled. `largest` omits `payee_ref`/`payee_name` or
`category_ref`/`category_name` when absent. `average_expense_minor` is computed over every
positive expense entry in scope, not only the eight listed.

## Errors

`422 invalid_request` for a malformed date, `from` after `to`, malformed ref lists, or an
unknown source list member.

## Limitations

Weekday buckets use the entry's calendar date with no locale-specific week start: Monday
is always 0. Filters apply at entry
level, so a split entry contributes its whole expense total to the bucket. No forecast or
budget comparison; no currency split — every figure is `base_amount_minor`.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Analytics handler
    participant DB as SQLite
    C->>H: GET /api/analytics/habits?from&to&filters
    H->>H: validate window and refs, build AnalyticsFilter
    H->>DB: weekday buckets + day-of-month buckets
    H->>DB: source totals with spend, income and entries
    H->>DB: top 8 expense entries
    H->>DB: sum and count of positive expense entries
    DB-->>H: grouped rows and top expenses
    H-->>C: 200 {from, to, weekdays[7], days[31], sources[], recurring, largest[], average_expense_minor}
```
