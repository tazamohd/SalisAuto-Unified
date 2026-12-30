/** The explicit API deployment configuration, and how a build resolves it.
 *
 *  Two things about how the delivered app reaches its API are decided here,
 *  in one reviewable file, rather than implied by whatever happened to be in
 *  the environment:
 *
 *  1. `API_CSP_ORIGINS` — the cross-origin API origins the shipped
 *     Content-Security-Policy may call. The app's CSP ships `connect-src`
 *     built from this list (`'self'` plus it), and `npm run gen:headers`
 *     propagates it to nginx, Vercel and Apache exactly as it propagates the
 *     rest of the policy. Same-origin deployments — the repository's default
 *     and recommended topology, where nginx or Caddy forwards `/api/` to the
 *     API — leave it EMPTY: no origin is reachable cross-origin, so the
 *     policy stays exactly as narrow as the deployment. A cross-origin API
 *     (`deploy/stack/README.md` §7 option b) names its exact https origin
 *     here, runs `npm run gen:headers`, and sets `CORS_ORIGINS` on the API;
 *     `scripts/check-api-config.mjs` fails the build if a build's
 *     `VITE_API_URL` and this list disagree in either direction.
 *
 *  2. `resolveApiConfig()` — the one resolver for what a build is configured
 *     with. The app reads `VITE_API_URL` through `import.meta.env` (`src/data/
 *     repository/active.ts`), which Vite fills from the `.env` files and the
 *     process environment; the security headers reach the same value through
 *     `vite.config.ts`, which sees neither `import.meta.env` nor the `.env`
 *     files. Both import this module, so a build's CSP and its actual API
 *     calls can no longer disagree about where the API is. Precedence mirrors
 *     Vite's production mode: the process environment wins, then
 *     `.env.production.local`, `.env.local`, `.env.production`, `.env`.
 *
 *  This module runs in Node only (build scripts, vite.config, the E2E
 *  configs) — never in the browser bundle, which reads the already-resolved
 *  `import.meta.env` instead.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))

/** The cross-origin API origins the shipped CSP may call. Empty for every
 *  same-origin deployment — which is the default and the recommendation. */
export const API_CSP_ORIGINS = []

/** The origins the packaged apps' web views send as `Origin` (Capacitor's
 *  defaults: `capacitor://localhost` on iOS, and `https://localhost` on Android
 *  with `androidScheme: 'https'`, capacitor.config.ts). The API's
 *  `CORS_ORIGINS` has to list both for a live app to reach it.
 *
 *  They are not CSP sources: the web security headers never reach the packaged
 *  app, so a native build (`SALIS_BUILD_TARGET=native`) adds nothing to
 *  `API_CSP_ORIGINS` and the web policy is not widened for it. */
export const NATIVE_APP_ORIGINS = ['capacitor://localhost', 'https://localhost']

/** Lowest precedence first; later reads overwrite earlier ones, then the
 *  process environment overwrites everything. */
const ENV_FILES = ['.env', '.env.production', '.env.local', '.env.production.local']

/** Reads `KEY=VALUE` lines the way `server/src/env.ts` reads its own file:
 *  comments and blanks skipped, one layer of quotes stripped, nothing
 *  exported. Git-ignored files are simply absent in CI — every build there is
 *  configured purely by its workflow's `env`. */
function readEnvFile(file) {
  let contents
  try {
    contents = readFileSync(file, 'utf8')
  } catch {
    return {}
  }
  const values = {}
  for (const line of contents.split(/\r?\n/)) {
    if (/^\s*#/.test(line)) continue
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line)
    if (!match?.[1]) continue
    values[match[1]] = (match[2] ?? '').replace(/^["']|["']$/g, '')
  }
  return values
}

/** The build's API configuration, resolved the way Vite would resolve it for
 *  a production build of `app/`.
 *
 *  `apiUrl` is `undefined` when unset — an empty string counts as unset, the
 *  same reading `PUBLIC_LEAD_ORG_ID` gets on the server. `source` names where
 *  the value came from so a failure can point at the exact place to fix. */
export function resolveApiConfig(env = process.env) {
  const fromFiles = {}
  for (const name of ENV_FILES) Object.assign(fromFiles, readEnvFile(join(HERE, name)))

  const read = (name) => {
    if (env[name] !== undefined && env[name].trim() !== '')
      return { value: env[name].trim(), source: 'the environment' }
    if (fromFiles[name] !== undefined && fromFiles[name].trim() !== '')
      return { value: fromFiles[name].trim(), source: `app/${name}` }
    return undefined
  }

  const api = read('VITE_API_URL')
  const kind = read('SALIS_BUILD_KIND')
  const target = read('SALIS_BUILD_TARGET')

  let apiOrigin = null
  if (api) {
    try {
      const url = new URL(api.value)
      if (url.protocol === 'http:' || url.protocol === 'https:') apiOrigin = url.origin
    } catch {
      /* left null; the check reports the unparseable value itself */
    }
  }

  return {
    apiUrl: api?.value,
    apiUrlSource: api?.source ?? 'unset',
    buildKind: kind?.value,
    buildKindSource: kind?.source ?? 'unset',
    apiOrigin,
    buildTarget: target?.value,
    cspOrigins: API_CSP_ORIGINS,
  }
}
