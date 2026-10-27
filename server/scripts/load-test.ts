/** Load test of the ten most-used endpoints (RC3, Batch 12 S14-T4).
 *
 *  Run it against an API that is already up — the live-lane server is the
 *  intended target, because it rebuilds a throwaway database from the
 *  committed migrations and seed:
 *
 *      LOGIN_RATE_LIMIT_PER_MINUTE=100000 LOGIN_IP_MAX_ATTEMPTS=100000 \
 *        npx tsx scripts/e2e-live-server.ts &
 *      npx tsx scripts/load-test.ts --base http://127.0.0.1:4100 --concurrency 20 --duration 30
 *
 *  For each endpoint it keeps `--concurrency` requests in flight for
 *  `--duration` seconds and records every latency, then writes
 *  `project-control/LOAD_TEST.json`: requests, throughput, status counts and
 *  p50/p90/p95/p99/max per endpoint, with a verdict against the thresholds in
 *  the file. No dependency — `fetch` and `performance.now()` are enough for a
 *  closed-loop test, and an extra tool is one more thing to keep patched.
 *
 *  What the numbers are and are not:
 *
 *  - They measure the API and PostgreSQL *on the machine that ran this*, with
 *    the load generator on that same machine. That is evidence the handlers do
 *    not fall over and a baseline to compare the next run against; it is not a
 *    production capacity figure. The file records the host so two runs can be
 *    compared honestly.
 *  - Each endpoint's row carries `hostBusyPercent`: the share of the machine's
 *    CPU that was not idle while that endpoint was measured. A latency taken
 *    while the host was busy describes the host as much as the code, and a run
 *    that does not say so will be quoted as a capacity figure it never was.
 *  - The row also carries the tree the run measured (`release.commit` and the
 *    uncommitted paths), because a run on top of uncommitted work is the code
 *    in the editor, not the code in the release. `--system-under-test` says in
 *    words what answered the requests, which matters when the API under test
 *    is a *different* checkout from the one running this tool.
 *  - The login limiters are meant to refuse a flood, so measuring login
 *    through them measures the limiters. Raise the per-minute and per-IP
 *    budgets on the server for the run (as above), and the sign-ins rotate
 *    over every demo account, as a workshop's staff would, so the per-account
 *    throttle (at most `LOGIN_MAX_ATTEMPTS` in flight per account) sees a
 *    realistic spread rather than twenty copies of one person. Any 429 that
 *    still appears is counted as an error, never dropped.
 *  - The thresholds (p95 and error rate) are a proposal until the owner sets
 *    the SLOs; the file says so. `--budgets <file.json>` grades a run against
 *    a set of per-endpoint budgets instead of the single proposed threshold,
 *    so a ratified SLO with endpoint classes can be applied without editing
 *    this file:
 *
 *        { "source": "…", "default": { "p95Ms": 500, "errorRate": 0.01 },
 *          "endpoints": { "login": { "p95Ms": 800 } } }
 *
 *  Signs in with the shared demo password, which the live-lane server sets on
 *  every demo account. Refuses a base URL that is not loopback unless
 *  `--allow-remote` is given: pointing this at someone else's host is a
 *  denial-of-service attempt, not a test.
 */
import { execSync } from 'node:child_process'
import { cpus, totalmem } from 'node:os'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DEMO_PASSWORD } from '@salis/contract'
import { DEMO_USERS } from './seed'

interface Options {
  base: string
  concurrency: number
  durationSeconds: number
  out: string
  allowRemote: boolean
  p95BudgetMs: number
  errorBudget: number
  /** Free text naming the data the API was serving, recorded in the file. */
  dataset: string
  /** Per-endpoint budgets, loaded from a ratified-SLO file with `--budgets`. */
  budgets: Budgets
  /** What answered the requests, in the operator's words. */
  systemUnderTest: string
}

/** The budgets a run is judged against: one default, and an optional
 *  per-endpoint override.
 *
 *  A single threshold for every endpoint is what the first draft of this tool
 *  used, and it cannot express an SLO set that grades endpoint classes
 *  differently — a sign-in (a password hash) and a page of customers are not
 *  the same kind of request, and a load test that grades them by one number
 *  either fails the sign-in for the wrong reason or lets a slow list through.
 *  The owner ratifies the classes; this file is how the ratified numbers reach
 *  the tool without editing code. */
export interface Budgets {
  default: { p95Ms: number; errorRate: number }
  endpoints: Record<string, { p95Ms?: number; errorRate?: number }>
  /** Where the budgets came from, recorded in the output file. */
  source: string
}

interface Target {
  id: string
  method: 'GET' | 'POST'
  path: string
  /** Why this endpoint is in the ten. */
  why: string
  body?: () => unknown
  auth: boolean
}

const OWNER = 'owner@salisauto.sa'
let nextAccount = 0
/** Round-robin over the demo accounts (see the header). */
const rotatingSignIn = () => ({
  email: DEMO_USERS[nextAccount++ % DEMO_USERS.length]!.email,
  password: DEMO_PASSWORD,
})

/** The ten: the sign-in every session starts with, the identity read every
 *  screen makes, and the lists and summaries the workshop's day runs on. */
export const TARGETS: Target[] = [
  { id: 'login', method: 'POST', path: '/api/v1/auth/login', why: 'every session starts here; argon2 verification is the costliest hash on the server', auth: false, body: rotatingSignIn },
  { id: 'me', method: 'GET', path: '/api/v1/auth/me', why: 'read on every app load', auth: true },
  { id: 'customers', method: 'GET', path: '/api/v1/customers?limit=50', why: 'front desk and advisor home list', auth: true },
  { id: 'vehicles', method: 'GET', path: '/api/v1/vehicles?limit=50', why: 'check-in and vehicle lookup', auth: true },
  { id: 'jobs', method: 'GET', path: '/api/v1/jobs?limit=50', why: 'the workshop board', auth: true },
  { id: 'estimates', method: 'GET', path: '/api/v1/estimates?limit=50', why: 'advisor approval queue', auth: true },
  { id: 'invoices', method: 'GET', path: '/api/v1/invoices?limit=50', why: 'cashier and accountant list', auth: true },
  { id: 'invoices-summary', method: 'GET', path: '/api/v1/invoices/summary', why: 'dashboard receivables tile (aggregate query)', auth: true },
  { id: 'appointments', method: 'GET', path: '/api/v1/appointments?limit=50', why: 'booking board', auth: true },
  { id: 'inventory', method: 'GET', path: '/api/v1/inventory?limit=50', why: 'parts desk stock list', auth: true },
]

function parseArgs(argv: string[]): Options {
  const value = (name: string, fallback: string) => {
    const index = argv.indexOf(`--${name}`)
    return index >= 0 && argv[index + 1] ? argv[index + 1]! : fallback
  }
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
  const p95BudgetMs = Number(value('p95-budget-ms', '500'))
  const errorBudget = Number(value('error-budget', '0.01'))
  return {
    base: value('base', 'http://127.0.0.1:4100').replace(/\/+$/, ''),
    concurrency: Math.max(1, Number(value('concurrency', '20'))),
    durationSeconds: Math.max(1, Number(value('duration', '30'))),
    out: resolve(value('out', resolve(root, 'project-control', 'LOAD_TEST.json'))),
    allowRemote: argv.includes('--allow-remote'),
    p95BudgetMs,
    errorBudget,
    dataset: value('dataset', 'the live-lane seed (a few rows per table)'),
    budgets: loadBudgets(value('budgets', ''), p95BudgetMs, errorBudget),
    systemUnderTest: value(
      'system-under-test',
      'the API answering on this base URL, from the tree that ran this tool (see release)',
    ),
  }
}

/** Reads a budget file (the owner's ratified SLO set, or a proposal under
 *  review) and falls back to the single proposed threshold when there is
 *  none. A malformed file is an error, not a silent fallback: a run graded
 *  against budgets the caller did not intend is worse than no run. */
export function loadBudgets(path: string, p95BudgetMs: number, errorBudget: number): Budgets {
  const fallback: Budgets = {
    default: { p95Ms: p95BudgetMs, errorRate: errorBudget },
    endpoints: {},
    source: 'command line (--p95-budget-ms / --error-budget); PROPOSED, not ratified',
  }
  if (!path) return fallback
  let parsed: unknown
  try {
    parsed = JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    throw new Error(`Could not read the budgets file ${path}: ${(error as Error).message}`)
  }
  const file = parsed as Partial<Budgets>
  if (typeof file !== 'object' || file === null || !file.default) {
    throw new Error(`The budgets file ${path} has no "default" section.`)
  }
  const endpoints: Record<string, { p95Ms?: number; errorRate?: number }> = {}
  for (const [id, budget] of Object.entries(file.endpoints ?? {})) {
    endpoints[id] = {
      ...(budget?.p95Ms === undefined ? {} : { p95Ms: Number(budget.p95Ms) }),
      ...(budget?.errorRate === undefined ? {} : { errorRate: Number(budget.errorRate) }),
    }
  }
  return {
    default: { p95Ms: Number(file.default.p95Ms), errorRate: Number(file.default.errorRate) },
    endpoints,
    source: file.source ?? path,
  }
}

/** The budgets that apply to one endpoint: its own override if the SLO file
 *  names one, otherwise the default. */
export function budgetFor(budgets: Budgets, id: string): { p95Ms: number; errorRate: number } {
  const own = budgets.endpoints[id]
  return {
    p95Ms: own?.p95Ms ?? budgets.default.p95Ms,
    errorRate: own?.errorRate ?? budgets.default.errorRate,
  }
}

/** Nearest-rank percentile over an ascending array. */
export function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0
  const rank = Math.min(sorted.length, Math.max(1, Math.ceil((p / 100) * sorted.length)))
  return sorted[rank - 1]!
}

const round = (value: number) => Math.round(value * 10) / 10

/** How busy the whole machine was while an endpoint was measured.
 *
 *  The number is the share of the machine's CPU time that was not idle, taken
 *  over the same window as the requests it describes. It answers the question
 *  a latency figure alone cannot: was the API competing with something else?
 *  On a loaded workstation a p95 of 3 s says as much about the neighbour as
 *  about the code, and a run that does not say so is a run that will be quoted
 *  as a capacity figure it never was. */
export function cpuTimes(): { busy: number; total: number } {
  let busy = 0
  let total = 0
  for (const core of cpus()) {
    const times = core.times
    const idle = times.idle
    const all = times.user + times.nice + times.sys + times.idle + times.irq
    busy += all - idle
    total += all
  }
  return { busy, total }
}

export function busyFraction(before: { busy: number; total: number }, after: { busy: number; total: number }): number | null {
  const total = after.total - before.total
  if (total <= 0) return null
  return Math.round(((after.busy - before.busy) / total) * 1000) / 10
}

async function signIn(base: string): Promise<string> {
  const response = await fetch(`${base}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: OWNER, password: DEMO_PASSWORD }),
  })
  if (!response.ok) throw new Error(`Sign-in for the load test failed with ${response.status}.`)
  return ((await response.json()) as { accessToken: string }).accessToken
}

async function runTarget(target: Target, options: Options, token: string) {
  const latencies: number[] = []
  const statuses: Record<string, number> = {}
  const deadline = performance.now() + options.durationSeconds * 1000
  const started = performance.now()
  const cpuBefore = cpuTimes()

  async function worker(): Promise<void> {
    while (performance.now() < deadline) {
      const begin = performance.now()
      let status = 'network_error'
      try {
        const response = await fetch(`${options.base}${target.path}`, {
          method: target.method,
          headers: {
            ...(target.auth ? { authorization: `Bearer ${token}` } : {}),
            ...(target.body ? { 'content-type': 'application/json' } : {}),
          },
          ...(target.body ? { body: JSON.stringify(target.body()) } : {}),
        })
        await response.arrayBuffer()
        status = String(response.status)
      } catch {
        /* Counted under network_error below; the loop carries on. */
      }
      latencies.push(performance.now() - begin)
      statuses[status] = (statuses[status] ?? 0) + 1
    }
  }

  await Promise.all(Array.from({ length: options.concurrency }, () => worker()))
  const elapsedSeconds = (performance.now() - started) / 1000
  const hostBusyPercent = busyFraction(cpuBefore, cpuTimes())
  latencies.sort((a, b) => a - b)
  const requests = latencies.length
  const errors = Object.entries(statuses)
    .filter(([status]) => !/^2\d\d$/.test(status))
    .reduce((sum, [, count]) => sum + count, 0)
  const errorRate = requests === 0 ? 1 : errors / requests
  const p95 = percentile(latencies, 95)
  const budget = budgetFor(options.budgets, target.id)
  return {
    id: target.id,
    method: target.method,
    path: target.path,
    why: target.why,
    requests,
    throughputPerSecond: round(requests / elapsedSeconds),
    statuses,
    errorRate: Math.round(errorRate * 10000) / 10000,
    latencyMs: {
      p50: round(percentile(latencies, 50)),
      p90: round(percentile(latencies, 90)),
      p95: round(p95),
      p99: round(percentile(latencies, 99)),
      max: round(latencies.at(-1) ?? 0),
    },
    budget: { p95Ms: budget.p95Ms, errorRate: budget.errorRate },
    /** The share of the machine's CPU that was busy while this endpoint was
     *  measured, as a percentage. High values mean the figure was taken while
     *  something else was using the host. */
    hostBusyPercent,
    verdict: requests > 0 && p95 <= budget.p95Ms && errorRate <= budget.errorRate ? 'PASS' : 'FAIL',
  }
}

function commitOf(): string | null {
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return null
  }
}

/** The state of the working tree the run measured.
 *
 *  A commit alone does not say what ran: a run on top of uncommitted work is
 *  the code in the editor, not the code in the release. The paths are recorded
 *  (capped, so a dirty tree cannot bloat the file) so the run can be matched
 *  to the tree it came from. */
export function releaseState(): { commit: string | null; dirty: boolean; dirtyPaths: string[]; diffStat: string | null } {
  let dirtyPaths: string[] = []
  let diffStat: string | null = null
  try {
    const porcelain = execSync('git status --porcelain', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .split('\n')
      .filter((line) => line.trim().length > 0)
    dirtyPaths = porcelain.slice(0, 60).map((line) => line.slice(3).trim())
    try {
      diffStat = execSync('git diff --shortstat HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
    } catch {
      diffStat = null
    }
  } catch {
    dirtyPaths = []
  }
  return { commit: commitOf(), dirty: dirtyPaths.length > 0, dirtyPaths, diffStat }
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2))
  const host = new URL(options.base).hostname
  if (!options.allowRemote && !['127.0.0.1', 'localhost', '::1', '[::1]'].includes(host)) {
    throw new Error(`Refusing to load-test ${host}: not loopback. Pass --allow-remote for a host you operate.`)
  }
  const health = await fetch(`${options.base}/health`).catch(() => null)
  if (!health?.ok) throw new Error(`No API answering ${options.base}/health.`)

  const token = await signIn(options.base)
  const results = []
  for (const target of TARGETS) {
    process.stdout.write(`${target.id} … `)
    const result = await runTarget(target, options, token)
    results.push(result)
    process.stdout.write(
      `${result.requests} req, ${result.throughputPerSecond}/s, p95 ${result.latencyMs.p95} ms, errors ${(result.errorRate * 100).toFixed(2)}%, host ${result.hostBusyPercent ?? '?'}% busy → ${result.verdict}\n`,
    )
  }

  const release = releaseState()
  const record = {
    generatedAt: new Date().toISOString(),
    generator: 'server/scripts/load-test.ts',
    regenerate: 'npx tsx scripts/load-test.ts (in server/, against a running live-lane API)',
    commit: release.commit,
    release,
    systemUnderTest: options.systemUnderTest,
    environment: {
      note: 'API, PostgreSQL and the load generator on one host. Indicative baseline for regressions, not production capacity.',
      node: process.version,
      cpus: cpus().length,
      cpuModel: cpus()[0]?.model ?? null,
      memoryGb: Math.round(totalmem() / 1024 ** 3),
      target: options.base,
      dataset: options.dataset,
    },
    parameters: { concurrency: options.concurrency, durationSecondsPerEndpoint: options.durationSeconds, model: 'closed loop' },
    thresholds: {
      p95Ms: options.p95BudgetMs,
      errorRate: options.errorBudget,
      source: options.budgets.source,
      status: 'PROPOSED [D] — owner to set the SLOs; ON_CALL.md carries them once set',
    },
    verdict: results.every((result) => result.verdict === 'PASS') ? 'PASS' : 'FAIL',
    endpoints: results,
  }
  writeFileSync(options.out, `${JSON.stringify(record, null, 2)}\n`)
  process.stdout.write(`Load test ${record.verdict}; wrote ${options.out}\n`)
  if (record.verdict !== 'PASS') process.exitCode = 1
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error: unknown) => {
    process.stderr.write(`${(error as Error).message}\n`)
    process.exit(1)
  })
}
