import { defineConfig } from 'vite'

/**
 * The landing page is one entry, one stylesheet and one scene. No framework, no SSR, no router.
 *
 * `base` matters: this is a GitHub *project* page, served from `/spenicle/`, so every asset URL has
 * to carry that prefix or the page loads with no CSS and no scene. A custom domain passes
 * `SITE_BASE=/` and gets root-relative URLs instead.
 */
export default defineConfig({
  // the mark is one file, the one the app ships: a copy in here would drift the day it changes
  publicDir: '../web/public',
  base: process.env.SITE_BASE ?? '/spenicle/',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      output: {
        // three in its own file, so the copy paints while the scene is still being parsed
        manualChunks: (id) => (id.includes('node_modules/three') ? 'three' : undefined),
      },
    },
  },
})
