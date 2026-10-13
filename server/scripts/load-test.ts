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
 *  - The login limiters are meant to refuse a flood, so measuring login
 *    through them measures the limiters. Raise the per-minute and per-IP
 *    budgets on the server for the run (as above), and the sign-ins rotate
 *    over every demo account, as a workshop's staff would, so the per-account
 *    throttle (at most `LOGIN_MAX_ATTEMPTS` in flight per account) sees a
 *    realistic spread rather than twenty copies of one person. Any 429 that
 *    still appears is counted as an error, never dropped.
 *  - The thresholds (p95 and error rate) are a proposal until the owner sets
 *    the SLOs; the file says so.
 *
 *  Signs in with the shared demo password, which the live-lane server sets on
 *  every demo account. Refuses a base URL that is not loopback unless
 *  `--allow-remote` is given: pointing this at someone else's host is a
 *  denial-of-service attempt, not a test.
 */
import { execSync } from 'node:child_process'
import { cpus, totalmem } from 'node:os'
import { writeFileSync } from 'node:fs'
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
  return {
    base: value('base', 'http://127.0.0.1:4100').replace(/\/+$/, ''),
    concurrency: Math.max(1, Number(value('concurrency', '20'))),
    durationSeconds: Math.max(1, Number(value('duration', '30'))),
    out: resolve(value('out', resolve(root, 'project-control', 'LOAD_TEST.json'))),
    allowRemote: argv.includes('--allow-remote'),
    p95BudgetMs: Number(value('p95-budget-ms', '500')),
    errorBudget: Number(value('error-budget', '0.01')),
    dataset: value('dataset', 'the live-lane seed (a few rows per table)'),
  }
}

/** Nearest-rank percentile over an ascending array. */
export function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0
  const rank = Math.min(sorted.length, Math.max(1, Math.ceil((p / 100) * sorted.length)))
  return sorted[rank - 1]!
}

const round = (value: number) => Math.round(value * 10) / 10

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
  latencies.sort((a, b) => a - b)
  const requests = latencies.length
  const errors = Object.entries(statuses)
    .filter(([status]) => !/^2\d\d$/.test(status))
    .reduce((sum, [, count]) => sum + count, 0)
  const errorRate = requests === 0 ? 1 : errors / requests
  const p95 = percentile(latencies, 95)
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
    verdict: requests > 0 && p95 <= options.p95BudgetMs && errorRate <= options.errorBudget ? 'PASS' : 'FAIL',
  }
}

function commitOf(): string | null {
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return null
  }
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
      `${result.requests} req, ${result.throughputPerSecond}/s, p95 ${result.latencyMs.p95} ms, errors ${(result.errorRate * 100).toFixed(2)}% → ${result.verdict}\n`,
    )
  }

  const record = {
    generatedAt: new Date().toISOString(),
    generator: 'server/scripts/load-test.ts',
    regenerate: 'npx tsx scripts/load-test.ts (in server/, against a running live-lane API)',
    commit: commitOf(),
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
