# AGENTS.md

Context for any agent working in this repository. Read this first, then the design
doc it points at. Keep it current: if you change a command, a path or a release
rule, update this file in the same commit.

## Status: paused

The product does what it set out to do, so development is paused rather than abandoned. A change
that lands now is a defect fix, a documentation correction, or something the owner asked for; the
[`planned`](./docs/endpoints/planned.md) list is not a backlog to work through, and the promise in
[`docs/stability.md`](./docs/stability.md) is what must survive. Anything that touches the four
promises in it needs a major tag.

## What this is

**Spenicle v2** — a self-hosted, single-user expense tracker in Go. One binary, one
SQLite file, one container. The point is that logging a coffee costs two seconds, so
a missed week does not become a quit: **capture is separate from organizing**, and
nothing is organized automatically.

Not a SaaS template. Not multi-tenant. Not a general ledger product. The design is
locked in [`docs/v2-design.md`](./docs/v2-design.md); schema and endpoints in
[`docs/v2-api.md`](./docs/v2-api.md). When those documents and the code disagree,
the document wins until you change the document too.

## Invariants you must not break

1. **Identity.** Every table carries a bigint `id` as its own row identity — the
   ordering key, the sweep cursor — and a `ref`: a dashless UUID (32 lowercase hex) that
   is the only identifier the API speaks. **A relation between two rows is a `ref`**, never
   an `id`: `parent_ref`, `payee_ref`, `account_ref`, `entry_ref`, `batch_ref`,
   `upload_ref`, `export_ref`, `capture_ref`, `reversal_of_ref`, `recurring_rule_ref`,
   `resolved_entry_ref`. One table is the exception — `import_upload_chunks` is internal
   bookkeeping with an `id` and no `ref`, never addressed on the wire. Requests send
   `account_ref`, responses carry `ref` — an integer id never leaves the database. The
   ledger group is fully converted: accounts, payees, categorization rules, recurring
   rules, entries, postings and the journal payloads
   relate by ref, and their `*_id` columns are gone from `0001_init.sql`. So do captures,
   artifacts, `capture_payloads`, mail messages, imports, exports and `audit_log`. No
   column ends in `_id` at all: the idempotency key is `idempotency_key`, the capture
   grouping label is `captures.group_label`, and every relation between two rows is a
   `ref`.
2. **Double-entry.** Every entry has ≥ 2 postings whose native and base sums are both
   zero. `entity.CheckZeroSum` runs before the store opens the write transaction, on
   both direct entry inserts and capture approvals. Balances are derived from `postings`
   on read and never cached: `GET /api/accounts` sums each account's postings through today
   in `APP_TIMEZONE` (future-dated entries are planned and do not move the current balance
   or reconciled total until their day), and an entries page with `with_balance` runs one
   windowed query over that account's postings. Income/spend analytics excludes entries that
   carry an equity posting (opening balances), while the net-worth series still includes them;
   legacy `Penyesuaian Saldo`/`Balance Setup`/`Saldo Awal` income or expense accounts are migrated
   to `equity` on boot so their setup entries stay out of income and spend. An asset or liability
   account carries its credit/facility state (`available`/`on_hold`/`used`/`limit`/statement/due —
   credit cards, paylater, loans, credit lines, bank available/on-hold) in `metadata.credit`,
   exposed as the first-class `credit` block on account responses.
3. **No deletes of user records.** Reverse (`reversed_at`) or reject; reversing a reversal entry
   undoes the pair and restores the original. Bulk reclassify repoints category postings in one
   transaction; payee merge can opt into relabelling `entries.payee_ref`; `Unsorted` can be
   archived only at zero balance and stays the system fallback. Every state change on
   `accounts`, `payees`, `recurring_rules`, `entries`, `captures`, `settings`,
   `api_tokens` and `categorization_rules` appends one `audit_log` row inside the same
   transaction, through `sqlite.appendAudit`, which opens its own span and validates the
   typed payload (`entity.EntryCreated` and friends, same `validate` tags as the API).
   Usage stamps (`TouchToken`), the worker heartbeat and first-boot seed accounts are
   exceptions. Expired import drafts and
   uploads are deleted with their own event trail; committed and rejected batches keep
   their evidence. Import and export jobs keep their own append-only
   `import_events`/`export_events` instead of being journaled twice; artifact rows are
   metadata of a capture and are not journaled at all.
4. **Money is integers.** Minor units + ISO 4217 code. No `float64` anywhere, ever.
   Rates are exact decimals stored as `TEXT` and handled with `math/big.Rat`; rounding
   happens exactly once, half away from zero.
5. **Base currency and opening balances are locked together** when `POST /api/setup`
   completes (`settings.setup_completed_at`). A legacy instance that already has
   entries also stays locked. A foreign currency is a property of one transaction,
   never of an account.
6. **Capture ≠ ledger.** A capture never writes a ledger entry on its own. Approval does.
   This includes the recurring rules: the worker queues a `captures` row
   (`kind='recurring'`, `dedupe_key = sha256(rule|due)`) and never posts an entry while
   doing so; its process still receives ledger and export dependencies for intake and
   export rendering. A rule with `occurrences` queues exactly that many captures and ends
   itself on the last one, and a rule with `split_total_minor` pays that total across them
   exactly: each occurrence costs `amount_minor` and the last carries the remainder, which
   is integer arithmetic (`entity.SplitMinor`, half away from zero), never a float.
   An approval may split one payment across several category legs, which is still one entry;
   the category a payee learns is taken only from an approval that names exactly one
   category, because a split has no single category to remember.
7. **One container, two supervised processes, one data tree per database.** `spenicle http` is
   the only listener; `spenicle worker` stages recurring captures, runs retention and
   import GC, renders exports and polls the mailbox, and opens no port. runit in the
   image supervises both. The default database is the original `./data/spenicle.db` tree;
   named databases are independent data trees under `./data/databases/<name>/` (their own
   SQLite file, artifacts, exports, imports, icons, settings and worker loop) while the
   owner password, name and sign-in stay shared across them. A browser's `spenicle_db`
   HttpOnly cookie selects the active database (`POST /api/databases/switch` rotates the
   session into the target database); `spenicle http` routes each request to that
   database's handler graph and `spenicle worker` supervises one loop per database. No
   Postgres, no Redis, no queue, no sidecar: adding infrastructure needs a design-doc
   change first.
8. **A code change ships its docs in the same commit.** Every route, field, status, code,
   cap, state or limit you touch updates the page that states it — `docs/endpoints/`,
   `docs/v2-api.md`, `docs/product-deck/`, `README.md`, `openapi.json`, this file — in the
   commit that changes the behaviour, never in a follow-up. A doc that is not updated is a false
   claim, and a false claim is a defect: the docs are checked against the code, not the
   other way round. Record the check in [`docs/alignment.md`](./docs/alignment.md) when a
   change moves the verdict.

## Layout

```
cmd/root.go              the cobra root: signal wiring and the hidden `all` command
cmd/http/              package httpcmd: `spenicle http`, the composition (`handler.go`),
                       the dependency graph (`deps.go`), the mux mounting (`route.go`)
                       and the serve loop. Nothing here is over 200 lines
cmd/http/routes/       the route table as data: one file per group (`public.go`,
                       `root.go`), and the scoped surface split into what describes
                       the instance (`scoped.go`) and what moves money (`ledger.go`).
                       `Route` carries Method, Path, Scope, Group, Handler and its own
                       Middlewares; the OpenAPI generator reads this and nothing else
cmd/http/middlewares/  `Identify` (the two credentials, and the 401s) and
                       `RequireRoot`/`RequireScope` (the group guard, mounted per route)
cmd/http/handlers/     `Server`: one file per endpoint group, no route, no middleware
cmd/worker/            package workercmd: `spenicle worker`, the loop (`handler.go`)
                       and its graph (`deps.go`)
cmd/worker/handlers/   `Runner`: the recurring rules, the catch-up cap and the heartbeat
config/runit/          the two runit services the image supervises: run + finish each
uat/                   godog suite: uat.go, steps_*.go, world_*.go, snapshot*.go, features/
internal/common/       no business logic: config (also the process graph), clock, seal,
                       otel, logging, httpx, uuid, binding, validating, list, access,
                       actor (who the current change belongs to, for the journal), and
                       notify (the notification event vocabulary and notifier port shared
                       by modules without importing the notifications module)
internal/constant/     every fixed value shared by more than one package: enums, the
                       audit kinds/actions/actors, the token scopes
internal/entity/       shared structs + invariants; imports stdlib + constant only
internal/module/       business logic: ledger, budgets, captures, imports, exports, export, rates,
                       settings, tokens, google, connections, intake, categorization, notifications,
                       assistant.
                       A module never imports a sibling module: each defines the narrow port
                       it calls (or uses `common/notify` for notification events), and the
                       composition root in `cmd/http/deps.go`, `cmd/worker/deps.go` or the UAT
                       boot wires the concrete services. `internal/module/architecture_test.go`
                       enforces that rule.
internal/repository/   contracts, plus the adapters: sqlite, ecb, filestore, mailbox/gmail,
                       oauth/google, llm (the shared OpenAI-compatible chat client),
                       extraction/snaptojson, extraction/openai, extraction/draft,
                       push (Web Push VAPID + aes128gcm), and `cache` — the one
                       bounded in-process TTL primitive (`Get`/`Set`/`Load`/`Delete`/`Clear`,
                       a single flight per key, expired-entry sweep and soonest-expiry eviction
                       at its capacity cap, context-aware waiter). Modules that hold a cache own
                       their invalidation on every write path; rates uses a bounded 1-minute cache
                       cleared on `Refresh`/`Clear`, and ledger/account/payee reads stay uncached
                       so another process's rename or archive is visible on the next read. App
                       settings stay uncached too: another process can write them, and
                       `TestLoadReadsTheStoreEveryTime` pins that. Nothing caches inside a handler.
tools/openapi/         the OpenAPI 3.1 generator: `go run ./tools/openapi` reads the
                       annotations on the handlers and writes `openapi.json` at the
                       repo root plus the embedded copy `cmd/http/handlers/openapi.json`
                       served publicly at `GET /api/openapi.json`
site/                  two static Vite entries published to Pages: `index.html` (the landing
                       page) and `api.html` (API docs and Swagger UI playground). `src/styles/`
                       imports the app's real palette CSS (`web/src/styles/palettes/*.css`) and
                       the Fontsource font pairs; the framework-agnostic atmosphere catalog and
                       engine come from `web/src` through the `@` alias, so the page runs the
                       same 24 palettes, 8 font pairs, 29 scenes and 4 styles as the app.
                       `src/look.js` owns the default look (Spenicle palette, Jakarta type,
                       Embers scene) and URL/localStorage state; `src/i18n.js` holds English and
                       Indonesian visible text and meta, chosen from `?lang=`, a past click, then
                       `navigator.languages`; `src/language-menu.js` owns the shared EN/ID flag
                       dropdown on both `index.html` and `api.html`; `src/previews.js` holds the 8 desktop/phone preview
                       slides in both languages. `src/main.js` mounts the glassy TopBar scroll
                       focus, app-matched ambient scene layers (panning pattern, drifting orbs and
                       WebGL canvas), hero preview carousel (auto-swaps every 5s, click opens a
                       focus dialog with wrap-around chevrons, keyboard/swipe navigation and
                       thumbnail strip, fixed frame for portrait phone slide), EN/ID flag dropdown,
translated API page chrome,
                       promise progression, Appearance Lab (palette/type/scene pickers,
                       4 styles, density/velocity/visibility), feature rail, comparison rows,
                       terms clauses, code snippet copy and the star/contribute CTA. Scroll
                       geometry is measured on resize/font/lang changes and painted from cached
                       offsets so mobile scrolling does not force layout per frame.
                       `src/assets/previews/` holds real app screenshots; `og-image.png`,
                       `robots.txt` and `sitemap.xml` are emitted by a Vite config plugin.
                       `api.html` + `src/api-page.js` inherit the landing page's saved palette,
                       font and scene (`spenicle.site.look`), so the shell and background match,
                       and embed the root `openapi.json` in Swagger UI with native Swagger colours
                       inside a fixed neutral panel that does not follow the theme; an editable
                       Base URL persists in `?base=` and `spenicle.site.api-base`, with a
                       downloadable `spenicle-openapi.json`; the page is `noindex,follow`.
                       Vite builds both entries into `site/dist` with `base: /spenicle/` by
                       default (`SITE_BASE=/` override); `.github/workflows/site.yml` runs
                       `pnpm --dir site run check` (node:test + build) and publishes to Pages.
                       `make site`, `make site-check`, `make dev-site`.
                       Deliberately not served by the binary: `/` in the container is the
                       product's own door, and a marketing page inside it is an advertisement
                       shown to someone who already installed it
web/                   the SPA: React 19 + Vite + TanStack Router/Query, forms on
                       react-hook-form with Effect Schema rules, headless Ark UI,
                       typed from `openapi.json` by `make web-types`. Every inline pointer to
                       another entity is an `Anchor` with a visible underlined accent at first
                       sight, and every displayed dashless UUID is its first 8 characters as a
                       `RefAnchor` linking to its row; `shortRef` owns the prefix length.
                       Toolchain:
                       pnpm (pinned by `packageManager`), oxlint (curated rules, warnings
                       denied), oxfmt, tsgo (`@typescript/native-preview`). `make web`
                       builds `web/dist`, which the binary serves on the API's own port when
                       it was compiled with `-tags web` (the `latest` image); `web/assets_*.go`
                       is the whole switch. Screens: `/` sign in, `/setup` the claim
                       wizard (the password the boot printed, then the owner's own, the base
                       currency and one optional opening account; focused public-shell frame with
                       the same brand and horizontal progress header as `/welcome` in the shared
                       `max-w-7xl` outer column, no nested max-width panel · the step panel stretches
                       across it, fields use responsive two-column grids and only prose stays
                       narrow; starting-point account cards stretch on desktop and stack on phone),
                       `/welcome` (the focused post-claim tour in the public shell: URL-backed
                       `?step=capture|world|start` stops; Basics teaches Account / Category /
                       Payee / Entry with an Expense / Income / Transfer example switch; Capture
                       shows Type it / Snap it / Say it through review into one entry; The map
                       groups every feature under Add & capture, Keep & fix, Shape the ledger,
                       Understand & trust; Start is the starter catalogue collapsed to starter
                       rows with Show all, existing names skipped, Add selected and Finish to the
                       dashboard; replayed from the Spenicle tour row in Manage),
                       `/dashboard` (the month summary first; on phones the six-month chart folds
                       behind a disclosure and the reading order stays summary, waiting captures,
                       latest entries), `/ledger` (the entries list, with device-local List
                       and Compact views beside the filter toolbar; every entry row wears the shared
                       entity glyph from its styled category, payee or payment account, falling
                       back to the first category/payee/account default; filters open a URL-routed
                       drawer, right slide-over on a desk and bottom sheet on a phone, also reused
                       by account/category/payee detail pages) (+ `/ledger/new`: one form and three intakes —
                       type it, snap it, say it — behind `?mode=`. The typed form opens with
                       Expense / Income / Transfer radio cards: expense and income read note,
                       payee, a localized suggestion card while the category is blank, split
                       category lines, amount, account and day; Transfer reads from, to, amount,
                       note and day and posts two money legs. The typed lines are a list against
                       one payment: a coffee is one row, a receipt that covered groceries and
                       parking is two, and the total is their sum rather than a second field that
                       could disagree — one line is a single row, several become cards with 44px
                       remove controls on a phone. The same list is the capture draft's
                       confirmation and the edit screen, so a split is one extra row everywhere
                       and never a second form, and edit handles a two-account transfer too. One
                       shared Currency field (read-only on edit, where the entry keeps its saved
                       currency) defaults to the base currency and sets the minor-unit scale of
                       every line; the capture review keeps the draft's own currency and amount
                       when the instance supports it (otherwise base with a blank amount), and the
                       ledger converts at the entry day's stored ECB rate. Recurring plan forms
                       carry the same currency field on create and keep it read-only on edit;
                       registers show base amounts while Money movement shows native amounts at
                       their own currency units. A foreign entry's edit form also exposes an editable
                       Converted total in the base currency: changing it derives the rate and sends
                       `fx_rate` on the correction (stored as manual), while editing a native line
                       keeps the derived rate and moves the converted total. The
                       note field on the new, review and edit forms is the shared suggestion
                       combobox: earlier live notes containing what is typed drop down with their
                       use count (`GET /api/notes/suggestions?q=`), arrow keys highlight and Enter takes
                       one without submitting, Esc closes, and free typing is always kept as typed. Snap opens the camera as a
                       full-screen scanner with the shutter in the middle of the bottom row, a
                       file button beside it that takes any file, and the whole plate on the page's
                       own surface rather than a black one; the intake stage is a fixed plate
                       covering the viewport edge to edge on every screen (above the thumb bar),
                       hiding the page heading, gutters and desktop chooser rail; the lens is the
                       person's to steer
                       — a tap focuses where they tapped, a switch swaps the camera, and a zoom
                       button cycles the steps the track reports — each control drawn only when the
                       track admits it has one; say is the same stage, where a tap starts and stops
                       the microphone, the words land on screen as they arrive, the meter lifts only
                       when sound reaches it, and the send button in the bottom row hands the sentence
                       over, because a pause is not a decision — a phone ends a recognition session at
                       the first one, so the session reopens on a pause and keeps the words, asks for
                       one phrase at a time on a touch device (it ignores `continuous` and withholds
                       results until stopped), never opens the analyser there because a phone gives
                       its microphone to one reader and the recogniser is the one that matters — the
                       stage breathes on `speechstart`/`speechend` instead of drawing a level it did
                       not measure, and the analyser is the reader that gives way on a desk that
                       refuses it too — and a page that is not a secure origin says so instead of
                       pretending to listen. Sent, either one shows a hand-off
                       stage on that same surface — a receipt under a sweeping beam, three thinking
                       dots, and what is being read — and lands on the capture it made; a failure
                       keeps the stage and offers the same file again. Swap sits at the left of the
                       bottom row on both stages and opens a menu of the other two ways in — snap,
                       say, type — so a phone changes method without changing screen, and the one
                       thing it is never is a close that leaves the ledger),
                       `/ledger/{ref}` (plain-language summary + Money movement grouped
                       by accounts/categories + History, with 8-character linked refs/postings/fx
                       columns folded under Technical details; every entity pointer is a visible
                       Anchor), `/analytics` (one URL-backed scope over range/
                       custom dates, account/category/payee/source filters and compare-previous
                       drives seven reports — Overview, Cash flow, Spending, Income, Payees,
                       Accounts and Habits — with a URL-routed filter drawer (`?drawer=analytics-filters&drawerId=analytics`)
                       that is a right slide-over on a desk and a bottom sheet on a phone, lazy Recharts trends
                       using the analytics feature tokens; entity
                       analytics pages keep only a subtle Back header CTA, then a toolbar of
                       range pills + Compare matching general analytics (compare is URL state,
                       shows the current and previous date windows in `ComparisonStrip`, and is
                       disabled on Habits because that report has no prior-period read), then a tab
                       strip with a one-sentence hint per variation over the same report family;
                       every entity name in report lists/captions is a visible Anchor and every
                       displayed dashless UUID is its first 8 characters as a RefAnchor),
                       `/manage` (the four-panel icon-led index with live counts and one-line row
                      captions; panel headers are plain titles with no group icon or subtitle:
                      Money setup — Accounts, Categories, Payees, Budgets, Exchange rates; Routine —
                      Recurring plans, Category rules; Inbox & files — Review queue, Mailbox,
                      Statement imports, Exports; Security — Devices & access; two columns on
                      desktop and one stack on phones, and it owns `/manage/accounts` (+
                      `/new`, `/{ref}`, `/{ref}/edit`: asset, liability, equity; the create/edit
                      forms carry the shared Appearance picker — Lucide presets plus an original
                      twelve-piece green-frog Pepe meme reaction pack bundled as SVGs, local icon
                      upload, fetch from a public image URL, curated or arbitrary hex color; a
                      wide two-pane dialog on a desk, an icon-then-color bottom-sheet wizard on a
                      phone — and tiles render in lists, headers and account/category pickers),
                      `/manage/categories` (the same four routes, for expense and income accounts:
                      a category is an account, not a table, with the same Appearance picker and
                      tiles), `/manage/payees` (the same four: a name, optional default account and
                      category, and the same Appearance picker whose fallback is a monogram tile;
                      the three lists open with `ListSummary` figures/counts and a URL-backed
                      `ListToolbar` search + All/Active/Archived; group headers carry counts,
                      archived rows badges, sub-accounts indent, payee defaults show as desktop
                      columns and phone chips, and accounts and categories link to each other;
                      account detail on a phone stacks a `BALANCE · kind` eyebrow with its eye
                      toggle and a structured Matched / Still to check or Over-matched summary,
                      category detail stacks its kind eyebrow with the figure, and both keep
                      Analytics and Edit inline plus an overflow menu; an expense category other
                      than `Unsorted` carries the inline **Monthly budget** panel — this month's
                      budgeted/spent/left with a percent bar, inline Set/Edit form and Archive,
                      with a History link when a budget exists), `/manage/budgets` (+ `/new`,
                      `/{ref}`, `/{ref}/edit`: the cross-category overview of monthly limits, with
                      budgeted/spent/left and percent bar per category for the current month and
                      trailing monthly history on the detail; create picks an eligible category
                      and amount, edit writes a new version from the current month while completed
                      months keep the old amount, archive keeps the row readable; the dashboard
                      renders the tightest budget of the month of `to` as a tile linking to the
                      category page where the budget is managed),
                      `/manage/recurring`
                      (the same four: list with search + All/Active/Paused/Ended counts, card rows
                      on phones and a desktop table; grouped new/edit form with live split and
                      occurrence preview; edit shows payee/account/category read-only because the
                      API will not move them and patches amount/total/cadence/next due; detail
                      pauses/resumes), `/manage/rules`
                      (the same four, plus a playground dialog over `suggest`), `/manage/captures`
                      (the review desk: a queue beside the reader pane on a desk and one screen at
                      a time on a phone, URL-backed `needs | reading | settled | all` tabs plus
                      search and cursor Load more, and `/new` signing posts to
                      `/ledger/new?mode=photo`; `/{ref}` shows what arrived, what the extraction
                      provider read,
                      and the decisions — review the entry or reject — with technical facts and the
                      timeline folded underneath; **Review entry** opens
                      `/ledger/new?mode=manual&capture={ref}`, the same composer prefilled from the
                      rail's figures (saved payee from `merchant`, account from `payment_method`
                      then the payee default, category from `suggest` / payee default / fallback,
                      day, note, amount) with source captions; the legacy `/{ref}/draft` redirects
                      there, and saving approves the capture and lands on the created entry),
                      `/manage/integrations` (Integrations: independent providers for receipt
                      reading (SnapToJSON or OpenAI-compatible) and AI chat (OpenAI-compatible
                      only), with one shared key per provider edited through a credentials dialog
                      showing API key, schema ID for SnapToJSON, model field/suggestions for
                      compatible providers and a confirmation-gated Remove key; provider base URLs
                      are server-side presets and cannot be set through the API or UI; keys are
                      never echoed, logged or journaled, and every process resolves changes
                      without a restart),
                      `/manage/imports` (+ `/new`, and `/{ref}` to review a statement's
                      draft), `/manage/exports` (+ `/new`, and `/{ref}` for one job and its events),
                      `/manage/rates` (read-only exchange-rate explorer: URL state for day, search,
                      sort, direct/inverse view and pinned currencies; the sheet-day chips live in
                      a filter drawer; a quick converter uses `GET /api/rates`; no write route),
                      `/manage/mail` (a compact Google connection card linking to Access → Google,
                      the watchlist as switchable rows with an add-watch dialog, and Poll now with the run
                      summary), `/manage/mail/messages` (the inbox: a search and status tabs plus
                      from/since filters in the URL, a compact list with a reader beside it on a desk
                      that keeps its scroll while a message is selected, and cursor Load more) and
                      `/manage/mail/messages/{ref}` (one mail
                      in the reader: the body the poll stored, status and actions — capture it now,
                      open the capture it became, ask the provider again — then attachment and one
                      folded details/timeline section), `/manage/access` — the two kinds of credential: `/manage/access/session`
                      (+ `/{ref}` for one device: its row and the journal filtered to it, one row per
                      signed-in device, searchable by the device name the user agent implies and
                      filterable to those still signed in) and `/manage/access/token` (+ `/new`, the
                      scope picker, plaintext shown once; and `/{ref}` for one token: facts plus
                      `GET /api/audit?actor_ref=`, which is "what this credential wrote", because the
                      journal already records the token's or the session's ref as `actor_ref`; the
                      list narrows on the server by `status` and `used` and on the client by name,
                      preview or scope)), `/manage/databases` (root-only list of the default and
                      named databases with the active marker, Switch, and a name + base-currency
                      Create-and-switch form; switching rotates this browser's session and cookie,
                      while every database keeps its own ledger/settings/files/worker and shares the
                      owner password and name), and the flat preferences screens: `/manage/activity` (the
                      instance-wide journal as an explorer: URL-backed search, view Timeline/Table,
                      grouping by day/kind/actor, date/kind/action/actor filters in the shared
                      drawer, four summary facts, a stacked day chart with click-to-filter, a
                      day-grouped timeline with entity icons and linked refs, cursor Load more;
                      loaded-window stats stated plainly), `/manage/appearance` (three tabs — Colours, Background,
                      Fine tune — over the device-local look: twenty-four palettes, each a complete
                      look with its own token set, motion/ornament character and matching icon
                      set, picked from cards drawn with the real tokens in a compact two-column
                      grid on phones with swatch dots and captions hidden below `sm`; the
                      Background tab picks one of twenty-nine modular scenes grouped by Sky,
                      Weather, Water, Nature, Earth & fire and Light (the original nineteen plus
                      orbit, sun, flare, aura, lava, tree, branch, leaves, droplets and ice) and
                      one of four styles — Minimalist, Glassy, Organic, Graphic; the Fine tune tab
                      controls Density, Speed and Visibility with scene-specific defaults, saved
                      per scene and reset per scene or all, all stored locally in
                      `spenicle.atmosphere` and independent of the palette)), `/manage/language` (the language: `en`, `id` or the device's own tag,
                      one drawn card each — both are preferences this browser keeps and the ledger
                      never hears about), `/assistant` (the built-in chat: provider selector over the saved OpenAI-compatible providers, conversation list, message composer, statement CSV upload through the imports draft, and Apply/Reject cards for pending `import_fixes` proposals; root only), `/manage/notifications` (enable or disable this browser, a
                      live OS-style preview in the active palette, a test notification button, and
                      the two action switches — item ready to review and new entry saved — both
                      off by default; push presentation follows the device palette and locale), and
                      `/manage/password` (rotating it signs every device out, so the screen hands
                      back a way in). `/manage` is the one hub over all of it — six grouped panels
                      (money, routine, inbox and files, access and security, this device, instance
                      and help), each item with its own icon, then the read-only instance facts and
                      the sign-out panel. The Dashboard's Total Balance plate alone carries a
                      per-browser eye toggle stored in `spenicle.balances-hidden` right beside the
                      amount; it masks dashboard money only — assets, month net/spent/received,
                      biggest-category amount and latest-entry amounts — while accounts, categories,
                      account detail, reconcile dialog and everything else always show real values. Two languages exist, `en` and `id`, held in
                      `web/src/shared/i18n` as two catalogs the client swaps with no request: the third card
                      under the language cards is how a reader picks one, and a screen is translated
                      when the slice that owns it lands — the shell, the claim wizard, the sign-in
                      screen, `/welcome`, this appearance screen, the entries list, one entry, the
                      compose form with its three intakes, the capture queue, and everything under
                      Manage — accounts, categories, payees, budgets, recurring, rules, imports, exports,
                      access, the mailbox, receipt reading, preferences and activity, Analytics and
                      the first-run tour. Feature
                      labels, option lists, statuses, event names, activity sentences, onboarding
                      groups, the update prompt, the mobile intake menu and shared primitive labels
                      all read from the catalogs rather than local English. Both catalogs use
                      plain, human wording with no internal jargon and positive prompts that
                      explain what each screen does. A failure is a sentence too: every screen asks
                      `useApiError` for one, and the API's own `message` is never rendered. What
                      stays English is the slogan, the wordmark, the preset row names and technical
                      data such as currency codes and format names (JSON, CSV). The map is
                      [`docs/plan/i18n.md`](./docs/plan/i18n.md). The shell has
                       every shell, wizard, gate and footer uses one `layoutWidth` contract
                       (`mx-auto w-full max-w-7xl px-4 sm:px-8`): header, main and footer share the
                       gutters with the atmosphere filling the viewport behind them; public/setup/
                       onboarding no longer nest a narrower frame, and only prose stays `max-w-prose`.
                       From `lg` a floating rounded-2xl header sits 10px below the top edge
                       (translucent `surface-sunken`, border/70, panel shadow, sticky, no backdrop
                       blur so the live scene stays cheap) as a `grid-cols-[1fr_auto_1fr]`: Home,
                       Entries, Analytics and Manage on the left, the Brand centred in its auto
                       column with flex centering, and the command palette right-aligned — the
                       section a subpage belongs to carries the accent, in the word and in the
                       hairline under it, because "Manage, then accounts" is one place. Below
                       `lg` a slim static top row carries `Brand` and a Search button, and a
                       five-slot bottom bar in solid `surface-sunken` carries home, entries, a new
                       entry in the middle — a plus that spreads the three intakes across one top
                       row, left / center / right, staggered with animejs, inert while shut, and
                       standing over the bar rather than dimming it (the other four slots keep
                       working) — analytics and manage. On `/ledger/new` the thumb bar sits above
                       the fixed intake stage (`z-60` over `z-50`) and its open menu backdrop sits
                       between them (`z-55`), so the plus and its three tiles stay on top of snap,
                       say and progress; status toasts remain `z-70`. The command palette (`⌘K`/`Ctrl+K` or the
                       Search button) groups screens and quick actions, accounts, payees and
                       entries; it ranks and highlights matches over label, hint and group, supports
                       arrow/Home/End/PageUp/PageDown/Enter, clear and Escape, and its panel follows
                       the active palette tokens and ornament. Sign out lives in the Manage hub. A
                       screen opens with `PageHeader`: a breadcrumb, then
                       a title that is not the last crumb read aloud again, then one sentence for
                       what the screen is for (`lg` and up only), then one transparent action. An
                       amount a person types is grouped for the eye and plain in the form — a dot
                       between the thousands in a currency with no minor units, a comma in one with
                       a fraction — so a separator never reaches the wire as a decimal comma. The
                       claim wizard at `/setup` is four steps: the password from the boot log and
                       the owner's own, the currency, the opening accounts, and the review; the
                       currency is a list of codes rather than a typed one. The footer carries the slogan
                       (`Capture. Keep. Know.`, three words for intake, ledger and insight),
                       the build's version, and — on the signed-out shell only — the repository
                       link. The look is four token layers in `web/src/styles/`: palette
                       reference values (`--ref-*`) live only in `palettes/<id>.css`, semantic
                       values (`--app-*`, bridged to Tailwind utilities as `--color-*`) carry
                       global meaning, shared primitives use `--ui-*` component tokens and
                       feature slices use `--feature-*` tokens; palette
                       (`spenicle|dracula|catppuccin|gruvbox|nord|solarized|rose-pine|tokyo-night|kanagawa|everforest|monokai|ayu|snowfall|rainfall|terracotta|daybreak|afterglow|midnight|moonlit|meadow|riviera|cinder|velvet|harbor`, `spenicle.palette`) is the palette choice on `data-palette`, each preset a complete fixed look with its own motion, ornament, glow and elevation tokens (`--app-motion-*`, `--app-ornament-*`). The background is separate: `AtmosphereProvider` stores `{scene, profiles}` in `spenicle.atmosphere` (palette changes keep an explicit scene; an untouched browser follows the palette's suggested scene), and `app/layouts/atmosphere/` loads one lazy three.js canvas with a per-scene GLSL module under `scenes/` plus `shader-common.ts` shared primitives and `styles.ts` for the four style treatments. It supports 29 scenes, per-scene Density/Speed/Visibility profiles, square grids measured on the shorter screen edge so portrait stays rich, a render pixel budget and 30 fps cap on touch, transform/opacity-only CSS motion (static soft orbs, no animated blur, no shell backdrop blur, only the selected preview's sheen), scene/style/control updates in place with context-loss recovery, paused on hidden tabs, still under `prefers-reduced-motion`; the final scene alpha is capped at 0.30 and the CSS fallback has three drifting/blending aura orbs and mobile-sized positions. A palette-specific icon set and manifest
                       under `web/public/palettes/<id>/` — transparent favicon and notification
                       badge, opaque installed icons (`icon-192`, `icon-512`, `icon-maskable-512`,
                       `apple-touch-icon`) filled with `--ref-surface-sunken` matching the
                       manifest `background_color`/`theme_color`, shared manifest `id`/`scope` `/`
                       and a static root `web/public/manifest.webmanifest`; `index.html` swaps the
                       same links including manifest before first paint, `PaletteProvider` keeps
                       them swapped and tells the service worker the palette (and `LocaleProvider`
                       the language) so push icons and text follow the device; every browser-local
                       preference uses `useBroadcastStorage` (`shared/hooks/use-broadcast-storage.ts`),
                       which writes localStorage, broadcasts the key and raw value, keeps a
                       `storage` event fallback and applies remote values, so palette, atmosphere, font,
                       language, dashboard privacy, ledger view and rate favourites changed in
                       one tab apply in all other open tabs immediately, and appearance adds
                       an installed-only note when an iPhone/iPad icon needs remove-and-readd;
                       `Brand` draws the mark with palette tokens; the same
                       tokens drive panels, popups, buttons, navigation, toasts, charts and empty
                       states, all guarded by `prefers-reduced-motion`; Spenicle is the default,
                       Catppuccin Mocha and Gruvbox Dark are canonical dark palettes, behind two
                       self-hosted fonts
                       (Inter/JetBrains Mono by default, with eight device-local typography pairs on `/manage/font`)
                       and the base layer. A screen composes `Panel`, `Field`,
                       `Button` and `Text`, inside a feature slice: `web/src/features/<name>/`
                       owns `api.ts`, `queries.ts`, `model/`, `components/`, `pages/`, `copy.ts`
                       and an `index.ts` public surface. Features import one another only through
                       that index, and `web/src/app/router/` lazy-loads each page. Shared code
                       lives in `web/src/shared/` (`ui/primitives`, `lib`, `api` with the client,
                       contract types, `unwrap`, query client and optimistic writes, `hooks`,
                       `i18n`, `constant` and `test`); the shell lives in `web/src/app/`
                       (`router`, `layouts`, `providers`). `AppProvider` gates on `/api/bootstrap`
                       before any screen renders and never reads `/api/meta`; `AuthProvider` owns
                       the credential state; and `LocaleProvider` owns the language, mounted above
                       both so the claim wizard is translated before any credential exists.
```

The binary is a cobra CLI. `spenicle http` serves the API, `spenicle worker` stages
recurring captures, runs retention/GC and intake, renders exports and opens no port, and
the hidden `spenicle all` runs both in one process for local development. Each command
owns its composition root: `cmd/http/http.go` and `cmd/worker/worker.go` mount the
command and call `telemetry.SetIdentity` before `config.Start`; `handler.go` next to each
one builds `handlers.Deps` / `handlers.Runner` from the shared graph (config, logger,
store + migrate, sealer, settings, ledger, rates) in `internal/common/config/process.go`.
An unknown subcommand is cobra's usage error and exit code 1.

### Two processes, one SQLite file per database

`http` and `worker` are separate OS processes on the same database (the default tree or a named
`./data/databases/<name>` tree), so every database's write path
is designed for it: the DSN carries `_txlock=immediate`, which takes the write lock
when a transaction begins instead of upgrading mid-transaction (that upgrade is what
turns into `SQLITE_BUSY` between two processes), `busy_timeout(5000)` keeps the loser
waiting rather than failing, WAL lets readers proceed during a write, and migrations
re-check `schema_migrations` inside the transaction, so two processes booting at once
apply each version exactly once. Switch to WAL is the one statement `busy_timeout`
does not queue for, so `sqlite.Open` retries a locked connection for a couple of
seconds: a fresh file can be opened by both processes at once without one of them
dying. The result is one writer at a time across the container, never two: anything
that needs more than that is a design-doc change.

Rules that keep it pluggable:

- Every directory has a root file that presents **only its interface**
  (`repository.go`, `ledger.go`, `entity.go`, `uat.go`, `sqlite.go`). A second adapter
  is one new implementation, not a new call site.
- Dependencies point inward: `cmd` → `module` → `entity` + `repository` contracts.
- Validation is declarative at every boundary. An outer-world struct — a request body,
  registry per package enforces it (`internal/common/validating` for every request and
  query struct, `internal/common/config` for the config). Handlers call
  `bindBody`/`bindQuery`/`bindPath`; nothing parses a number by hand and no struct is
  declared inside a function. `writeInvalid` turns the failure into `422` and the
  `validating` code table promotes a field failure back to the domain code a client
  branches on (`unknown_currency`, `invalid_postings`).
  A date or an amount is parsed in exactly one place: `validating.Day` and
  `validating.Money`, used by `binding` and by every handler. A store may still parse a
  column it is scanning back (that is corrupt data, not a bad request) and nothing else.
- **No thin wrappers.** A function whose whole body delegates to another one to default
  a single argument (`CreateAccount` → `CreateAccountWithParent(…, "")`) is deleted and the
  caller passes the argument. Two names for one write is a second thing to keep in step, and
  a reader has to open both to learn which one is real. The same applies to a one-line
  `openToEveryone`-style guard: pass `nil` and let the caller branch.
- The code documents itself. No comment restates what a name already says, and no
  method carries a doc comment. The only comments left are the package doc comment
  (`revive` requires it), toolchain directives — `//go:embed`, `//go:build`, and
  `//nolint` with its reason — and the swagger annotation block above a handler. That
  block is metadata, not prose: it is what `tools/openapi` reads to publish a route,
  which is why it cannot start with the symbol name or end in a period, and why the
  three style linters that demand both are switched off for `cmd/http/handlers/`.
  Anything worth explaining about *why* lives here or in `docs/`.
- Every method that crosses a boundary takes `ctx context.Context` first and opens one
  span named after the layer: `Repository.Sqlite.InsertEntry`, `Module.Ledger.Post`,
  `Handler.Entries.Post`, `Common.Seal.Seal`. There is exactly one
  `context.Background()`, in `cmd/root.go`, wrapped in `signal.NotifyContext`;
  everything derives from it. Pure value code (`entity` validation, `clock`) takes no
  context and opens no span.

## Commands

```bash
make hooks      # install the git hook (build + lint + test + UAT before commit)
make build      # bin/spenicle, no SPA
make dev        # go run -tags web . all (SPA on :8080, writes to ./data)
make dev-api    # the API alone, SPA embedded, ./data
make dev-worker # the worker alone, same database
make dev-web    # the SPA dev server on :5173, proxying /api to :8080
make stop       # kill whatever owns :8080, printing its pid and cwd
make fresh      # stop, rm -rf ./data, rebuild the SPA, then make dev
make check-fresh # assert GET /api/bootstrap answers setup_completed:false
make test       # unit and integration tests (UAT has its own target)
make uat        # the Gherkin suite plus the containerised mock services (needs Docker)
make uat-snapshots   # rewrite snapshot files, then review the diff
make cover      # coverage over the whole module; -coverpkg makes the UAT count
make fmt        # gofmt the tree
make openapi    # regenerate openapi.json from the handler annotations
make web        # build the SPA into web/dist
make web-check  # the SPA's gate: tsgo, oxlint, oxfmt --check, file-size cap, vitest
make web-types  # regenerate the SPA's typed client from openapi.json
make lint       # all four groups; every one must stay at 0 issues
make lint-fix   # safe automatic fixes (style, then correctness)
```

`make dev` and `dev-api` rebuild `web/dist` when a source is newer than the bundle, because
`go run -tags web` embeds it at compile time and would otherwise serve the previous UI.
`make` with no target lists the entry points; `make` is the only build file (`dev.mk` is gone).

`mise.toml` pins the local toolchain: `go` from `go.mod`, `golangci-lint` from CI,
`lefthook` for the hooks, and `node` + `pnpm` for `web/`. Run `mise install` once per
clone; `make` stays the entry point.

`lefthook.yml` wires the checks into two hooks: `pre-commit` runs lint, build, test and
UAT in that order, `pre-push` runs build and UAT only; install it with `make hooks`.
Agents that commit must run the checks themselves anyway — CI is the judge, the hook is
the convenience.

Run `make lint`, `make test` and `make uat` before you call anything done. All four
lint groups report `0 issues` today; a new finding is yours to fix, not to silence —
unless it is a documented false positive, in which case use the narrowest `//nolint`
with a reason string.

Lint is four configs, not one, on purpose: `tools/lint/{correctness,style,security,performance}.yml`.
There is deliberately **no root `.golangci.yml`** (the union drifts). CI runs them as
four steps in one `lint` job; each step uses one config and all four report, so a style
failure cannot hide a security failure.

## Environment

Un-prefixed, all optional except `APP_SECRET`. Secrets and identity come from the
environment; every *limit* has a default in `internal/common/config/config.go` and an
override, so the nine limit variables (`APP_MAX_BODY_BYTES`, `APP_ARTIFACT_MAX_BYTES`,
`APP_IMPORT_MAX_BYTES`, `APP_ARTIFACT_RETENTION`, `APP_MAIL_RETENTION`,
`APP_EXPORT_RETENTION`, `APP_WORKER_INTERVAL`, `APP_HEALTH_TIMEOUT`,
`APP_IMPORT_COMMIT_CHUNK`) are the only ones a
self-hoster may need to touch without a rebuild. The listen address (`:8080`), the data
directory (`./data`), the DB path, the artifact and export
stores and every timeout are constants in `internal/common/config/config.go`.

| var | default | meaning |
|---|---|---|
| `APP_SECRET` | **required** | ≥ 16 bytes; seals sensitive columns, identifies the database |
| `APP_TIMEZONE` | `UTC` | IANA name for every calendar decision (the worker's "today"); set once, at the first boot |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | — | OTLP/HTTP collector for all three signals (spans, metrics, logs); empty = all three are no-ops. A port in the URL wins; without one `https://` means 443 and `http://` means the collector's 4318 |
| `APP_TRUSTED_PROXIES` | — | comma-separated proxy IPs/CIDRs whose `X-Forwarded-For` is trusted for client-IP rate limits; empty trusts only the direct peer |

Extraction is product config, not an env var. The root-only `GET`/`PATCH`/`DELETE
/api/settings/extraction` routes save several provider entries (a key, a `schema_id` for SnapToJSON,
and an optional model each) under the sealed `extraction` setting with one active;
`GET`/`PATCH`/`DELETE /api/settings/snaptojson` stay as a SnapToJSON alias over the same map (its
PATCH takes both `api_key` and `schema_id`), and the legacy `snaptojson` row is read as fallback
until the first new save. Provider base URLs are fixed server-side presets. Responses never carry
a key, and the key is never echoed, logged, or written to the journal. Both processes resolve the
saved providers on their next pass through `config.Router`; a capture is polled with the provider
recorded on its `extraction_rail`, so the active provider can change without misrouting a queued
job. The prompt, embedded draft schema
(`internal/repository/extraction/draft`) and validation are backend-owned (`draft-v1`); BYOK
supplies provider, the SnapToJSON schema ID and model only.

`APP_SECRET` is mandatory: `config.Load` fails without it, and `EnsureBaseline`
fails when its fingerprint does not match `settings.secret_fingerprint`. There is no
in-place reset: a changed secret means restoring the original, or starting over with
a fresh database (delete `spenicle.db`; the next boot migrates and seeds it). The
sealed capture payloads are unrecoverable without the old key; the ledger is
plaintext and survives either way.

The base currency is **not** an environment variable: it is the sealed JSON row in
`settings` (`entity.Settings`), owned by `module/settings`. It is chosen once, by
`POST /api/setup`, which locks it even when the request carries no opening accounts; a
legacy database with entries is already locked.

**There is no open mode.** The first boot writes the owner row with a password it
generates, and prints it **once** — to the process log, at `warn`, with the owner ref
beside it (`ensureOwner` in `internal/common/config/process.go`). That line is the only
place the plaintext exists. From that moment a reachable container answers nothing without
a credential, and the front door is the wizard at `/setup`: its first field takes that printed
password, exchanges it for a session, and the wizard then replaces it with the
owner's own, in the same transaction that locks the base currency and posts the opening
balances. A boot that already has an owner row prints nothing. Lose the printed password
before finishing onboarding and the only way back is a fresh database — which costs the
sealed receipts, so finish the wizard. `GET /api/bootstrap` publishes `setup_completed`
and nothing about who may walk in.

**The password lives in `users`, a signed-in device in `sessions`.** `module/auth` owns
both: the owner row carries the PBKDF2 hash, one `sessions` row per device carries an HMAC
digest of the credential (under `APP_SECRET`) in an HttpOnly `spenicle_session` cookie
(`SameSite=Lax`, 90-day sliding expiry, rewritten at most every five minutes), and a
password change rewrites the hash and revokes every session in the same transaction.
`identify` in `cmd/http/handler.go` resolves exactly two credentials and no third: an
`Authorization: Bearer` header, which is an agent's API token and reaches only the scoped
routes it names, and the `spenicle_session` cookie, which is the browser and is the root
credential. **An explicit header outranks the cookie**: a request that names a token is
judged on that token, so a revoked one is refused instead of quietly falling back; a present
but malformed or empty `Authorization` is `401 unauthorized`, never a cookie fallback. Password
checks (sign-in, password change and database create/switch confirmation) share a bounded
in-memory limiter — 5 failed attempts per client IP and 15 overall per minute, at most 2
concurrent PBKDF2 checks — and answer `429 rate_limited` with `Retry-After`; it resets on
process restart. The instance password is never a header — it only ever buys a session at
`POST /api/auth/sign-in`. `POST /api/auth/sign-out` revokes one device, and `GET /api/sessions`
with `POST /api/sessions/{ref}/revoke` is how the others are ended.

Public routes read no credential at all: the probe `/healthz`, the boot state
`/api/bootstrap`, the generated schema `/api/openapi.json`, the Google callback and the auth
entry points (`sign-in`/`sign-out`/Google redirects) — which is why the shell can tell a fresh
instance from a sign-in screen before it holds anything and an agent can read the contract
before it holds a token.

All Google routes live under `/api/google`: the root-only `GET /api/google` combined status,
`POST /api/google/client`, `POST /api/google/mailbox/authorize`,
`POST /api/google/mailbox/revoke`, `POST /api/google/signin/link` and
`POST /api/google/signin/unlink`, plus the public `GET /api/google/signin` redirect and the one
browser callback `GET /api/google/callback`. The `module/google` package owns the shared sealed
Google OAuth client (`settings.google_client`), OAuth state and the linked owner Google subject
(`settings.google_signin`); its signed state carries the purpose (`mailbox|login|link`) and is
bound to the short-lived HttpOnly `spenicle_google_state` cookie (path `/api/google`). One
redirect URI is registered on the Google client: `<origin>/api/google/callback`. The
`connections` module owns only the mailbox grant row and consumes `module/google` through its
`OAuth` port. Status responses aggregate `{client, signin, mailbox}`; every mutating route answers
the same document. Google sign-in is additive and off by default: the root password always works,
`/api/auth/sign-in` is unchanged, and the login screen shows Continue with Google only when the
client and a linked subject both exist. `/api/bootstrap` publishes only the boolean
`google_signin_enabled`. Login/link/mailbox callbacks validate the state cookie; a successful
login matches the stored Google `sub` (no email-only auto-link) and issues the same session
row/cookie via `Module.Auth.Issue`, then redirects to `/?google=signed-in`, which the SPA
consumes before the route guard to remember the HttpOnly session, so rotation revokes Google
sessions too. A successful mailbox callback redirects to
`/manage/access/google?google=mailbox-linked`; link success redirects to
`/manage/access/google?google=linked`. `/manage/access/google` explains that a Testing OAuth app
only authorizes Google accounts listed as Test users (or a published app; a Workspace admin may
still block it), offers **Change account** while linked (the link flow replaces the stored
subject only when the callback succeeds), and logs Google's refused `error` code;
`/?google=denied` names the blocked/cancelled possibilities and the password fallback. A login
callback for a different Google subject rejects the attempt, revokes and clears any existing
session cookie, and the SPA clears its local session memory on `/?google=unlinked|denied|failed`
before the guard, so an old session cannot paper over the rejection; link and mailbox failures
return to `/manage/access/google` with the alert. `/manage/mail` links to the unified Google page.

Named databases are managed by the root-only `/api/databases` routes and the `/manage/databases`
screen. `default` stays `./data/spenicle.db`; each name is a separate `./data/databases/<name>/`
tree with its own SQLite file, artifacts, exports, imports, icons, settings, ledger and worker
loop. The owner password hash and display name are copied from `default` when a database is
created and synced to every database on password change, setup or rename; `spenicle_db` (HttpOnly,
SameSite=Lax, one year) selects the active database for a browser, and `POST
/api/databases/switch` creates a fresh session inside the target database, revokes the old session
and sets both cookies. Both `POST /api/databases` and `POST /api/databases/switch` require the
owner `password` field as confirmation before any create/switch/cookie change; wrong password is
`403 invalid_password` (never `401`, so the browser client keeps its valid session), and the
frontend asks in a dialog before Switch or Create and switch. This added `password` to bodies that
shipped in v1.15.0; older callers without it get `422 invalid_request`. Other tabs share the
active database, and API tokens remain per database.

An instance claimed by an older build keeps its password: `settings.MigratePassword`
reads the hash out of the sealed settings blob and rewrites that row without it, then
`auth.AdoptLegacyPassword` writes the owner row with the hash verbatim. Both are
idempotent and keyed on the owner row being empty, so a restored database migrates
instead of locking you out — `ensureOwner` only generates a password when both come back
empty. `POST /api/setup` renames that row and replaces its hash in one update; it never
inserts a second one, because two owner rows would leave the printed password working.

Everything else is a token — a named, scoped, non-root credential (`module/tokens`).
Only the HMAC digest of the plaintext under `APP_SECRET` (`sealer.Digest`) is stored,
plus a masked preview (`spl_ab12…9f3c`) so two tokens are told apart; the plaintext
exists exactly once, in the `201` that created it. A token answers a route only if the
route lives in the scoped mux and the token carries the scope that route was registered
with (`groups.scoped.route(scope, pattern, handler)` — one line per route, no second
table); the root-only mux (`/api/tokens*`, `/api/password`, `PATCH /api/settings`) is
unreachable for a token, so a token can never mint a token. `admin` and `*` cover every scoped route.
Revoking is `POST /api/tokens/{ref}/revoke`: a token is never deleted, `revoked_at`
stamps it, the row and its journal entries stay and the credential stops working. The
middleware stamps `last_used_at` at most once a minute (the write is best-effort and never fails
an authenticated request), and the listing filters on it (`?status=active|revoked&used=used|never`).
Every response carries `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`,
`X-Frame-Options: DENY`, `Content-Security-Policy: frame-ancestors 'none'` and a same-origin
`Permissions-Policy`; an unsafe request with a mismatched `Origin` is `403 forbidden`, while a
preflight still answers `204` without CORS headers for a foreign origin.

Uploaded capture artifacts live **outside** the database, under
`./data/artifacts/<sha[0:2]>/<sha[2:4]>/<sha256>`: the bytes are gzipped when the
content type is compressible (`text/*`, `application/json`, `application/xml`,
`application/pdf`), encrypted with AES-256-GCM under a key derived from `APP_SECRET`
(HKDF-SHA256, info `spenicle/artifact/v1`), and the plaintext sha is the additional
authenticated data. The `artifacts` row keeps only the metadata, so a deleted file is a
missing document, never a broken capture. The worker reclaims the artifact of a
`rejected` capture once it is older than `ArtifactRetention` (default `720h`, 200 rows
per run) and stamps `deleted_at`, which is what makes the download route answer `410`.
`ArtifactMaxBytes` (default `10 << 20`) is the upload ceiling the API refuses above;
multipart capture bodies are capped at that limit plus envelope slack (JSON uses the strict
`MaxBodyBytes` binder); `ArtifactDir` is `DataDir/artifacts`, so none of the three is an
environment variable. Data directories are created `0700` and SQLite, artifact, export, import
part and icon files are `0600`, tightened when stores open.

**Statement import is two-phase, and the file is the client's.** `POST /api/imports`
takes a multipart `file`, a `idempotency_key` (≤ 64) and an optional `account_ref`, parses a
CSV whose header is exactly `occurred_on,amount_minor,description`, and writes a
**draft**: `import_batches` plus one `import_rows` row per line, in one transaction, with
the bytes put through `internal/repository/filestore` and only `file_hash` kept on the
Nothing reaches the ledger until `PATCH /api/imports/{ref}` takes one body action — the
review endpoint is a single route with two actions, not two routes. `commit` posts the
rows the user marked `accepted`, each with
`idempotency_key = import:<file_hash>:<batch_ref>:<row_index>` and `source = statement`,
which is what makes a replayed commit a no-op; `reject` closes
the draft and keeps the evidence, and its optional `reason` (≤ 1000) is stored on the
event, never on the batch row. `import_events` is the append-only log of every
transition — `uploaded`, `resumed`, `conflict_refused`, `row_edited`, `row_accepted`,
`row_skipped`, `committed`, `rejected`, `expired` — written inside the service paths
(`actor = user`) and by the worker GC (`actor = worker`), and read back through
`GET /api/imports/{ref}/events` with the shared envelope. Clash detection runs once, at
upload, and is deterministic: `already_imported` (that row's `idempotency_key` is already in
the ledger), `duplicate` (same day, currency and absolute amount, with a posting on the
batch account), `possible_duplicate` (same amount and currency within 3 days),
`invalid_row` (the line does not parse). A row with any clash defaults to `skipped`;
`PATCH /api/imports/{ref}/rows/{index}` takes absolute values only, so a retry changes
nothing, it bumps `expires_at`, and it stamps `edited_at` once with the accumulated
`edited_fields`. Retention: a `draft` lives `24h` past its last edit and the worker
drops exactly those — rows, blob and one `expired` event, 50 per run — while a
`committed` or `rejected` batch keeps its rows, blob and events forever. Content-addressed blob
GC removes a file only when no other live artifact, import batch or ready export references the
same hash (`AnotherLiveArtifactBySHA`, `AnotherImportBatchByHash`, `AnotherExportByHash`).
`idempotency_key` is the idempotency key: the same key with the same bytes resumes the draft (`200`), the
same key with different bytes is `409 import_conflict`, replaying the same review action
is `200` with the current batch, and the other action or a row edit on a terminal batch
is `409 import_closed`.

One thing is deliberately **not** an environment variable: whether the binary serves the SPA.
`web/assets_web.go` (`//go:build web`) embeds `web/dist`, `web/assets_off.go` returns nothing,
and the release images pick the tag per target (`latest` embeds, `server`/`cli` do not). The
Dockerfile's `APP_WEB` build arg is our switch only and refuses `off` for the full image — a
self-hoster cannot turn a UI on in bytes that are not there.

Only those thirteen are environment variables. **Every other knob — listen address, data
dir, DB path, HTTP timeouts, shutdown budgets, `/healthz` timeout, request body cap, pool
sizes, service timeouts, artifact dir, retention and size cap, export dir, retention and
stale window, import body/row caps and commit chunk, service name (also the tracer name) —
has its default in `internal/common/config/config.go`**, and the resulting value object is
`entity.AppConfig`. No viper, on purpose: thirteen variables and one file beat a precedence
chain nobody can predict. A new knob means a new constant and field in those two files,
nothing else; removing one means deleting the constant, the read and the field.

`GET /api/bootstrap` is the public boot read, and `/api/openapi.json` is the public
schema: the embedded `openapi.json` (OpenAPI 3.1) generated with the handler annotations and
route table, sent with `Cache-Control: no-cache` so an agent can discover every route before
it holds a credential. The other public read is the one a client uses before it holds a
credential: `setup_completed` (the setup marker, which is what sends a client to the
onboarding wizard), `base_currency`, `timezone`, `artifact_max_bytes` (the upload ceiling, so
a client refuses an oversized photo before sending it), the capability flags and the boot
state — `version` (`<tag>+<sha7>`), `started_at`, `schema_version` and `worker_last_run_at`
(RFC3339, empty until the worker finishes a run). No account, no secret and no hint about
whether the instance has an owner: it always does. That is how a running container proves it
is the build you think it is.

`/healthz` is a probe and nothing else: `status` and `version`. `200` means the store answered
its ping, `503` means it did not. Everything else it used to publish moved to `/api/bootstrap`,
and the sealed secret's fingerprint moved to `GET /api/meta`, where a credential is required —
a 16-hex fingerprint is not the secret, but it is not a public fact either. The heartbeat is the
`worker_last_run_at` row the worker writes into `settings`, so the `http` process reports it
even though it never runs the worker itself.

The way out is a job, not a request. `POST /api/exports` writes a `queued` row and
answers `201`; the worker claims it, renders the ledger through `internal/module/export`
(one JSON document, or a zip of CSV sheets plus `summary.json` and `manifest.json`),
stores the bytes in the **export store** (`ExportDir`, `./data/exports`, a second
`filestore.Store` next to the artifact one) and marks it `ready`. `GET
/api/exports/{ref}/download` streams that blob and records a `downloaded` event;
`GET /api/exports/{ref}` and `GET /api/exports` are how a client watches the queue.
The document is refs only, no sealed value, and byte-identical for the same data, and
`summary` beside `data` carries the balances, the months and the categories the screen
wants without recomputing them. `export_events` mirrors `import_events`: `queued`,
`resumed`, `started`, `completed`, `failed`, `downloaded`, `expired`, `swept`, with
`actor = user` for the API paths and `actor = worker` for the claim, the sweep and the resume: a job left `running` by a restart is put back to `queued` before the worker claims, with a `resumed` event, so the document is produced instead of being failed. A
`idempotency_key` replay returns the same job (`200`); the same `idempotency_key` with another
`format` is `409 export_conflict`. A `running` job older than `ExportStaleAfter` is
failed (`swept`), and a `ready` job past `ExportRetention` (default `720h`, a month)
loses its blob **from the export store** and answers `410 gone` — 20 of each per run, and
a blob that is already gone is not an error.

`POST /api/imports` also takes a **chunked** upload: send `chunk_index` + `chunk_total` and the
handler appends to `./data/imports/<sha256(idempotency_key)>.part`, records the chunk in
`import_uploads`/`import_upload_chunks` idempotently, answers `202` with the progress and
assembles the draft on the last chunk (`409 import_conflict` when the total disagrees,
`409 import_closed` for a finished upload). A commit is chunked too: the batch is flipped
`draft → committing` with a compare-and-swap, accepted rows post in chunks of
`ImportCommitChunk`, one `committing` event per chunk records `rows_done`/`rows_total`, and
a replayed commit resumes from the rows whose ledger `idempotency_key` is still missing. A row
edit while `committing` is `409 import_committing`.

The worker runs on three cadences. Every `APP_WORKER_INTERVAL` (default `1h`) it does ten things,
in this order: queue a capture for each due recurring rule (never an entry), reclaim the artifacts
of rejected captures, drop expired import drafts and `open` uploads older than 24h, claim up to 5
export jobs and sweep the queue, clear the body of mail past `APP_MAIL_RETENTION` while keeping the
row (`Module.Intake.Sweep`), prune terminal Web Push outbox rows older than 7 days
(`Module.Notifications.Prune`), keep the reference-rate sheet on the newest business day
(`Module.Rates.Refresh` when the newest stored sheet is older than the last TARGET weekday, at most
one attempt a day, stamped in `settings.rates_checked_on`), refresh the query planner's statistics (`PRAGMA optimize`, where
SQLite decides which tables have moved enough to re-`ANALYZE`), check SQLite integrity, balanced
entries and clean account balances (`Repository.Sqlite.IntegrityCheck`), and stamp the heartbeat
it reports as `worker_last_run_at`. Between those runs it works the capture queue and the mailbox on their own
cadences: every `handlers.ExtractionEvery` (5s) it submits what nothing has claimed yet — the
document when the capture has one, the dictated sentence as `dictation.txt` when it does not
(`Worker.Captures.Submit`), every `handlers.PollEvery` (20s) it asks about the ones the rail
accepted (`Worker.Captures.Poll`), every `handlers.IntakeEvery` (15m) it polls the mailbox
(`Module.Intake.Poll`), which queues captures and never posts an entry, and every
`handlers.NotificationEvery` (5s) it delivers due Web Push outbox rows through
`Module.Notifications.DeliverDue` (one row per subscription, five attempts with capped backoff,
404/410 revokes the subscription, past-expiry rows never send). It is separate from the
hourly tick on purpose: the provider reads `after:` as a date, so the handle diff is what makes a
poll exact and the cadence is what makes a mail fresh. The submission in the request that stored
the document is what
an interactive capture waits on (`Module.Captures.SubmitNow`); the sweep is the net under a mailbox
poll, a recurring rule, and a claim whose holder died before the rail answered — retried once
`ExtractionClaimStale` (10 minutes) has passed, which is what keeps a crashed request from parking a
capture forever. Both stay silent when there is nothing to do. Every calendar
decision the worker makes ("today", the due comparison, the business-day shift) runs in
`APP_TIMEZONE`, not UTC.
Statistics are a correctness issue, not a tuning knob: without them the planner reads the
schema blind and picks the wrong index for the register listing (`ix_entries_reversal_of_ref`
instead of `ix_entries_occurred`, plus a sort) and for the month roll-up. The store exposes
it as `OptimizeStats`; nothing else writes `sqlite_stat1`.

## Observability

Three signals, one vocabulary, no per-request guesswork.

Status: all three signals are wired. Spans (`telemetry.StartSpan`, one per boundary method), the
`otelhttp` transports on every vendor client, the metric instruments, the context logger
(`internal/common/logging`) and the provisioned dashboard in [`config/grafana/`](./config/grafana/observability.json)
exist today, and one trace crosses the two processes: an inbound `traceparent` is extracted,
`POST /api/exports` and `POST /api/imports` keep it on the job row, and the worker resumes it before
that job's span. [`docs/observability.md`](./docs/observability.md) is the how.

Rules that bind every change:

- **Logging goes through one context-aware logger.** `internal/common/logging`, package
  `logging`: `logger.Info/Warn/Error/Debug(ctx, msg, attrs…)` on a `*logging.Logger` built with
  `logging.New(component)`. Each record carries `component` (`http|worker`) and, when the context
  holds a valid span, `trace_id` + `span_id`, so a log line is always joinable to its span.
  Attributes are typed `slog.Attr`, never `...any`, so keys stay consistent. The level is not
  configurable: `Debug` for hot-loop detail, `Info` for branch outcomes and lifecycle (`no
  categories found`, `recurring run finished`), `Warn` for degraded-but-recovered (vendor down,
  sweep, retry), `Error` only when a request returns `5xx` or work is dropped.
- **One span per boundary method, none in pure code.** Every exported *and* private method that
  crosses a layer or does I/O opens exactly one span named `<Package>.<Receiver>.<Method>`
  (`Handler.Entries.List`, `Module.Ledger.Post`, `Repository.Sqlite.ListEntries`,
  `Worker.Recurring.Run`); validation, formatting and other pure functions open none. Outgoing
  HTTP clients (ECB, SnapToJSON, OpenAI) go through `otelhttp.NewTransport`, so a vendor call is
  a child span with its real status.
- **Attributes come from one constant set** in `internal/common/otel` (`telemetry.AttrVersion`,
  `AttrComponent`, `AttrRef`, `AttrJob`, `AttrRows`, `AttrOutcome`, `AttrOperation`,
  `AttrSource`, `AttrKind`, `AttrClashKind`) plus the semantic conventions where they exist
  (`http.request.method`,
  `http.route` as the *template*, `http.response.status_code`, `db.system=sqlite`,
  `db.operation`). `telemetry.StartSpan` stamps `spenicle.version` + `spenicle.component` on
  every span, so no call site repeats them; `telemetry.Ref` tags the current span. Kinds belong
  in attributes, never in the span name.
- **`http` and `worker` are separate processes**, so they cannot share a trace by accident:
  they share the attribute vocabulary, the same panels, and each opens its own root span
  (`Worker.Recurring.Run` per tick). Jobs do not carry a caller's `traceparent` today, so
  join a cross-process job by ref and time window until the propagation column and
  remote-parent resume land.
- **Metrics are prefixed `spenicle.`**, dotted lowercase, units in the instrument option and
  never in the name (`_seconds`, `By`, `1`): `spenicle.http.server.requests|duration|in_flight`,
  `spenicle.worker.runs|items|run.duration`, `spenicle.entries|postings`,
  `spenicle.captures.transitions`, `spenicle.imports.rows|clashes`, `spenicle.mail.messages`,
  `spenicle.notifications.delivery`, `spenicle.exports.bytes`,
  `spenicle.sqlite.locked`, plus `otelruntime`. A histogram carries explicit bucket boundaries
  in the unit it records — the SDK default is the millisecond ladder, which collapses every
  request under five seconds into one bucket and makes `histogram_quantile` report the bucket
  instead of the server. Attributes are bounded enums only (`job`,
  `outcome`, `operation`, `source`, `clash.kind`, `http.route`); a ref, a name or an amount in
  an attribute is a defect. Lock losses are recorded on `open`, `begin`, `write` and `commit`.
- **The dashboard and its alerts are code**:
  [`config/grafana/observability.json`](./config/grafana/observability.json) holds the
  provisioned JSON, [`config/prometheus/alerts.yml`](./config/prometheus/alerts.yml) holds the
  SQLite contention rules, and [`docs/observability.md`](./docs/observability.md) explains the
  OTLP wiring, the metric table and how a `trace_id` joins a log line to its span, so a panel or
  an alert changes like any other diff.

## Dependencies

The direct requirements in `go.mod` earn their place: `spf13/cobra` for the CLI (a root
command, `http`, `worker` and the hidden `all`), `go-playground/validator` for the
declarative `validate` tags, `modernc.org/sqlite` as the cgo-free driver,
the OpenTelemetry modules for traces,
metrics and their instrumentation (`otelhttp` on every vendor client, `runtime` for the Go
collector), `cucumber/godog` and `testcontainers-go` for UAT, and `go.uber.org/mock` for the
generated mocks (`mockgen`, pinned by `tools/tools.go`), and `swaggo/swag/v2` for the
OpenAPI document the annotations above each handler are rendered from. `config.Router` resolves
the saved extraction providers on each pass and builds a SnapToJSON or OpenAI-compatible client
from the static catalog. A new dependency needs a reason in the MR, not a `go get`.

## Testing

- Unit tests sit next to the code they test (`internal/entity/money_test.go`,
  `internal/repository/sqlite/store_test.go`). Use `t.Context()`, never
  `context.Background()`.
- The CI `test` job also runs `go test -race ./cmd/http/... ./internal/module/...
  ./internal/repository/sqlite/...`. The route guard matrix reads `Routes()` and checks every
  public/root/scoped entry against the real middleware; the concurrent create tests fire
  parallel duplicate `POST`s for entries, captures and exports and assert one row + replay
  statuses + one ref, no 500. `internal/module/architecture_test.go` asserts no module
  imports a sibling module, and the SQLite query-plan test pins the three hot index paths
  (`entries`, `postings`, `captures`). Entry name resolution fetches only the accounts and
  payees its page references, and the SQLite adapter scans every query through `scanRows`/
  `scanEach`.
- **Table-driven tests are mandatory** for anything with more than one case: one `tests :=
  []struct{ name string; ... }` slice, `t.Run(tc.name, ...)`, no repeated arrange blocks. A
  single happy-path assertion does not need a table; a second case does.
- **Interfaces are mocked with `go.uber.org/mock`** (`gomock`), never by hand. Generate with
  `//go:generate go run go.uber.org/mock/mockgen -source=<file>.go -destination=mocks/<file>.go
  -package=mocks` next to the contract, run it with `make mocks`, and commit the generated
  file. `tools/tools.go` pins the generator version (build tag `tools`), which is also what
  keeps it in `go.mod`. Hand-written stubs already in a test may stay until that test is
  touched; new ones are not accepted.
- UAT is Gherkin via godog, over the **real** handler and a **real** SQLite file in a
  temp dir — no mocks. Steps are generic (`I send a POST to "/api/entries" with:`,
  `the response JSON matches the snapshot "..."`), so a new endpoint usually needs no
  new step. `{{account:Cash}}`, `{{ref}}` and `{{bodyhash}}` expand from the scenario
  so far.
- The suite is one `uat` package split by topic: `steps.go` wires every regex,
  `steps_requests.go`, `steps_responses.go`, `steps_fixtures.go`, `steps_snapshots.go`,
  `steps_vendors.go`, `steps_worker.go`, `steps_exports.go`, `steps_imports.go` and
  `steps_boot.go` hold the steps, `world.go` the scenario state,
  `world_boot.go`, `world_graph.go`, `world_http.go`, `world_database.go` and
  `world_worker.go` its plumbing, and `snapshot.go`, `snapshot_compare.go` and
  `snapshot_export.go` the snapshot machinery.
- Every response is asserted as a whole body — there is no field-path step — and the
  status step carries the intent. The compare runs the contract invariants over the
  body first (no `id` key, 32-hex refs, money as strings), so a snapshot cannot bless
  a leak.
- Snapshots: `the response JSON matches the snapshot "x"` compares
  `uat/snapshots/api/x.json`; `the database matches the snapshot "x"` dumps the
  allow-listed tables to `uat/snapshots/db/x.json`. Timestamps, refs (also inside
  prose), sealed envelopes, the build version and the secret fingerprint are
  normalised, and **the `id` column is never dumped**: a row's own ordering key is not a
  fact about the data, and asserting it would pin the seeding order into the contract.
  The API snapshots refuse an `id` key outright (`walkContract`), so both halves agree. A missing snapshot is written and fails the step;
  `UAT_UPDATE_SNAPSHOTS=1` (`make uat-snapshots`) rewrites them on purpose.
- Fixtures reach states no request can: `the database is cleared` (children first, see
  `clearOrder` in `uat/world_database.go`), `the local cache is cleared` (the rates cache, so
  the next read proves the database fallback), `the connection is broken` (the store
  is closed, so the next call must answer `500 internal_error` with the generic message
  `internal error`, plus `the failure is logged`, `the store holds:` for row counts,
  `the journal holds N "<entity_kind>" rows` when a raw total would count the rows the
  boot itself seeds, and `the account "Cash" exists as "asset"` for seeds.
- Authentication: there is no open mode, so the harness boots with an owner —
  `w.password` defaults to `defaultPassword` in `uat/world.go`, and the boot signs in
  through the real `POST /api/auth/sign-in`, which leaves the session cookie in the world's
  `cookiejar`. Every later request is the owner without repeating the password.
  `the instance password is "..."` picks a different one *before* boot, `I sign in with the
  instance password` signs in again, `the issued token is the bearer credential` puts a
  token in the `Authorization` header — which outranks the cookie, so a revoked one is
  refused while the session is still valid — and `only the root credential is used` drops it
  so the cookie answers. `the browser session is cleared` empties the jar, which is how a
  scenario plays a stranger. `the database is cleared` re-seeds the owner and signs in again
  for the same reason.
- `boot.feature` covers the process, not a route: an unusable database path and a
  database whose migration cannot run must stop the boot (`I boot the API`, `the boot
  fails`, `the boot failure mentions "..."`) instead of serving a half-ready API.
- Requests with headers or query parameters use a table, the body stays a docstring:

  ```gherkin
  And the request body is:
    """json
    {"kind":"share"}
    """
  When I send a POST to "/api/captures" with headers/query:
    | type   | key          | value            |
    | header | Content-Type | application/json |
    | query  | limit        | 10               |
  ```

- One feature file per route (`POST_api_entries.feature`, `PATCH_api_captures_:ref.feature`),
  never per behaviour: a failing file names the endpoint. Repetition goes in
  `Scenario Outline` + `Examples` inside that file.
- External services are the only things mocked, and they are Go programs under
  `uat/mock/`: one container serves the SnapToJSON partner route, the OpenAI chat
  completion and the ECB daily sheet, each with two twins: `/down` answers `503` and
  `/malformed` answers `200` with a body the adapter cannot parse. `uat/mock_test.go`
  starts it through testcontainers in `TestMain` and hands the endpoints of every vendor
  to the Gherkin suite (`uat.Options`) and to the adapter tests. Scenarios that need it
  carry the `@vendors` tag and skip when Docker is absent; `the extraction rail is
  "..."`, `the extraction|rates vendor is down` and `the extraction|rates vendor breaks
  its contract` pick the wiring before `a running API` boots.
- `uat` assembles the dependency graph by hand instead of calling `config.Start`: the
  commands own their wiring and are not importable as a composition root. It imports
  only the HTTP surface (`httpcmd.New` — route table plus middleware) and the worker's
  `cmd/worker/handlers.New`. Adding a dependency to `config.Start` means adding it to
  `uat/world_graph.go` too. Seeds, schema and first-boot settings live in the adapter
  (`sqlite.EnsureBaseline`), not in a module.
- **Speed is part of the suite's design.** A scenario is handed its session
  (`auth.Issue` + the cookie in the jar) instead of proving the password, because PBKDF2
  at 600k rounds per scenario would be most of the run; `POST /api/auth/sign-in` keeps its
  own feature. The owner's hash is made once per distinct password, every request carries
  one user agent (`spenicle-uat/1.0`) so a session snapshot is readable, and godog runs
  four scenarios at a time. Adding a step that hashes a password, or a global a scenario
  writes, undoes that.

## Where the rest lives

| file | for |
| --- | --- |
| [`CONTRIBUTING.md`](./CONTRIBUTING.md) | branches, commits, MR body, ticket shape, review gates |
| [`skills/`](./skills/README.md) | task recipes: release, observability, updates, contribute, ai-integration |
| [`docs/endpoints/`](./docs/endpoints/README.md) | one page per route; same sections everywhere, including the sequence diagram |
| [`docs/product-deck/`](./docs/product-deck/README.md) | one page per user-facing feature, client POV: journeys, backend path end to end, RRR, acceptance criteria |
| [`docs/stability.md`](./docs/stability.md) | the promise: what will not break without a major, what may change in any release, and how a break is announced |
| [`docs/alignment.md`](./docs/alignment.md) | the check log: which commit the docs were verified against, by whom, and the release verdict |
| [`openapi.json`](./openapi.json) | the published API document: OpenAPI 3.1, generated by `make openapi` from the annotations on the handlers and joined with the route table; also embedded and served publicly at `GET /api/openapi.json` |
| [`docs/plan/`](./docs/plan/simplification.md) | the technical plans that need a decision before code: naming, balances, caching, indexes, request ids, [`architecture.md`](./docs/plan/architecture.md) for the 2026-11 duplication and file-split pass, and [`i18n.md`](./docs/plan/i18n.md) for `en` + `id` |
| [`.env.example`](./.env.example) | every variable with its default, copy to `.env` |
| [`LICENSE`](./LICENSE) | source-available: the PolyForm Strict License 1.0.0 — read and run an unmodified copy for yourself, no modification, no distribution, no commercial use. Not an open source licence, on purpose. |

## Committing

Conventional Commits, one logical change per commit, imperative subject, no body
unless a fact cannot fit the subject:

```
feat: trace every method and derive every context from the caller
fix: flush telemetry after the signal cancels the context
docs: link every commit in the release notes
```

Scopes exist but are rarely needed. Never a file path or a ticket number.

## Releasing

**A pushed git tag is the only way to release.** No workflow dispatch, no manual
upload:

```bash
git tag -a v0.2.0 -m "v0.2.0"
git push origin v0.2.0
```

- Tag must be semver (`vMAJOR.MINOR.PATCH`); anything else matching `v*` fails the run
  before publishing.
- The artifact is the **container image only**: `ghcr.io/<owner>/spenicle` tagged
  `v0.2.0`, `0.2.0`, `sha-<sha7>`, `latest`, built for `linux/amd64` and
  `linux/arm64`. No tarballs, no checksums — see
  [`docs/releasing.md`](./docs/releasing.md) for why and for the digest-pinning recipe.
- Release notes are generated: a table (image, digest, platforms, commit, version) plus
  every commit since the previous tag as a **clickable link**, then a compare link.
- Never move or reuse a tag. Broken release → tag the next patch.
- Step by step, including how to choose patch/minor/major: [`skills/release`](./skills/release/SKILL.md).

## Working with telemetry

`OTEL_EXPORTER_OTLP_ENDPOINT` is OTLP/HTTP, and a port in the URL wins: without one
`https://` means 443 and `http://` means the collector's 4318. `http://` must be
written on purpose. `ServiceName` is the only identity:
it becomes `resource.service.name` and the tracer name, and each command sets its own
before telemetry starts: `spenicle-http` in `cmd/http`, `spenicle-worker` in `cmd/worker` and
`spenicle` for the hidden `all`. Each command owns its literal and passes it to
`config.Start`; `internal/common/config` knows no caller name. Span names are
layer-qualified (`Repository.Sqlite.InsertEntry`) and opened directly with
`telemetry.StartSpan` — never through a local wrapper. Details and failure modes:
[`skills/observability`](./skills/observability/SKILL.md).

## Known traps

- `docker run` as uid `10001`: use a **named volume** (`-v spenicle-data:/data`). A bind
  mount needs `chown -R 10001:10001 ./data` first. PID 1 is `runsvdir` as root; the two
  services drop to `10001` through `chpst`, so a file written by one is the same owner
  for the other.
- `sv` is the supervisor's handle, not `docker stop`: `docker exec <c> sv status
  /etc/service/spenicle-http /etc/service/spenicle-worker` answers `run:` or `down:`,
  `sv restart spenicle-worker` restarts one process while the other keeps serving, and a
  `down` file in the service dir keeps it stopped across a restart. The worker opens no
  port; a `docker stop` is a clean exit because runit forwards the
  signal and waits for both processes.
- The telemetry flush uses `context.WithoutCancel`; the signal that stops the process
  already cancelled the root context, and without this the last span batch is lost.
- `golangci-lint` `dupword --fix` has silently eaten SQL (`NULL` removed from a
  `VALUES` list) and `golines` flattened raw SQL into escaped one-liners. Both are
  removed from the lint configs; do not re-add them.
- `internal/common/otel` is package `telemetry` (import alias) so it does not shadow
  `go.opentelemetry.io/otel`.
- Gmail's `raw` field is documented as base64url **without padding** and is not reliably that:
  some messages arrive padded, some in the standard alphabet, and `RawURLEncoding` refuses both.
  `decodeRaw` folds the alphabet and drops the padding before one decode; do not "simplify" it
  back to a single encoding, and remember `maxBodyBytes` has to hold Gmail's 25 MB ceiling plus
  the third base64 adds.
- The artifact files are encrypted with `APP_SECRET`, exactly like the sealed columns:
  a changed secret does not make them readable again, it makes them garbage. Restore the
  old secret or start over, and remember that the ledger survives either way. Rename the
  artifact directory in (`./data/artifacts`) and the next boot silently records every
  capture as having a document that no longer opens — the row is metadata, the file is
  the document, and nothing cross-checks the two.
- The SPA is embedded at **compile** time (`-tags web` reads `web/dist`), so a stale
  `web/dist` is a stale UI with no warning: `go run -tags web .` happily serves yesterday's
  bundle and a sprite of the API it no longer matches. `make dev` now rebuilds `web/dist`
  whenever a source is newer than the built index; `make web` forces it. A browser holding
  the old service-worker shell needs one hard reload after a rebuild.
- `rm -rf ./data` does not reset a running process: `make dev` already holds the SQLite
  inode, so the instance keeps answering from a deleted (or foreign) database and
  `/api/bootstrap` still says `setup_completed: true` — "already claimed" for a directory
  that no longer has a database. `make fresh` stops the listener first, wipes `./data`,
  rebuilds the SPA and starts a new instance; `make check-fresh` is the assertion, not the
  browser. Two data directories on one port is the same trap with a different cwd, which is
  why `make stop` prints where the process it killed was running.
- A database created by an earlier build of this tree still carries a password and no
  `setup_completed_at`, so `/api/bootstrap` answers `setup_completed: false`: the SPA shows
  the wizard, and `POST /api/setup` answers `409` if the marker really did land. The password
  it keeps is the one it was claimed with — `MigratePassword` plus `AdoptLegacyPassword` move
  it verbatim — so sign in with that. If nobody remembers it, delete `spenicle.db` and claim
  the fresh instance; there is no v2
  release to migrate.
- A fresh database is not open, but its password is not the user's yet: the first boot
  writes the owner row with a generated password and prints it once, at `warn`. That line
  is the only copy, and the wizard at `/setup` asks for it first. Finish the wizard
  (`POST /api/setup`) before publishing the port, and
  remember that deleting `spenicle.db` starts over with a new printed password and no
  receipts. `GET /api/bootstrap` reports `setup_completed: false` until the wizard lands.
- Migrations are embedded and applied on boot (`internal/repository/sqlite/migrations`).
  Twelve files: `0001_init.sql` through `0012_assistant.sql`, so `schema_version` is 12.
  `0007` adds the free-form `metadata` JSON text to accounts/categories and payees; the web app
  keeps its `appearance` block there (`icon` preset, uploaded `icon_ref`, or hex `color`), while the
  API preserves any other JSON object up to 16 KiB verbatim. Uploaded icons live outside the
  database under `./data/icons/<sha[0:2]>/<sha>`, served by `POST /api/icons` and
  `GET /api/icons/{ref}` (root only, PNG/WebP/SVG/GIF, 256 KiB cap, sanitized SVG checks;
  `POST` also accepts a `url` field for a one-time public http(s) fetch that refuses private,
  loopback, link-local, CGNAT and reserved addresses after DNS resolution);
  `icon` on accounts remains as a legacy opaque field. `0008` adds `push_subscriptions` (sealed
  endpoint/keys, tied to `sessions.ref`, revoked with the session or password change),
  `notification_preferences` (generic `kind`/`enabled`; the two registered actions default off, no rows seeded) and
  `notification_outbox` (one row per subscription target, deduped by `(dedupe_key, subscription_ref)`,
  terminal rows pruned after 7 days). The VAPID P-256 keypair is generated once at boot and sealed
  in `settings.vapid_private_key`; Web Push sends outbound HTTPS only, and delivery is the 5s
  worker cadence. `0009` drops the derived `entry_balances` table and the account balance
  cache columns (`balance_minor`, `balance_dirty`, `balance_through_on`); every balance is
  summed from `postings` on read. `0010` adds `budgets` (one live monthly limit per expense
  category enforced by a partial unique index, amount versions keyed by `starts_on`, no
  `period`, `rollover` or `ends_on` column; spent is derived from postings on read). `0011`
  rebuilds `ix_postings_account_ref` with `base_amount_minor` so balance and running-balance
  reads are covering. **Forwards only from here** — every schema change is a new
  numbered file, never an edit to one that has shipped. A database reporting a version this
  build does not embed is refused at boot (`ErrUnsupportedSchema`), which is what stops a
  downgrade from half-reading a newer schema. The splitter is naive: no `;` inside a
  migration comment.
