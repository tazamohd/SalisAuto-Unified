import { existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { defineConfig } from '@playwright/test'

/** The live suite: a browser, the real API and a real PostgreSQL in one run.
 *
 *  `playwright.config.ts` builds with no `VITE_API_URL`, so its specs prove a
 *  screen renders and refuses to save honestly — and prove nothing about the
 *  save itself. Specs under `e2e-live/` are for screens that write: they sign
 *  in through the real login form, submit through the real HTTP client, and
 *  read the result back through the API.
 *
 *  Two web servers:
 *    - `server/scripts/e2e-live-server.ts` rebuilds `salis_auto_e2e` from the
 *      committed migrations and seed, sets the demo password, and serves the
 *      API on 4100. Needs PostgreSQL reachable through `server/.env`.
 *    - a production build pointed at that API (`dist-live/`, so it never
 *      clobbers the no-API `dist/` the other suite previews), on 4174.
 *
 *  Run: `npx playwright test -c playwright.live.config.ts`. Two runs side by
 *  side need their own `E2E_API_PORT`, `E2E_APP_PORT` and `E2E_DATABASE`. */
const CI_CHROMIUM = '/opt/pw-browsers/chromium-1194/chrome-linux/chrome'
const executablePath =
  process.env.PLAYWRIGHT_CHROMIUM_PATH ?? (existsSync(CI_CHROMIUM) ? CI_CHROMIUM : undefined)

const API_PORT = Number(process.env.E2E_API_PORT ?? 4100)
const APP_PORT = Number(process.env.E2E_APP_PORT ?? 4174)
/** Same-origin on purpose: the preview proxies `/api` to the API (vite.config.ts),
 *  so the build's production CSP (`connect-src 'self'`) is exercised as-is. */
export const LIVE_API = `http://localhost:${APP_PORT}/api/v1`

/** Provenance, read by `app/scripts/journey-evidence.mjs`. See the twin block in
 *  `playwright.config.ts`: a report without a release and a lane cannot be
 *  attributed, and this suite's green is not the fixture lane's green. */
const RELEASE_SHA = (() => {
  const fromEnv = process.env.SALIS_RELEASE_SHA ?? process.env.GITHUB_SHA
  if (fromEnv) return fromEnv.trim()
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  } catch {
    return 'unavailable'
  }
})()

export default defineConfig({
  testDir: './e2e-live',
  metadata: { salisReleaseSha: RELEASE_SHA, salisLane: 'e2e-live', salisBaseURL: `http://localhost:${APP_PORT}` },
  fullyParallel: false,
  /* One database shared by every spec: serial, so one spec's writes are never
   * racing another's reads. */
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  /* On CI the `github` reporter also turns each failure into a check-run
   * annotation, so the failing spec and its error are readable from the
   * checks API without downloading the job log. */
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  timeout: 60_000,
  use: {
    baseURL: `http://localhost:${APP_PORT}`,
    trace: 'retain-on-failure',
    storageState: './e2e/default-storage-state.json',
    ...(executablePath ? { launchOptions: { executablePath } } : {}),
  },
  webServer: [
    {
      command: 'npx tsx scripts/e2e-live-server.ts',
      cwd: '../server',
      url: `http://127.0.0.1:${API_PORT}/health`,
      reuseExistingServer: false,
      timeout: 180_000,
      env: {
        E2E_API_PORT: String(API_PORT),
        E2E_APP_ORIGIN: `http://localhost:${APP_PORT}`,
      },
    },
    {
      command: `npx vite build --outDir dist-live && npx vite preview --outDir dist-live --port ${APP_PORT} --strictPort`,
      url: `http://localhost:${APP_PORT}`,
      reuseExistingServer: false,
      timeout: 240_000,
      env: { VITE_API_URL: LIVE_API, E2E_LIVE_API_TARGET: `http://127.0.0.1:${API_PORT}` },
    },
  ],
  projects: [{ name: 'desktop', use: { viewport: { width: 1280, height: 800 } } }],
})
