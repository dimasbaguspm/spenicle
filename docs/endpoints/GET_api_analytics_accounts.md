# GET /api/analytics/accounts

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

The accounts report: filtered money-account flows, the transfer volume between your own
accounts, and a month-end asset/liability/net-worth series.

## Upstream

`/analytics` → Accounts. An agent checking where money sits and how it moved.

## Downstream

`Repository.Sqlite.AccountReport` combines three reads:

- `AccountFlows` over the filtered entry scope, restricted to `asset` and `liability`
  postings. When `account_ref` is present the flow rows and the net-worth series narrow to
  those accounts as well.
- a transfer read: live entries in the filtered scope with at least two distinct money
  accounts and no expense or income posting. Opening balances (one money leg against
  equity) do not count; the amount is the positive money leg, counted once per entry.
- a net-worth series: opening sums before `from` plus monthly deltas through `to`, grouped
  by `asset` and `liability`; assets are positive, liabilities are their owed magnitude
  (`-liability balance`), net worth is `assets - liabilities`. Category, payee and source
  filters do not change balances; only the window and `account_ref` narrow this series.

`compare=previous` runs the filtered `AccountFlows` read over the prior window and fills
the `previous_*` fields on each flow row; a flow absent there answers zeroes.

## Path / query params

| name | type | required | notes |
| --- | --- | --- | --- |
| `from` | string | no | window start, RFC3339 or date, in `APP_TIMEZONE` |
| `to` | string | no | window end; defaults to today there |
| `account_ref` | string | no | comma-separated account refs; narrows flows and the balance series |
| `category_ref` | string | no | comma-separated category refs; narrows entry scope for flows and transfers |
| `payee_ref` | string | no | comma-separated payee refs; narrows entry scope for flows and transfers |
| `source` | string | no | comma-separated entry sources; narrows entry scope for flows and transfers |
| `compare` | string | no | `previous` adds prior-window flow fields and implies the prior window |

OR within one dimension, AND across dimensions.

## Body

None.

## Response

**200**

```json
{"from":"2026-01-01","to":"2026-02-28",
 "flows":[{"account_ref":"<32 hex>","account_name":"Cash","kind":"asset",
           "inflow_minor":"100000","outflow_minor":"35000","net_minor":"65000"}],
 "net_worth":[{"month":"2026-01","assets_minor":"90000","liabilities_minor":"0","net_worth_minor":"90000"}],
 "transfers":{"entries":1,"amount_minor":"20000"}}
```

Every amount is base-currency minor units as a string. `flows` are ordered by net
descending and carry the `previous_*` fields only with `compare=previous`. `net_worth`
carries one point per calendar month in the window, oldest first, including months with no
movement. `transfers` counts qualifying entries and sums their transfer amount.

## Errors

`422 invalid_request` for a malformed date, `from` after `to`, malformed ref lists,
unknown sources, or an unknown `compare` value.

## Limitations

The net-worth series reads every live entry up to the end of the requested window,
including opening balances; it is not a stored balance cache and it ignores category, payee
and source filters because those do not change what an account holds. Flows and transfers
exclude entries that carry an equity posting (opening balances). `account_ref` narrows flows and balances to the named
accounts. Accounts with no movement in the window are omitted from `flows`. No currency
split — every figure is `base_amount_minor`.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as Analytics handler
    participant DB as SQLite
    C->>H: GET /api/analytics/accounts?from&to&filters&compare
    H->>H: validate window and refs; drop non-account filters for balances
    H->>DB: AccountFlows(filter)
    H->>DB: transfer total(filter)
    H->>DB: opening balances + monthly kind deltas(balance filter)
    opt compare=previous
        H->>DB: AccountFlows(prior balance filter)
    end
    DB-->>H: flows, transfer count, monthly points
    H-->>C: 200 {from, to, flows[], net_worth[], transfers}
```
