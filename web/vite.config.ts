import { fileURLToPath } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // 'prompt': the worker downloads the new build and waits, and the shell asks before reloading
      registerType: 'prompt',
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      manifest: {
        name: 'Spenicle',
        short_name: 'Spenicle',
        description: 'Log what you spent in two seconds; organize it later.',
        start_url: '/',
        display: 'standalone',
        background_color: '#15120f',
        theme_color: '#15120f',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      injectManifest: {
        // the shell is cached; /api is never cached, so no stale money
        globPatterns: [
          '**/*.{js,css,html,svg,png,webmanifest}',
          '**/*-latin-*-normal-*.woff2',
          '**/*-latin-ext-*-normal-*.woff2',
        ],
      },
    }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    // a link in index.html fetches a module before anything needs it, and Vite preloads the entry's
    // dynamic imports too: that put Recharts — 436 kB, 122 kB gzipped — back on the first paint of
    // every screen, including the register, which draws no chart at all
    modulePreload: {
      resolveDependencies: (_filename, deps) => deps.filter((dep) => !dep.includes('/charts-')),
    },
    // a vendor change should not invalidate the app chunk, and one 750 kB file
    // means every deploy re-downloads the router along with the screen that changed
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom'],
          // the charts are the biggest thing in the app and the dashboard needs them too, so they
          // get their own file instead of inflating the entry chunk on every deploy
          charts: ['recharts'],
          router: ['@tanstack/react-router', '@tanstack/react-query'],
          ark: ['@ark-ui/react'],
          icons: ['lucide-react'],
        },
      },
    },
  },
  server: {
    // dev only: the browser talks to vite, vite talks to spenicle http
    proxy: { '/api': { target: 'http://127.0.0.1:8080' } },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/shared/test/setup.ts'],
    // no test files today: the harness stays wired so the first one runs as written
    passWithNoTests: true,
  },
})
