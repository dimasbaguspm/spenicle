import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const siteRoot = fileURLToPath(new URL('.', import.meta.url))
const repoRoot = fileURLToPath(new URL('..', import.meta.url))
const staticFiles = ['og-image.png', 'robots.txt', 'sitemap.xml']

const contentTypes = {
  'og-image.png': 'image/png',
  'robots.txt': 'text/plain; charset=utf-8',
  'sitemap.xml': 'application/xml; charset=utf-8',
}

const siteStatic = {
  name: 'site-static',
  configureServer(server) {
    server.middlewares.use((request, response, next) => {
      const path = (request.url ?? '').split('?')[0]
      const file = staticFiles.find((name) => path === `/${name}` || path === `/spenicle/${name}`)
      if (!file) {
        next()
        return
      }
      response.setHeader('Content-Type', contentTypes[file])
      response.end(readFileSync(new URL(`./${file}`, import.meta.url)))
    })
  },
  generateBundle() {
    for (const file of staticFiles) {
      this.emitFile({
        type: 'asset',
        fileName: file,
        source: readFileSync(new URL(`./${file}`, import.meta.url)),
      })
    }
  },
}

/**
 * Two static entries: the landing page and the API docs page. It stays framework-free; the
 * landing shares the app's palette CSS, font stacks and atmosphere shader engine from web/src.
 */
export default defineConfig({
  root: siteRoot,
  publicDir: fileURLToPath(new URL('../web/public', import.meta.url)),
  base: process.env.SITE_BASE ?? '/spenicle/',
  plugins: [siteStatic],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('../web/src', import.meta.url)),
      three: fileURLToPath(
        new URL('./node_modules/three/build/three.module.js', import.meta.url),
      ),
    },
  },
  server: {
    fs: { allow: [repoRoot] },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        api: fileURLToPath(new URL('./api.html', import.meta.url)),
      },
      output: {
        manualChunks: (id) => (id.includes('node_modules/three') ? 'three' : undefined),
      },
    },
  },
})
