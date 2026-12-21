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
      manifest: false,
      injectManifest: {
        // The shell and the default look are cached; /api is never cached, so no stale money.
        // Non-default palette icons and fonts are runtime-cached on first use instead of bloating
        // the install/update download on a phone.
        globPatterns: [
          '**/*.{js,css,html}',
          'manifest.webmanifest',
          'favicon.svg',
          'apple-touch-icon.png',
          'icon-*.png',
          'palettes/spenicle/**',
          '**/inter-latin-*-normal-*.woff2',
          '**/jetbrains-mono-latin-*-normal-*.woff2',
        ],
        // The WebGL engine and three.js are optional decoration; the CSS aura is the fallback and
        // the runtime cache keeps them after the first online scene.
        globIgnores: ['**/engine-*.js', '**/three-*.js'],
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
