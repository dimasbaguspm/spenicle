# Plan: the web client

A decision record, not code. The client lives in [`web/`](../web/README.md).

## The shape

One origin, client-side rendering, no CORS, no BFF.

```
browser ──▶ spenicle http :8080 ──┬─▶ /                the built SPA (embedded)
                                  └─▶ /api/*           the same JSON API
```

CSR decides where the HTML is rendered, not where it comes from: the page is still served by
`spenicle http`, so `/api` on that same port is same-origin. CORS is a cross-origin problem,
and there is no second origin to allow. Development gets the same shape from Vite's
`server.proxy`; the Go side stays CORS-free in every environment.

## Rejected, with the reason

| option | why not |
| --- | --- |
| Next.js / Nuxt / SSR | no crawlers, one user; a Node runtime in every container buys nothing |
| a BFF that proxies `/api` | a second trusted process on the hot path, sessions and CSRF to get right, and every export download has to be streamed through it twice |
| CORS middleware | same-origin makes it dead code; if a split deploy ever wants the browser to call `api.example.com` directly, it is `APP_CORS_ORIGINS` + one middleware, not a default |
| a `catalog`/`web` Go module | the client is static bytes and a typed HTTP client; it needs no server-side domain logic |
| feature folders left unenforced | one `index.ts` per feature is the only cross-feature door; the linter enforces it so a slice cannot quietly grow coupling |

## Feature slices

`web/src` is a feature-sliced SPA:

```
src/
  app/
    router/             route table split by group, lazy pages, root guard + search validators
    layouts/            AppShell, gates, private/public shells, footer, update prompt
    providers/          App, Auth, Locale, Palette, Status, CrashGuard, command palette
  features/
    accounts/           accounts and categories: api, queries, model, components, pages, copy
    access/             sessions and tokens
    analytics/          overview, reports, month charts
    appearance/         shared appearance editor for accounts, categories and payees
    audit/              activity index, credential journal, entry timeline
    auth/               login and password rotation
    captures/           review queue, review page, draft confirmation
    dashboard/          landing screen
    exports/            export jobs
    imports/            statement import drafts
    intake/             mailbox, watchlist and Google grant
    ledger/             register, entry detail/edit, compose form and three intakes
    manage/             /manage index
    notifications/      push settings and service-worker helpers
    onboarding/         setup wizard and welcome presets
    payees/             payee directory and analytics entry
    rates/              exchange-rate sheet
    recurring/          recurring rules
    rules/              categorization rules and suggestion playground
    settings/           settings index, palette and language screens
  shared/
    api/                client, ApiError, `unwrap`, contract types, generated schema, query client, optimistic writes
    hooks/              useApiError, useMoney, useMeta, useBootstrap, useFilterQuery, useVersion
    ui/primitives/      the primitive design system (Ark UI + palette)
    lib/                money, date, account vocabulary, deeplink, guard, session, push-free helpers
    i18n/               `en` and `id` catalogs
    constant/           typed paths and storage keys
    test/               vitest setup
  main.tsx              composition root: providers, router, service-worker message bridge
  sw.ts                 Workbox service worker: precache and Push notifications
  styles/               tokens.css, palettes/*.css, base.css, motion.css
```

Each feature owns its endpoint calls (`api.ts`), TanStack hooks (`queries.ts`), pure helpers
(`model/`), presentation (`components/`), route pages (`pages/`) and copy (`copy.ts`). Its
`index.ts` is the public surface; features import another feature only through that barrel, and
`app/router` is the only place that lazy-loads `pages/*`. `shared` never imports a feature, and
`features` never imports the router or another feature's private files. `oxlint` holds the
boundaries with `import/no-cycle` and `no-restricted-imports`.

No hand-written source file exceeds 300 lines; `web/scripts/check-size.mjs` enforces it in
`make web-check` (generated OpenAPI, the two locale catalogs and tests are excluded).

## API layer

`shared/api/generated.ts` is the generated OpenAPI 3.1 document (`make web-types`); never edit
it by hand. It marks every field optional, which is honest about the wire and useless in a
component. `shared/api/types.ts` owns `Fixed<T>` and the row aliases a screen names; fields Go's
`omitempty` may omit are re-opened explicitly so a branch is intentional.

Every feature's `api.ts` calls `api.GET/POST/PATCH` and hands the result to `unwrap<T>()`, which
throws the shared `ApiError` (`status`, `code`, `traceId`, message from `{ error: {…} }`) or
returns the typed body. Direct `fetch` exists only where the transport is not JSON (artifact and
export downloads, multipart capture/import uploads, local icons) and reads the same envelope. A
screen never calls the client, inspects a status or formats an error itself.

Each `queries.ts` holds the TanStack Query layer: stable keys per resource, mutations that
invalidate what changed, and optimistic row patches (`shared/api/optimistic.ts`) only for facts
the client already knows (`archived`, `state`, `revoked_at`). Computed money never gets guessed.
The query client's `MutationCache` reports failed writes that are not a form's `422` or a
redirect's `401`; `app/providers/status-provider.tsx` renders that one live region.

## Router and screens

`app/router/index.tsx` assembles route groups from `entry-routes.tsx`, `accounts-routes.tsx`,
`manage-routes.tsx`, `access-routes.tsx` and `settings-routes.tsx`. Every page is a
`lazyRouteComponent` dynamic import, so the first paint does not download every screen or Recharts.
Search parsing lives in `app/router/search.ts` and in the owning feature's model (`entrySearch`,
`captureSearch`, `messageSearch`); route files compose features instead of owning query state.

`PageHeader` owns the trailing presentation and copy hooks (`use*Copy`) read the language through
`shared/i18n`; translation keys mirror feature namespaces. The shell switches between a desktop
header and a phone bottom bar below `lg`; forms use the shared `Form` and field primitives, and
amounts remain integer minor units end to end (`shared/lib/money.ts`).

## Formatting and state

One pure module per feature model owns display fallbacks and row shapes; components render what
they are handed. `Text` carries the semantic type scale, `Panel` the plate, and `control()` the
shared input surface. No component imports a feature-private file; no primitive imports a feature,
App layer or query hook. The 300-line cap is a ceiling, not a target: extract a model hook or a
section component rather than adding a second concern to a screen.

## Tests and checks

`make web-check` runs `tsgo --noEmit`, `oxlint --deny-warnings`, `oxfmt --check .`,
`node scripts/check-size.mjs` and `vitest run`. Unit tests sit beside the model or component they
cover; Vitest uses jsdom and the setup at `shared/test/setup.ts`. UAT exercises the real API and
is unaffected by frontend structure. `make web` writes `web/dist`, embedded by `-tags web`.

## Shipping

One image, four tags: `latest` embeds `web/dist` and serves `/` + `/api` on one port; `server`
answers `404` on `/`; `web` serves the bundle behind a same-origin `/api` proxy; `cli` has no UI.
There is no build-time environment variable in the client: the API is always `/api` on the origin
that served the page.
