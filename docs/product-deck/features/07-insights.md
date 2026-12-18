# F7 — How did the month go

**Status** shipped — `/analytics` is a seven-report workspace over one URL-backed filter scope; dashboard, entity focus reports and saved-view routes remain · **Client** analytics workspace, home screen, entity analytics, saved views
**Routes** `GET /api/dashboard` · `GET /api/analytics/months` · `GET /api/analytics/categories` · `GET /api/analytics/overview` · `GET /api/analytics/payees` · `GET /api/analytics/accounts` · `GET /api/analytics/habits` · `GET /api/analytics/focus` · `POST /api/analytics/custom` · `GET /api/analytics/custom/{ref}` · `PATCH /api/analytics/custom/{ref}`

## 1. The job the user has

"Open the app, see the month in one screen, and only then drill." The point of the
feature is that nothing here is stored: every tile and every bar is a query over
postings, so a reversal, a correction or a late import moves the numbers on the next read and
never needs a recalculation job.

## 2. Client journeys (multi-hit by design)

### 2.1 The landing screen

| # | call | notes |
| --- | --- | --- |
| 1 | `GET /api/dashboard?from=2026-02-01&to=2026-02-28` | one request, explicit window capped at 366 days |

```json
{"from":"2026-02-01","to":"2026-02-28","base_currency":"IDR","month":"2026-02",
 "spend_minor":"10000","income_minor":"0","net_minor":"-10000",
 "months":[{"month":"2026-02","spend_minor":"10000","income_minor":"0","net_minor":"-10000"}],
 "pending_captures":0,
 "top_category":{"account_ref":"…","account_name":"Unsorted","amount_minor":"10000"}}
```

`month` is the **newest month with data inside the requested window**, not necessarily
the current calendar month: an empty February shows January. An empty window answers
zeroes and omits `top_category` — never an error. `months` carries every month in the
window that has data, oldest first, so the landing screen does not need a second call for
the trend. `top_category` is the biggest expense category in that window;
`pending_captures` counts pending captures received in the same window. The response
echoes `from` and `to`, so the client never has to guess which window it rendered.

### 2.2 Drill into months and categories

| # | call | notes |
| --- | --- | --- |
| 1 | `GET /api/analytics/months` | default window: first day of the month 11 months ago → today, both derived from the clock in `APP_TIMEZONE` |
| 2 | `GET /api/analytics/months?from=2026-01-01&to=2026-12-31` | any range, unbounded allowed |
| 3 | `GET /api/analytics/categories?from=&to=&kind=expense` | default `kind=expense`; `income` flips the pie |
| 4 | tap a bar → `GET /api/entries?from=<month start>&to=<month end>` | the drill-down is the ledger, which already filters by date |

```json
{"from":"2026-01-01","to":"2026-02-28","months":[
  {"month":"2026-01","spend_minor":"10000","income_minor":"0","net_minor":"-10000"}]}
```

```json
{"from":"2026-02-01","to":"2026-02-28","kind":"expense","categories":[
  {"account_ref":"…","account_name":"Unsorted","amount_minor":"25000"}]}
```

`spend_minor` sums `base_amount_minor` on `expense` accounts, `income_minor` negates it on
`income` accounts, `net_minor` is income minus spend. All strings. Categories are ordered
by amount descending and a category that nets to zero is dropped.

### 2.3 Save a view

| # | call | body |
| --- | --- | --- |
| 1 | `POST /api/analytics/custom` | `{"name":"Spend per month","namespace":"months","chart":"bar"}` |
| 2 | `GET /api/analytics/custom/{ref}?from=&to=` | runs it; the response echoes `query` so the client knows which chart to draw |
| 3 | `PATCH /api/analytics/custom/{ref}` | `{"name":"…","chart":"pie"}`; `namespace` is immutable |

A saved view stores **what to ask**, not SQL: `namespace` is `months` or `categories`,
`chart` is `bar`, `line` or `pie`. A `categories` view always asks for `expense`; an income
pie needs a namespace the API does not have yet.

### 2.4 The analytics workspace

`/analytics` carries one scope in the URL: a range preset (`10y|12m|6m|3m|1m`) or custom
`from`/`to`, multi-select `account`, `category`, `payee` and `source`, a `compare=previous`
switch and the selected `report`. OR inside one dimension, AND across dimensions, applied
at entry level; reversed entries and their reversals stay excluded. Changing a filter keeps
the current report, and a deep link from an entity's analytics page carries its scope and
window into the workspace.

Seven reports share the same toolbar and visual system, with a scrollable tab strip and
responsive layouts:

| report | answers | panels |
| --- | --- | --- |
| Overview | what did this scope leave? | hero net + kept/short, in/out/average, period deltas, diverging cash flow, category and payee rankings, account flows |
| Cash flow | is money moving in a healthier direction? | in/out/net/savings-rate stats, diverging month bars, cumulative net line, best/tightest month, latest-12 ledger |
| Spending | where did it go and what changed? | total/average/top/active-months stats, category ranking, Bars/Lines month-by-month chart (stacked all-category bars with legend/tooltip; lines for top 5 + Other in six per-palette distinct colours, no category selection), biggest changes vs prior window, largest expenses |
| Income | where did it come from? | total/average/top/months-with-income stats, income category ranking, Bars/Lines month-by-month chart, top payers, changes vs prior window |
| Payees | who takes the money? | total/top/most-frequent/average-ticket stats, selectable payee league with entries/average/prior change, category mix for the selected payee |
| Accounts | where does money sit and move? | net worth/assets/liabilities/movement stats, asset/liability/net-worth line series, transfer volume and count, full account flow list with prior net |
| Habits | what repeats? | typical expense/recurring/busiest weekday/biggest expense stats, weekday bars, day-of-month heatmap, source mix, recurring ratio band, largest expenses against typical |

The comparison period is the prior window of equal calendar-day length ending the day
before `from`. The URL's `compare=previous` is passed to the API as `compare=previous`;
overview, category totals, payee insights and account flows carry the prior figures needed
for deltas.

### 2.5 The entity analytics pages

`/manage/payees/$ref/analytics`, `/manage/accounts/$ref/analytics` and
`/manage/categories/$ref/analytics` answer for one fixed entity instead of the whole ledger.
The header keeps the entity breadcrumb/title plus a scope-specific subtitle and only the
subtle Back CTA; a toolbar below mirrors general analytics minus filters with range pills
(`12M|24M|36M|60M`, URL values `12m|24m|36m|60m`) and one Compare toggle. A scrollable
`EntityTabs` strip and a one-line hint below it name each variation's question:

| scope | tabs |
| --- | --- |
| payee | Overview · Cash flow · Spending · Income · Habits |
| account | Overview · Cash flow · Spending · Income · Payees · Balance & flows · Habits |
| category | Overview · Cash flow · Spending or Income (by category kind) · Payees · Habits |

Every tab reuses the workspace report component and visual system with its query pinned to
the entity's `account_ref`, `category_ref` or `payee_ref` (and `compare=previous` when the
toggle is on). That gives entity pages the diverging cash-flow bars, cumulative net line,
stacked all-category months, largest expenses, movers, payee league/category mix, account
balance/net-worth trend, flow list, weekday bars, day heatmap, source mix and recurring
ratio — without one generic four-figure page standing in for every entity. The old
`GET /api/analytics/focus` route remains available for compatibility; the tabbed UI reads the
shared filtered endpoints.

## 3. Backend, end to end

```
GET /api/dashboard?from&to       Handler.Dashboard.Get → Settings.Load (base currency)
                              + MonthlyTotals (window) + CaptureCount (window)
                              + CategoryTotals (window, top category)
GET /api/analytics/months      Handler.Analytics.Months → MonthlyTotals(filter)
GET /api/analytics/categories  Handler.Analytics.Categories → CategoryTotals(kind, filter)
                              → CategoryTotalsByRoot | CategoryTotalsByMonth; optional previous
GET /api/analytics/overview    Handler.Analytics.Overview → seven filtered reads + optional previous summary
GET /api/analytics/payees      Handler.Analytics.Payees → PayeeInsights(filter) + optional previous rows
GET /api/analytics/accounts    Handler.Analytics.Accounts → AccountReport(flows, transfers, net worth)
GET /api/analytics/habits      Handler.Analytics.Habits → HabitReport(weekdays, days, sources, largest, average)
GET /api/analytics/focus       Handler.Analytics.Focus → FocusMonths(ref, window)
POST /api/analytics/custom     Handler.Analytics.CreateCustom → CreateCustomQuery
GET  /api/analytics/custom/{r} Handler.Analytics.RunCustom → CustomQueryByRef
                               → MonthlyTotals | CategoryTotals
PATCH/api/analytics/custom/{r} Handler.Analytics.PatchCustom → UpdateCustomQuery
```

- **One grouped query per question.** `MonthlyTotals` groups postings by month,
  `CategoryTotals` groups by account and filters `kind`. Both join `postings` →
  `entries` → `accounts` and **exclude reversed entries and their reversals**, so a
  corrected entry leaves no trace in a chart while the rows remain.
- **Nothing is materialised.** There is no `months` table, no daily rollup, no cache to
  invalidate: a correction is visible on the next read by construction.
- **Base currency only.** Every figure is `base_amount_minor`, so a USD entry is already
  converted with the rate it was posted with. A chart never mixes currencies.
- **Four queries per dashboard call**, no caching. At one user's volume that is the right
  trade: correctness over a cache invalidation scheme.

## 4. RRR

### Requirements

1. A reversal must not change any figure: the reversed entry and its reversal are both excluded
   from every aggregate.
2. Every money field is a minor-unit **string**; the client formats, the API never does.
3. The dashboard client supplies one explicit, ordered `from`/`to` window; every tile
   uses it and the response echoes both dates. Months and categories keep their
   twelve-month defaults in `APP_TIMEZONE` when the client omits a window.
4. An empty ledger answers zeroes and an omitted `top_category`, never a `404`.
5. `month` on the dashboard is the newest month **with data**; the client must label the
   tile from that field, not from its own clock.
6. Saved views are addressable: `ref` is stable, the response always echoes the stored
   `query`, and `namespace` never changes.
7. Every figure is derived from postings at read time — no stored total, no nightly job.
8. `categories?rollup=parent` is opt-in; without it, a parent reports only its own
   postings.
9. Shared filters apply at entry level: OR within one dimension, AND across dimensions, and
   reversed entries plus their reversals stay excluded from every report. Account flows and
   category breakdowns agree with the filtered month series.
10. `compare=previous` compares the equal-length calendar-day window ending the day before
    `from`; prior fields are absent when the flag is not sent.
11. Accounts' net-worth series follows the window and `account_ref` only; category, payee
    and source filters do not change balances. Transfers are live entries between two money
    accounts with no expense/income leg.
12. Habits buckets are fixed (Monday=0 through Sunday=6; days 1–31), zero-filled, and the
    average expense rounds half away from zero over every positive expense entry in scope.

### Risks

| risk | why it hurts | mitigation |
| --- | --- | --- |
| the dashboard month is not "this month" | a tile labelled "February" that shows January's numbers reads as a bug | render the month name from `month`; when `month` is earlier than the client's current month, say "last month with activity" |
| category totals depend on `kind` | an expense posted against an `asset` account (a cash purchase logged as a transfer) shows in no category and as no spend, though the balance is right | the entry form should push the two-leg shape (asset → expense); the pie is not the place to reconcile |
| one bad custom name | `custom_queries.name` is unique | create and patch answer `409 duplicate`; committed custom-query UAT covers create, namespace, unknown namespace and the collision (`POST_api_analytics_custom.feature` asserts `409 duplicate`) |
| an unbounded range is allowed | `?from=1970-01-01` is a full scan | the client should always send an explicit window; the default is already the useful one |
| `categories` views cannot be income | a user saving an income pie gets expenses | `GET /api/analytics/categories?kind=income` works; the **saved** view cannot carry `kind` yet ([F9](./09-gaps-and-next.md)) |
| parent roll-up can double-count | a parent with its own postings plus children | `?rollup=parent` is opt-in on `categories`; the flat view still reports each account alone |
| entry-level filters widen a category or account slice | selecting Food on a split Food+Transport entry counts the whole entry, and an account filter narrows flows to selected accounts only | documented as entry-level scope; account flows narrow to selected accounts while category/payee breakdowns describe the whole in-scope entry |
| net worth looks filtered when only category/payee/source is selected | balances do not change when a counterparty filter changes | the accounts response and screen note that net worth ignores category/payee/source filters; only window and `account_ref` narrow it |

### Rollout

1. **Ship the dashboard tile first.** One call with an explicit window, all the numbers
   a home screen needs — the cheapest possible "the app is alive and knows my money".
2. **Then the two namespaces**, each with a window the client controls.
3. **Saved views last.** They are a convenience over routes that already work, and they
   are the only place where a name collision is possible.
4. **The workspace.** Shared filters and comparison first, then overview, cash flow,
   spending, income, payees, accounts and habits, each reading the same filtered scope; the
   entity analytics page links into it with the entity preselected.
5. Rollback: hide the chart screens; the dashboard and the ledger are independent of them
   and no route here writes anything except a saved view.

## 5. Acceptance criteria

```gherkin
Scenario: The dashboard derives its tiles from the requested window
  Given an entry spending "10000" in "2026-02"
  When I send a GET to "/api/dashboard?from=2026-02-01&to=2026-02-28"
  Then the response status is 200
  And the response echoes from "2026-02-01" and to "2026-02-28"
  And the response body has month "2026-02"
  And the response body has spend_minor "10000"
  And the response body has net_minor "-10000"
  And top_category names "Unsorted"

Scenario: An empty ledger answers zeroes
  Given an empty ledger
  When I send a GET to "/api/dashboard?from=2026-02-01&to=2026-02-28"
  Then the response status is 200
  And spend_minor, income_minor and net_minor are "0"
  And top_category is absent

Scenario: A reversal disappears from every chart
  Given an entry spending "10000" in "2026-02"
  When I reverse that entry
  And I send a GET to "/api/analytics/months?from=2026-02-01&to=2026-02-28"
  Then the month "2026-02" carries spend_minor "0"
  When I send a GET to "/api/dashboard?from=2026-02-01&to=2026-02-28"
  Then spend_minor is "0"

Scenario: Months answer one row per month with a zero net
  When I send a GET to "/api/analytics/months?from=2026-01-01&to=2026-02-28"
  Then each month carries spend_minor, income_minor and net_minor as strings
  And net_minor is income_minor minus spend_minor

Scenario: Categories are ordered and zero rows are dropped
  Given two expense categories, one with "25000" and one with "0"
  When I send a GET to "/api/analytics/categories"
  Then the first category carries amount_minor "25000"
  And the zero category is absent

Scenario: A saved view runs with the same shape it was saved with
  When I send a POST to "/api/analytics/custom" with:
    """json
    {"name":"Spend per month","namespace":"months","chart":"bar"}
    """
  Then the response status is 201
  When I send a GET to "/api/analytics/custom/{{ref}}?from=2026-01-01&to=2026-02-28"
  Then the response body echoes query.chart "bar"
  And the response body carries the "months" array, omitted when the window has no rows

Scenario: A report window is validated
  When I send a GET to "/api/dashboard"
  Then the response status is 422
  And the error code is "invalid_request"
  When I send a GET to "/api/analytics/months?from=2026-13-01"
  Then the response status is 422
  And the error code is "invalid_request"

Scenario: Filters and comparison narrow every analytics block
  Given a manual expense of "10000" in "2026-01" and a manual expense of "15000" in "2026-02"
  And a shared expense of "5000" in "2026-02"
  When I send a GET to "/api/analytics/overview?from=2026-02-01&to=2026-02-28&source=manual&compare=previous"
  Then the response status is 200
  And the month series spends "15000" and previous spends "10000"
  And the stats count one entry and the source filter excludes the shared row
  When I send a GET to "/api/analytics/categories?from=2026-02-01&to=2026-02-28&source=manual&compare=previous"
  Then the current category spends "15000" and previous_categories spends "10000"

Scenario: Account report separates transfers and builds net worth
  Given an opening income and a transfer between two asset accounts
  When I send a GET to "/api/analytics/accounts?from=2026-01-01&to=2026-02-28"
  Then transfers carries one entry worth "20000"
  And net_worth carries one point per month with assets, liabilities and net worth as strings

Scenario: Habit report buckets weekdays, days, sources and outliers
  When I send a GET to "/api/analytics/habits?from=2026-01-01&to=2026-01-31"
  Then weekdays carries seven slots with Monday first and 31 day slots
  And sources carries spend, income and distinct entry counts
  And recurring splits the recurring source from every other source
  And largest lists the biggest expenses with average_expense_minor rounded half away from zero
```

## 6. What this page does not promise

- No fiscal-month offset: entries carry a date, not a time, so a month is always the calendar month on the entry. Which *day* a default window ends on, and what `to` includes, follows `APP_TIMEZONE`.
- No parent roll-up on `months`, no per-account split, no currency breakdown.
  `categories` has opt-in `rollup=parent`.
- No caching, no materialised rollups, no incremental refresh.
- `categories` saved views are always expense; `months` saved views always carry all
  four fields. The workspace does not show the saved-view shelf.
- No `DELETE` of a saved view.
- Filters are entry-level, not posting-level: a split entry selected by one leg counts
  whole. `bucket=month` ignores `compare`; the client asks totals separately when it needs
  prior category rows. Net worth ignores category, payee and source filters.
