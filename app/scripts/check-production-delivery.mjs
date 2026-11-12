/**
 * Refuses a fixture-mode build as a production delivery.
 *
 * The app has two modes and it is decided by one variable. With `VITE_API_URL`
 * unset the bundle talks to nothing: `src/data/repository.ts` serves the
 * in-memory **fixture** repository — seeded demo rows, and writes refused with
 * "Set VITE_API_URL to manage settings". With it set, the same bundle talks to
 * the API. There is no third mode and no build flag that says which one you
 * meant; you get the mode your environment gives you.
 *
 * That is exactly the shape of an accident. A production delivery built by a
 * pipeline that forgot the variable is a **fixture build published as the
 * product**: the screens render demo data, every write is refused, and nothing
 * in the page says so. The subdomain resolves, the certificate is valid, the
 * golden paths pass — against fixtures.
 *
 * So the check is a build step, not a review question. It runs on every build
 * and refuses only in the mode that means "this artifact is the production
 * delivery":
 *
 *   - `SALIS_PRODUCTION_DELIVERY` unset  → a demo, test or local build. It
 *     reports the mode and passes. The intentional fixture builds (the GitHub
 *     Pages mirror, the demo site, the local preview the E2E suite drives)
 *     keep working, because refusing them would be refusing the tests.
 *   - `SALIS_PRODUCTION_DELIVERY=1` with no `VITE_API_URL` → **fails**. The
 *     artifact would be the fixture repository published as the product.
 *   - `SALIS_PRODUCTION_DELIVERY=1` with a `VITE_API_URL` → passes, and it
 *     also checks the second half of the same mistake: that the API origin is
 *     one the Content-Security-Policy actually allows. A build that reaches an
 *     API the policy refuses is a build whose every request is blocked by the
 *     browser, which looks exactly like an outage and is not one.
 *
 * Which delivery path is production is the **owner's** decision, not this
 * script's: it is recorded in `docs/29_OPERATIONS_DEVOPS/ENVIRONMENTS_AND_
 * DEPLOYMENT.md` §6.1 and §6.2, and the deployment sets the flag. This script
 * only enforces the decision once it has been made.
 *
 * Usage:  node scripts/check-production-delivery.mjs
 * Exit:   0 the build may be delivered; 1 it must not.
 */
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { connectSources } from '../security-headers.mjs'

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** The production delivery marker. Deliberately not inferred: a build that
 *  cannot tell whether it is the product must ask. */
const isProductionDelivery = (process.env.SALIS_PRODUCTION_DELIVERY ?? '').trim() === '1'

/** The one variable the app reads to decide whether it talks to the API. */
const apiUrl = (process.env.VITE_API_URL ?? '').trim()

function readCspFromVercelConfig() {
  /* The deploy configs carry the policy the browser will actually be served,
   * and they are generated from `security-headers.mjs`. Reading the committed
   * one is what makes this check meaningful: it asks whether the *shipped*
   * policy allows the *configured* API, not whether the source could. */
  for (const relative of ['../vercel.json', 'vercel.json']) {
    try {
      const raw = readFileSync(resolve(APP, relative), 'utf8')
      const parsed = JSON.parse(raw)
      const rules = Array.isArray(parsed.headers) ? parsed.headers : []
      for (const rule of rules) {
        for (const header of rule.headers ?? []) {
          if (header.key === 'Content-Security-Policy') return header.value
        }
      }
    } catch {
      /* Try the next candidate. */
    }
  }
  return null
}

if (!isProductionDelivery) {
  console.log(
    'check-production-delivery: OK — this is a demo, test or local build ' +
      '(SALIS_PRODUCTION_DELIVERY is not set), so a fixture-mode bundle is allowed here.',
  )
  process.exit(0)
}

if (!apiUrl) {
  console.error(
    'check-production-delivery: FAIL — this build is marked as the production delivery ' +
      '(SALIS_PRODUCTION_DELIVERY=1) but VITE_API_URL is not set.\n' +
      '  A bundle built without VITE_API_URL serves the in-memory fixture repository: seeded\n' +
      '  demo rows, every write refused, and no page says so. Publishing it as the product\n' +
      '  looks healthy — the subdomain resolves, the certificate is valid, the golden paths\n' +
      '  pass — against data that is not there.\n' +
      '  Set VITE_API_URL to the production API (for example https://api.example.sa/api/v1)\n' +
      '  and rebuild. If this artifact really is meant to be the demo, unset\n' +
      '  SALIS_PRODUCTION_DELIVERY instead.',
  )
  process.exit(1)
}

const allowed = connectSources(apiUrl)
/* A single leading slash is a same-origin API path, not a URL parse failure.
 * Protocol-relative values are deliberately excluded: they name another host
 * and must go through the absolute-origin validation below. */
let sameOrigin = false
if (apiUrl.startsWith('/') && !apiUrl.startsWith('//')) {
  try {
    sameOrigin = new URL(apiUrl, 'https://same-origin.invalid').origin === 'https://same-origin.invalid'
  } catch {
    sameOrigin = false
  }
}
const csp = readCspFromVercelConfig()
if (!csp) {
  console.error(
    'check-production-delivery: FAIL — no deploy config carries a Content-Security-Policy, ' +
      'so the API origin this build uses cannot be checked against the policy the browser ' +
      'will be served.\n' +
      '  Run `npm run gen:headers` in app/ to write the deploy configs from\n' +
      '  app/security-headers.mjs, then rebuild.',
  )
  process.exit(1)
}

const connectSrc = /connect-src ([^;]*)/.exec(csp)?.[1]?.trim() ?? ''
const apiOrigin = sameOrigin ? "'self'" : allowed[1]
if (!apiOrigin || !connectSrc.split(/\s+/).includes(apiOrigin)) {
  console.error(
    'check-production-delivery: FAIL — the API origin is not in the shipped connect-src.\n' +
      `  configured API : ${apiUrl}\n` +
      `  API origin     : ${apiOrigin ?? '(none — the URL could not be parsed)'}\n` +
      `  shipped policy : connect-src ${connectSrc}\n` +
      '  A browser would block every request this build makes. Regenerate the deploy\n' +
      '  configs with VITE_API_URL set — `cd app && VITE_API_URL=… npm run gen:headers` —\n' +
      '  and commit them.',
  )
  process.exit(1)
}

console.log(
  `check-production-delivery: OK — production delivery, API ${apiOrigin}, and the shipped ` +
    `connect-src allows it.`,
)
