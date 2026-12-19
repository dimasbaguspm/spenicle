# site/

The public landing page and API docs page, built with Vite and published to GitHub Pages by
`.github/workflows/site.yml`.

```bash
make dev-site     # local Vite dev server
make site-check   # node:test + production build
make site         # production build into site/dist
```

- `index.html` and `api.html` are the two entries.
- `src/main.js` drives the landing page: look state (Spenicle palette, Jakarta type, Embers scene),
  the Appearance Lab, hero preview carousel (5s autoplay + dialog with chevrons, thumbnails and
  swipe), scroll interactions, copy snippet and language dropdown with EN/ID flags.
- `src/look.js` is pure state logic; `src/i18n.js` is the English/Indonesian catalog;
  `src/language-menu.js` mounts the shared EN/ID flag dropdown on both pages;
  `src/previews.js` is the bilingual 8-slide preview manifest.
- `src/api-page.js` renders Swagger UI from the root `openapi.json` in a fixed neutral panel and
  provides a downloadable `spenicle-openapi.json`, editable Base URL and the shared language dropdown.
- `src/styles/` imports the shared palette CSS from `web/src/styles/palettes/` and Fontsource
  fonts; `src/styles/site.css` owns layout and components.
- `src/assets/previews/` holds real screenshots from the app; `og-image.png`, `robots.txt` and
  `sitemap.xml` are copied into the build by the Vite static plugin.
- The API page is `noindex,follow`; SEO metadata belongs to the landing page only.
