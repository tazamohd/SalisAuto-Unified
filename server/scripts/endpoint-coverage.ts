/** Endpoint path coverage for the server suite.
 *
 *  Coverage = distinct registered method + URL patterns that at least one test
 *  request matched / every method + URL pattern the app built by `src/app.ts`
 *  registers (HEAD twins excluded).
 *
 *      npx tsx scripts/endpoint-coverage.ts                # clean, run the suite, report
 *      npx tsx scripts/endpoint-coverage.ts tests/bank     # same, for a subset of files
 *      npx tsx scripts/endpoint-coverage.ts --report-only  # re-report the last run
 *      npx tsx scripts/endpoint-coverage.ts --json         # machine-readable report
 *
 *  Needs the same environment as the suite (DATABASE_URL, DATABASE_ADMIN_URL,
 *  JWT_SECRET). The denominator is taken from a freshly built app, not from the
 *  test run, so a route no suite ever builds still counts as uncovered. Building
 *  the app does not query the database: the driver connects lazily.
 *
 *  Raw per-file output lands in `server/.endpoint-coverage/` (gitignored), the
 *  summary in `server/.endpoint-coverage/report.json`. */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const serverDir = fileURLToPath(new URL('..', import.meta.url))
const outDir = process.env.ENDPOINT_COVERAGE_DIR ?? join(serverDir, '.endpoint-coverage')

const args = process.argv.slice(2)
const reportOnly = args.includes('--report-only')
const asJson = args.includes('--json')
const vitestArgs = args.filter((arg) => !arg.startsWith('--'))

async function registeredRoutes(): Promise<string[]> {
  /* Imported late so `--report-only` on a machine without the env still gets
   * as far as a readable error. */
  const { buildApp } = await import('../src/app')
  const { createDb } = await import('../src/db/client')
  const { loadEnv, loadDotEnvFile } = await import('../src/env')
  loadDotEnvFile()
  const env = loadEnv()
  const handle = createDb(env.DATABASE_URL, 1)
  const routes = new Set<string>()
  /* buildApp constructs its own Fastify instance, so an `onRoute` hook cannot
   * be attached from outside without editing it. The route table is read back
   * from `printRoutes` instead; the report cross-checks it against the routes
   * the instrumented test run saw registered and warns on any drift. */
  const app = await buildApp({ db: handle.db, env })
  const table = app.printRoutes({ commonPrefix: false, includeHooks: false, includeMeta: false })
  await app.close()
  await handle.close()
  for (const line of parsePrintedRoutes(table)) routes.add(line)
  return [...routes].sort()
}

/** `printRoutes({ commonPrefix: false })` prints a tree: a top-level line
 *  carries a full path, a nested line only the segment it adds to its parent,
 *  each indented by four columns per level —
 *
 *      ├── /api/v1/appointments (GET, HEAD, POST)
 *      │   └── /:id (GET, HEAD, PATCH, DELETE)
 *      │       └── /job-card (POST)
 *
 *  The full path is rebuilt from a stack indexed by depth. */
export function parsePrintedRoutes(table: string): string[] {
  const out: string[] = []
  const stack: string[] = []
  for (const raw of table.split('\n')) {
    const branch = raw.search(/[├└]── /)
    if (branch < 0) continue
    const depth = Math.floor(branch / 4)
    /* A radix-tree node need not start at a slash: `/movement` with a child
     * `s` is how `/movement` and `/movements` share a prefix. */
    const match = /^(\S+)(?:\s+\(([^)]+)\))?\s*$/.exec(raw.slice(branch + 4))
    if (!match) continue
    const url = (depth > 0 ? (stack[depth - 1] ?? '') : '') + (match[1] as string)
    stack[depth] = url
    stack.length = depth + 1
    if (!match[2]) continue
    for (const method of (match[2] as string).split(',').map((m) => m.trim())) {
      if (method === 'HEAD' || method === '') continue
      if (isFrameworkRoute(method, url)) continue
      out.push(`${method} ${url}`)
    }
  }
  return out
}

/** Routes a plugin adds rather than the application: `@fastify/cors`
 *  registers `OPTIONS *` for preflight. Excluded from both sides of the ratio,
 *  like the HEAD twins. */
function isFrameworkRoute(method: string, url: string): boolean {
  return method === 'OPTIONS' && url === '*'
}

interface Report {
  covered: number
  total: number
  percent: number
  uncovered: string[]
  /** Matched, but only ever answered 401 — the auth hook refused before the
   *  handler ran. Counted as covered by the definition; listed for honesty. */
  onlyUnauthenticated: string[]
}

function readHits(): { hits: Map<string, Set<number>>; seenRegistered: Set<string> } {
  const hits = new Map<string, Set<number>>()
  const seenRegistered = new Set<string>()
  if (!existsSync(outDir)) return { hits, seenRegistered }
  for (const file of readdirSync(outDir)) {
    if (!file.startsWith('hits-')) continue
    const data = JSON.parse(readFileSync(join(outDir, file), 'utf8')) as {
      registered: string[]
      hits: Record<string, number[]>
    }
    for (const key of data.registered) {
      const [method = '', url = ''] = key.split(' ')
      if (!isFrameworkRoute(method, url)) seenRegistered.add(key)
    }
    for (const [key, statuses] of Object.entries(data.hits)) {
      const set = hits.get(key) ?? new Set<number>()
      for (const status of statuses) set.add(status)
      hits.set(key, set)
    }
  }
  return { hits, seenRegistered }
}

async function main() {
  if (!reportOnly) {
    rmSync(outDir, { recursive: true, force: true })
    mkdirSync(outDir, { recursive: true })
    const run = spawnSync('npx', ['vitest', 'run', ...vitestArgs], {
      cwd: serverDir,
      stdio: ['ignore', 'ignore', 'inherit'],
      /* On Windows `npx` is `npx.cmd`, and `spawnSync` without a shell fails
       * with ENOENT and a `null` status — which reads exactly like a suite that
       * ran and matched nothing (0 of 1419 routes covered). The shell resolves
       * the `.cmd` shim; the argument array is still passed through unchanged. */
      shell: process.platform === 'win32',
      env: { ...process.env, ENDPOINT_COVERAGE: '1', ENDPOINT_COVERAGE_DIR: outDir, LOG_LEVEL: process.env.LOG_LEVEL ?? 'silent' },
    })
    if (run.status !== 0) {
      console.error(`vitest exited ${run.status}; the report below covers the tests that ran.`)
    }
  }

  const total = await registeredRoutes()
  const { hits, seenRegistered } = readHits()
  const totalSet = new Set(total)
  const covered = total.filter((key) => hits.has(key))
  const report: Report = {
    covered: covered.length,
    total: total.length,
    percent: total.length === 0 ? 0 : Math.round((covered.length / total.length) * 10000) / 100,
    uncovered: total.filter((key) => !hits.has(key)),
    onlyUnauthenticated: covered.filter((key) => {
      const statuses = hits.get(key) as Set<number>
      return [...statuses].every((status) => status === 401)
    }),
  }
  mkdirSync(outDir, { recursive: true })
  writeFileSync(join(outDir, 'report.json'), JSON.stringify(report, null, 2))

  /* The two ways of counting the denominator must agree; if a suite built an
   * app with a route the standalone build did not, the parser missed it. */
  const drift = [...seenRegistered].filter((key) => !totalSet.has(key))

  if (asJson) {
    console.log(JSON.stringify(report, null, 2))
  } else {
    console.log(`endpoint path coverage: ${report.covered}/${report.total} = ${report.percent}%`)
    if (report.onlyUnauthenticated.length > 0) {
      console.log(`\nmatched only with 401 (${report.onlyUnauthenticated.length}):`)
      for (const key of report.onlyUnauthenticated) console.log(`  ${key}`)
    }
    console.log(`\nuncovered (${report.uncovered.length}):`)
    for (const key of report.uncovered) console.log(`  ${key}`)
  }
  if (drift.length > 0) {
    console.error(`\nwarning: routes registered during tests but not in the standalone build:`)
    for (const key of drift) console.error(`  ${key}`)
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
