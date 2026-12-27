# GET /api/analytics/payees

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

Who took the money and who paid it, with frequency and average ticket. One read over the
same filtered entry scope as the rest of the analytics family, for the merchants report.

## Upstream

`/analytics` → Payees. An agent comparing two windows of counterparties.

## Downstream

`Repository.Sqlite.PayeeInsights`: one grouped query over `postings` joined to `entries`,
`accounts` and a left-joined `payees`. Reversed entries, reversals and entries carrying an equity posting are excluded; filters
narrow entries, not rows after aggregation. `compare=previous` runs the same read over the
window immediately before `from` (same number of calendar days, ending the day before `from`).

## Path / query params

| name | type | required | notes |
| --- | --- | --- | --- |
| `from` | string | no | window start, RFC3339 or date, in `APP_TIMEZONE` |
| `to` | string | no | window end, same shapes; defaults to today there |
| `account_ref` | string | no | comma-separated account refs; entry must touch one |
| `category_ref` | string | no | comma-separated category refs; entry must have a posting on an expense or income account in the list |
| `payee_ref` | string | no | comma-separated payee refs; OR within the list |
| `source` | string | no | comma-separated entry sources: `manual`, `share`, `email`, `statement`, `recurring`, `adjustment` |
| `compare` | string | no | `previous` adds the prior window's spend and income to every payee |

OR within one dimension, AND across dimensions.

## Body

None.

## Response

**200**

```json
{"from":"2026-02-01","to":"2026-02-28",
 "payees":[{"payee_ref":"<32 hex>","payee_name":"Corner shop",
            "spend_minor":"15000","income_minor":"0",
            "spend_entries":1,"income_entries":0,
            "average_spend_minor":"15000",
            "first_occurred_on":"2026-02-05","last_occurred_on":"2026-02-05",
            "previous_spend_minor":"10000","previous_income_minor":"0"}]}
```

Every amount is base-currency minor units as a string. `spend_minor` is the sum on
expense accounts and `income_minor` is the negated credit side, so both read as positive
magnitudes when money moved normally. Entry counts are distinct entries; a split entry
counts once. `average_spend_minor` is `spend_minor / spend_entries`, rounded half away from
zero, and `"0"` when there are no spend entries. The unnamed row omits `payee_ref` and
`payee_name`; the screen gives it words of its own. Rows are ordered by spend descending,
then income descending. `first_occurred_on` and `last_occurred_on` are omitted when there
is no movement on that side of the scope; they are the live rows behind the row in the
window. The four `previous_*` fields are present only with `compare=previous`. A payee that
moved only in the previous window arrives with current zeroes and its previous figures.

## Errors

`422 invalid_request` for a malformed date, a `from` after `to`, a malformed ref list, an
unknown source in the list, or an unknown `compare` value.

## Limitations

The comparison window is counted in calendar days, not calendar months: February against
January is 28 days ending 31 January. Filters apply at entry level, so choosing one category
includes the whole split entry that touched it. No currency split — every figure is
`base_amount_minor`; no pagination — one household's payees fit in one answer.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Analytics handler
    participant DB as SQLite
    C->>H: GET /api/analytics/payees?from&to&filters&compare
    H->>H: validate window and refs, build AnalyticsFilter
    H->>DB: PayeeInsights(filter)
    opt compare=previous
        H->>H: prior window (same days, ending before from)
        H->>DB: PayeeInsights(prior filter)
    end
    DB-->>H: rows with spend, income, counts and dates
    H-->>C: 200 {from, to, payees[]}
```
