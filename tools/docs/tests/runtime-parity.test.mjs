/** Runtime route parity — the registry the generator produces, against the
 *  routes Fastify really registers (audit finding D01).
 *
 *  The static extractor reads route files; this test reads the running app.
 *  It builds the real application (`server/src/app.ts` `buildApp`, under tsx
 *  because the server is TypeScript), then asks the built instance two
 *  questions:
 *
 *  1. `app.hasRoute({ method, url })` for every endpoint the extractor
 *     documents — a documented route Fastify does not register is a phantom
 *     (D01's 97 generated history endpoints).
 *  2. the full `app.routes` list for the reverse direction — a registered
 *     route the registry does not document is an omission (D01's 109 omitted
 *     method/path pairs: `/api/v1/auth/2fa`, biometric credentials, the
 *     workshop-ops pack).
 *
 *  Two exclusions, each explicit and reasoned:
 *
 *  - HEAD and OPTIONS: Fastify registers them from the GET surface; they are
 *    framework echoes, not API surface.
 *  - GET /metrics: registered only when METRICS_TOKEN is set
 *    (`server/src/observability/plugin.ts`) — feature-flagged. This run
 *    builds the app with the flag deliberately off and asserts /metrics is
 *    absent, so the baseline configuration is pinned, not assumed.
 *
 *  Run: `node --test "tools/docs/tests/*.test.mjs"` (alone:
 *  `node --test tools/docs/tests/runtime-parity.test.mjs`). Skips with a
 *  stated reason when the server workspace is not installed or configured —
 *  building the app is only possible from a checkout that can run the
 *  server's own tests. Set SALIS_SKIP_RUNTIME_PARITY=1 to skip explicitly.
 *
 *  Nothing in this test writes inside the repository: the driver script and
 *  the documented-endpoint list live in the OS temp directory, and the app
 *  is built from source as checked out.
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { test } from 'node:test'
import { extractApi, extractCollections } from '../lib/extract-api.mjs'
import { P } from '../lib/paths.mjs'

const ROOT = P.root
const TSX_CLI = join(ROOT, 'server', 'node_modules', 'tsx', 'dist', 'cli.mjs')
const SERVER_ENV = join(ROOT, 'server', '.env')

/** The routes this comparison deliberately ignores, each with its reason —
 *  the exclusions are part of the contract, not an afterthought. */
const EXCLUDED_METHODS = new Set([
  // Fastify answers HEAD for every GET route and registers OPTIONS handling
  // itself; neither is documented API surface.
  'HEAD',
  'OPTIONS',
])
const EXCLUDED_ROUTES = new Set([
  // Feature-flagged: registerMetrics returns before registering the route
  // unless METRICS_TOKEN is set. This test builds with the flag off.
  'GET /metrics',
])

/** Fastify 5 exposes the registered-route list only as the radix-tree text
 *  of `app.printRoutes()`; this turns that text back into method/path pairs.
 *
 *  The tree indents one 4-character group per level (`│   ` or spaces) and
 *  prefixes each node with `├── `/`└── `. A node's label is a radix fragment
 *  — `/`, `api/v1/`, `a`, `u`, `th/` — so a branch's path is the
 *  concatenation of its labels (the tree only splits where branches fork,
 *  which is why `a`+`u`+`th/` is `auth/`, not `a/u/th/`). A label may end
 *  with ` (GET, HEAD)`: those are the methods registered at that node.
 *
 *  A find-my-way upgrade that changes the art fails here loudly — that is
 *  the point; this parser may never guess silently. */
export function parsePrintedRoutes(text) {
  const out = []
  const stack = []
  for (const line of text.split('\n')) {
    const m = /^((?:[│ ]   )*)[├└]── (.+)$/.exec(line)
    if (!m) continue
    const depth = m[1].length / 4
    let label = m[2].trim()
    if (label === '(empty root node)') continue
    let methods = null
    const withMethods = /^(.*?)\s*\(([^()]*)\)\s*$/.exec(label)
    if (withMethods) {
      label = withMethods[1].trim()
      methods = withMethods[2].split(',').map((x) => x.trim()).filter(Boolean)
    }
    stack.length = depth
    stack.push(label)
    if (!methods) continue
    const joined = stack.join('')
    const path = joined.startsWith('/') ? joined : `/${joined}`
    for (const method of methods) out.push(`${method.toUpperCase()} ${path}`)
  }
  return out
}

/** Builds the application under tsx and returns `{ hasRoute, printed }`:
 *  a per-endpoint `app.hasRoute` answer for everything the extractor
 *  documents, and Fastify's own `app.printRoutes()` tree for the reverse
 *  check (parsed by `parsePrintedRoutes`).
 *
 *  The app is built the way the server's own suite builds it: `loadEnv`
 *  against `server/.env`, a lazy database handle (route registration issues
 *  no query, so nothing connects), NODE_ENV forced to `test` so no
 *  production-only assertion fires, and METRICS_TOKEN removed so the
 *  feature-flagged metrics route is provably absent from this baseline. */
async function buildRuntimeRoutes(documented) {
  const stamp = `${process.pid}-${Date.now()}`
  const driverPath = join(tmpdir(), `salis-runtime-parity-${stamp}.mts`)
  const documentedPath = join(tmpdir(), `salis-runtime-parity-${stamp}.json`)
  const resultPath = join(tmpdir(), `salis-runtime-parity-${stamp}-result.json`)

  const driver = `
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
const root = ${JSON.stringify(ROOT)}
const toUrl = (p) => pathToFileURL(p).href
const documented = JSON.parse(readFileSync(${JSON.stringify(documentedPath)}, 'utf8'))
const { loadDotEnvFile, loadEnv } = await import(toUrl(root + '/server/src/env.ts'))
const { createDb } = await import(toUrl(root + '/server/src/db/client.ts'))
const { buildApp } = await import(toUrl(root + '/server/src/app.ts'))
process.env.NODE_ENV = 'test'
delete process.env.METRICS_TOKEN
loadDotEnvFile()
const env = loadEnv()
const handle = createDb(env.DATABASE_URL, 1)
const app = await buildApp({ db: handle.db, env })
await app.ready()
const hasRoute = {}
for (const e of documented) {
  hasRoute[e.method + ' ' + e.path] = app.hasRoute({ method: e.method, url: e.path })
}
await app.close()
writeFileSync(${JSON.stringify(resultPath)}, JSON.stringify({ hasRoute, printed: app.printRoutes() }), 'utf8')
process.exit(0)
`

  writeFileSync(documentedPath, JSON.stringify(documented), 'utf8')
  writeFileSync(driverPath, driver, 'utf8')
  try {
    // Plain paths as argv (Windows Node rejects file: URLs there); the
    // driver converts to file: URLs only where import() needs them.
    // --tsconfig: `@salis/contract` resolves through server/tsconfig.json
    // paths, which only apply when tsx is told where the project lives.
    const run = spawnSync(process.execPath, [TSX_CLI, '--tsconfig', join(ROOT, 'server', 'tsconfig.json'), driverPath], {
      encoding: 'utf8',
      timeout: 120_000,
      env: { ...process.env },
    })
    /* The result comes back in a file, not on stdout. The driver's payload is
     * well over 100 KB (a `hasRoute` answer per documented endpoint plus the
     * whole `printRoutes` tree), and `process.exit(0)` discards whatever of an
     * asynchronous `stdout.write` has not yet drained into the pipe — which
     * truncated the JSON mid-string and surfaced as a parse error rather than
     * as a parity result. A file has no such buffer to outrun. */
    if (!existsSync(resultPath)) {
      throw new Error(
        `the parity driver produced no result.\nstdout: ${run.stdout?.slice(-2000) ?? ''}\nstderr: ${run.stderr?.slice(-2000) ?? ''}`,
      )
    }
    return JSON.parse(readFileSync(resultPath, 'utf8'))
  } finally {
    rmSync(driverPath, { force: true })
    rmSync(documentedPath, { force: true })
    rmSync(resultPath, { force: true })
  }
}

/** Whether the environment itself carries what `buildApp` needs.
 *
 *  `server/.env` is one way to supply it, not the only one: `loadDotEnvFile`
 *  returns silently when the file is absent and never overwrites a variable
 *  already in `process.env`, so exported variables boot the app just as well
 *  — and that, not a dotenv file, is how CI supplies configuration. Gating on
 *  the file alone skipped this test in precisely the environment meant to run
 *  it, so it has never run in automation.
 *
 *  Both variables are required, for two different reasons. `DATABASE_URL` is
 *  `loadEnv`'s own `min(1)`. `JWT_SECRET` is optional to `loadEnv` and
 *  enforced there only under `NODE_ENV=production` — which this driver never
 *  sets, it forces `test` — but `buildApp` throws on a missing one
 *  unconditionally when it constructs the token verifier
 *  (`server/src/app.ts`, "JWT_SECRET is not set"). The looser `loadEnv`
 *  schema is not the gate that matters here; building the app is.
 *
 *  Neither value is dialled: the database handle is lazy and registering
 *  routes issues no query, and no token is verified in this run. */
const ENV_VARS = ['DATABASE_URL', 'JWT_SECRET']
const missingEnvVars = ENV_VARS.filter((name) => (process.env[name] ?? '') === '')

const skip =
  process.env.SALIS_SKIP_RUNTIME_PARITY === '1'
    ? 'SALIS_SKIP_RUNTIME_PARITY=1'
    : !existsSync(TSX_CLI)
      ? `tsx is not installed for the server workspace (${TSX_CLI} is absent — run npm install in server/)`
      : !existsSync(SERVER_ENV) && missingEnvVars.length > 0
        ? `${SERVER_ENV} is absent and ${missingEnvVars.join(' and ')} ${missingEnvVars.length === 1 ? 'is' : 'are'} not set — export them or write server/.env`
        : false

test(
  'documented API registry matches the routes Fastify registers',
  { skip: skip || false },
  async () => {
    const documented = extractApi(extractCollections())
    assert.ok(documented.length > 0, 'the extractor produced no endpoints to compare')

    const { hasRoute, printed } = await buildRuntimeRoutes(documented)
    const registered = parsePrintedRoutes(printed)

    // A parser failure must look like a parser failure, not like parity.
    assert.ok(
      registered.length > documented.length * 0.5,
      `only ${registered.length} routes were parsed from app.printRoutes() — the tree format changed; fix parsePrintedRoutes`,
    )

    // Phantom routes: documented but not registered (D01's history class).
    const phantoms = documented.filter((e) => hasRoute[`${e.method} ${e.path}`] === false)
    assert.deepEqual(
      phantoms.map((e) => `${e.method} ${e.path}`).sort(),
      [],
      'documented endpoints Fastify does not register (phantoms) — fix the extractor, not the test',
    )

    // The comparison set: everything Fastify registered, minus the explicit
    // exclusions above. HEAD/OPTIONS and the feature-flagged /metrics are
    // the only deliberate gaps.
    const registeredSet = new Set(registered)
    const excludedSeen = []
    const comparable = []
    for (const key of registered) {
      const [method] = key.split(' ')
      if (EXCLUDED_METHODS.has(method) || EXCLUDED_ROUTES.has(key)) {
        excludedSeen.push(key)
        continue
      }
      comparable.push(key)
    }
    assert.ok(
      !excludedSeen.includes('GET /metrics'),
      'GET /metrics was registered although this build removes METRICS_TOKEN — the flag-off baseline is broken',
    )

    // Omitted routes: registered but not documented (D01's auth-submodule and
    // helper-module classes). Compared structurally — every param segment
    // (`:id`, `:key`) reduced to `%` — because find-my-way's printed tree
    // merges same-position params of different routes into one union label
    // (`/dashboard-widgets/:id|:widgetKey`) without saying which method
    // belongs to which name. Exact param-name parity is still enforced, by
    // `app.hasRoute` in the phantom direction above.
    const structural = (key) => {
      const [method, ...rest] = key.split(' /')
      const path = '/' + rest.join(' /')
      return `${method} /${path.split('/').map((seg) => (seg.startsWith(':') || seg.includes('|') ? '%' : seg)).join('/')}`
    }
    const documentedStructural = new Set(documented.map((e) => structural(`${e.method} ${e.path}`)))
    const omitted = comparable.filter((key) => !documentedStructural.has(structural(key)))
    assert.deepEqual(
      omitted.sort(),
      [],
      'registered routes the registry does not document (omissions) — extend the extractor or add an exclusion with a reason',
    )

    // The baseline this comparison certifies, stated in the failure output
    // whenever it breaks, so a reader knows what "parity" meant.
    assert.ok(comparable.length > 0, 'the built app registered no comparable routes — the build silently failed')
  },
)
