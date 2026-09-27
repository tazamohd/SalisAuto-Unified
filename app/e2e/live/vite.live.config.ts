/** Vite config for the live e2e lane (playwright.config.ts, SALIS_E2E_LIVE=1).
 *
 *  It is the production config plus one thing: preview proxies `/api/` to a
 *  locally started API. Preview serves the production security headers, and
 *  their CSP is `connect-src 'self'` — so the app is built with an absolute
 *  API base on the preview's own origin (`http://localhost:4273/api/v1`) and
 *  the browser only ever talks to that origin. The CSP stays enforced exactly
 *  as it ships; nothing here loosens it, and nothing in the production config
 *  or security-headers.mjs changes.
 *
 *  Only `/api/` is forwarded. `/health` and `/ready` are not proxied: the SPA
 *  fallback would answer anything else with index.html, and the lane checks
 *  the API directly (check-api.mjs) rather than through the preview.
 *
 *  `root` stays the cwd (`app/`), so `dist/`, `index.html` and the base
 *  config's aliases resolve as they do for `npm run build`. */
import { defineConfig, mergeConfig } from 'vite'
import base from '../../vite.config'

export default mergeConfig(
  base,
  defineConfig({
    preview: {
      proxy: {
        '/api/': {
          target: process.env.LIVE_API_URL ?? 'http://127.0.0.1:3101',
          // Keep the browser's Host: the API sees the request as coming from
          // the preview origin, which is the origin CORS_ORIGINS allows.
          changeOrigin: false,
        },
      },
    },
  }),
)
