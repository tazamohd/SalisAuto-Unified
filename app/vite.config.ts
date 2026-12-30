import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'
import { SECURITY_HEADERS } from './security-headers.mjs'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: process.env.VITE_BASE_PATH || '/',
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      /* The auth entity alone, for the modules on the entry chunk's static
       *  import chain. Importing '@contract' from one of those drags all 130
       *  zod entities in the package into the first paint: a schema is a
       *  top-level call the bundler cannot prove pure, and the package
       *  declares no `sideEffects`, so nothing is shaken. It must sit above
       *  '@contract', or the shorter alias matches first. */
      '@contract/auth': fileURLToPath(new URL('../packages/contract/src/entities/auth', import.meta.url)),
      /* The overdue rules alone, for the same reason: the rules index pulls
       * in every rule module in the package, and a screen that needs one
       * rule should not carry the rest. */
      '@contract/rules/overdue': fileURLToPath(
        new URL('../packages/contract/src/rules/overdue', import.meta.url),
      ),
      /* The calendar rules alone, for the same reason: the app reads the
       * organization's day through them, and the rules index pulls in every
       * rule module in the package. */
      '@contract/rules/calendar': fileURLToPath(
        new URL('../packages/contract/src/rules/calendar', import.meta.url),
      ),
      /* The payment-term entity alone, for the due-date preview: importing
       *  '@contract' would pull every entity into the screen's chunk. */
      '@contract/payment-term': fileURLToPath(
        new URL('../packages/contract/src/entities/payment-term', import.meta.url),
      ),
      /* The procurement entity alone, for the same reason: importing
       * '@contract' from a route-split screen would drag all 130 zod entities
       * into that screen's chunk. The open-purchase-order status list lives
       * here and the screens that read it are route-split, so the chunk
       * carries one entity instead of the whole package. */
      '@contract/procurement': fileURLToPath(
        new URL('../packages/contract/src/entities/procurement', import.meta.url),
      ),
      /* The procurement rules alone: the rules index pulls in every rule
       * module in the package, and a screen that needs one rule should not
       * carry the rest. */
      '@contract/rules/procurement': fileURLToPath(
        new URL('../packages/contract/src/rules/procurement', import.meta.url),
      ),
      /* The Saudi plate rule alone, for the forms that check a plate. */
      '@contract/rules/reviews': fileURLToPath(new URL('../packages/contract/src/rules/reviews', import.meta.url)),
      '@contract/rules/campaigns': fileURLToPath(new URL('../packages/contract/src/rules/campaigns', import.meta.url)),
      '@contract/rules/plates': fileURLToPath(
        new URL('../packages/contract/src/rules/plates', import.meta.url),
      ),
      /* The inventory rules alone: one rule decides whether a part request's
       * wording names the catalogue part its SKU carries (RP10), shared with
       * the server. */
      '@contract/rules/inventory': fileURLToPath(
        new URL('../packages/contract/src/rules/inventory', import.meta.url),
      ),
      /* The permission-matrix entity alone, for the two route-split admin
       * screens that ask which modules a tenant may not override. */
      '@contract/rbac-matrix': fileURLToPath(
        new URL('../packages/contract/src/entities/rbac-matrix', import.meta.url),
      ),
      /* The primitives alone, for the screens and the shared form field that
       * check a VAT or CR number or read Arabic digits. */
      '@contract/primitives': fileURLToPath(
        new URL('../packages/contract/src/primitives', import.meta.url),
      ),
      '@contract': fileURLToPath(new URL('../packages/contract/src/index', import.meta.url)),
      zod: fileURLToPath(new URL('./node_modules/zod', import.meta.url)),
    },
  },
  build: {
    // Modern browsers only — enables smaller output (no async/await transforms,
    // native optional chaining, nullish coalescing, etc.).
    target: 'es2022',
    // Screens are route-split via React.lazy, so the remaining large modules are
    // the shared vendor deps. Split them into stable, cache-friendly chunks so a
    // screen change never re-downloads React et al.
    rollupOptions: {
      output: {
        // Path-matched so transitive deps (e.g. react-dom pulled in by
        // react-router) land in the right vendor chunk instead of leaking into
        // the entry. Order matters: react is checked before react-router so the
        // shared react runtime stays in react-vendor.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          // Imported lazily by src/lib/capture.ts and only ever run on a
          // device. Left to Rollup so they get their own async chunks — the
          // catch-all `vendor` below is on every first paint, and the
          // scanner's html5-qrcode alone would add ~50 kB to it.
          if (/[\\/]node_modules[\\/](@capacitor[\\/](camera|barcode-scanner)|html5-qrcode)[\\/]/.test(id))
            return undefined
          // Leaflet is only imported by the garage directory's map, a lazy
          // public screen; left to Rollup so it ships with that screen rather
          // than in the `vendor` chunk every first paint pays for.
          if (/[\\/]node_modules[\\/]leaflet[\\/]/.test(id)) return undefined
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id))
            return 'react-vendor'
          if (/[\\/]node_modules[\\/](react-router|react-router-dom|@remix-run[\\/]router)[\\/]/.test(id))
            return 'router-vendor'
          if (/[\\/]node_modules[\\/]@tanstack[\\/]/.test(id)) return 'query-vendor'
          if (/[\\/]node_modules[\\/]lucide-react[\\/]/.test(id)) return 'icons-vendor'
          return 'vendor'
        },
      },
    },
    // Route + vendor splitting keeps chunks small; nudge the warning threshold
    // down so a future oversized chunk still surfaces.
    chunkSizeWarningLimit: 600,
  },
  /** `preview` serves the built app, and the E2E suite runs against it — so
   *  applying the production headers here means the Playwright specs exercise
   *  the real Content-Security-Policy on every run. A directive tight enough to
   *  break the app fails a test instead of reaching a user. `dev` is left
   *  unrestricted: Vite's HMR client injects inline script, so a production CSP
   *  there would block the dev server and teach everyone to disable it. */
  preview: {
    port: 4173,
    headers: SECURITY_HEADERS,
    /* The live Playwright suite (`playwright.live.config.ts`) only: the API is
     * proxied so the build calls its own origin, which keeps the production
     * `connect-src 'self'` in force rather than loosening it for a test. Unset
     * everywhere else, so an ordinary preview proxies nothing. */
    ...(process.env.E2E_LIVE_API_TARGET
      ? { proxy: { '/api': { target: process.env.E2E_LIVE_API_TARGET, changeOrigin: false } } }
      : {}),
  },
  server: { port: 5173, host: true },
})
