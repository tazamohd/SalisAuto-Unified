import { existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { defineConfig } from '@playwright/test'

/** The browser this suite runs in.
 *
 *  CI images bake Chromium into a fixed path and set no env var, so the path
 *  was hardcoded here. On any machine without that exact directory —
 *  a developer's laptop, a different image, a bumped Playwright version —
 *  every spec failed on launch before it could assert anything, which is
 *  indistinguishable from having no E2E suite at all.
 *
 *  Prefer an explicit `PLAYWRIGHT_CHROMIUM_PATH`, fall back to the baked CI
 *  path when it is really there, and otherwise let Playwright use the browser
 *  it manages itself (`npx playwright install chromium`). */
const CI_CHROMIUM = '/opt/pw-browsers/chromium-1194/chrome-linux/chrome'
const executablePath =
  process.env.PLAYWRIGHT_CHROMIUM_PATH ??
  (existsSync(CI_CHROMIUM) ? CI_CHROMIUM : undefined)

/** `npm run build && npm run preview` on 4173, unless something is already
 *  serving there. Without this every run needed a second terminal, and a spec
 *  that hit a stale preview silently tested the previous build. */
const PORT = Number(process.env.MOCK_PREVIEW_PORT ?? 4173)

/** The live lane (S1-T4). Every other spec runs against the fixture
 *  repository — the build has no VITE_API_URL — so a golden path there proves
 *  navigation, not persistence. The `live` project builds the app against a
 *  real, locally started API (server/) and asserts that what the UI writes is
 *  still there after a reload and in a fresh session.
 *
 *  Why an env flag rather than just `--project=live`:
 *  - `webServer` is config-level, not per-project. Declaring the live server
 *    beside the mock one would build twice on every run, and both builds write
 *    `app/dist` — a race in which the mock preview can end up serving the live
 *    bundle, or the reverse.
 *  - Playwright re-evaluates this file in its worker processes, which never see
 *    the CLI argv, so the switch has to be something every process inherits.
 *  With `SALIS_E2E_LIVE` unset, the webServer and projects below are exactly
 *  the mock lane they always were; with it set to 1 they are the live server
 *  and the `live` project only (`npm run e2e:live`).
 *
 *  Why a same-origin proxy (e2e/live/vite.live.config.ts): preview serves the
 *  production security headers, whose CSP is `connect-src 'self'`. A build
 *  pointed straight at the API's own origin has every fetch blocked, and the
 *  fixes that avoid the proxy — bypassCSP, or loosening the production policy —
 *  would each make this lane test something other than what ships. So the app
 *  is built with an absolute same-origin API base (repository.ts calls
 *  `new URL()` on it, which throws on a relative one) and preview forwards
 *  `/api/` to LIVE_API_URL.
 *
 *  Its own port, 4273, so a live run never reuses the mock preview on 4173 and
 *  never collides with it. LIVE_API_URL uses 127.0.0.1 because the API listens
 *  on IPv4 and Node may resolve `localhost` to ::1 first. */
const LIVE = process.env.SALIS_E2E_LIVE === '1'
const LIVE_PREVIEW_PORT = Number(process.env.LIVE_PREVIEW_PORT ?? 4273)
const LIVE_API_URL = process.env.LIVE_API_URL ?? 'http://127.0.0.1:3101'

/** Provenance for every JSON report this config produces.
 *
 *  `app/scripts/journey-evidence.mjs` reads these two fields and refuses a
 *  report that names another commit or the other lane. Without them a green
 *  report is a file with no author: the fixture and live runs produce the same
 *  shape, and a report left over from yesterday passes every status check.
 *
 *  The SHA is `SALIS_RELEASE_SHA` when a caller knows better, then GitHub's
 *  own `GITHUB_SHA` (the checked-out merge commit on a pull request), then the
 *  local HEAD. `unavailable` is recorded rather than guessed, and the evidence
 *  runner treats it as a mismatch. */
const RELEASE_SHA = (() => {
  const fromEnv = process.env.SALIS_RELEASE_SHA ?? process.env.GITHUB_SHA
  if (fromEnv) return fromEnv.trim()
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  } catch {
    return 'unavailable'
  }
})()
const LANE = LIVE ? 'live-e2e' : 'fixture'
const BASE_URL = LIVE ? `http://localhost:${LIVE_PREVIEW_PORT}` : `http://localhost:${PORT}`

/** The app is drawn in four combinations — light and dark × English and
 *  Arabic — and until these projects existed the suite only ever ran one of
 *  them. `default-storage-state.json` seeds `salis-lang` and nothing else, so
 *  `initialTheme()` fell through to `prefers-color-scheme`, which Playwright
 *  reports as light; every spec in the suite was a light-English spec whatever
 *  its name said. Nothing in `e2e/` wrote `salis-theme` at all.
 *
 *  Both the key and the media query are set. The key is what the app actually
 *  reads; `colorScheme` is set to match so the browser's own chrome and any
 *  `prefers-color-scheme` rule agree with it, rather than the context
 *  disagreeing with the page it renders. */
function quadrantState(theme: 'light' | 'dark', lang: 'en' | 'ar') {
  const localStorage = [
    { name: 'salis-lang', value: lang },
    { name: 'salis-theme', value: theme },
  ]
  return {
    cookies: [],
    origins: [
      { origin: `http://localhost:${PORT}`, localStorage },
      { origin: 'http://localhost:4174', localStorage },
    ],
  }
}

/** What the quadrant projects run.
 *
 *  Deliberately a short list rather than the whole suite. Running all ~250
 *  blocks four times over would take `a11y-inventory` from 882 checks to 3,528
 *  and `tablet` from 3,497 to roughly 14,000 — hours, to re-assert in dark
 *  Arabic a great many things that have no theme or direction in them. The
 *  quadrants carry what is actually theme- and direction-dependent: the shared
 *  layer's contract here, and each ported screen's own sweep as the design
 *  port lands it. */
const QUADRANT_SPECS = [
  // The shared layer's own contract.
  '**/theme-quadrant.spec.ts',
  // One spec per ported screen. A file here runs once per quadrant by
  // construction, which is what makes "swept in all four" a fact rather than
  // an intention — `scripts/check-design-coverage.mjs` counts a screen as
  // swept when `e2e/quadrants/<Screen>.spec.ts` exists, and reads this config
  // to confirm the projects really do run that directory.
  '**/quadrants/*.spec.ts',
]

/** A project's own `testIgnore` replaces the top-level one rather than adding
 *  to it, so every mock-lane project that sets its own must name the live
 *  specs again — otherwise `desktop` and `mobile` run them against an API
 *  that is not there. */
const LIVE_SPECS = '**/live/**'

const QUADRANTS = [
  { theme: 'light', lang: 'en' },
  { theme: 'dark', lang: 'en' },
  { theme: 'light', lang: 'ar' },
  { theme: 'dark', lang: 'ar' },
] as const

export default defineConfig({
  testDir: './e2e',
  metadata: { salisReleaseSha: RELEASE_SHA, salisLane: LANE, salisBaseURL: BASE_URL },
  // The live specs need a running API and their own build; the mock lane
  // (desktop, mobile, and every script that shells out to them) must never
  // pick them up. The `live` project overrides this with its own testIgnore.
  testIgnore: LIVE_SPECS,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,
  reporter: 'list',
  timeout: 30_000,
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    // A failure that leaves no picture is a failure nobody can read. The
    // trace says what happened; the screenshot says what it looked like at
    // the moment it broke, and it is kept only when a test failed.
    screenshot: 'only-on-failure',
    // `initialLanguage()` in PreferencesProvider defaults an unseeded session
    // to Arabic — the product default. This suite's ~250 test blocks assert
    // English copy, most through the bare `page` fixture with no per-test
    // seeding, so the default context itself has to start English rather
    // than relying on every spec to opt in. A spec that wants Arabic calls
    // `seedLanguage(context, 'ar')` (helpers.ts) to override this.
    storageState: './e2e/default-storage-state.json',
    ...(executablePath ? { launchOptions: { executablePath } } : {}),
  },
  webServer: LIVE
    ? {
        // check-api fails fast with a runbook when no API is up, instead of a
        // three-minute build followed by thirty login timeouts. `tsc -b` is
        // skipped on purpose — the build job typechecks — and build-sw reads
        // the default `dist/`, so the outDir is left alone.
        command:
          'node e2e/live/check-api.mjs' +
          ' && npx vite build --config e2e/live/vite.live.config.ts' +
          ' && node scripts/build-sw.mjs' +
          ` && npx vite preview --config e2e/live/vite.live.config.ts --port ${LIVE_PREVIEW_PORT} --strictPort`,
        url: `http://localhost:${LIVE_PREVIEW_PORT}`,
        // Never reuse: a stale or foreign preview (a mock build, another
        // checkout's server on the same port) would silently test the wrong
        // bundle against the right database.
        reuseExistingServer: false,
        timeout: 180_000,
        env: {
          VITE_API_URL: `http://localhost:${LIVE_PREVIEW_PORT}/api/v1`,
          LIVE_API_URL,
          // A live build against a real API, served from this runner's own
          // origin behind the preview's /api proxy. Declared for the build
          // gate (scripts/check-api-config.mjs).
          SALIS_BUILD_KIND: 'test',
        },
      }
    : {
        command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
        url: `http://localhost:${PORT}`,
        // Never reuse, for the same reason the live lane does: a preview
        // already listening on this port may be serving another checkout
        // entirely — a sibling worktree under `.fleet-worktrees/`, or a build
        // from before the current checkout's edits. Reusing it makes every
        // assertion report on code that is not under test, and it fails
        // silently: the suite goes red (or green) against the wrong tree with
        // nothing in the output to say so. This lane already rebuilds on every
        // run, so refusing reuse costs a build and buys a trustworthy result.
        reuseExistingServer: false,
        // Overridable for a loaded machine, where `tsc -b && vite build` can
        // outlast three minutes; the default is unchanged.
        timeout: Number(process.env.MOCK_WEBSERVER_TIMEOUT ?? 180_000),
        // The fixture lane: no VITE_API_URL, so the screens read the design
        // fixtures. Declared so the build gate (scripts/check-api-config.mjs)
        // reads it as the test build it is.
        env: { SALIS_BUILD_KIND: 'test' },
      },
  projects: LIVE
    ? [
        {
          name: 'live',
          testDir: './e2e/live',
          testIgnore: [],
          // One database, one owner account, and specs that read back what
          // they wrote: serial is deterministic and gentle on the limiter.
          fullyParallel: false,
          // Each spec logs in through the real UI more than once and waits on
          // real round trips; the mock lane's 30s budget is for fixtures.
          timeout: 90_000,
          expect: { timeout: 15_000 },
          use: {
            baseURL: `http://localhost:${LIVE_PREVIEW_PORT}`,
            viewport: { width: 1280, height: 720 },
            // default-storage-state.json seeds English for origin :4173 only;
            // the live fixture seeds it for this origin instead.
            storageState: { cookies: [], origins: [] },
            // The service worker would answer a reload from its cache; every
            // persistence assertion here must be a network read.
            serviceWorkers: 'block',
            trace: 'retain-on-failure',
          },
        },
      ]
    : [
        // These two carry the suite's ~250 existing blocks and keep its
        // historical defaults (English, light by fall-through). The quadrant
        // specs are excluded so they run once per quadrant below rather than
        // a fifth and sixth time here under a default they do not describe.
        {
          name: 'desktop',
          testIgnore: [LIVE_SPECS, ...QUADRANT_SPECS],
          use: {
            viewport: { width: 1280, height: 720 },
          },
        },
        {
          name: 'mobile',
          testIgnore: [LIVE_SPECS, ...QUADRANT_SPECS],
          use: {
            viewport: { width: 390, height: 844 },
          },
        },
        // The 2×2 matrix. Named `<theme>-<lang>` because `quadrant()` in
        // helpers.ts parses the name: the inventory sweeps open their own
        // contexts and cannot inherit `storageState`, so they read the
        // quadrant back off the project and seed it themselves.
        ...QUADRANTS.map(({ theme, lang }) => ({
          name: `${theme}-${lang}`,
          testMatch: QUADRANT_SPECS,
          use: {
            viewport: { width: 1280, height: 720 },
            storageState: quadrantState(theme, lang),
            colorScheme: theme,
          },
        })),
      ],
})
