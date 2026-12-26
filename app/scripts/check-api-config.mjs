/** The API-deployment build gate.
 *
 *      node scripts/check-api-config.mjs     # run inside `npm run build`
 *
 *  Fails the build when the thing about to be produced cannot be delivered
 *  as built, so the failure lands in CI instead of in a browser after
 *  deployment. Two classes of accident are closed, both documented failure
 *  modes of this repository before this gate existed:
 *
 *  1. **Fixture mode delivered as production.** A build with no
 *     `VITE_API_URL` renders every screen from the design fixtures
 *     (`src/data/repository/active.ts`) — a demo, and visibly one, via the
 *     demo badge. Nothing was wrong with that until it ships where a real
 *     workshop expects its own data. So a build now must DECLARE what it is:
 *     `SALIS_BUILD_KIND=production` fails on the fixtures, and an undeclared
 *     build fails in every environment — an undeclared fixture build is
 *     exactly the accidental delivery this gate exists for. Intentional demo
 *     and test builds declare `SALIS_BUILD_KIND=demo` / `test` and pass
 *     unchanged; every workflow that builds already does.
 *
 *  2. **An API the CSP would silently block.** The shipped policy is
 *     `connect-src 'self'` plus `API_CSP_ORIGINS` (app/api-config.mjs). A
 *     build pointed at a cross-origin API that the list does not name ships
 *     and then has every request refused by the browser — the repository's
 *     documented "most likely first-deployment failure". The build now
 *     refuses instead: the list must name exactly the origin the build
 *     calls, never more (a broader policy than the build uses is the same
 *     accident in the other direction). Same-origin proxy deployments keep
 *     the list empty. Run `npm run gen:headers` after editing the list.
 *
 *  A native build (`SALIS_BUILD_TARGET=native`, the mobile workflow) is judged
 *  differently on one point: the app is served from its own package
 *  (`capacitor://localhost`, `https://localhost`), so there is no same-origin
 *  proxy and no HTTP security header. A live one needs an absolute https
 *  `VITE_API_URL` ending in `/api/v1`; `API_CSP_ORIGINS` is the web policy and
 *  is neither required nor read. A native demo must have no API at all.
 *
 *  The same file reads `VITE_API_URL` the way Vite does for a production
 *  build (environment first, then the `.env` files — app/api-config.mjs), so
 *  what this gate checks is what the bundle will actually embed.
 */
import { NATIVE_APP_ORIGINS, resolveApiConfig } from '../api-config.mjs'

const KINDS = ['production', 'demo', 'test']

const failures = []
const notes = []
const config = resolveApiConfig()

function fail(message) {
  failures.push(message)
}

/** A loopback origin is a build pointed at a developer machine or an E2E
 *  preview. It may pass — with its consequence stated — because demo and
 *  test builds are not deliveries, but it can never be production. */
function isLocalOrigin(origin) {
  return /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin)
}

// ── 1. the build kind must be declared, and be one of the three ─────────────
if (!config.buildKind) {
  fail(
    'SALIS_BUILD_KIND is not set. A build must declare what it is before it can be ' +
      'delivered: "production" (real API required), "demo" (fixtures, shown with the ' +
      'demo badge) or "test" (CI and E2E builds). Workflows set it in the build step\'s ' +
      '`env`; locally, `SALIS_BUILD_KIND=demo npm run build`.'
  )
} else if (!KINDS.includes(config.buildKind)) {
  fail(
    `SALIS_BUILD_KIND is "${config.buildKind}" (from ${config.buildKindSource}); ` +
      `it must be one of ${KINDS.join(', ')}.`
  )
}

// ── 2. what the build points at, and whether that may ship ──────────────────
const kind = config.buildKind
const target = config.buildTarget ?? 'web'

/** A packaged app's API address. */
function checkNative() {
  if (config.apiUrl === undefined) {
    if (kind === 'production') {
      fail(
        'a live native build has no VITE_API_URL, so it would package the fixture demo. ' +
          'In the Mobile workflow set the repository variable MOBILE_API_URL ' +
          '(https://<api-host>/api/v1), or choose build_kind=demo.'
      )
    } else {
      notes.push(`native fixture build (${kind}) — a demo, never a store build`)
    }
    return
  }
  if (kind === 'demo') {
    fail('a native demo build must not carry an API address — unset VITE_API_URL')
    return
  }
  if (config.apiOrigin === null) {
    fail(
      `VITE_API_URL is "${config.apiUrl}": a packaged app has no origin of its own to ` +
        'proxy through, so it needs an absolute https://<api-host>/api/v1'
    )
    return
  }
  if (kind === 'production') {
    const url = new URL(config.apiUrl)
    if (url.protocol !== 'https:') fail(`a live native build needs https, not ${config.apiUrl}`)
    if (isLocalOrigin(config.apiOrigin)) {
      fail(`a live native build cannot call a loopback address (${config.apiOrigin})`)
    }
    if (url.pathname.replace(/\/+$/, '') !== '/api/v1') {
      fail(`VITE_API_URL must end in /api/v1, got ${config.apiUrl}`)
    }
  }
  notes.push(
    `native build against ${config.apiOrigin} — the API's CORS_ORIGINS must list ` +
      NATIVE_APP_ORIGINS.join(' and ')
  )
}

if (target !== 'web' && target !== 'native') {
  fail(`SALIS_BUILD_TARGET is "${target}"; it must be web (the default) or native`)
} else if (target === 'native') {
  checkNative()
} else if (config.apiUrl === undefined) {
  if (kind === 'production') {
    fail(
      'SALIS_BUILD_KIND=production but VITE_API_URL is unset: this build renders every ' +
        'screen from the design fixtures and would deliver a demo to production with ' +
        'nothing on screen to say its data is not real. Set VITE_API_URL (include the ' +
        '/api/v1 prefix), or build with SALIS_BUILD_KIND=demo if a fixture demo is what ' +
        'is meant to ship.'
    )
  } else {
    notes.push(
      `fixture build (${kind}) — screens read the design fixtures; the demo badge marks it`
    )
  }
} else if (config.apiUrl.startsWith('/')) {
  // relative same-origin proxy path — the browser calls its own origin
  if (config.cspOrigins.length > 0) {
    fail(
      'VITE_API_URL is a same-origin path, so the build calls its own origin and ' +
        `API_CSP_ORIGINS must be empty — it names ${config.cspOrigins.join(', ')}, ` +
        'a broader policy than this build uses. Empty the list in app/api-config.mjs ' +
        'and run `npm run gen:headers`.'
    )
  } else {
    notes.push(
      'live build, same-origin proxy — the browser calls its own origin and ' +
        "connect-src stays 'self'"
    )
  }
} else if (config.apiOrigin === null) {
  fail(
    `VITE_API_URL from ${config.apiUrlSource} is "${config.apiUrl}", which is not an ` +
      'absolute http(s) URL and not a relative path. Use "/api/v1" for a same-origin ' +
      'proxy, or "https://<api-host>/api/v1" for a cross-origin API.'
  )
} else {
  // absolute http(s) origin
  const origin = config.apiOrigin
  const samePath = config.apiUrl.replace(/\/+$/, '')
  if (isLocalOrigin(origin)) {
    if (kind === 'production') {
      fail(
        `SALIS_BUILD_KIND=production but VITE_API_URL (from ${config.apiUrlSource}) is a ` +
          'loopback origin: a production delivery whose API is the build machine. Point ' +
          'it at the deployed API origin.'
      )
    } else {
      notes.push(
        `live build against a local API (${origin}, ${kind}) — fine for a dev or E2E ` +
          'preview; a built bundle served from any OTHER origin will have these calls ' +
          'blocked by connect-src unless a proxy forwards /api/ ' +
          '(deploy/stack/README.md §7)'
      )
    }
  } else if (!origin.startsWith('https://')) {
    fail(
      `VITE_API_URL (from ${config.apiUrlSource}) is ${samePath} — an API delivered over ` +
        'cleartext http exposes every credential and every tenant row on the wire. Use ' +
        'https.'
    )
  } else if (
    config.cspOrigins.length !== 1 ||
    config.cspOrigins[0] !== origin
  ) {
    fail(
      `VITE_API_URL (from ${config.apiUrlSource}) points at ${origin}, but ` +
        `API_CSP_ORIGINS in app/api-config.mjs is ` +
        (config.cspOrigins.length === 0
          ? 'empty'
          : `[${config.cspOrigins.join(', ')}]`) +
        '. The browser refuses every request the CSP does not name, so this build would ' +
        'ship with its API silently blocked. Set the list to exactly ' +
        `["${origin}"], run \`npm run gen:headers\`, and set CORS_ORIGINS=${origin} on ` +
        'the API (deploy/stack/README.md §7b).'
    )
  } else {
    notes.push(`live build, cross-origin API ${origin} — named in the shipped CSP`)
  }
}

if (failures.length > 0) {
  console.error('\ncheck-api-config: this build cannot be delivered as configured:\n')
  for (const message of failures) console.error(`  - ${message}\n`)
  process.exit(1)
}

for (const note of notes) console.error(`check-api-config: ${note}`)
console.log(
  `check-api-config: OK — ${kind ?? 'UNDECLARED'} build` +
    (config.apiUrl ? ` against ${config.apiUrl} (${config.apiUrlSource})` : ' on fixtures') +
    (target === 'native'
      ? ', packaged app.'
      : `, connect-src "${["'self'", ...config.cspOrigins].join(' ')}".`)
)
