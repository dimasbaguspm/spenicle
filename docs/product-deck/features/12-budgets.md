# F12 — Monthly budgets

**Status** shipped v1: monthly limits only, no rollover · **Client** category detail inline budget panel, Manage → Budgets overview, dashboard budget tile · **Routes** `GET/POST /api/budgets` · `GET/PATCH /api/budgets/{ref}`

## 1. The job the user has

"I set Rp1.500.000 for Food this month. How much is left?" A budget is a promise about one
expense category for a calendar month. Money never moves because of a budget; `spent` and
`left` are derived from postings on every read.

## 2. Client journeys

### 2.1 See this month's limits

| # | call | notes |
| --- | --- | --- |
| 1 | `GET /api/budgets?include_archived=true` | the category screen finds its category's budget by `account_ref`; the overview lists live budgets for the current month in the database timezone with `budgeted_minor`, `spent_minor`, `left_minor`, `pct`, `period_from`, `period_to` |
| 2 | `GET /api/dashboard?from=&to=` | the tightest budget of the month of `to` arrives as `budget_ref`, `budget_account_ref`, `budget_account_name`, `budget_left_minor`, `budget_pct`; its tile opens the category page |

### 2.2 Create, edit, archive

| # | call | notes |
| --- | --- | --- |
| 1 | category screen `/manage/categories/{ref}` | the inline Monthly budget panel shows the current month and sets, edits or archives the limit without leaving the category |
| 2 | `POST /api/budgets` | `{account_ref, amount_minor, starts_on?}`; a live expense category other than `Unsorted`; one live budget per category |
| 3 | `PATCH /api/budgets/{ref}` | `{amount_minor}` writes a new version starting this month and answers its new ref; `{archived:true}` keeps the row readable |
| 4 | `GET /api/budgets/{ref}?months=12` | current summary plus trailing monthly history; months before `starts_on` are omitted |

## 3. Backend, end to end

`Handler.Budget.*` → `Module.Budget.Service` → `Repository.Sqlite` (`budgets`, `CategoryTotals`,
`CategoryTotalsByMonth`, `accounts`, `settings`) with `0001_init.sql`…`0010_budgets.sql`.

- `spent_minor` is the month's base-currency sum of expense postings over live entries; a
  reversal, correction or re-categorisation on a past entry updates that past month on the
  next read. There is no stored counter and no worker job.
- Amount versions are rows keyed by `starts_on`, with one live row per category enforced by
  a partial unique index. A change from the current month onward never rewrites completed
  months.
- Both writes append typed `budget` rows to `audit_log` in the same transaction.
- `budgets:read` and `budgets:write` are token scopes; sessions reach them as root.

## 4. RRR

**Requirements**

1. `spent_minor` is always derived from postings; no stored counter.
2. A completed month keeps the budget amount that was in force when it happened.
3. One live budget per category; a duplicate is `409 duplicate`.
4. Archived budgets stay readable through GET by ref and keep their history.
5. Money on the wire is minor-unit strings; `account_ref` in, `ref` out; no `id`.
6. No new process, no new dependency: one migration, routes in `module/budget`.

**Risks**

| risk | why it hurts | mitigation |
| --- | --- | --- |
| budgeting `Unsorted` | the catch-all becomes a number nobody trusts | the API refuses `Unsorted` and the UI does not offer it |
| past corrections move a past month | a closed-looking month can change | expected by design: the page and history say derived from entries; no month close is promised |
| over-budget rounding | `pct` can read 100 on a tiny overspend | over-budget is carried by negative `left_minor` and the danger colour, not by `pct` alone |
| no rollover | unused amount resets every month | v1 promises monthly limits only; rollover stays an open future plan |

**Rollout**

1. Migration `0010_budgets.sql` and root routes.
2. Inline category budget panel on `/manage/categories/{ref}`, `/manage/budgets` overview list/create/edit/detail screens, and the dashboard tile opening the category.
3. Weekly periods and rollover remain unshipped plans, not fields with dead behaviour.

## 5. Acceptance criteria

```gherkin
Scenario: Spend is derived from postings for the month
  Given a Food budget of Rp1.500.000 for February 2026
  And a February entry of Rp1.200.000 in Food
  When I send a GET to "/api/budgets?month=2026-02"
  Then the response status is 200
  And the response carries spent 1200000, left 300000 and pct 80

Scenario: Changing the amount writes a new version
  Given a Food budget started in January 2026 at Rp1.500.000
  When I change its amount to Rp2.000.000 in February 2026
  Then February uses 2000000 and January history keeps 1500000

Scenario: A reversal removes the spend from the budget
  Given a February Food expense of Rp1.200.000
  When I reverse that entry
  Then the February budget spends 0
```

## 6. What this page does not promise

- Weekly or yearly periods, rollover, multiple budgets per category or per-currency budgets.
- A stored snapshot or month close; archived budgets never delete their rows.
- Budget notifications, budget export/restore, or safe-to-spend/forecast arithmetic.
- Restoring an archived budget version; create a new budget for the category instead.
