# Public site revamp — design

Date: 2026-12-19
Status: approved approach, mockup pending
Base: `main` at `5830adf4`

## Intent

The public site is the first look at Spenicle for a person deciding whether to run it. Today it is a
long essay page with an old hardcoded palette, fonts that are named but never loaded, one Three.js
plate stack, three phone screenshots, and a feature list that has fallen behind the app. It should
instead be a **living product showroom**: the visitor sees the real app look, changes it, understands
the complete product, and gets the install command without reading a brochure.

## Goals

- Show the actual product visual system: **24 palettes**, **8 self-hosted font pairs**, **29 scenes**,
  **4 scene styles**, and per-scene Density / Speed / Visibility.
- Let the visitor try the look live: changing choices restyles the page, the style sample and the
  background scene, persists locally, and is shareable through URL query parameters.
- Show the real product itself: use fresh screenshots from a running instance in the hero and the
  preview gallery instead of recreating the app UI in HTML.
- Cover the complete shipped feature set truthfully, grouped by the jobs a person does.
- Keep the copy plain, specific and human, in **English and Bahasa Indonesia**. Avoid em dashes,
  centered-dot separators, typed arrow glyphs and decorative icon noise.
- Give every section its own scroll interaction and a reason to exist.
- Keep the page static, fast, self-contained, accessible and deployable to GitHub Pages unchanged.

## Non-goals

- No backend or app behaviour changes. If sharing the atmosphere engine needs a small extraction, it
  stays behaviour-preserving.
- No embedded live instance of the React app with mock data (approach C below).
- No marketing claims for planned or partial features.
- No external font, analytics or asset CDNs.

## Constraints

- Existing `site/` is Vite + vanilla JS + `animejs` + `three`, deployed under `base: /spenicle/` by
  `.github/workflows/site.yml`. Keep that deployment shape.
- Palette CSS, font stacks and the atmosphere catalog/engine live in `web/src`; the site must not
  fork 24 palettes, 8 font pairs or 29 scenes by hand.
- Scene respects `prefers-reduced-motion`, hidden tabs, touch pixel budgets and falls back to CSS
  when WebGL is unavailable.
- `site/` stays free of React and of the product's API client.
- The licence is PolyForm Strict 1.0.0: describe it honestly as source-available, not OSI open
  source.

## Approaches

### A. Single-page interactive showroom — chosen

One editorial landing page with hero preview carousel, two-second story, Appearance Lab,
feature atlas, install, terms, architecture/trust and footer. Static narrative
markup for SEO/no-JS; JS progressively enhances pickers, scene, preview and copy buttons. Vanilla
Vite modules; shares theme and scene code with the app. Smallest maintenance surface that still
shows the real product.

### B. Multi-page product site

Separate `/features`, `/appearance`, `/docs` routes. More room per topic, but duplicates GitHub
docs, adds router/build complexity and weakens the first-visit narrative. Rejected for this pass.

### C. Embedded demo app

Mount the real React SPA against mock data. Highest fidelity, but duplicates backend/client
bootstrapping, ships a large bundle and risks drifting from the real app. Deferred; the live token
preview plus real screenshots cover the need.

## Agreed page shape

1. **Hero** — slogan, one-sentence promise, CTAs (`Run it`, `Change the look`), trust chips, and a
   real dashboard screenshot inside a browser frame over the active scene. Scroll interaction: the
   frame lifts and the image drifts slightly as the page scrolls.
2. **Two-second promise** — Capture, Review, Know with human copy. Scroll interaction: each step
   lights up in order and the progress line fills as the strip moves through the viewport.
3. **Appearance Lab** — sticky token/type sample + tabs:
   - **Colours**: 24 palette cards drawn with their own tokens.
   - **Type**: 8 font-pair cards showing names, captions and live sample text/figures.
   - **Scene**: 29 scenes grouped by six categories, 4 styles, Density / Speed / Visibility, reset.
   - Active summary, local persistence, URL state (`?palette=&font=&scene=&style=&density=&velocity=&opacity=`).
   - Palette selection follows the palette's suggested scene until the visitor picks a scene.
   - Scroll interaction: the sample stays sticky and drifts gently as the section passes.
4. **Hero preview carousel** — 8 real desktop and phone screenshots, including alternate themes.
   Auto-swaps every 5 seconds; clicking opens a focus dialog with wrap-around chevrons, keyboard
   and swipe navigation and a horizontal thumbnail strip.
5. **Feature atlas** — sticky feature rail + scrolling rows for Entries, Analytics, Capture and
   review, Mailbox and receipt reading, Imports/exports/rates, Accounts/rules/recurring,
   Access/audit/API and smaller extras. Complete grouped inventory plus an honest limits list.
6. **Why it differs** — panel per comparison with a topic on the left and two short columns on
   the right ("Usually" and "With Spenicle"): capture first, double-entry core, one container and
   one file, single-user focus, mail/paper intake, agent-ready API, honest licence note. Scroll
   interaction: the row nearest the reading line gets an accent border and lifts.
7. **Install / run** — copyable Docker command; compose/update notes; first-boot password and
   `APP_SECRET` backup warning; links to releases and docs.
8. **Under the hood** — browser to http + worker to SQLite + sealed artifacts; retries, audit,
   double-entry; keep the two-plate balance metaphor as a small illustration here.
9. **Licence + footer** — plain PolyForm note, GitHub/releases/docs/OpenAPI links, author credit
   (Dimas Mukti), language choice, version/release link.

The current mockup covers the hero, promise strip, Appearance Lab, feature atlas, comparison
section and a scroll-revealed next-section peek. Hero uses a real app screenshot in a macOS-style
window frame. Defaults are Spenicle palette, Jakarta font pair and Embers scene. Later sections
follow the same rules: one distinct visual idea and one scroll behaviour each, with real
screenshots or plain text rather than decorated filler.

## Visual direction

- **One source of truth with the app.** Site imports `web/src/styles/palettes/*.css`,
  `web/src/styles/fonts.css`, font files via the same Fontsource packages, and the atmosphere
  catalog/engine from `web/src` through Vite aliases/resolution. No copied palette values.
- **Typography.** Active pair drives display, sans and mono; default is Plus Jakarta Sans and
  JetBrains Mono in the Spenicle palette. Self-hosted Latin subsets; alternate pairs loaded on
  demand. No external font requests.
- **Scene.** Fixed full-viewport atmosphere canvas behind page, prominent in hero and lab and
  softened behind reading sections. Capped DPR, low-power pixel budget, paused hidden, still under
  reduced motion, CSS aura fallback.
- **Layout.** Plain-language copy for non-technical readers. Wider editorial column (1280px), asymmetric hero, generous spacing, real app frames,
  compact cards for pickers only. No generic gradient SaaS cards. Floating top bar copies the app's
  DeskHeader: 10px top margin, 56px height, 16px radius, sunken translucent surface, 70% border
  and panel shadow. Active nav item follows scroll position with the app's accent text and
  bottom hairline. Panels use the app's 8px radius and border; buttons use 6px radius and the app's
  36px/40px heights. Hero trust chips are bordered, filled badges with an accent marker.
- **Copy.** Short. Every section gets one heading, one sentence and a few scannable points. No
  paragraphs the visitor has to dig through. Agent-ready API is called out in the hero, feature
  atlas and comparison section.
- **API playground.** Its own `api.html` page, reached from the landing feature row and footer
  (not the top bar), never a section on the landing. Shell, font and scene inherit the saved
  landing look; Swagger UI keeps its native colours in a fixed neutral panel independent of the
  theme. Embeds the generated `openapi.json`. An editable Base URL updates the live OpenAPI link,
  Swagger server and requests, with a downloadable `spenicle-openapi.json`. The API page is
  `noindex,follow`; SEO metadata is reserved for the landing page.
- **Hero finishing.** Current look is a structured three-part strip (Palette, Type, Scene), not
  one long pill. Trust facts are plain accent-marked rows, not button-like chips. Footer has the
  Spenicle mark plus slogan on the left, author credit, and the API docs link on the right.
- **Terms.** One document-style sheet on a transparent band (distinct from the comparison and
  install backgrounds): licence aside on the left, five numbered clauses on the right (use,
  backups, licence limits, warranty, optional services). Scroll interaction highlights the clause
  nearest the reading line. No card grid.
- **SEO.** Landing carries title, description, author, robots, canonical, EN/ID hreflang, Open
  Graph, Twitter card, theme color and SoftwareApplication JSON-LD. OG asset is 1200 by 630.
- **Motion.** Subtle anime.js section reveals; no scroll hijacking. Every animation is optional.
- **Accessibility.** Skip link, semantic landmarks/headings, keyboard-operable pickers and sliders,
  visible focus, `aria-live` for selected look/copy status, AA contrast across all 24 palettes.
- **SEO/social.** Updated title/description, dedicated 1200×630 OG image, Twitter large card,
  `SoftwareApplication` JSON-LD, theme-colour/favicon swap with palette.

## Implementation shape

- Split `site/src/` into styles, appearance state/catalog adapter, scene controller, preview
  components/metadata, i18n (`en.js`, `id.js`), and main orchestrator. Keep static HTML narrative.
- Add `site` tests using Node's built-in test runner for appearance state/URL/localStorage, palette /
  font / scene catalog parity (24 / 8 / 29 / 4), and EN/ID key parity. Add `site-check` recipe and
  run it in the Pages workflow.
- Capture fresh real-app preview images (desktop 1440×960, phone 390×844) as optimized WebP with
  explicit dimensions; document how they were produced.
- Document shared imports and checks in `AGENTS.md` + `site/README.md` (or site section).

## Acceptance

- Hero and lab render at 390, 768 and 1440 widths without horizontal overflow.
- Every palette updates tokens, favicon/theme-color and scene colours; every font pair updates
  display/sans/mono in preview and page; every scene/style and slider updates the canvas.
- State survives reload and query parameters reproduce the same look; reset returns to Spenicle /
  Spenicle / Embers.
- Reduced motion leaves a still page with no animated loop; WebGL failure leaves a readable fallback.
- EN and ID catalogs have identical keys; switching language updates every visible string and
  document title/description.
- `make site-check` (tests + build) passes; no console errors on desktop or mobile; no external
  network requests.
- Feature copy matches `docs/product-deck` and current app routes; no partial/unshipped feature is
  presented as live.

## Mockup gate

Before full implementation, build a temporary interactive mockup of the **hero** and **Appearance
Lab** using the real palettes, fonts and atmosphere engine, open it in the browser, review it on
desktop and phone, and get approval before replacing `site/`.
