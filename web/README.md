# web/ — the SPA

The browser client for Spenicle: React 19, TypeScript, Vite, TanStack Router and TanStack
Query, forms on react-hook-form with Effect Schema rules, headless Ark UI, styled with
Tailwind v4 and typed from the API's own `openapi.json`.

```bash
make dev-web     # :5173, proxying /api to a local `make dev` on :8080
make web         # install (frozen lockfile) and build into web/dist
make web-check   # typecheck + lint + format check + the test harness — the gate
make web-types   # regenerate src/shared/api/generated.ts from ../openapi.json
```

Runtime dependencies beyond React, each earning its place: **Ark UI** (behaviour — focus
trap, listbox, calendar, dismissable layers), **TanStack Router/Query** (typed routes, cache),
**react-hook-form** + **Effect Schema** (field state, one parse that is both validation and
type), **radash** (the debounce in `DebounceForm`, plus the odd `group`/`pick`), **lucide-react**
(the only icon source), **openapi-fetch** + **tailwind-merge**/`clsx`, **dayjs** (the one date
parser behind `lib/date.ts`), **animejs** (micro-motion, the intake FAB and notification
preview), and **three** (the lazy-loaded background atmosphere canvas, with one scene shader compiled
at a time; it is not in the initial bundle). Nothing else gets added without a reason stronger than convenience.

## Toolchain

| tool                                    | why this one                                                                                                                                                                                                                    |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **pnpm**, pinned by `packageManager`    | one store, a lockfile the CI can freeze, and `onlyBuiltDependencies` so a postinstall cannot run unasked                                                                                                                        |
| **oxlint** (`--deny-warnings`)          | Rust-fast, so it can run on every save; the config enables correctness/suspicious/perf as **errors** and then a curated rule list instead of "everything pedantic" — 562 rules on day one is noise, 60 blocking rules is a gate |
| **oxfmt**                               | same engine family as oxlint, one config (`.oxfmtrc.json`), `fmt:check` in the gate                                                                                                                                             |
| **tsgo** (`@typescript/native-preview`) | TypeScript's native compiler: the same `tsc` semantics, ~10x faster on this tree. It already rejected a `baseUrl` that `tsc` still tolerates, so the config is future-proof                                                     |
| **mise**                                | `node` + `pnpm` are pinned in `mise.toml` next to `go`, so a clone is one `mise install`                                                                                                                                        |

## Brand assets

`web/public/favicon.svg` is the canonical transparent Spenicle mark: a `1024×1024`
canvas carrying the primary-coloured open hexagon, the accent and text-coloured
interlocked ribbons (the same rounded ribbon path, rotated `180 512 512`), and the
centred accent dot. The root fallback and README load that file; `site/` loads the same
public file.

Each palette also owns a complete icon set under `web/public/palettes/<id>/`:
`favicon.svg` (transparent browser-tab mark), `badge-96.png` (transparent status-bar
badge), and the installed-app icons — `icon-192.png`, `icon-512.png`,
`icon-maskable-512.png` (mark inside the 80% safe zone), `apple-touch-icon.png` — as
opaque RGB PNGs filled edge to edge with that palette's `--ref-surface-sunken`, matching
the manifest `background_color` and `theme_color`. Each folder's
`manifest.webmanifest` carries the same shared `id` and `scope` (`/`), so switching
palettes keeps one installed app identity. The root `web/public/manifest.webmanifest`
and root icon set are the Spenicle fallback; VitePWA's generated manifest is disabled so
the root manifest is served statically as `application/manifest+json` with `no-cache` and
precached like the palette manifests. The
paths use the palette's `--ref-primary`, `--ref-accent` and `--ref-text` values. Inside
the app, `app/layouts/brand` renders the same paths with the current palette tokens
`stroke-primary`, `stroke-accent`, `stroke-text` and `fill-accent`; `PaletteProvider`
swaps the favicon, Apple touch icon and manifest links, and the pre-paint script in
`index.html` sets the same links before React mounts. Installed home-screen icons follow
the platform: Android/Chrome can refresh a WebAPK from the manifest on a later update
check; iOS reads `apple-touch-icon` when the app is added, so the appearance screen shows
an installed-only note to remove and re-add it after a palette change. Keep no background
tile in the favicon, equal stroke widths across the three ribbons, the two inner ribbons
rotationally identical, and the dot at `512,512`.

## Feature slices — one shape per feature

`web/src` is split by feature, and composition runs one way: **`shared` → `features` → `app`**.
A feature folder owns its endpoint calls, queries, pure model, components, route pages and copy:
`api.ts`, `queries.ts`, `model/`, `components/`, `pages/`, `copy.ts`, with `index.ts` as its only
public surface. A feature may import another feature only through `@/features/<name>`; the router
is the one place that lazy-loads `pages/*`, and no file in a feature reaches into another feature's
private folders. `oxlint` carries the boundary as `no-restricted-imports` + `import/no-cycle`.

| folder                  | what it is                                                                                             | examples                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| `shared/ui/primitives/` | the lowest UI layer: Ark headless wiring + our palette, one component per folder                       | `Button`, `TextInput`, `Dialog`, `Text`, `Anchor`, `Form`                                |
| `shared/lib/`           | pure helpers and shared domain vocabulary                                                              | `money.ts`, `account.ts`, `ref.ts`, `deeplink.ts`, `guard.ts`                            |
| `shared/api/`           | the one origin client, `ApiError`, `unwrap`, fixed contract types, QueryClient, optimistic row patches | `client.ts`, `types.ts`, `unwrap.ts`, `query.ts`                                         |
| `shared/hooks/`         | cross-feature React helpers                                                                            | `useApiError`, `useMoney`, `useMeta`, `useFilterQuery`                                   |
| `shared/i18n/`          | the `en` and `id` catalogs, typed by `en`                                                              | `locales/en.ts`, `locales/id.ts`                                                         |
| `features/<name>/`      | one business feature, API through screen                                                               | `ledger`, `captures`, `accounts`, `intake`, `access`, `settings`                         |
| `app/router/`           | route groups, lazy pages, search validators and the landing guard                                      | `entry-routes.tsx`, `routes/search.ts`                                                   |
| `app/layouts/`          | chrome and shells only                                                                                 | `AppShell`, `Gate`, `PrivateShell`, `PublicShell`                                        |
| `app/providers/`        | contexts the shell mounts before a page                                                                | `AppProvider`, `AuthProvider`, `LocaleProvider`, `PaletteProvider`, `AtmosphereProvider` |

No hand-written `.ts`/`.tsx` file exceeds 300 lines (generated OpenAPI, the locale catalogs and
tests are excluded); `pnpm run size` is part of `make web-check`. Split a model hook or section
component instead of adding another concern to a screen.

### Primitives

`shared/ui/primitives/index.ts` re-exports the reusable controls. Ark owns behaviour (field
association, listbox/typeahead, focus trap, calendar, dismissable layers); we own props, markup and
every token. `Text` is the one deliberate exception to the Ark rule: its `as` tag owns semantics
and its `tone` owns the type scale. `control/index.ts` is the shared cva every input wears, so a
new widget reuses the same height, border, focus ring and radius. Every icon is from
`lucide-react`: `size-4` (`size-3` in dense rows), `strokeWidth={1.75}`, `aria-hidden="true"`, colour
inherited from the parent's `text-*` token.

### Forms

`shared/ui/primitives/form/` is the form layer: `Form` owns the `FormProvider`, resolver, submit
binding and `ActionBar` (`ActionBar` is a plain static row at the end of the form on every screen:
no sticky positioning, fill, blur or hairline); `DebounceForm` saves on a quiet window; `QueryForm` binds URL filters; and
the `*Field` bindings (`TextField`, `SelectField`, `DateField`, `MoneyField`, …) read the enclosing
form via `useFormProvider()`. A screen declares the value shape once (usually with an Effect Schema
resolver) and composes fields without wiring `Controller`s. Effect validates values at the form
boundary; TanStack owns requests, cache and invalidation.

## The two gates — sign in and claim

`/` and `/setup` are the only screens a visitor without a credential can open. The sign-in
title greets by the instance timezone (`Good morning, Kath` from the locally remembered display
name, or `Good morning` on a fresh browser — never a public bootstrap field). When a Google
OAuth client is configured and the owner has linked one, the same plate shows **Continue with
Google** above an `or use your password` divider; Google failures return to `/` with a localized
inline error and the password form always remains. Sign-in stays `app/layouts/gate`: the statement on the left (what this screen is), the plate that answers it on
the right; below `lg` the statement shrinks to a heading and the plate is the page. The public shell
is as wide as the outer column allows; the wordmark lives in its footer and is not repeated inside
the gate. The public shell, gate, claim wizard and first-run tour all use the same `layoutWidth`
contract as the signed-in shell (`mx-auto w-full max-w-7xl px-4 sm:px-8`), so content stretches to
the outer layout instead of nesting `max-w-5xl`/`max-w-2xl` frames. The claim wizard keeps the
focused public-shell frame: brand and kicker with a horizontal four-step progress bar on top, the
title and one sentence, then the step panel filling the column and an action bar; prose alone
stays `max-w-prose`. On a desk the step fields use a two-column grid where it helps; the
starting-point accounts keep a four-column card on a desk and stack cleanly on a phone, and the
kind selector carries short labels (`Money you own` / `Money you owe`).

## The dashboard — one call, four readings

`/dashboard` reads `GET /api/dashboard` once. The plate at the top is this month: net as the big
figure, spent and received as two labelled tiles with their share of the month, and the six-month
cash flow as bars to the right of the divider. Under it, two cards that are links rather than
statistics — captures waiting for review, and the biggest category of the window (which opens that
category). The latest-entries ticker closes the page with the last six entries.

The month plate also draws its out-against-in as one band (`shared/ui/primitives/ratio-band`):
two lengths read faster than two numbers, and the tile labels carry the percentages on a phone so
the old duplicate legend is gone. On a phone the chart folds behind a **Show six-month chart**
control with a visible In/Out legend; the summary, waiting captures and latest entries come first
so the screen reads in the order a person opens it. An empty instance is the one plate a new user
judges the product by, so it wears a drawn mark and one way onward
(`shared/ui/primitives/empty`, five brass line glyphs) rather than a grey sentence.

## Dashboard privacy

The eye toggle lives only on the Dashboard, immediately to the right of the **Total Balance**
amount — not in the shell header, Manage or other screens. Its device-local state
(`spenicle.balances-hidden`) masks money only on the Dashboard: the Assets total, the month
net/spent/received, the biggest-category amount and the latest-entry amounts. Other screens are
never masked — accounts and categories lists, account/category detail, the account register, the
audit figures and the reconcile dialog always show real values. Masked figures become `••••••`
(never present in the DOM or accessible name while hidden; the screen reader gets
`Balance hidden`). The toggle uses `BalanceVisibilityProvider`/`useBalanceVisibility` and
`BalanceValue`; no backend setting is involved.

## Filters live in the URL

One abstraction, four parts, and every list shares it:

- `shared/lib/filter.ts` is the contract: `FilterSpec<State, Query>` says how to `parse` a URL, how to
  `toQuery` a spec for the API, and how to count the `active` fields.
- `features/ledger/model/filters.ts` is the one implementation for entries (`entryFilterSpec`), so
  `/ledger` and `/accounts/$ref` cannot drift.
- `shared/hooks/use-filter-query.ts` joins it to the route: give it `search`, an `onChange` that writes
  the URL, the spec, a `limit` and the fields the route **pins** (an account page pins its
  account), and it returns `{ value, query, active, apply, clear }`.
- The screen never spells a query param: it hands `query` to the hook that fetches, and `apply`
  to the controls.

The toolbar keeps search, quick date presets and active chips full-width; its search applies after
a 300 ms pause, while the shared **Filters** `QueryDrawer` keeps a draft and stamps it with Apply.
On a desk it is a right slide-over; below `lg` it is a bottom sheet; both come from the same URL
state, so Back closes it and a copied link reopens the drawer. The permanent 20% rail is gone, so
the entries list gets the full width. Because the state is the URL, a narrowed view is a link:

| URL                                     | means                                                   |
| --------------------------------------- | ------------------------------------------------------- |
| `/ledger?from=2026-11-01&to=2026-11-30` | one month of entries                                    |
| `/ledger?account=<ref>&q=coffee`        | one account, notes or payee matching coffee             |
| `/ledger?account=a,b&category=c`        | anything touching a, b or c — the API widens a list     |
| `/accounts/<ref>?from=…`                | one account's movements, with a running balance per row |

The route validates the search (`validateSearch: entrySearch`), so an unknown or empty param is
dropped rather than sent, and `/manage/accounts/$ref` pins `account_ref` to the account in the path.

### Drawers are routes

`shared/lib/drawer-router.ts` owns the contract: `drawer` names a registered drawer
(`entry-filters` or `analytics-filters`) and `drawerId` names its screen or pinned entity (`ledger`,
`analytics`, `account-<ref>`, `category-<ref>`, `payee-<ref>`); there is no payload. Each route's
validator composes `withDrawerSearch`, so drawer params travel beside the filter fields instead of
being stripped. `app/providers/drawer-router.tsx` exposes `useDrawerRouter` (open/close),
`useDrawerSlot` (the mounted screen registers its drawer content) and `DrawerRouterHost` (renders
the registered drawer). Opening pushes one history entry so Back closes it; applying a filter
replaces it without a duplicate, and malformed drawer params are stripped with a replace.

`QueryDrawer` (`shared/ui/primitives/form/query-drawer.tsx`) builds the filter form on `Drawer`:
a pinned header with title and Close, a scrolling single-column body and a pinned Clear/Apply
footer. `Drawer` supports `left | bottom | right`; on `lg+` a filter drawer is a right slide-over,
below `lg` a bottom sheet. Its entrance/exit animation is `data-state`-driven (transform and
opacity only, palette motion tokens, removed under `prefers-reduced-motion`); `ids={{ content }}`
keeps Ark's focus trap, Escape, backdrop dismissal and focus return working, with the first field
focused on a desk and Close kept as the phone's initial control. `SheetLayer` keeps pickers inside
a bottom sheet as anchored lists rather than stacking a second sheet.

`reversed` is the one param with a default that is not "absent": the entries list asks for live entries
(`reversed=false`) unless the URL says otherwise, so the list reads as the ledger rather than as the
ledger plus every pair a correction already replaced. `reversed=true` shows only those pairs and
`reversed=all` shows both — three answers, one control, and the chip names whichever is on.

## The entries list — two views, read a month at a time

The navigation label is **Entries** (Indonesian **Entri**); `/ledger` keeps its route. A compact
segmented switch beside the row count picks the device-local layout (`spenicle.ledger-view`), so
changing a view never touches the URL filter and every view reads the same `EntryRow` data:

- **List** (`EntryRegister`, default) — comfortable rows, expandable split lines, account path,
  category chip and status badges; month groups carry a sticky count and **Net**.
- **Compact** (`EntryCompactList`) — dense one-line rows with the same month chapters, filters,
  paging and split expansion; best for scanning a long ledger.

Both keep the filters, active chips, loading/empty states and **Load more** identical; a stored
`cards` value from the removed Card view falls back to List. The account/category/payee registers
stay their fixed table because they also need running balances and reconcile ticks. Every entry
row wears the shared entity glyph (styled category, then styled payee, then styled payment account
— falling back to the first category/payee/account default) instead of the generic money-kind
icon. `monthGroups` in `features/ledger/model/month-groups.ts` still draws the month chapters: the
month, its row count and its explicitly labelled **Net**.

## ⌘K

`providers/command-palette.tsx` builds one jump list from what the instance already holds: twelve
screens and quick actions (including New entry, New account, Manage and Appearance), every
account/category, every payee and the newest six entries; payees and recent entries are fetched
only when the palette opens. `shared/ui/primitives/command-palette` is the list itself and knows
none of them — every row is a key the provider resolves, so the palette opens a screen, an account,
a payee or an entry without importing a route. `⌘K` and `Ctrl+K` both open it (the desktop trigger
shows the platform-correct shortcut), and the shell provides a visible Search button in the
desktop header and in the slim phone top row; the plus menu carries only the three intakes.

The palette is top-anchored and follows the active palette tokens plus its ornament hairline. A
single search field filters and ranks over label, hint and group (case- and accent-folded,
multi-word tokens), renders grouped sections with icons and highlighted matches, and shows a clear
button when non-empty. Keyboard support covers arrows, Home/End, PageUp/PageDown, Enter, Escape and
a listbox/combobox ARIA contract; the footer names the keys, and rows scroll past the old eight-row
cap. It uses small-screen `dvh` sizing and inherits the base sheet's reduced-motion rules.

A window is one field, not two: `DateRangePickerField` puts the two native date inputs under a
single `When` label, joined by the word between them, and writes the `from` and `to` names the query
already carries. `EntryFilterBar` is the shared full-width toolbar on `/ledger` and account/category
detail pages: search, quick date presets, active chips and the filter drawer, which reuses
`FilterFields` grouped as When / Where / State / Advanced.

An account and a category are both accounts on the wire, so the filter keeps them apart and the
query joins them: `account_ref=a,b,c` means "touching any of these", never "all of them", because
that is the only semantics `GET /api/entries` has. Both fields are multi-selects
(`MultiSelectField`: the listbox adds, a chip takes away), and the chip strip says one name or a
count, so a filter never reads as a hash.

Every screen's top is one component, `shared/ui/primitives/page-header`: the trail (always opening
with **Home**, which is the dashboard), the title, one sentence and one action. The title and its
sentence are shown on a phone too, one size down (`1.5rem` and `0.8125rem`), because a crumb says
where you are and not what you are looking at. The title never repeats the last crumb — `PAYEES / Who you pay`, not
`PAYEES / Payees` — and a detail page drops its own name from the trail so the name is said once, in
the title. The crumb for the current page carries no link, while every ancestor — including a
detail page's final list crumb — links back. The sentence under it says what the screen is for (`Every entry, newest first. Search or
filter to narrow it down.`), is desktop-only like the title, and is a sentence, not a hint. Page actions are
the transparent `quiet` button, never a filled one.

The same filter layer sits under `/manage/accounts/$ref`, `/manage/categories/$ref` and
`/manage/payees/$ref`, so the
question "what did I spend last month" is answerable on any of them: the route pins the ref it is
about (`account` or `payee`), the rest is the shared filter toolbar, sheet and chips. One presentational
component draws them (`features/ledger/components/entry-movements.tsx`) and one hook feeds it
(`hooks/use-entry-movements.ts`) — a module may not reach for a hook, which is why the read lives
outside the module. `BreakpointTablet` and `BreakpointDesktop` are the two named halves of `lg`;
the filter drawer itself lets `QueryDrawer` pick right slide-over or bottom sheet from `useDesktop`.

## Four pages per thing you keep

Every entity in `/manage` — account, category, payee, recurring rule, rule — has the same four
routes: `/manage/<thing>` lists and searches, `/new` creates, `/<ref>` shows one, `/<ref>/edit`
changes it. The list is a list: its action buttons live on the detail page, so a stray click cannot
pause a schedule or archive a rule. Captures, imports and exports follow the same shape with the
route the API actually has — a capture's `/new` signs posts to `/ledger/new?mode=photo` (the file
picker is already there) and its `/<ref>/edit` is the review, because approving is the only edit a
capture has; an export's `/<ref>` is the job plus its event log.

Saving a thing lands on its detail page, cancelling goes back to the list, and adding a second thing
is one click from the list's action. A list that cannot search on the server filters what it
fetched — the captures page matches the text the intake sent, the imports page the file name, the
exports page the format and status — and says so when nothing matches.

## Accounts and categories — one table, two screens

A category is an account of kind `expense` or `income`; there is no separate table and no
separate endpoint. The screens are still split, because they answer different questions:
`/accounts` is the balance sheet (asset, liability, equity) and `/categories` names what the
money was for. The dashboard opens with **Assets, all time**: the sum of every asset account's base
balance, whatever window the month beside it shows, because what a household holds is a fact about
today and not about the six months the chart covers. The two screens read their figures differently on purpose: a money account keeps
the ledger's sign, because a card really is money owed, while a category shows the magnitude that
moved — a category is a purpose, not a balance, so neither side wears a minus and both an expense
and an income total read as a positive amount. `shared/lib/account.ts` holds the split (`moneyGroups`, `categoryGroups`,
`accountScope`), `AccountBalances` takes the scope and draws whichever groups it names, and each
screen keeps its own create, detail and edit route so a category URL never reads `/accounts/`.
`/accounts/$ref` carries the entries list's filters; `/categories/$ref` is lighter, since a category
has one useful question: what got filed here. On any detail page the dimension the page _is_ —
the account, the category, the payee — is not offered as a filter: the toolbar hides that control and
the chip row does not show it, because the page already answers it and a pinned ref is not something
to dismiss. `entryFilterSpec` still carries the pin, so the query is the same one the entries list
speaks.

Payees are the third list: `/payees`, `/payees/new`, `/payees/$ref`, `/payees/$ref/edit`. A payee
is a name plus two optional defaults (`default_account_ref`, `default_category_ref`); the form
sends a ref only when one was picked, which is also how a patch leaves the other default alone.
`features/payees/model/row.ts` resolves both refs to words once per page instead of once per row.

The three lists share the entries row: an uppercase column strip, the same grid, the same hover,
and a chevron that says the row opens, so a page of accounts, categories or payees reads like a
page of entries. Each opens with a compact `ListSummary` — assets, liabilities and net worth;
spent, received and net; or active, no-default and archived payee counts — and a `ListToolbar`
holding a debounced search plus **All / Active / Archived**. Both controls write the URL
(`?q=&status=active|archived`), validated by `listSearch` and mapped to the API's `?query=` and
`?archived=true|false` by `listApiQuery`, so a filtered list can be linked and malformed values
are dropped rather than sent. Group headers carry their count, archived rows wear an archived badge,
sub-accounts indent under their parent, payee rows show their default account and category as
desktop columns and phone chips, and an empty filtered list offers **Clear filters**. The accounts
and categories screens close with a link to the other half of the ledger. Every list pages the
same way — a cursor at a time, `Load more` under the last row, still there while the API hands
one out. The cursor rides in the envelope's `meta` (`meta.next_cursor`), which is the one field a
full page omits; `Paged<…>` in `api/types.ts` is where that shape is spelled once. Search sits
above the rows and scrolls with them: it is the list's own control, not a second bar under the
chrome, so only the captures queue keeps a pinned filter. `/manage` is the calm six-panel index:
Money setup (Accounts, Categories, Payees, Exchange rates), Routine (Recurring plans, Category
rules), Inbox & files (Review queue, Receipt reading, Mailbox, Statement imports, Exports), Access
& security (Devices & access, Password), This device (Appearance, Language, Notifications) and
Instance & help (Activity, Spenicle tour). A compact strip above the panels shows the base currency
and timezone; a sign-out panel closes the page. Each panel heading is a plain title — no group icon
or subtitle — while every row is icon-led with a unique icon, a short caption and a live count
where there is one; desktop shows two columns and mobile stacks a single column. The desk header
carries one tab for Manage.

The entry detail leads with a plain-language summary: payee/note, amount, status badges, recorded
source and readable links for reversal/replacement. Every inline pointer to another entity (payee,
account, category, rule or related entry) is an underlined `Anchor` that is clickable at first
sight.
**Money movement** groups the affected accounts and the categories they explain, with signed
figures and human FX sentences ("Converted at … · ECB rate for …") instead of raw `fx_source`
codes. **History** keeps the humanized journal timeline; **Technical details** folds short refs —
the first 8 characters of a dashless UUID as a clickable `RefAnchor` whose title carries the whole
value — beside posting legs, minor amounts and `fx_rate`/`fx_source` columns one click away so
transparency survives without making a user decode accounting vocabulary first. The rule is global:
every displayed dashless UUID is shortened with `shortRef` and linked through `RefAnchor` (or the
nearest entity page), and every entity pointer uses `Anchor`/`RefAnchor` rather than plain text.

A payee, an account and a category each carry an **Analytics** action that opens its own tabbed
page (`/manage/payees/$ref/analytics`, and the same for accounts and categories). The
breadcrumb reads `Manage / Payees / Analytics`, the title is the entity's own name and the subtitle
says what that kind of entity's money means; the header carries only one subtle **Back to the
entity** CTA. Beneath it, `EntityToolbar` mirrors the general analytics toolbar minus its filters:
range pills (`12M`, `24M`, `36M`, `60M`, URL values in the existing route search) on the left and
one `Compare` toggle on the right, with the same `Button` styling and spacing as `/analytics`.
Compare is URL-backed on entity pages too (`compare=previous`): the button reads
`Comparing previous` when active, a shared `ComparisonStrip` names the current and previous date
windows, and Habits disables the control because that report has no prior-period read.
`EntityTabs` renders a scrollable tab strip with a one-sentence hint under the active view so a
reader knows what each variation answers: a payee offers Overview, Cash flow, Spending, Income and
Habits; an account offers those plus Payees and Balance & flows; a category offers Overview, Cash
flow, Spending or Income by its kind, Payees and Habits. Every tab reuses the same million-shape report family as the whole-ledger
workspace — `OverviewReport`, `CashFlowReport`, `CategoryReport`, `MerchantsReport`,
`AccountsReport`, `HabitsReport` — with the query fixed to the entity's filter (`account_ref`,
`category_ref` or `payee_ref`), so charts, stacked all-category months, weekday bars, heatmap,
balance trends, movers and largest-entry lists all narrow to this row. The old
`GET /api/analytics/focus` route stays documented and backward compatible; the tabbed pages read the
shared filtered report endpoints.

`/manage/rates` is a **read-only exchange-rate explorer**: the stored ECB sheet read in the
instance's base currency (`quote per EUR ÷ base per EUR`, twelve decimals, half away from zero), not
the published EUR table. The URL carries `day`, `q`, `sort`, `view` and `pinned`; the toolbar has
search over code/name/symbol, a Pinned toggle and a Filter button opening the shared `QueryDrawer`
(`?drawer=rates-filters&drawerId=rates`, right slide-over on a desk and bottom sheet on a phone)
with the date picker, stored sheet-day buttons and sort (A–Z / rate low–high / high–low) and value
view (`1 base unit buys` vs `1 foreign unit buys`, computed exactly with BigInt decimals). Active
chips dismiss each narrowing; stars persist in `spenicle.rate-favorites`; rows are a card stack on
phones and a compact table with localized currency names from sm up. A **Quick converter** card
uses `GET /api/rates?base&quote&on` and exact integer `convertMinor`, with swap and effective day,
so the page answers "how much is that in …" without writing anything. The API has no public write
route: rates remain scraped ECB facts, not editable rows. The same sheet codes gate the claim
screen (`GET /api/bootstrap` `currencies`, `422 unsupported_currency`), and the one-pair route
crosses through EUR as before.

**Reconcile** is the audit loop, and it lives where a statement is read: the account page's own
register. Every row that stands on its own carries a tickbox (`ReconcileBox`, a pressed button inside
the row's link, so a click never opens the entry) and the box **selects**: tick the rows a statement
covers, then the batch bar offers _Reconcile_ or _Unreconcile_ once for the selection, and the dialog
names the account balance the batch leaves untouched. A row of a reversal pair carries no box at all,
and select-all skips it, because the API refuses to tick one.
account balance the batch leaves untouched. The answer is `POST /api/entries/reconcile` with
`{refs, reconciled}`, one transaction that writes `reconciled_at` plus one journal row
(`reconcile` / `unreconcile`) per row whose state actually moved; a row already in that state is
accepted and changes nothing, so a batch can be replayed. The tick is a state on the row, not a
posting, so it never disturbs a balance. A reversal pair is counted on neither side of the reconciled figures (`reversed_at IS NULL AND
reversal_of_ref IS NULL`): the pair nets to zero in the book balance, so counting one row of it
would invent a difference that no statement has, and ticking one is `409 invalid_state` (the dialog
never promises it, because the row offers no box). The account page leads with its balance plus two
labelled reconciliation figures: **Matched** and **Still to check** (or **Over-matched** when the
matched entries run past the balance in the direction opposite the balance; a liability with nothing
matched is still to check, not over-matched). The matched figure keeps its sign, the gap is shown
as a magnitude, and both are masked together with the balance by the eye toggle. The register's
balance column toggles between the book running total and the reconciled one, so an auditor can see
where a gap opened without any number moving when a row is ticked; the accounts list keeps its
group totals and per-account balances.
The batch bar floats at the bottom of the viewport (a pill, `z-30`, clear of the phone's bottom bar),
so ticking a row never pushes the list down, and it offers the two verbs and nothing else: a wrong
tick is undone by the same box. The tickbox is the whole cell on every screen, and the column strip
carries one more that ticks every loaded row at once, kept below `sm` too so a phone needs no header
row; the dialog it opens states the before and after of the reconciled balance beside the unchanged
book balance.

Every list marks it (`ReconciledMark`) and narrows on it
(_Any entry_, _Reconciled only_, _Hide reconciled_), and `/manage/activity` filters the same two
verbs. The entry page keeps the fact and offers no action.

A row opens with the entity glyph (`EntryGlyph` + `entryGlyph`): the first category with a saved
appearance wins, then a styled payee, then a styled payment account; with nothing styled the first
category/payee/payment account fills its default tile. Transfers read as their source money
account. The same tile appears in List, Compact, expanded split lines, entry detail postings, the
category/account/payee detail movement lists, dashboard Recent entries and command palette results,
so a saved category/payee/account icon/color shows up wherever that entry is read. The entry's day
and the day it was reconciled are one format (`DD MMM YY`), because two dates on one page that
disagree about how a date looks are two dates a reader has to check twice. The Filters panel's **Reference** field is exact and last: it takes one full 32-character ref or a
comma-separated list and sends the `refs` filter, which is how a statement line or a report gets
found again.

An entry row carries a small mark for where it came from — typed, shared, from a mail, from a
statement, from a schedule, or written by a correction (`EntrySource`) — so the register says at a
glance which entries the intake produced and which a person wrote.

Every row also has a history: `<EntityHistory kind ref />` (an `account`, a `payee`, a
`ledger_entry`) renders `GET /api/audit?entity_kind=…&entity_ref=…` as a timeline. An entry merges
that with one page of `ledger_entry` rows, because the journal keys a reversal to the mirror it
wrote and only names the parent inside `to.reversal_of_ref`; the matching line links through to the
other entry.

## Writing an entry — direction is the category

`/ledger/new` is one question with three answers: **Type it**, **Snap it**, **Say it**.
Typing posts an entry now; a photo, a PDF or a dictated line becomes a capture in the intake queue,
reviewed before it can post. The answer lives in the URL (`?mode=manual|photo|voice`, and
`?mode=choose` when nothing is chosen yet), so a phone's camera shortcut is still one link. With
`&capture=<ref>` it opens straight on the manual composer as the capture's review step (described
under the capture screens below). A desk opens the form and keeps the three intakes in a rail
beside it; a phone has no room for both, so it asks first, with cards big enough for a thumb, and
the chosen intake replaces the question. **Snap it** and **Say it** (and the hand-off progress
stage) are a fixed plate filling the viewport edge to edge above the thumb bar on every screen,
hiding the page heading, gutters and desk rail. On `/ledger/new` the phone thumb bar rises to
`z-60` above the stage's `z-50`, its open-menu backdrop `z-55`, so the intake FAB and its three
tiles always sit on top of the intake screen.

The dictated line is `readOnly`: the recogniser writes it and the keyboard does not, so what is
queued is what was said. A photo needs no note — the picture is the note — and the three cards are
three verbs with no sentence under them. The photo panel asks `settings.extraction_enabled` before it
promises anything: with no rail configured it says the picture is kept and the entry is typed, rather
than offering a reader that will never answer. **Photo is the phone as a scanner.** `getUserMedia` with `facingMode: 'environment'` paints a
full-height preview behind a hairline frame; the shutter draws the frame onto a canvas and hands
back a JPEG, and the shot then offers "take another" or "queue capture". The stream opens only when
asked for and stops on close, on capture and on unmount — a camera left running is a lens light and
a battery drain nobody asked for. No camera, or a denied one, leaves the Ark dropzone: photos and
PDFs, tagged `image` or `statement`, the kind deciding the `source` the approved entry is filed
under.

**Voice is the browser's own recogniser**, not a recorder: `shared/lib/dictation.ts` starts
`SpeechRecognition` (or `webkitSpeechRecognition`), interim words land in the box as they are
spoken, a final word settles them, and the record button wears a five-bar meter while the
microphone is open. The audio is never kept — what the queue receives is the sentence, editable —
and a browser without a recogniser (Firefox) gets no button and keeps typing. That is also why
there is no third-party recorder here: every one of them records audio this API cannot store, and
the extraction rails have no transcription to send it to (no chat rail is wired, which is why
`ai_assistance` is always false). The capture it queues is `kind: manual`, and the entry an
approval posts reads `source: manual`.

The manual form opens with **What happened?** — **Expense**, **Income** and **Transfer** radio
cards with a one-line hint for the selected type. Expense and income read **What was it**,
**Paid to** / **Received from**, any category suggestion, **Category**, **Amount**, **Paid from** /
**Received in**, **Day**. A split adds category lines to the same form rather than opening a second
one: one line stays a single row, several lines become cards with a 44px remove control and an
add-line action, and the entry's amount is the sum of its lines. **Transfer** asks **From
account**, **To account**, **Amount**, **What was it**, **Day** and posts two money legs
(`-amount` / `+amount`). The first type groups the categories: an expense only offers expense
categories, an income only income categories, and the two ref labels flip with them. Account
selectors spell the kind (`Cash (asset)`, `Visa (liability)`), because "paid from Savings" does
not say whether that account is money you had or money you owe. A phone stacks the fields in
that reading order and keeps the action row after the last field.

What is typed is kept in `sessionStorage` under `spenicle.entry-draft`, so a reload, a back gesture
or a crash restores the half-typed entry; posting or cancelling throws it away.

While no category is chosen, typing the note or picking a payee asks the rule engine the same
question the rules screen does: `GET /api/categorization/suggest` answers a category, a tier and
the sentence that inspired it. The suggestion is a proposal card above the category control: the
category's own tile and name, a localized reason (`This payee's default` or `Matches a category
rule` rather than the vendor's raw English), a **Use …** button and a 44px dismiss control. The
category changes only when **Use** is clicked — a suggestion that overwrites the field is
indistinguishable from a mistake — and taking or dismissing it clears it for those inputs. Posting
is still the button.

Nothing is deleted. `/ledger/$ref` offers Reverse, which asks for an optional reason and sends
`PATCH /api/entries/{ref}` with `reverse: true`: the postings are mirrored, both rows stay in the
journal, `reversed_at` marks the original, and the screen replaces the button with a `reversed`
chip once the API confirms. Under the entry is its **timeline**, read straight from `GET /api/audit`
with `entity_kind=entry`: created, edited, reversed, each line saying who and when — and the facts
list carries the correction chain itself, `Replaces` and `Replaced by`, read from `reversal_of_ref`
and `reversed_by_ref`.

Every screen that carries a `tour` shows a question mark beside its title: three lines on what the
screen is for, in a popover that opens on click and never on its own, because a card that appears
before the page settles is an interruption rather than an explanation. The copy lives once in
`shared/lib/tour.ts`; the trigger and the popover live in `PageHeader`. Detail headers share
`DetailHeading`: on a desk the figure, its one-line caption and the actions align to the same
right edge; on a phone the heading splits — tile and title, a divider, then a full-width summary
block where the figure sits opposite its action (the account's **BALANCE · kind** eyebrow and eye
toggle, or the category's **EXPENSE/INCOME** eyebrow) before the actions. Actions go through
`PageActions`: two verbs inline at every width and the rest behind an ellipsis, all in one quiet
variant. Account, category and payee detail are the three that carry it today — Analytics and Edit
inline, an ellipsis holding Archive/Restore.

`/welcome` is the four-stop tour a fresh instance lands on after the claim wizard, replayed from
the **Spenicle tour** row in Manage. It runs in the focused public shell (no nav or thumb bar),
keeps the step in the URL (`?step=capture|world|start`, default Basics) and shows progress, Skip,
Back and one primary action. Stop 1 teaches the four words — account, category, payee, entry — with
one ledger sentence and an interactive Expense / Income / Transfer switch. Stop 2 teaches capture
as separate from the ledger: Type it / Snap it / Say it flow through review into one approved
entry, with Mailbox receipts and Statement imports named beside them. Stop 3 is the feature map in
four job groups (Add & capture, Keep & fix, Shape the ledger, Understand & trust) covering every
screen from entries and recurring plans to rules, rates, analytics, notifications and app keys.
Stop 4 offers a starter catalogue written for Indonesia (BCA, Mandiri, GoPay, OVO, DANA,
ShopeePay, Kredivo; Makan & Minum, Belanja Harian, Transport, Tempat Tinggal, Listrik & Air,
Langganan; Indomaret, Alfamart, Gojek, Grab, Tokopedia, Shopee, Kopi Kenangan, Pertamina, PLN,
Telkomsel). Only the starter rows show until **Show all** is pressed; names already in the ledger
are marked already there and left alone; the thirteen rows almost everyone needs are ticked
already, each row is written on its own so a duplicate is skipped, and finishing (or Skip tour)
lands on the dashboard.

`/ledger/$ref/edit` is one form for everything an entry may change, and its fields follow the
entry's shape: an expense or income edits its category lines, money account, payee, note and day;
a transfer edits its from/to accounts, amount, note and day. Splits stay editable on the same line
list; anything else — more than one money leg, or a leg that is neither money nor category — keeps
its postings read-only with the explanation. The form sends one `PATCH`, and because the API treats
a posting set identical to the entry's own as an in-place edit, saving a form that always submits
its postings never reverses a row by accident. When the save does move money it answers a
replacement, and the page follows that `ref`, so a correction lands on the row it wrote. The money
picker offers only accounts holding the entry's currency, so a form never invites a USD entry onto an
IDR balance — a rule the API leaves open on purpose, because a currency belongs to a transaction.

`/manage/captures` is the intake's record, not just its queue: **To review** (the default),
**Reading**, **Settled** and **All** live in the URL with a local text filter and cursor Load more,
so an approved or rejected capture stays readable after the decision, with the kind and the status
as uppercase chips. On a desk the queue sits beside the selected capture; on a phone the queue and
the reader are one screen at a time. `/manage/captures/{ref}` is the review screen: what arrived,
what the extraction provider read and the decisions — **Review entry** (or **Enter manually** when extraction
failed) and **Reject**, with an optional reason asked for only once someone reaches for it — with
technical facts and the timeline folded underneath. **Review entry** opens
`/ledger/new?mode=manual&capture={ref}`, the same composer as a new entry prefilled from the rail:
the saved payee matched from `merchant`, the account matched from `payment_method` (then the
payee default), the category from `suggest` (payee default, rules, or the visible fallback), and
the draft's day, note and amount when it is in the base currency, with a caption under each field
saying where its prefill came from and the document's own total beside a split. The legacy
`/manage/captures/{ref}/draft` link redirects there. Nothing posts itself: saving calls
`PATCH /api/captures/{ref}` with `approve` and lands on the new entry `/ledger/{ref}`. There is no
"remember this" switch inside the review itself: an approved capture grows one **Make it
recurring** action in its header, which opens the rule form carrying the payee, the account, the
category and the amount that payment actually used (`recurringPrefill`), because a schedule
written from a real payment needs no typing.
`/exports` queues a JSON or CSV export, lists the jobs with their status, and downloads a ready
file: the bytes arrive through `fetch` with the bearer header and are saved from a blob, because
the download route is not public. The job's window is **one dropdown** (`All time`, `Last 30 days`,
`Last 90 days`, `Last 12 months`, `This year`, `Last year`) and `exportBounds` turns it into the two
days the API takes; `All time` sends neither bound, which is what the API reads as the whole ledger.

Above the form sits the **source**: `GET /api/captures/{ref}/artifact` streams the uploaded bytes
with the content type and `Content-Disposition` recorded at upload, so the button fetches it with the
bearer header and saves the blob under the name the API sent. No artifact answers `404` and a
reclaimed one `410`, both shown as the API worded them — the file is the reviewer's only evidence,
so a missing one is said out loud rather than hidden.

## Recurring — a rule is a schedule, not an entry

`/manage/recurring` lists what comes back around, soonest first, with one toolbar: debounced search
plus All / Active / Paused / Ended segments showing counts, cards with clear next-due/amount/state
lines on phones and a table on a desk. **New plan** groups the form into _Who and where_ (kind,
category, payee, account in a two-column desk grid), _How much_ (amount each or total split plus
times and live split note) and _When it repeats_ (cadence, first due, next-due date pills). **Edit**
shows the immutable payee, account and category as read-only context (`recurringPatch` never sends
them) and edits only what the API patches — amount/total, occurrences, cadence and next due; the
old mismatch that showed editable identity fields and ignored total edits is fixed, and invalid
costs answer a field-row error instead of silently doing nothing. A rule writes nothing: the two
ends decide what the worker queues when the day arrives; pause/resume stays on the detail page.

A monthly rule carries its day of the month as the day of the due date, so the form asks for one
date and derives the rest, and `nextDueDays` reads the schedule back as the next four days under
the form and six on the rule's own page — a cadence is checked by seeing the dates, and a 31st rule
on a 30-day month clamps instead of rolling into the next one.

**A statement paid in instalments is a plan, not a subscription.** The form asks one money question,
not two: _Amount each_ keeps a single figure per occurrence, _Total split_ takes the whole bill and
divides it. `Times` is the count in both, and the sample under the fields answers it immediately —
the next due days stop at the count (`29 Nov 26 first`, then two more for a 3-occurrence plan)
instead of listing four dates that will never happen. With a total, the total is divided across the
occurrences with integer arithmetic (`splitMinor`,
half away from zero, the same function the API runs) and the **last occurrence carries the
remainder**, so 100 000 in 3 is `2 × 33 333` and `1 × 33 334` and the plan adds up to the statement
exactly. The form prints that split under the fields before anything is saved, the rule's page says
`2 of 3`, and the worker ends the rule by itself once the last occurrence is queued — a plan with a
count cannot outlive its count. An entry a schedule produced carries `recurring_rule_ref`, so its
detail page links the rule that queued it instead of leaving the reader to guess where a row of
money came from. The row says `Every month on day 28`; pause and resume send
`PATCH /api/recurring/{ref}` with a `state` and nothing else, because payee, account and category
are immutable after creation. A rule never posts an entry: when it comes due the worker queues a
capture and `/manage/captures` is where it becomes one.

## Databases — separate ledgers, one login

`/manage/databases` is root-only and lists `default` plus every named database with the active
marker. **Create and switch** posts `POST /api/databases` with a 2–32 lowercase alphanumeric name,
a base currency from the bootstrap catalogue and the owner password, then switches into the new
database; **Switch** posts `POST /api/databases/switch` with the target name and owner password.
Both buttons open one `DatabasePasswordDialog` first; a wrong password stays inline with the
API's `403 invalid_password` error, leaves the active session drawn by the existing cookie, and
creates/switches nothing (clears on close). Switching sets the HttpOnly `spenicle_db` cookie, opens
a fresh session in the target database, revokes the old database's session and reloads to
`/dashboard`. Each name lives under `./data/databases/<name>/` with its own SQLite file, artifacts,
exports, imports, icons, settings, ledger and worker loop; `default` stays the original `./data`
tree. The owner password and name are shared (copied on create, synced on password change, setup
and rename); API tokens and Google settings remain per database, and every open tab shares the
active-database cookie. There is no delete or rename in this slice.

## Google and Mailbox — one Google setup, separate jobs

`/manage/access/google` owns everything Google under one namespace, root-only except the two
public redirect routes: one shared Google OAuth client (`GET /api/google`, `POST /api/google/client`,
secret sealed and never returned), one copyable redirect URI
(`<origin>/api/google/callback`), **Sign in with Google**
(`POST /api/google/signin/link`, `POST /api/google/signin/unlink`, public `GET /api/google/signin`
and the shared callback with a browser-bound state cookie and subject matching — a successful
login issues the session cookie and redirects to `/?google=signed-in`, which the SPA consumes
before the router guard marks its local session memory; the root password stays the master
credential), and **Mailbox reading** (`POST /api/google/mailbox/authorize`,
`POST /api/google/mailbox/revoke`, status from the `mailbox` object of `GET /api/google`; the
callback redirects to `/manage/access/google?google=mailbox-linked`). Every mutating route answers
the aggregate `{client, signin, mailbox}` document. The page is one client panel above a
responsive two-column sign-in/mailbox grid on a desk and one stack on a phone.

The Google client panel carries the Test-user/publishing reminder (while the OAuth app is in
Testing, add every Google account that signs in as a Test user or publish the app; a Workspace admin
may also block it), and a linked sign-in card offers **Change account** (starts the link flow and
replaces the linked subject on success) beside **Unlink**. `/?google=denied` says Google cancelled
or blocked the sign-in and names the Test-user/password fallback; the callback logs the refused
Google `error` code. A Google login for a different subject rejects the attempt and revokes/clears
any existing session cookie, and `adoptGoogleReturn` clears the local session flag on
`/?google=unlinked|denied|failed` before the guard; link failures return to the Google page and
show the alert there. `/manage/mail` stays about mail: a compact Google connection card links to Access → Google, while
the main panel keeps the **Polling** switch, sender watchlist (`PATCH /api/intake`, workers queue
captures and never post) and Poll now showing `indexed / captured / skipped / failed / unchanged`.
`/manage/mail/messages` is the inbox reader.

## Rules — a suggestion with a reason

`/manage/rules` is the categorization table, and it is the one screen whose copy says outright what
the API means: a rule **suggests**, it never posts. The create form is four fields — pattern, the
field it is read from (`payee` or `note`), the match kind (`contains`, `starts with`, `is exactly`)
and the category — because those four are the identity of a rule; `field` and `match_kind` are not
patchable, so a rule that should look elsewhere is a new rule. `exact` is only offered for a payee,
since the API refuses `note` + `exact`.

The list carries every rule, archived ones included (`?include_archived=true`), dimmed: Archive
sends `PATCH /api/categorization/rules/{ref}` with `{archived: true}`, Restore sends `false`, and
nothing is deleted. The row reads `indomaret | payee contains | Unsorted` — pattern first, in mono,
because it is the thing being matched literally.

Between the form and the list is **Try a line**: type a payee name or a raw statement line and
`GET /api/categorization/suggest` answers the category, the `why` sentence and the tier
(`payee_default`, `rule_exact`, `rule_contains`, `none`). It writes nothing, which is what makes it
safe to poke at while tuning a pattern.

## Budgets — one monthly limit per category

The primary home of a budget is the category it governs: `/manage/categories/{ref}` shows an
inline **Monthly budget** panel for every expense category other than `Unsorted`.
`CategoryBudgetPanel` reads the category's budget (archived included), renders budgeted,
spent, left and the percent bar for the current month, and lets a person set, change or
archive the limit inline with a `MoneyField` form — no trip to another screen. An archived
budget says so and offers Set a budget again; an account-archived category hides creation.
A small History link opens the budget detail when one exists.

`/manage/budgets` remains the cross-category overview: this month's live budgets in name
order with a percent bar and "Rp300.000 left of Rp1.500.000", plus `/new`, `/{ref}` and
`/{ref}/edit`. A budget is always monthly: the overview create form picks one live expense
category and a `MoneyField` amount, with no period or rollover control. Editing posts
`{amount_minor}` and follows the new version's ref, because the API archives the old version
and writes a new one starting this month so completed months keep the old amount. Archive
sends `{archived: true}` and the row stays readable. The dashboard renders the tightest
budget of the month in `budget_ref` / `budget_left_minor` / `budget_pct` as a tile linking to
the category page. Copy lives under `budget.*` in both catalogs.

## Receipt reading — BYOK providers in Manage

`/manage/reading` is the root-only Receipt reading screen, laid out as one straight column:
a status card saying who reads new receipts (`On` with the provider name / `Manual`), then a
responsive two-column grid (one column on phones) of provider cards with an icon, a one-line
description, an `In use` / `Saved` badge, a `Set up key` / `Edit key` button and a switch on the
right whose semantics are mutually exclusive — turning one on turns the previous one off, and
turning the active one off leaves its key saved while receipt reading goes manual; switches on
unsaved providers stay disabled until a key exists. Opening a card's button shows a credentials
dialog for that provider: API key (blank for a new provider, optional replacement for a saved
one), a model input with tappable suggestion chips for OpenAI-compatible providers, a primary
button (`Save and use`, `Use this provider` when switching to a saved inactive one, or `Save
changes`) and a confirmation-gated `Remove key` step inside the same dialog. The dialog closes on
success; saving calls `PATCH /api/settings/extraction` with `provider`, an optional `api_key`,
`model` where required, and `active:false` when a switch turns the active provider off. Providers
stay saved across switches; no response ever carries a key, and provider base URLs are server-side
presets. A save, switch or clear invalidates `extraction`, `settings`, `meta` and `bootstrap`, so
`/ledger/new`'s `extraction_enabled` hint and the whole shell update immediately. Both processes
pick up the change on the next request or worker pass, with no restart, and in-flight polls keep
the rail recorded on the capture.

## Activity — one journal for the instance

`/manage/activity` is an explorer over `GET /api/audit` with no entity pinned: URL-backed `q`,
`kind`, `action`, `actor`, `from`, `to`, `group=day|kind|actor` and `view=timeline|table`. Search
sits above the content; the Filter button opens the shared `QueryDrawer`
(`?drawer=activity-filters&drawerId=activity`) with date range, kind, action and actor, mirrored by
removable chips. The screen renders four summary facts (changes, by you, automatic, busiest day)
and a stacked-by-actor day chart over the loaded rows — clicking a bar narrows the window to that
day — then a day-grouped timeline (or kind/actor grouping) with entity icons, actor pills, time and
short linked refs, or a compact table view. Cursor **Load more** appends another 100 rows; stats
state they cover loaded rows. Every line still links to the entry/account/category/payee/rule/
recurring/capture/token it changed. The credential journal and entity history reuse
`ActivityList`/`EntryTimeline` unchanged.

## Statements — a draft, not a backlog

`/manage/imports` takes one CSV (`occurred_on`, `amount_minor`, `description`, optional
`currency`), one account the rows move through, and nothing else. The upload answers a **draft**:
`POST /api/imports` writes `import_batches` plus its rows and posts nothing. The idempotency key is
minted when the file is chosen (`statement-<base36 clock>`), so a retry of the same upload resumes
the same draft instead of writing a second one.

`/manage/imports/{ref}` is the review: every row carries the verdict the upload computed
(`duplicate`, `possible duplicate`, `already imported`, `does not parse`) and its own status, and
the one button per row flips it between `accepted` and `skipped` through
`PATCH /api/imports/{ref}/rows/{index}` — absolute values only, so a retry changes nothing. The
panel's two actions close the batch: `commit` posts the accepted rows (each with
`idempotency_key = import:<file_hash>:<batch_ref>:<row_index>`, so a replay resumes instead of duplicating),
`reject` keeps the rows and the file and posts nothing. A closed batch shows no buttons at all, and
the event log under it is `GET /api/imports/{ref}/events`: `uploaded`, the row verdicts, one
`committing` per chunk, then `committed` or `rejected`.

## Analytics — one scope, seven reports

`/analytics` is a workspace, not a single brief. `AnalyticsPage` composes `AnalyticsToolbar`,
`ReportTabs` and one report component chosen by `?report=overview|cashflow|spending|income|payees|accounts|habits`
(default `overview`). The toolbar owns the shared scope, all in the URL: `range=10y|12m|6m|3m|1m`
(or custom `from`/`to`), multi-select `account`, `category`, `payee` and `source`, and
`compare=previous`. The Filters button opens the same `QueryDrawer` on both sizes — a right
slide-over on a desk, a bottom sheet on a phone (`?drawer=analytics-filters&drawerId=analytics`) —
sharing one `QueryForm`, one draft normalizer (`analyticsDraft`) and one active-chip strip
(`AnalyticsFilterChips`). Range pills are scrollable on a phone; Compare is an `aria-pressed` button labelled _Comparing
previous_ while active, renders a `ComparisonStrip` naming the current and previous date windows,
and its stat deltas read `vs previous period` (Habits disables Compare because that report has no
prior-period data). Changing any filter keeps the selected report. `features/analytics/model/filters.ts`
is the one reader/writer between URL text and the API query.

Every entity name a report shows — account flows, money ranks, category bars, movers, chart
legends, category/payee stat captions, largest-expense payees/categories and the selected payee —
is a visible `Anchor` to its entity page. A largest-expense row also carries its 8-character entry
ref as a `RefAnchor`, and the same Anchor/RefAnchor rule applies on entity detail, rule, recurring,
payee-default, import, capture, export, message and activity screens.

Every report reads the same filtered live entries (reversals excluded) through a small family of
hooks in `features/analytics/queries.ts`:

- **Overview** (`overview-report.tsx` → existing `Brief`) keeps the hero kept/short net, in/out/
  average facts with prior-period deltas, diverging `YearFlow`, dual-sided `MoneyRanks` and
  `AccountFlows` on one `GET /api/analytics/overview?from&to&filters&compare=previous`.
- **Cash flow** (`cashflow-report.tsx`) reuses the overview read for four stats with deltas,
  cash-in/out bars, a lazy `TrendChartLazy` cumulative-net line, best/tightest month and the latest
  twelve months as a list.
- **Spending** and **Income** (`category-report.tsx`, shared with `kind`) read
  `GET /api/analytics/categories?bucket=month` for a category ranking and one lazy
  month-by-month chart that shows every category at once — no row selection; the legend names
  each segment and the tooltip lists every category plus the month total. A small **Bars / Lines**
  `SegmentGroup` in the panel switches `CategoryMonthChartLazy` between stacked bars (all
  categories, one hue scaled by opacity) and lines (`categoryLineSeries`: top five categories
  plus Other, drawn from six per-palette `--feature-analytics-category-*` tokens chosen for
  distinct human-spotable hues and at least 3:1 contrast against the surface). With Compare on
  they add one totals read with `compare=previous` for the
  movers panel. Spending adds largest expenses from `GET /api/analytics/habits`; Income adds top
  payers from `GET /api/analytics/payees`. `categorySeriesRows`, `categoryMovers` and the money
  formatting helpers live in `features/analytics/model/reports.ts` and stay in integer minor units
  until formatting.
- **Payees** (`merchants-report.tsx`) ranks `GET /api/analytics/payees` into a selectable league
  with entries, average ticket and prior change, and reads the selected payee's category mix from
  the filtered categories route.
- **Accounts** (`accounts-report.tsx`) reads `GET /api/analytics/accounts`: four stats, a lazy
  assets/liabilities/net-worth line chart with legend, transfer volume/count, and the full flow
  list (`AccountFlowList`) with prior net when Compare is on. The panel states that net worth
  follows accounts only.
- **Habits** (`habits-report.tsx`, `habit-patterns.tsx`) reads `GET /api/analytics/habits`: four
  stats, weekday bars, a 31-cell day-of-month heatmap, source mix with `EntrySource` marks, a
  recurring-vs-one-off `RatioBand`, and the largest expenses against the typical expense.

Charts remain **Recharts 3**, lazy-loaded behind `YearFlowLazy` and `TrendChartLazy` so the library
does not ride the first shell paint. Every series is painted with the feature tokens
(`var(--feature-analytics-series-spend|income|neutral)`) and animations are off. Report tabs use
icons plus short labels, tabs and table-like rows stay scrollable or stacked on a phone, and the
seven report files stay under the 300-line client cap by keeping shared stats in `StatGrid`, chips
in `AnalyticsFilterChips`, movers in `CategoryMovers`, and the habit visuals in `habit-patterns`.
The per-window routes remain readable on their own (`/api/analytics/months`, `categories`,
`overview`, `payees`, `accounts`, `habits`, `focus`); the saved-view routes
(`POST`/`PATCH`/`GET /api/analytics/custom…`) keep their endpoint pages, and the workspace does not
show that shelf.

## When the page is older than the server

`UpdatePrompt` (`app/layouts/update-prompt`) is the one place a stale tab is named out loud,
and it exists because a mounted SPA is invisible to both halves of a deploy:

- **The service worker.** `vite.config.ts` registers it in `prompt` mode, so a downloaded build
  waits instead of swapping under a page whose old chunks are already running;
  `useRegisterSW` (`virtual:pwa-register/react`) turns that into "A new version is ready" and a
  Reload that calls `updateServiceWorker(true)`. The precache holds the shell, the default
  palette and the default font pair; other palettes, fonts and the lazy WebGL engine are
  runtime-cached on first use, and `pnpm run build` fails through
  `scripts/check-precache.mjs` when non-default assets or the size budget slip in.
- **The server.** `GET /healthz` is public and answers `version`, so the prompt polls it once a
  minute with `cache: 'no-store'` and remembers the build seen at boot; a different answer means the
  container was redeployed while this tab was open, and the same Reload catches up.

Both are `role=status` (an `<output>`), both can be dismissed, and neither fires on its own: a plain
reload with nothing changed stays silent.

## Feature API, queries and models

The generated contract (`src/shared/api/generated.ts`) marks every field optional. `types.ts`
deep-fixes it once with `Fixed<T>` and names the row aliases (`Account`, `Entry`, `Capture`,
`Meta`, …), re-opening only the fields Go's `omitempty` can really drop. Presentation imports
the alias, never the raw schema.

Each feature's `api.ts` calls `api.GET/POST/PATCH` through the shared client and hands the
result to `unwrap<T>()`, which either returns the typed body or throws `ApiError` (`status`,
`code`, `traceId`, message read from the shared `{ error: { … } }` envelope). Direct `fetch`
stays only for multipart uploads, blob downloads and icon uploads, and uses the same envelope.
Both paths go through `shared/api/fetch.ts`: 15 seconds for ordinary requests, 120 seconds for
uploads and downloads, with a caller's abort signal still winning; a timeout is `ApiError` code
`timeout`.
Its `queries.ts` wraps those callers in TanStack Query with stable keys and invalidations; its
`model/` is pure and table-testable; `copy.ts` holds translated page-header copy. A page composes
its own feature's components and may import another feature's public `index.ts`, but never its
private files or the API client directly.

Optimistic writes live in `shared/api/optimistic.ts`: only fields the client already knows
(`archived`, `state`, `revoked_at`) are written into cached pages early, and a refusal rolls the
cache back. Computed amounts and balances are never guessed. Failed mutations outside a form's
`422` or a redirect's `401` surface once through `StatusProvider`.

## Providers — what the shell mounts

`main.tsx` nests `LocaleProvider`, `PaletteProvider` and `AtmosphereProvider`, then `CrashGuard`, `StatusProvider`,
`AppProvider`, `AuthProvider` and the router. `AppProvider` reads `GET /api/bootstrap` before any
screen mounts; `AuthProvider` owns the in-memory signed-in state (the session itself is an
HttpOnly cookie the client never reads); `LocaleProvider` owns the language, `PaletteProvider`
the palette, `AtmosphereProvider` the scene/style/controls and `FontProvider` the typography pair. `CrashGuard` catches a render failure with a copyable report and a reload path, and
`StatusProvider` renders the shell's live-region feedback. The command palette lives beside them
in `app/providers/command-palette.tsx` and reads open pages through feature public hooks.
`shared/hooks/use-broadcast-storage.ts` (`useBroadcastStorage`) owns one browser-local preference:
it parses localStorage, writes/removes the key, posts `{ key, raw }` on the `spenicle.sync`
`BroadcastChannel`, applies matching messages from other tabs (and falls back to the browser
`storage` event, treating a full clear as `null`), so palette, atmosphere, typography, language, dashboard
privacy, ledger view and rate favourites changed in one tab repaint and re-apply in every other
open tab immediately; `PaletteProvider` and `LocaleProvider` also push the change to the service
worker.

## The theme

The look lives in `src/styles/`, in four layers:

1. **Reference tokens** (`--ref-*`): raw palette values per palette, living only in
   `styles/palettes/*.css`. Components never reference these directly.
2. **Semantic tokens** (`@theme inline` in `styles/tokens.css`): `surface`, `surface-raised`,
   `surface-sunken`, `border`, `border-strong`, `text`, `text-muted`, `text-faint`, `primary`,
   `on-primary`, `accent`, `on-accent`, `success`, `warning`, `info`, `danger`, `overlay`,
   `selection`. They map to `--app-*` values and are the default vocabulary for every screen.
3. **Component tokens** (`--ui-*`) for shared primitives: `button`, `panel`, `control`, `select`,
   `dialog`, `drawer`, `menu` and `fab`. They default to semantic tokens on each palette scope and
   may be overridden by a palette when elevation, focus or contrast needs it.
4. **Feature tokens** (`--feature-*`) only for meaning owned by one feature and repeated there
   (currently the analytics chart series and axes).

A palette is one file under `src/styles/palettes/` plus one entry in
`src/shared/theme/palettes.ts`. Each is a complete fixed look, not a layer over a separate mode:

- **Spenicle** (warm charcoal and cherry, the default)
- **Dracula** (its original dark palette)
- **Catppuccin** (Mocha)
- **Gruvbox** (Dark)
- **Nord** (cool slate and frost aurora)
- **Solarized** (warm tide and sunlit teal)
- **Rosé Pine** (dusty petals, pine and gold)
- **Tokyo Night** (neon indigo and city rain)
- **Kanagawa Wave** (indigo tides and lantern gold)
- **Everforest** (mossy greens and warm amber)
- **Monokai Pro** (charcoal, lemon and electric coral)
- **Ayu Mirage** (dusk slate with amber and sky)
- **Snowfall** (light porcelain, ice blue and brass)
- **Rainfall** (wet asphalt, sea-glass teal and warm amber)
- **Terracotta** (clay, olive and sun-baked sand)
- **Daybreak** (light warm cream, peach coral and gold)
- **Afterglow** (plum dusk, burnt coral and dusty gold)
- **Midnight** (ink-black navy, electric steel and one warm star)
- **Moonlit** (soft slate blue, silver light and lavender)
- **Meadow** (light oat paper, clover green and apricot clay)
- **Riviera** (light limestone, azure sea and tomato coral)
- **Cinder** (graphite ash, copper and soft celadon)
- **Velvet** (aubergine, wine rose and champagne)
- **Harbor** (slate-teal harbor dusk, coral buoy and rope sand)

Each palette also carries its own motion and ornament character (`--app-motion-*`,
`--app-ease-*`, `--app-ornament-*`, `--app-shadow-panel|hover|press|button`), so the same
components feel grounded in Spenicle, luminous in Dracula, soft in Catppuccin and crisp in
Gruvbox. `ShellAtmosphere` paints the low-opacity palette pattern and three drifting/blending
aura orbs behind the shell, then lazily imports `app/layouts/atmosphere/engine.ts` to draw the
selected scene on a transparent canvas. Scenes are independent from palettes: the catalogue in
`shared/theme/atmosphere.ts` holds 29 ids in six groups (Sky, Weather, Water, Nature, Earth & fire,
Light), each with a default style and Density/Speed/Visibility defaults; `app/layouts/atmosphere/scenes/`
has one GLSL module per scene, `shader-common.ts` supplies aspect-correct grids, motes, orbit,
starfall, snow/rain, aura and segment primitives, and `styles.ts` applies the four treatments
(Minimalist, Glassy, Organic, Graphic). The engine compiles only the active scene, rebuilds the
shader material on scene change, updates style/controls as uniforms, renders to a pixel budget
(320k coarse pointer, 1.4M desktop), recovers from `webglcontextlost`, runs at a 30 fps cap on
coarse pointers, pauses on hidden tabs, and leaves the still CSS layer alone under
`prefers-reduced-motion` or when WebGL is unavailable. Colours still come from the live palette
(`primary`, `accent`, `text`); the scene has its own opacity uniform capped at final alpha 0.30
and the CSS fallback orbs follow the chosen visibility. `ShellAtmosphere` is memoized and mounted
outside route content; page changes keep the same canvas and animate only the screen column with a
scoped Web Animations fade/lift (never a global View Transition snapshot). CSS motion is
compositor-friendly: the aura orbs use static soft radial gradients with transform/opacity drift
(no animated blur), shell bars have no backdrop blur, and only the selected palette preview runs
its sheen. `Panel`, `PalettePreview`, dialogs, drawers, menus, toasts, buttons, navigation and
charts consume the component tokens and shared animation recipes in `styles/ornaments.css` +
`styles/motion.css`.

Each palette passes the contrast and token-completeness contract in `src/styles/tokens.test.ts`.
`PaletteProvider` (`src/app/providers/palette-provider.tsx`) stores the choice in
`localStorage['spenicle.palette']`, applies `data-palette` on the root element synchronously and
swaps the per-palette icon links and manifest (`palette-assets.ts`), tells the service worker
through `sw-bridge.ts`, and `index.html` runs the same pre-paint rule including the manifest link
so nothing flashes (no full-page View Transition snapshot on a palette switch).
`AtmosphereProvider` (`src/app/providers/atmosphere-provider.tsx`) stores the scene, style and
three controls in `spenicle.atmosphere` per scene, follows the palette's suggested scene until the
user chooses, and exposes reset-current/reset-all. The Appearance screen has three tabs — Colours,
Background, Fine tune — so a phone never scrolls past every palette to reach the scene: Colours
shows the palette cards drawn from the real tokens via `PalettePreview` in a compact two-column
grid on phones with swatch dots and a check badge; Background shows the category-filtered scene
cards with plain-language names, selected story and the four style cards; Fine tune has three
large native range inputs (Density, Speed, Visibility) with values, helper sentences, save note,
reset buttons and the reduced-motion note. The selected palette card lifts with a palette-tinted
glow and its preview carries a subtle moving sheen (only the selected/hovered card animates, so
twenty-four cards never all repaint); a small installed-only note about refreshing the home-screen
icon shows from `sm` up; language is its own screen at `/manage/language` and typography is its own
screen at `/manage/font`.
The shared Appearance picker adds an **original twelve-piece Pepe meme reaction pack** (green-frog
reaction SVGs under `web/public/appearance/pepe/`: happy, laugh, cry, smug, shocked, dead, coffee,
money, facepalm, thumbs-up, sleep and love) as image-backed presets next to the Lucide line icons;
search matches labels and English/Indonesian keywords, tiles render the bundled `<img>` with
`object-contain`, and the preset key still rides existing `metadata.appearance.icon` so no backend
change is needed. The picker's third tab, **From URL**, validates a full public `http(s)` link in
the browser, asks `POST /api/icons` with a `url` field to fetch and store it locally, previews the
stored icon immediately and applies on the shared Save/Apply path; fetch errors and invalid links
stay in localised inline copy. The server refuses credentials, non-public hosts after DNS
resolution and oversized or non-image responses, and the link is not remembered after the fetch.

## Notifications

`/manage/notifications` keeps the device master switch, test send and per-action switches, and
shows a live OS-style preview card painted in the active palette; its entrance uses anime.js
(reduced motion leaves it still) and each action explains when it fires. The service worker
(`src/sw.ts`, with helpers in `src/sw-copy.ts` and `src/sw-push.ts`) reads the device palette and
locale from IndexedDB, shows notifications with that palette's icon and badge, adds a timestamp,
renotifies on a reused tag, and localises known `kind` titles and action labels for `en`/`id`.
`PaletteProvider` and `LocaleProvider` push preference changes to the worker over
`postMessage`; the server payload's `kind` is optional so older messages still render.

Every shell, wizard, gate and footer shares one `layoutWidth` contract (`mx-auto w-full max-w-7xl
px-4 sm:px-8`): content stretches to the outer layout, with only prose capped at `max-w-prose`.
From `lg` the desk header is a floating rounded-2xl bar sitting `10px` below the top edge
(`--desk-bar-top` / `--desk-bar-height` in `styles/base.css`): translucent `surface-sunken`,
`border/70`, panel shadow and sticky `top-0` (no backdrop blur), laid out as one flex row
vertically centred: the Brand stays at the left, Home, Entries, Analytics and Manage follow
in the nav, and the command palette is right-aligned. Below `lg` there is no desk header: a slim static top row carries `Brand` and a
Search button, and the five-slot bottom bar in solid `surface-sunken` carries Home, Entries, the
new-entry plus, Analytics and Manage. Both brand links are flex items (`flex items-center`), so
the SVG centre matches the row centre without inline baseline descender space.
Register month headers use `--desk-sticky-offset` so they stick just below the floating bar.

### Two faces, two jobs

The fonts are self-hosted (`@fontsource-variable/*` and Latin-subset static `@fontsource/*`,
bundled by Vite) and mapped to the `--font-*` tokens, so nothing waits on a third-party CDN
and the default pair renders offline. Non-default faces are fetched and runtime-cached the
first time a browser chooses that pair. The default is **Inter Variable** + **JetBrains Mono
Variable**;
`/manage/font` picks one of eight browser-local pairs stored in `spenicle.font` and sets
`data-font` before first paint in `index.html` (through `FontProvider`):

| pair               | sans / display                                       | figures (`--font-mono`) |
| ------------------ | ---------------------------------------------------- | ----------------------- |
| Spenicle (default) | Inter Variable                                       | JetBrains Mono Variable |
| Ledger             | IBM Plex Sans Variable                               | IBM Plex Mono           |
| Journal            | Fraunces Variable (display) + Source Sans 3 Variable | JetBrains Mono Variable |
| Studio             | Manrope Variable                                     | DM Mono                 |
| Clear              | Atkinson Hyperlegible Next Variable                  | JetBrains Mono Variable |
| System             | native system sans                                   | native system mono      |

Stacks live in `styles/fonts.css`; every other pair aliases `--font-display` to its sans face,
while Journal and Jakarta Editorial give headings Fraunces. The picker lays out two compact
columns on phones (captions hidden below `sm`), two captioned columns on tablets and four
columns from `lg`; the appearance palette grid uses two columns on phones, three from `md` and
four from `xl`. Figures are tabular everywhere
(`font-variant-numeric: tabular-nums` on `body`), because a register is a column that has to line
up. Eyebrows are wide-tracked and uppercase; headings get `text-wrap: balance`, body copy
`text-wrap: pretty`, so a paragraph never ends on a stranded word. Copy avoids em dashes and
middle dots: a separator is a comma, a full stop or a column, never a glyph standing in for
structure.

### The rules a screen follows

- **One plate per region.** `Panel` owns the border, the lit top edge and the brass hairline.
  A screen never writes its own card.
- **A panel head names, it does not explain.** `PanelHead` takes an eyebrow, a title and at most
  one action. A screen says what it is for once, in `PageHeader`'s one sentence; a paragraph
  repeated over every plate is noise a reader learns to skip.
- **Casing is a decoration, not a tone.** `Text` takes `decoration="uppercase"` when a word is
  shouted (an eyebrow, a status) whatever its size and colour, so the casing is a named thing
  instead of a class repeated beside every `tone`.
- **One control surface.** `control()` owns every input's height, border, inset shadow and
  focus ring; a new widget reuses it instead of looking like itself.
- **A state is never colour alone.** The selected select row carries brass text _and_ a check;
  a disabled button loses its lacquer instead of fading; errors carry the code as text.
- **Radii are small on purpose** (6px controls, 8px plates): lacquer and brass read as
  expensive, a pill-shaped SaaS card does not.
- **Mobile first for hit targets.** Controls are 44px tall and 16px text under `sm` (the moment
  an iOS field focuses at 12px the page zooms); the entries row reflows to two lines instead
  of truncating a name to five characters.
- **Motion is one pixel.** A press moves a button down by 1px; `prefers-reduced-motion` kills
  every transition.
- **A field is a label and a control.** No field hints anywhere: if a label cannot carry the rule,
  the rule belongs in the copy that owns the form, not under every input. `Field` accepts `hint`
  and ignores it, so an old call site compiles and shows nothing.
- **No trailing ellipsis.** A placeholder names what goes there (`coffee, taxi, salary`), it does
  not trail off; a loading state says `Loading` and stops. The one glyph kept is the pagination's
  single `⋯`, which is a symbol, not three typed dots.

## Core client decisions

**Client-side rendering, one origin.** There is no SSR: the API serves JSON and the browser
renders. In production `spenicle http` serves `web/dist` and `/api` on the same port, so
`fetch('/api/…')` is same-origin and there is no CORS middleware anywhere in the repo. Development
uses Vite's `server.proxy`; `shared/api/client.ts` keeps an empty `baseUrl` on purpose.

**Credentials are exchanged, never stored in JavaScript.** Sign-in posts the instance password to
`POST /api/auth/sign-in`; the API sets an HttpOnly `spenicle_session` cookie. `hasSession()`
remembers only that this browser signed in; a `401` clears it and the router guard sends the next
render to `/`. A fresh instance's printed boot password is typed at `/setup`, exchanged for a
session, and replaced by the owner's own password in the same transaction that locks the base
currency and posts opening balances.

**One form schema, integer money.** Forms use a single Effect Schema shape at their resolver so
the field rules and value type cannot drift. Amounts are always strings of minor units on the
wire; `shared/lib/money.ts` parses and formats with integer arithmetic (BigInt for totals, string
splitting for scale, never `Number()` on an amount and never `toFixed()`). `MoneyScale` comes from
`GET /api/meta`, so zero-, two- and three-decimal currencies all render correctly.

## Layout

```
src/
  app/router/        typed route groups, lazy pages, search validators, landing guard
  app/layouts/       AppShell, private/public shells, Gate, footer, atmosphere, update prompt
  app/providers/     App, Auth, Locale, Palette, Status, CrashGuard, command palette
  features/<name>/   api.ts + queries.ts + model/ + components/ + pages/ + copy.ts + index.ts
  shared/api/        client.ts, error.ts, unwrap.ts, types.ts, generated.ts, query.ts, optimistic.ts
  shared/hooks/      useApiError, useMoney, useMeta, useBootstrap, useFilterQuery, useVersion
  shared/lib/        money.ts, date.ts, account.ts, entry-form.ts, deeplink.ts, guard.ts, session.ts
  shared/ui/         primitives (button, text, form, dialog, drawer, …)
  shared/i18n/       catalogs en/id + i18next typing
  shared/constant/   typed paths and storage keys
  shared/test/       vitest setup
  main.tsx           composition root
  sw.ts              service worker (Workbox precache + Push handling), sw-copy/sw-push
  styles/            layers: index.css, tokens.css, palettes/*.css, base.css, motion.css
```

## What is deliberately not here yet

Capture approval, statement import review, exports and offline capture queueing. Each is a
screen over an endpoint that already exists; the router and the typed client do not change
to add them. Overview, entries, accounts, categories, payees, analytics and settings are live.
