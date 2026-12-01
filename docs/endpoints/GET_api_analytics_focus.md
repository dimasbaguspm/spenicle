# GET /api/analytics/focus

**Auth.** A session cookie (the browser, which is the root credential) or `Authorization: Bearer <token>` carrying this route's scope; a token missing it is `403 forbidden`. A request with no credential, or one that does not verify, is `401 unauthorized`. There is no open mode: the boot writes the owner row before this route answers anything.

## Purpose

One payee or one account, month by month, over the same window as the brief beside it. It is how a
detail page answers "is this shop costing me more than it used to" without reading the whole ledger
again: the ref is either a payee (the category side of the entries paid to it) or an account (the
postings that touch it), and the two are told apart by what the ref matches.

## Upstream

The **Analytics** action on a payee, account or category page, which opens `/analytics` with that
ref in the URL.

## Downstream

`Repository.Sqlite.FocusMonths`: one grouped read over `postings` joined to `entries`, skipping
both halves of a reversal — the reversed entry and the reversal that compensates it — so a
correction leaves no month behind. A payee ref only counts the expense or income posting of its
entries, so one payment is never counted twice.

## Path / query params

| name | type | required | notes |
| --- | --- | --- | --- |
| `ref` | string | yes | a payee or account ref |
| `from` | string | no | window start, `YYYY-MM-DD` or RFC3339; defaults to a year back |
| `to` | string | no | window end; defaults to today |

## Body

None.

## Response

`{"ref":"<32 hex>","months":[{"month":"2026-11","spend_minor":"912000","income_minor":"0","net_minor":"-912000"}],"spend_minor":"912000","income_minor":"0","net_minor":"-912000"}`

A month with no movement is absent from `months`, not zero: the screen draws a tick for it from the
window it already knows. `net_minor` is `income - spend`, so a row reads the same way the month
series does.

## Errors

`422 invalid_request` for a missing or malformed `ref`, or for a window whose end is before its
start; `422 unknown_reference` is not used here, because a ref that matches nothing is simply a
`200` with no months.

## Limitations

No cross-currency split: every figure is base-currency minor units, converted by the posting, not by
this route. No pagination: a window is at most a few hundred months.

---

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant U as Detail page
    participant A as Analytics screen
    participant H as Focus handler
    participant DB as SQLite
    U->>A: /analytics?focus=<ref>
    A->>H: GET /api/analytics/focus?ref&from&to
    H->>DB: GROUP BY month over postings and entries
    DB-->>H: rows of that ref only
    H-->>A: 200 months + totals
```
