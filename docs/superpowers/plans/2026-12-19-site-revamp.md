# Public Site Revamp Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the public landing page with the approved interactive showroom, add a separate API docs page with Swagger UI and downloadable OpenAPI JSON, and keep the site bilingual, tested and deployable.

**Architecture:** Vanilla Vite multi-page app in `site/`. Landing imports the app's real palette CSS, Fontsource font pairs, and atmosphere shader engine from `web/src`; API page imports the generated root `openapi.json` and lazily loads `swagger-ui-dist` assets with native Swagger colours in a fixed neutral panel. Shared pure look-state module drives appearance controls, URL/localStorage persistence and tests.

**Tech Stack:** Vite 8, vanilla ES modules, three.js, anime.js, Fontsource, Swagger UI, Node built-in test runner.

**Spec:** `docs/superpowers/specs/2026-12-19-site-revamp-design.md`

## Global Constraints

- Defaults: Spenicle palette, Jakarta font pair, Embers scene.
- No em dashes, centered-dot separators or typed arrow glyphs in UI copy.
- All landing copy in English and Bahasa Indonesia with identical key sets.
- API page does not inherit selected landing theme and renders Swagger UI with its native colours inside a fixed neutral panel.
- Swagger UI remains `noindex,follow`; SEO tags belong to landing only.
- No external runtime network requests: self-host fonts, bundle scene engine, lazy-load local Swagger assets.
- Multi-page deploy keeps `base: /spenicle/` by default and `SITE_BASE=/` override.

## Review Focus

- Mobile 390px trust grid, footer alignment, API controls and long code snippet must not overflow.
- Saved landing theme change must not alter API page palette or Swagger colouring.
- OpenAPI JSON download must yield filename `spenicle-openapi.json` with valid JSON.
- Reduced motion must leave scene static and content visible without animation.
- Invalid/empty Base URL input must not break API page controls or Swagger init.

---

### Task 1: Foundation, assets and shared look module

**Files:**
- Create: `site/src/look.js`, `site/src/assets/previews/*`, `site/og-image.png`, `site/robots.txt`, `site/sitemap.xml`
- Modify: `site/package.json`, `site/pnpm-lock.yaml`, `site/vite.config.js`
- Test: `site/test/look.test.js`

- [ ] Add Fontsource packages and `swagger-ui-dist` to `site/package.json`; install and update lockfile.
- [ ] Add `look.js` with `DEFAULT_LOOK`, `normalizeBase`, `parseLook`, `serializeLook`, `fontPairLabel`, catalog counts from imported app theme arrays.
- [ ] Write node tests for defaults, URL/storage round-trip, invalid values fallback and catalog counts 24/8/29/4.
- [ ] Convert actual app screenshots to WebP under `site/src/assets/previews`, copy 1200x630 OG image, add robots/sitemap, add Vite static-file plugin and root/fs aliases.

### Task 2: Landing page, styles and bilingual catalog

**Files:**
- Replace: `site/index.html`, `site/site.css`, `site/src/main.js`
- Create: `site/src/i18n.js`, `site/src/styles/*.css` (split palette/font imports and main styling)
- Delete: old `site/src/ledger.js`, old `site/src/i18n.js` content replaced, old phone images
- Test: `site/test/i18n.test.js`

- [ ] Add bilingual catalog with every visible string, including dynamic look labels, and language toggle preserved across visits with `?lang=`.
- [ ] Build landing sections from approved mockup: floating TopBar with scroll focus, hero real screenshot + Mac window frame + structured Current look + trust facts, promise scroll steps, Appearance Lab all 24 palettes/8 fonts/29 scenes/4 styles/sliders/reset, real screenshot gallery, trimmed feature atlas, comparison panels, single-sheet Terms with scroll active clause, Install code snippet with Copy + contribution CTA, footer logo/slogan left, centered author, API docs right.
- [ ] Add full SEO head (title, description, canonical, hreflang, OG/Twitter, JSON-LD) and OG image metadata.
- [ ] Write tests for EN/ID catalog key parity and no forbidden glyphs in catalog values.
- [ ] Verify desktop 1440 and mobile 390 layouts, interactions and reduced motion in browser/headless Chrome.

### Task 3: API docs page and Swagger UI

**Files:**
- Create: `site/api.html`, `site/src/api-page.js`, `site/src/api-page.css`
- Test: build-time check only plus browser verification (download blob, base URL updates).

- [ ] Build API page with same floating TopBar and footer, no API link in TopBar, `noindex,follow`.
- [ ] Import root `openapi.json`, embed in Swagger UI using native Swagger colours in fixed neutral panel independent of theme; do not read landing theme storage.
- [ ] Add editable Base URL + Apply/Enter updating Swagger server, live schema link and persisted `?base=`.
- [ ] Add Download OpenAPI JSON button with `download="spenicle-openapi.json"` and blob URL.
- [ ] Verify all routes load, base URL applies, download attribute set, no console errors.

### Task 4: Checks, docs and CI

**Files:**
- Modify: `site/package.json`, `.github/workflows/site.yml`, `Makefile`, `AGENTS.md`, `docs/alignment.md`
- Create: `site/README.md` if missing

- [ ] Add `test`, `check` scripts and `make site-check`; run check in Pages workflow.
- [ ] Update AGENTS site section and alignment log for new structure/shared imports/API page.
- [ ] Run `pnpm --dir site run check`, `make site`, lint/test checks if relevant, browser smoke on landing + API page; remove temporary `web/site-mockup` after final verification.
