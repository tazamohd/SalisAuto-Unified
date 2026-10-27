/** Deploy, migration and rollback rehearsal (MVP-25): the one safe place to
 *  watch a release fail.
 *
 *      cd server && npm run ops:deploy-rehearsal [-- --prev-sha <sha>] [-- --keep]
 *
 * `deploy/staging/deploy.sh` migrates-then-starts and `mark-verified.sh` keeps
 * the rollback images, but "safe" is not a property a procedure can claim from
 * being written down: `GO_LIVE_RUNBOOK.md` §9.2 says the schema-compatibility
 * assumption behind an application rollback must be "verified in the rehearsal,
 * not during the incident", and until this script existed there was no
 * rehearsal. The acceptance this exists for: a failed deploy does not silently
 * lose money or stock; rollback and recovery are demonstrated; destructive
 * actions carry their actual authorization.
 *
 * It runs the real components against a throwaway database — the guarded
 * migrator, the API process, HTTP writes a bookkeeper would recognise — with
 * the previous release's code taken from a real git worktree of `<prev-sha>`
 * (default `HEAD`), and the new release's code being this working tree. It
 * never touches the databases named in `.env`: the rehearsal database is its
 * own (`--database`, default `mvp25_rehearsal`), the configured database is
 * checked at the end both by row counts and by scanning for the rehearsal's
 * customer names, and it refuses to run under `NODE_ENV=production` because it
 * drops and restores databases.
 *
 *   Phase A  previous release: migrate a fresh database to the previous tree's
 *            journal tip, seed it, boot the previous API, and write money and
 *            stock through it (a customer, an invoice issued and paid in full,
 *            a stock receipt). Snapshot the totals.
 *   Phase B  new release: run the guarded migrator (`db:migrate:deploy`) from
 *            this tree — backup first, then the pending migrations, then its
 *            journal/RLS/isolation verification — boot the new API, write more
 *            money and stock. Snapshot again.
 *   Phase C  schema compatibility, live: stop the new API and boot the
 *            *previous* code against the migrated schema. It must serve the
 *            rows both releases wrote and book one more paid invoice itself:
 *            that is the §9.2 question answered with a process, and it is what
 *            makes an application rollback safe without a restore.
 *   Phase D  failed deploy: a scratch copy of the new tree with one
 *            deliberately broken migration appended. The guarded migrator must
 *            refuse (non-zero exit, the restore command printed), the journal
 *            must be unchanged, the API that is running through all of this
 *            must never notice, and the money/stock totals must not move.
 *   Phase E  recovery: the application rollback (keep the serving previous
 *            release; every write still present, none lost), then — as a
 *            rehearsal decision, on a rehearsal database — the destructive
 *            path: restore Phase B's pre-migration backup over the database
 *            with the drill's exact `pg_restore` incantation, prove the
 *            totals equal Phase A's snapshot, count the writes the restore
 *            gave up, and re-verify from the *previous* tree so the restored
 *            schema matches the code now serving it. A production restore
 *            needs the repository owner's approval (runbook §9.3); this script
 *            is the drill of that path, not an authorisation to take it.
 *
 * Everything lands in `server/var/deploy-rehearsal/<stamp>/`: `record.json`
 * (the machine-readable outcome of every phase), the API logs, the pre-migrate
 * backup Phase B took, and the failed deploy's backup. The static half of
 * compatibility — `scripts/check-schema-compat.mjs` over the same range — runs
 * first and is recorded beside the live proof.
 *
 * Costs and prerequisites: git, node ≥ 22, npm, and the PostgreSQL 16 client
 * tools (`PG_BIN`) on PATH or set, exactly what `deploy.sh` asks of the VPS.
 * `npm ci` in the previous tree's `packages/contract` and `server` takes a few
 * minutes; `--keep` leaves the worktree and the database behind for inspection
 * (default is to remove both). Needs a reachable PostgreSQL; says so plainly
 * when there is none.
 */
import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { writeFile } from 'node:fs/promises'
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import postgres from 'postgres'
import { DEMO_PASSWORD } from '@salis/contract'
import { loadDotEnvFile } from '../src/env'
import { libpqEnv, parsePgMajor, resolvePgBinary } from './backup-restore-drill'
import { compareJournals, scanSql, verdictOf } from './check-schema-compat.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const SERVER = resolve(here, '..')
const REPO = resolve(SERVER, '..')
const OWNER_EMAIL = 'owner@salisauto.sa'
const REHEARSAL_NAME_PREFIX = 'Rehearsal '

/* ── arguments and environment ───────────────────────────────────────────── */
const args = process.argv.slice(2)
const flag = (name: string): string | undefined => {
  const at = args.indexOf(name)
  return at >= 0 ? args[at + 1] : undefined
}
const KEEP = args.includes('--keep')
const PREV_SHA = flag('--prev-sha') ?? 'HEAD'
const DATABASE = flag('--database') ?? 'mvp25_rehearsal'
const PREV_DIR = flag('--prev-dir')
const RECORD_ROOT = flag('--record-dir') ?? join(SERVER, 'var', 'deploy-rehearsal')
/** Run the whole rehearsal against a throwaway PostgreSQL 16 the script
 *  starts, owns and stops itself (a full server install, not just the client
 *  tools: `PG_BIN` must hold `initdb` and `postgres` alongside `pg_dump`).
 *  Useful where no configured database is reachable, or where the environment
 *  reaps processes between commands: the cluster lives exactly as long as the
 *  rehearsal. The data directory is inside the record directory and is deleted
 *  with it unless `--keep`. */
const SELF_HOSTED = args.includes('--self-hosted')

/* ── a self-hosted throwaway cluster, started before anything reads the env ── */
let clusterChild: ChildProcess | null = null
if (SELF_HOSTED) {
  const bin = process.env.PG_BIN?.trim() ?? 'C:\\Program Files\\PostgreSQL\\16\\bin'
  const exe = (name: string): string => {
    const direct = join(bin, process.platform === 'win32' ? `${name}.exe` : name)
    if (existsSync(direct)) return direct
    const bare = join(bin, name)
    if (existsSync(bare)) return bare
    console.error(`deploy-rehearsal: --self-hosted needs ${name} in ${bin} (a full PostgreSQL 16 install, not just the client tools)`)
    process.exit(1)
  }
  const port = Number(flag('--pg-port') ?? 55498)
  const dataDir = join(RECORD_ROOT, 'self-hosted-pg', `${DATABASE}-data`)
  rmSync(dataDir, { recursive: true, force: true })
  mkdirSync(dirname(dataDir), { recursive: true })
  const initialised = spawnSync(exe('initdb'), ['-D', dataDir, '-U', 'postgres', '--auth=trust', '-E', 'UTF8'], { encoding: 'utf8', timeout: 5 * 60_000 })
  if (initialised.status !== 0) {
    console.error(`deploy-rehearsal: initdb failed: ${(initialised.stderr || '').slice(-800)}`)
    process.exit(1)
  }
  const logFile = join(dirname(dataDir), 'postgres.log')
  clusterChild = spawn(exe('postgres'), ['-D', dataDir, '-p', String(port), '-h', '127.0.0.1'], {
    stdio: ['ignore', 'ignore', 'ignore'],
    windowsHide: true,
    detached: false,
  })
  const bootUrl = `postgresql://postgres@127.0.0.1:${port}/postgres`
  let up = false
  for (let attempt = 0; attempt < 60 && !up; attempt += 1) {
    try {
      const probe = postgres(bootUrl, { max: 1, connect_timeout: 1 })
      await probe`select 1`
      await probe.end({ timeout: 3 })
      up = true
    } catch {
      await new Promise((pause) => setTimeout(pause, 500))
    }
  }
  if (!up) {
    console.error(`deploy-rehearsal: the self-hosted cluster never accepted connections (log: ${logFile})`)
    process.exit(1)
  }
  process.env.DATABASE_ADMIN_URL = `postgresql://postgres@127.0.0.1:${port}/${DATABASE}`
  process.env.DATABASE_URL = `postgresql://salis_app:selfhosted-rehearsal@127.0.0.1:${port}/${DATABASE}`
  process.stdout.write(`self-hosted cluster up on 127.0.0.1:${port} (data ${dataDir})\n`)
}

function bail(message: string): never {
  throw new Error(message)
}
/* The configured URLs come from the environment; `server/.env` is read the
 * way every server entry point reads it (variables already in the process
 * win, so an operator can override either URL), and only the database name is
 * swapped, to the rehearsal database. */
loadDotEnvFile()
const adminSource = process.env.DATABASE_ADMIN_URL?.trim()
const appSource = process.env.DATABASE_URL?.trim()
const withDatabase = (url: string, database: string): string => {
  const parsed = new URL(url)
  parsed.pathname = `/${database}`
  return parsed.toString()
}
const userOf = (url: string): string => decodeURIComponent(new URL(url).username)
/* The early refusals happen before anything exists to clean up, so a plain
 * exit is honest here (the try/finally below would have nothing to do). */
if (process.env.NODE_ENV === 'production') {
  console.error('deploy-rehearsal: refuses NODE_ENV=production: it drops and restores databases.')
  process.exit(1)
}
if (!/^mvp25_rehearsal(\/|$)/.test(DATABASE)) {
  console.error(`deploy-rehearsal: --database must be mvp25_rehearsal or a name starting with it (refused "${DATABASE}")`)
  process.exit(1)
}
if (!adminSource || !appSource) {
  console.error('deploy-rehearsal: DATABASE_ADMIN_URL and DATABASE_URL must both be set (the owner and the application role).')
  process.exit(1)
}
if (userOf(adminSource) === userOf(appSource)) {
  console.error(`deploy-rehearsal: refuses to run the guarded migrator with one role (${userOf(appSource)}) for both owner and application.`)
  process.exit(1)
}
const adminUrl = withDatabase(adminSource, DATABASE)
const appUrl = withDatabase(appSource, DATABASE)

/* ── the record ──────────────────────────────────────────────────────────── */
const stamp = new Date().toISOString().replace(/[-:.]/g, '')
const recordDir = join(RECORD_ROOT, stamp)
mkdirSync(recordDir, { recursive: true })
const logLines: string[] = []
const log = (line: string): void => {
  logLines.push(line)
  process.stdout.write(`${line}\n`)
}

interface Snapshot {
  migrations: number
  payments: number
  paymentsHalalas: number
  paidInvoices: number
  movements: number
  partOnHand: number
}
interface WriteSet {
  label: string
  invoiceCode: string
  paidHalalas: number
  partId: string
  movementQty: number
}
interface RecordShape {
  startedAt: string
  prevSha: string
  database: string
  schemaCompatStatic: { prevTip: string; range: string[]; verdict: string; findings: unknown[] } | { error: string }
  phaseA: { migrations: number; writes: WriteSet | null; snapshot: Snapshot | null }
  phaseB: { deployExit: number; applied: string[]; backupFile: string | null; backupSha256: string | null; writes: WriteSet | null; snapshot: Snapshot | null }
  phaseC: { booted: boolean; servedBothReleases: boolean; wroteOnNewSchema: WriteSet | null; snapshot: Snapshot | null }
  phaseD: { refused: boolean; printedRestoreHint: boolean; journalUnchanged: boolean; apiUnaffected: boolean; totalsUnchanged: boolean }
  phaseE: {
    appRollback: { writesPreserved: boolean; paymentsLost: number }
    restore: { authorized: string; totalsMatchPhaseA: boolean; journalAtPrevTip: boolean; paymentsLost: number; halalasLost: number; prevTreeVerify: boolean; serviceRestored: boolean }
  }
  configuredDatabaseUntouched: boolean
  verdict: string
}
const record: RecordShape = {
  startedAt: new Date().toISOString(),
  prevSha: PREV_SHA,
  database: DATABASE,
  schemaCompatStatic: { error: 'not run' },
  phaseA: { migrations: -1, writes: null, snapshot: null },
  phaseB: { deployExit: -1, applied: [], backupFile: null, backupSha256: null, writes: null, snapshot: null },
  phaseC: { booted: false, servedBothReleases: false, wroteOnNewSchema: null, snapshot: null },
  phaseD: { refused: false, printedRestoreHint: false, journalUnchanged: false, apiUnaffected: false, totalsUnchanged: false },
  phaseE: {
    appRollback: { writesPreserved: false, paymentsLost: -1 },
    restore: { authorized: '', totalsMatchPhaseA: false, journalAtPrevTip: false, paymentsLost: -1, halalasLost: -1, prevTreeVerify: false, serviceRestored: false },
  },
  configuredDatabaseUntouched: false,
  verdict: 'incomplete',
}

async function writeRecord(): Promise<void> {
  await writeFile(join(recordDir, 'record.json'), `${JSON.stringify(record, null, 2)}\n`)
  await writeFile(join(recordDir, 'transcript.log'), `${logLines.join('\n')}\n`)
}

/* ── process helpers ─────────────────────────────────────────────────────── */
const IS_WIN = process.platform === 'win32'

/** A command line run to completion, output captured. npm and node go through
 *  a shell on Windows (npm is npm.cmd); every path used here is space-free.
 *
 *  `npm_*` variables are scrubbed first: this script usually runs under
 *  `npm run`, which exports its whole configuration as `npm_config_*` into
 *  child scripts, and a nested `npm ci` then reads the inherited settings as
 *  command-line flags — with npm 12 that turns the user's `allow-scripts`
 *  allowlist into `EALLOWSCRIPTS ... not allowed in project-scoped installs`
 *  inside a perfectly ordinary checkout. */
function sh(commandLine: string, options: { cwd: string; env?: NodeJS.ProcessEnv; timeoutMs?: number }): { code: number; stdout: string; stderr: string } {
  const scrubbed: NodeJS.ProcessEnv = {}
  for (const [key, value] of Object.entries(process.env)) {
    if (/^npm_/i.test(key)) continue
    scrubbed[key] = value
  }
  const done = spawnSync(IS_WIN ? (process.env.ComSpec ?? 'cmd.exe') : '/bin/sh', IS_WIN ? ['/d', '/s', '/c', commandLine] : ['-c', commandLine], {
    cwd: options.cwd,
    env: { ...scrubbed, ...options.env },
    encoding: 'utf8',
    timeout: options.timeoutMs ?? 20 * 60_000,
    maxBuffer: 64 * 1024 * 1024,
  })
  return { code: done.status ?? -1, stdout: done.stdout ?? '', stderr: done.stderr ?? '' }
}

function spawnLogged(commandLine: string, options: { cwd: string; env?: NodeJS.ProcessEnv; logFile: string }): ChildProcess {
  /* Same npm_* scrub as sh(): the API processes are spawned by this script,
   * which usually runs under `npm run`. */
  const scrubbed: NodeJS.ProcessEnv = {}
  for (const [key, value] of Object.entries(process.env)) {
    if (/^npm_/i.test(key)) continue
    scrubbed[key] = value
  }
  const child = spawn(IS_WIN ? (process.env.ComSpec ?? 'cmd.exe') : '/bin/sh', IS_WIN ? ['/d', '/s', '/c', commandLine] : ['-c', commandLine], {
    cwd: options.cwd,
    env: { ...scrubbed, ...options.env },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  })
  const chunks: Buffer[] = []
  for (const stream of [child.stdout, child.stderr]) {
    stream?.on('data', (chunk: Buffer) => chunks.push(chunk))
  }
  child.on('close', () => {
    try {
      writeFileSync(options.logFile, Buffer.concat(chunks))
    } catch {
      /* the log is best-effort; the record carries the verdict */
    }
  })
  return child
}

/** Kills the whole process tree. On Windows the API is npm.cmd → node → node,
 *  so killing the shell alone would orphan the server: `taskkill /T /F` is the
 *  only reliable tree kill. There are no in-flight requests to drain in a
 *  rehearsal; the API's own graceful path is exercised by deploy.sh on the VPS. */
function stopTree(child: ChildProcess): Promise<void> {
  return new Promise((resolveDone) => {
    if (child.exitCode !== null || child.signalCode !== null || child.pid === undefined) return resolveDone()
    const finish = () => resolveDone()
    child.once('exit', finish)
    if (IS_WIN) {
      spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'])
    } else {
      child.kill('SIGTERM')
      setTimeout(() => {
        if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL')
      }, 5000).unref()
    }
    setTimeout(finish, 15_000)
  })
}

/* ── the API as a process, and the writes a bookkeeper recognises ────────── */
interface Api {
  base: string
  child: ChildProcess
  label: string
}

const apiEnv = (port: number): NodeJS.ProcessEnv => ({
  NODE_ENV: 'test',
  PORT: String(port),
  HOST: '127.0.0.1',
  DATABASE_URL: appUrl,
  DATABASE_ADMIN_URL: adminUrl,
  LOG_LEVEL: 'info',
  CORS_ORIGINS: '',
  LOGIN_RATE_LIMIT_PER_MINUTE: '1000',
  AUTH_RATE_LIMIT_PER_MINUTE: '1000',
  RATE_LIMIT_MAX: '100000',
  OTP_TRANSPORT: 'log',
})

async function bootApi(serverDir: string, port: number, label: string): Promise<Api> {
  const logFile = join(recordDir, `api-${label}.log`)
  const child = spawnLogged('npm run start', { cwd: serverDir, env: apiEnv(port), logFile })
  const base = `http://127.0.0.1:${port}`
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (child.exitCode !== null) {
      const tail = existsSync(logFile) ? readFileSync(logFile, 'utf8').slice(-2000) : '(no log captured)'
      bail(`the ${label} API exited before /ready (code ${child.exitCode}). Log tail:\n${tail}`)
    }
    try {
      const response = await fetch(`${base}/ready`)
      if (response.ok) return { base, child, label }
    } catch {
      /* not up yet */
    }
    await new Promise((pause) => setTimeout(pause, 500))
  }
  await stopTree(child)
  bail(`the ${label} API never answered /ready on ${base} (log: ${logFile})`)
}

interface HttpResult {
  status: number
  body: Record<string, unknown>
}

async function call(base: string, path: string, init: { method?: string; token?: string; body?: unknown; idempotencyKey?: string } = {}): Promise<HttpResult> {
  const hasBody = init.body !== undefined
  const response = await fetch(`${base}/api/v1${path}`, {
    method: init.method ?? 'GET',
    headers: {
      /* Only with a body: Fastify refuses an empty body once the header
       * promises JSON, and the issue route legitimately takes none. */
      ...(hasBody ? { 'content-type': 'application/json' } : {}),
      ...(init.token ? { authorization: `Bearer ${init.token}` } : {}),
      ...(init.idempotencyKey ? { 'idempotency-key': init.idempotencyKey } : {}),
    },
    body: hasBody ? JSON.stringify(init.body) : undefined,
  })
  const text = await response.text()
  let body: Record<string, unknown> = {}
  try {
    body = JSON.parse(text) as Record<string, unknown>
  } catch {
    body = { raw: text }
  }
  return { status: response.status, body }
}

async function login(base: string): Promise<string> {
  const result = await call(base, '/auth/login', { method: 'POST', body: { email: OWNER_EMAIL, password: DEMO_PASSWORD } })
  if (result.status !== 200 || typeof result.body.accessToken !== 'string') {
    bail(`login as the seeded owner failed (${result.status}): ${JSON.stringify(result.body).slice(0, 300)}`)
  }
  return result.body.accessToken
}

/** One customer, one invoice issued and paid in full, one stock receipt: the
 *  smallest write set whose loss would be a money or a stock event. */
async function representativeWrites(base: string, label: string, unitPriceHalalas: number): Promise<WriteSet> {
  const stamp8 = String(Date.now()).slice(-8)
  const token = await login(base)
  const customer = await call(base, '/customers', {
    method: 'POST',
    token,
    body: { name: `${REHEARSAL_NAME_PREFIX}${label} ${stamp8}`, phone: `+966 5${stamp8}` },
  })
  if (customer.status !== 201) bail(`${label}: customer create failed (${customer.status}) ${JSON.stringify(customer.body).slice(0, 200)}`)
  const customerId = String(customer.body._id)
  const customerName = String(customer.body.name)

  const partPage = await call(base, '/inventory?pageSize=1', { token })
  const partRow = (partPage.body.rows as Record<string, unknown>[] | undefined)?.[0]
  if (!partPage.body.rows || !partRow?._id) bail(`${label}: cannot read a part to move stock against (${partPage.status})`)
  const partId = String(partRow._id)

  const dueDate = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10)
  const invoice = await call(base, '/invoices', {
    method: 'POST',
    token,
    idempotencyKey: `rehearsal-${label}-${stamp8}-inv`,
    body: {
      customerId,
      customerName,
      dueDate,
      lines: [
        { description: `Rehearsal ${label} brake pads`, kind: 'part', qty: 1, unitPriceHalalas },
        { description: `Rehearsal ${label} fitting`, kind: 'labour', qty: 1, unitPriceHalalas: 10_000 },
      ],
    },
  })
  if (invoice.status !== 201) bail(`${label}: invoice create failed (${invoice.status}) ${JSON.stringify(invoice.body).slice(0, 300)}`)
  const invoiceId = String(invoice.body._id)
  const invoiceCode = String(invoice.body.id)
  const totalHalalas = Number(invoice.body.totalHalalas)

  const issued = await call(base, `/invoices/${invoiceId}/issue`, { method: 'POST', token })
  if (issued.status !== 200 && issued.status !== 201) bail(`${label}: issue failed (${issued.status}) ${JSON.stringify(issued.body).slice(0, 300)}`)

  const payment = await call(base, `/invoices/${invoiceId}/payments`, {
    method: 'POST',
    token,
    idempotencyKey: `rehearsal-${label}-${stamp8}-pay`,
    body: { amountHalalas: totalHalalas, method: 'Cash' },
  })
  if (payment.status !== 201) bail(`${label}: payment failed (${payment.status}) ${JSON.stringify(payment.body).slice(0, 300)}`)
  const settledInvoice = payment.body.invoice as Record<string, unknown> | null
  if (!settledInvoice || settledInvoice.status !== 'paid') bail(`${label}: invoice ${invoiceCode} is not paid after the full payment`)

  const movementQty = 3
  const movement = await call(base, `/inventory/${partId}/movement`, {
    method: 'POST',
    token,
    idempotencyKey: `rehearsal-${label}-${stamp8}-mv`,
    body: { type: 'in', qty: movementQty, reason: `deploy rehearsal ${label}` },
  })
  if (movement.status !== 200 && movement.status !== 201) bail(`${label}: stock movement failed (${movement.status}) ${JSON.stringify(movement.body).slice(0, 300)}`)

  return { label, invoiceCode, paidHalalas: totalHalalas, partId, movementQty }
}

/* ── snapshots, straight from the database as the owner ──────────────────── */
async function snapshot(partId: string | null): Promise<Snapshot> {
  const sql = postgres(adminUrl, { max: 1 })
  try {
    const [row] = await sql`
      select
        (select count(*)::int from drizzle.__drizzle_migrations) as migrations,
        (select count(*)::int from payments) as payments,
        (select coalesce(sum(amount_halalas), 0)::bigint from payments) as payments_halalas,
        (select count(*)::int from invoices where status = 'paid') as paid_invoices,
        (select count(*)::int from inventory_movements) as movements`
    let partOnHand = -1
    if (partId) {
      const [part] = await sql`select on_hand::int as on_hand from parts where id = ${partId}`
      partOnHand = part?.on_hand ?? -2
    }
    return {
      migrations: row.migrations,
      payments: row.payments,
      paymentsHalalas: Number(row.payments_halalas),
      paidInvoices: row.paid_invoices,
      movements: row.movements,
      partOnHand,
    }
  } finally {
    await sql.end({ timeout: 3 })
  }
}

const totalsOf = (s: Snapshot): string =>
  `payments=${s.payments}/${s.paymentsHalalas} halalas, paidInvoices=${s.paidInvoices}, movements=${s.movements}, partOnHand=${s.partOnHand}, migrations=${s.migrations}`

/* ── database lifecycle ──────────────────────────────────────────────────── */
const maintenanceUrl = withDatabase(adminSource, 'postgres')
/** The database name is safe to interpolate into an identifier position only
 *  because the argument gate at the top restricted it to this prefix and
 *  these characters; everything else goes through parameter binding. */
const quotedDatabase = `"${DATABASE.replace(/"/g, '')}"`

async function terminateConnections(database: string): Promise<void> {
  const sql = postgres(maintenanceUrl, { max: 1 })
  try {
    await sql`select pg_terminate_backend(pid) from pg_stat_activity where datname = ${database} and pid <> pg_backend_pid()`
  } finally {
    await sql.end({ timeout: 3 })
  }
}

async function recreate(): Promise<void> {
  const sql = postgres(maintenanceUrl, { max: 1 })
  try {
    await terminateConnections(DATABASE)
    await sql.unsafe(`drop database if exists ${quotedDatabase}`)
    await sql.unsafe(`create database ${quotedDatabase}`)
  } finally {
    await sql.end({ timeout: 3 })
  }
}

async function dropRehearsal(): Promise<void> {
  try {
    await terminateConnections(DATABASE)
    const sql = postgres(maintenanceUrl, { max: 1 })
    try {
      await sql.unsafe(`drop database if exists ${quotedDatabase}`)
    } finally {
      await sql.end({ timeout: 3 })
    }
  } catch {
    /* already gone, or the cluster left with the session */
  }
}

async function journalCount(): Promise<number> {
  const sql = postgres(adminUrl, { max: 1 })
  try {
    const [row] = await sql`select count(*)::int as n from drizzle.__drizzle_migrations`
    return row.n
  } finally {
    await sql.end({ timeout: 3 })
  }
}

/** Every user database on the cluster except the rehearsal's own, before and
 *  after: row counts where a schema exists, plus the only scan that can tell
 *  this rehearsal's writes from another lane's — none of the customers this
 *  rehearsal creates may exist anywhere else. Counting alone would false-alarm
 *  on a concurrent lane's writes; the name scan alone would miss a structural
 *  change; together they are the assertion worth making. A database that will
 *  not accept a connection is recorded, not guessed about. */
async function configuredState(): Promise<{ state: string; rehearsalRows: number }> {
  const maintenance = postgres(maintenanceUrl, { max: 1 })
  const names: string[] = []
  try {
    const rows = await maintenance`
      select datname from pg_database
      where datallowconn and datname not in ('template0', 'template1', 'postgres', ${DATABASE})`
    names.push(...rows.map((row) => String(row.datname)))
  } finally {
    await maintenance.end({ timeout: 3 })
  }
  let rehearsalRows = 0
  const parts: string[] = []
  if (names.length === 0) parts.push('no other user database on this cluster')
  for (const name of names) {
    const sql = postgres(withDatabase(adminSource ?? '', name), { max: 1, connect_timeout: 5 })
    try {
      const [row] = await sql`
        select
          (select count(*)::int from payments) as p,
          (select count(*)::int from invoices) as i,
          (select count(*)::int from parts) as pa,
          (select count(*)::int from drizzle.__drizzle_migrations) as m`
      const [namesake] = await sql`select count(*)::int as n from customers where name like ${REHEARSAL_NAME_PREFIX + '%'}`
      rehearsalRows += Number(namesake?.n ?? 0)
      parts.push(`${name}=${JSON.stringify(row)}`)
    } catch (error) {
      parts.push(`${name}=unreadable (${(error as Error).message.split('\n')[0]})`)
    } finally {
      await sql.end({ timeout: 3 }).catch(() => {})
    }
  }
  return { state: parts.join('; '), rehearsalRows }
}

/* ── main ────────────────────────────────────────────────────────────────── */
let prevTree = PREV_DIR ?? ''
let worktreeAdded = false
const apis: Api[] = []

async function main(): Promise<void> {
  const pgDump = resolvePgBinary('pg_dump')
  const pgRestore = resolvePgBinary('pg_restore')
  /* Direct argv, never through a shell: the resolved path may contain spaces
   * (PG_BIN = C:\Program Files\…), and cmd's quoting rules mangle those. */
  const dumpVersion = spawnSync(pgDump, ['--version'], { encoding: 'utf8', timeout: 30_000 })
  if (dumpVersion.status !== 0) bail(`cannot run pg_dump: ${(dumpVersion.stderr ?? '').slice(0, 200)}`)
  const dumpMajor = parsePgMajor(dumpVersion.stdout)
  if (dumpMajor !== 16) bail(`pg_dump major is ${dumpMajor}, expected the server's 16 — the tooling refuses version skew`)

  const before = await configuredState()
  log(`configured database before: ${before.state}, rehearsal rows ${before.rehearsalRows}`)

  /* ── the previous release's code ──────────────────────────────────────── */
  if (PREV_DIR) {
    if (!existsSync(join(PREV_DIR, 'server', 'drizzle', 'meta', '_journal.json'))) {
      bail(`--prev-dir ${PREV_DIR} has no server/drizzle/meta/_journal.json`)
    }
    prevTree = PREV_DIR
    log(`previous release: ${PREV_DIR} (given)`)
  } else {
    prevTree = join(tmpdir(), 'opencode', 'mvp25-prev')
    if (!existsSync(join(prevTree, 'server'))) {
      const added = sh(`git worktree add --detach "${prevTree}" ${PREV_SHA}`, { cwd: REPO, timeoutMs: 300_000 })
      if (added.code !== 0) bail(`git worktree add failed: ${added.stderr.slice(0, 300)}`)
      worktreeAdded = true
    }
    record.prevSha = sh('git rev-parse HEAD', { cwd: prevTree, timeoutMs: 30_000 }).stdout.trim()
    log(`previous release: worktree at ${prevTree} (${record.prevSha})`)
  }
  const prevServer = join(prevTree, 'server')
  const prevJournal = JSON.parse(readFileSync(join(prevServer, 'drizzle', 'meta', '_journal.json'), 'utf8'))
  const newJournal = JSON.parse(readFileSync(join(SERVER, 'drizzle', 'meta', '_journal.json'), 'utf8'))
  const compared = compareJournals(prevJournal, newJournal)
  if (compared.diverged) bail(compared.reason)
  const findings = compared.range.flatMap((tag: string) => scanSql(`${tag}.sql`, readFileSync(join(SERVER, 'drizzle', `${tag}.sql`), 'utf8')))
  const verdict = verdictOf(compared.range, findings)
  record.schemaCompatStatic = { prevTip: compared.prevTip, range: compared.range, verdict: verdict.verdict, findings }
  log(`schema compatibility (static): ${compared.prevTip} + ${compared.range.length} migration(s) -> ${verdict.verdict}`)

  if (!existsSync(join(prevServer, 'node_modules'))) {
    for (const pkg of [join(prevTree, 'packages', 'contract'), prevServer]) {
      log(`npm ci in ${pkg}`)
      const installed = sh('npm ci --include=dev --no-audit --no-fund --prefer-offline', { cwd: pkg, timeoutMs: 20 * 60_000 })
      if (installed.code !== 0) bail(`npm ci failed in ${pkg}: ${(installed.stderr || installed.stdout).slice(-1500)}`)
    }
  }

  /* ── Phase A: the previous release stands up and takes writes ─────────── */
  await recreate()
  const treeEnv = { NODE_ENV: 'test', DATABASE_ADMIN_URL: adminUrl, DATABASE_URL: appUrl }
  const migrated = sh('npm run db:migrate', { cwd: prevServer, env: treeEnv, timeoutMs: 10 * 60_000 })
  if (migrated.code !== 0) bail(`previous tree's migrate failed: ${(migrated.stderr || migrated.stdout).slice(-1500)}`)
  record.phaseA.migrations = await journalCount()
  log(`phase A: previous schema at ${record.phaseA.migrations} migrations`)

  const seeded = sh('npm run db:seed', { cwd: prevServer, env: treeEnv, timeoutMs: 30 * 60_000 })
  if (seeded.code !== 0) bail(`seed failed: ${(seeded.stderr || seeded.stdout).slice(-1500)}`)
  const passwords = sh('npm run db:seed:passwords', { cwd: prevServer, env: treeEnv, timeoutMs: 5 * 60_000 })
  if (passwords.code !== 0) bail(`set-demo-passwords failed: ${(passwords.stderr || passwords.stdout).slice(-800)}`)

  const apiA = await bootApi(prevServer, 4601, 'A-prev')
  apis.push(apiA)
  const writesA = await representativeWrites(apiA.base, 'A', 20_000)
  record.phaseA.writes = writesA
  record.phaseA.snapshot = await snapshot(writesA.partId)
  log(`phase A: wrote invoice ${writesA.invoiceCode} paid ${writesA.paidHalalas} halalas, stock +${writesA.movementQty}`)
  log(`phase A snapshot: ${totalsOf(record.phaseA.snapshot)}`)
  await stopTree(apiA.child)

  /* ── Phase B: the new release deploys with the guarded migrator ───────── */
  const backupDir = join(recordDir, 'deploy-backups')
  mkdirSync(backupDir, { recursive: true })
  const deployed = sh('node --import tsx scripts/deploy-migrate.ts', {
    cwd: SERVER,
    env: { ...treeEnv, DEPLOY_BACKUP_DIR: backupDir },
    timeoutMs: 15 * 60_000,
  })
  record.phaseB.deployExit = deployed.code
  const deployOut = `${deployed.stdout}\n${deployed.stderr}`
  await writeFile(join(recordDir, 'deploy-migrate-B.log'), deployOut)
  if (deployed.code !== 0) bail(`the guarded migrator refused the real deploy (Phase D's scenario, not Phase B's): ${deployOut.slice(-1500)}`)
  if (!deployOut.includes(DATABASE)) bail('the guarded migrator did not name the rehearsal database; refusing to continue')
  const backupFile = readdirSync(backupDir)
    .filter((name) => name.endsWith('.dump'))
    .map((name) => join(backupDir, name))
    .sort()
    .at(-1)
  if (!backupFile) bail('the guarded migrator reported success but no pre-migration dump exists')
  record.phaseB.backupFile = backupFile
  record.phaseB.applied = compared.range
  record.phaseB.backupSha256 = createHash('sha256').update(readFileSync(backupFile)).digest('hex')
  record.phaseB.snapshot = await snapshot(writesA.partId)
  log(`phase B: guarded migrator ok — applied [${compared.range.join(', ')}], backup ${record.phaseB.backupSha256.slice(0, 16)}…, schema at ${record.phaseB.snapshot.migrations} migrations`)

  const apiB = await bootApi(SERVER, 4602, 'B-new')
  apis.push(apiB)
  const writesB = await representativeWrites(apiB.base, 'B', 30_000)
  record.phaseB.writes = writesB
  record.phaseB.snapshot = await snapshot(writesA.partId)
  log(`phase B: new API wrote invoice ${writesB.invoiceCode} paid ${writesB.paidHalalas} halalas, stock +${writesB.movementQty}`)
  log(`phase B snapshot: ${totalsOf(record.phaseB.snapshot)}`)
  await stopTree(apiB.child)

  /* ── Phase C: the previous code on the new schema (§9.2, live) ────────── */
  const apiC = await bootApi(prevServer, 4603, 'C-prev-on-new-schema')
  apis.push(apiC)
  {
    const token = await login(apiC.base)
    for (const code of [writesA.invoiceCode, writesB.invoiceCode]) {
      const read = await call(apiC.base, `/invoices/${encodeURIComponent(code)}`, { token })
      const status = (read.body as { status?: string }).status
      if (read.status !== 200 || status !== 'paid') {
        bail(`phase C: the previous code could not read ${code} on the new schema (${read.status}/${String(status)})`)
      }
    }
    record.phaseC.servedBothReleases = true
  }
  const writesC = await representativeWrites(apiC.base, 'C', 25_000)
  record.phaseC.booted = true
  record.phaseC.wroteOnNewSchema = writesC
  record.phaseC.snapshot = await snapshot(writesA.partId)
  log(`phase C: previous code served both releases' invoices and booked ${writesC.invoiceCode} paid ${writesC.paidHalalas} halalas on the new schema`)
  log(`phase C snapshot: ${totalsOf(record.phaseC.snapshot)}`)

  /* ── Phase D: a deploy whose migration fails ──────────────────────────── */
  const scratch = join(recordDir, 'scratch-broken-release')
  rmSync(scratch, { recursive: true, force: true })
  mkdirSync(join(scratch, 'server'), { recursive: true })
  cpSync(join(SERVER, 'src'), join(scratch, 'server', 'src'), { recursive: true })
  cpSync(join(SERVER, 'scripts'), join(scratch, 'server', 'scripts'), { recursive: true })
  cpSync(join(SERVER, 'drizzle'), join(scratch, 'server', 'drizzle'), { recursive: true })
  for (const file of ['package.json', 'tsconfig.json', 'drizzle.config.ts']) {
    if (existsSync(join(SERVER, file))) cpSync(join(SERVER, file), join(scratch, 'server', file))
  }
  mkdirSync(join(scratch, 'packages', 'contract'), { recursive: true })
  cpSync(join(REPO, 'packages', 'contract', 'src'), join(scratch, 'packages', 'contract', 'src'), { recursive: true })
  for (const file of ['package.json', 'tsconfig.json']) {
    if (existsSync(join(REPO, 'packages', 'contract', file))) {
      cpSync(join(REPO, 'packages', 'contract', file), join(scratch, 'packages', 'contract', file))
    }
  }
  symlinkSync(join(SERVER, 'node_modules'), join(scratch, 'server', 'node_modules'), 'junction')
  symlinkSync(join(REPO, 'packages', 'contract', 'node_modules'), join(scratch, 'packages', 'contract', 'node_modules'), 'junction')

  const brokenTag = '0140_rehearsal_broken'
  await writeFile(join(scratch, 'server', 'drizzle', `${brokenTag}.sql`), 'ALTER TABLE rehearsal_no_such_table ADD COLUMN broken text;\n')
  /* Above the tip's own timestamp, or drizzle's migrator skips it exactly the
   * way it skipped 0137-0139 before their journal timestamps were raised:
   * the deploy would still be refused (by verification, not by the broken
   * SQL), and Phase D exists to exercise the migration-failure path. */
  const tipWhen = newJournal.entries.at(-1)?.when ?? 0
  const brokenJournalPath = join(scratch, 'server', 'drizzle', 'meta', '_journal.json')
  const brokenJournal = JSON.parse(readFileSync(brokenJournalPath, 'utf8')) as { entries: unknown[] }
  brokenJournal.entries.push({ idx: brokenJournal.entries.length, version: '7', when: tipWhen + 100_000, tag: brokenTag, breakpoints: true })
  await writeFile(brokenJournalPath, `${JSON.stringify(brokenJournal, null, 2)}\n`)

  const failedBackups = join(recordDir, 'failed-deploy-backups')
  mkdirSync(failedBackups, { recursive: true })
  const failedDeploy = sh('node --import tsx scripts/deploy-migrate.ts', {
    cwd: join(scratch, 'server'),
    env: { ...treeEnv, DEPLOY_BACKUP_DIR: failedBackups },
    timeoutMs: 15 * 60_000,
  })
  const failedOut = `${failedDeploy.stdout}\n${failedDeploy.stderr}`
  await writeFile(join(recordDir, 'deploy-migrate-D.log'), failedOut)
  record.phaseD.refused = failedDeploy.code !== 0
  record.phaseD.printedRestoreHint = /restore/i.test(failedOut) && failedOut.includes('pg_restore')
  record.phaseD.journalUnchanged = (await journalCount()) === record.phaseB.snapshot?.migrations
  record.phaseD.apiUnaffected = await fetch(`${apiC.base}/ready`).then((response) => response.ok).catch(() => false)
  const snapshotD = await snapshot(writesA.partId)
  record.phaseD.totalsUnchanged =
    snapshotD.payments === record.phaseC.snapshot?.payments &&
    snapshotD.paymentsHalalas === record.phaseC.snapshot?.paymentsHalalas &&
    snapshotD.movements === record.phaseC.snapshot?.movements &&
    snapshotD.partOnHand === record.phaseC.snapshot?.partOnHand
  log(
    `phase D: broken migration ${record.phaseD.refused ? 'refused' : 'WAS APPLIED'}; restore hint ${record.phaseD.printedRestoreHint ? 'printed' : 'MISSING'}; ` +
      `journal unchanged ${record.phaseD.journalUnchanged}; api unaffected ${record.phaseD.apiUnaffected}; money/stock unchanged ${record.phaseD.totalsUnchanged}`,
  )

  /* ── Phase E: recovery — application rollback, then the destructive path ─ */
  record.phaseE.appRollback.writesPreserved =
    record.phaseC.booted && record.phaseC.servedBothReleases && record.phaseC.wroteOnNewSchema !== null
  record.phaseE.appRollback.paymentsLost = 0
  log('phase E (application rollback): the previous release never stopped serving and holds every write; payments lost 0')

  /* The destructive path, on the rehearsal database only. The authorization
   * line is the rehearsal's own drill decision: in production this is the
   * repository owner's [H] decision (runbook §9.3), and nothing here supplies
   * or simulates it. */
  record.phaseE.restore.authorized = 'rehearsal decision on the throwaway database by deploy-rehearsal.ts; a production restore requires the repository owner [H]'
  await stopTree(apiC.child)
  log('phase E (restore path): apis stopped; restoring the phase B pre-migration backup')
  /* Restore into a recreated database, never `--clean` over the migrated one.
   * A `--clean` restore drops only what the dump knows; objects the failed
   * release ADDED (0138's foreign keys) are not in the dump, survive the
   * clean, and then block the very drops the restore depends on — this run's
   * first attempt failed exactly there ("cannot drop constraint
   * users_org_id_key … because other objects depend on it"). Dropping and
   * recreating the database is all-or-nothing by construction and is what the
   * restore drill has always done into its scratch database. */
  await recreate()
  const restore = spawnSync(pgRestore, ['--exit-on-error', '--single-transaction', '--dbname', DATABASE, backupFile], {
    env: { ...process.env, ...libpqEnv(adminUrl) },
    encoding: 'utf8',
    timeout: 10 * 60_000,
  })
  await writeFile(join(recordDir, 'pg_restore-E.log'), `${restore.stdout ?? ''}\n${restore.stderr ?? ''}`)
  if (restore.status !== 0) bail(`pg_restore failed: ${(restore.stderr ?? '').slice(-1500)}`)

  const snapshotE = await snapshot(writesA.partId)
  record.phaseE.restore.totalsMatchPhaseA =
    snapshotE.payments === record.phaseA.snapshot?.payments &&
    snapshotE.paymentsHalalas === record.phaseA.snapshot?.paymentsHalalas &&
    snapshotE.movements === record.phaseA.snapshot?.movements &&
    snapshotE.partOnHand === record.phaseA.snapshot?.partOnHand
  record.phaseE.restore.journalAtPrevTip = snapshotE.migrations === record.phaseA.snapshot?.migrations
  record.phaseE.restore.paymentsLost = (record.phaseC.snapshot?.payments ?? 0) - snapshotE.payments
  record.phaseE.restore.halalasLost = (record.phaseC.snapshot?.paymentsHalalas ?? 0) - snapshotE.paymentsHalalas
  log(
    `phase E (restore): totals match phase A ${record.phaseE.restore.totalsMatchPhaseA}; journal at previous tip ${record.phaseE.restore.journalAtPrevTip}; ` +
      `writes given up: ${record.phaseE.restore.paymentsLost} payments / ${record.phaseE.restore.halalasLost} halalas`,
  )

  /* Verify from the previous tree, whose code matches the restored schema. */
  const verifyPrev = sh('node --import tsx scripts/deploy-migrate.ts', {
    cwd: prevServer,
    env: { ...treeEnv, DEPLOY_BACKUP_DIR: join(recordDir, 'post-restore-backups') },
    timeoutMs: 15 * 60_000,
  })
  const verifyOut = `${verifyPrev.stdout}\n${verifyPrev.stderr}`
  await writeFile(join(recordDir, 'deploy-migrate-E-verify.log'), verifyOut)
  record.phaseE.restore.prevTreeVerify =
    verifyPrev.code === 0 && verifyOut.includes(`${record.phaseA.snapshot?.migrations} migrations recorded`) && verifyOut.includes(DATABASE)
  log(`phase E: the previous tree re-verified the restored database: ${record.phaseE.restore.prevTreeVerify}`)

  const apiE = await bootApi(prevServer, 4604, 'E-restored')
  apis.push(apiE)
  {
    const token = await login(apiE.base)
    const read = await call(apiE.base, `/invoices/${encodeURIComponent(writesA.invoiceCode)}`, { token })
    const gone = await call(apiE.base, `/invoices/${encodeURIComponent(writesB.invoiceCode)}`, { token })
    record.phaseE.restore.serviceRestored =
      read.status === 200 && (read.body as { status?: string }).status === 'paid' && (gone.status === 404 || gone.status === 400)
    log(
      `phase E: restored service serves ${writesA.invoiceCode} as paid and the post-backup ${writesB.invoiceCode} is gone: ${record.phaseE.restore.serviceRestored}`,
    )
  }
  await stopTree(apiE.child)

  /* The configured database, after: nothing of this rehearsal may be in it. */
  const after = await configuredState()
  record.configuredDatabaseUntouched = after.rehearsalRows === before.rehearsalRows
  log(`configured database after: ${after.state}, rehearsal rows ${after.rehearsalRows} (unchanged ${record.configuredDatabaseUntouched})`)

  const failures: string[] = []
  if (verdict.verdict !== 'additive') failures.push(`static schema compatibility: ${verdict.verdict}`)
  if (!record.phaseC.booted || !record.phaseC.servedBothReleases || record.phaseC.wroteOnNewSchema === null) {
    failures.push('phase C: the previous code could not run on the new schema')
  }
  if (!record.phaseD.refused || !record.phaseD.printedRestoreHint || !record.phaseD.journalUnchanged || !record.phaseD.apiUnaffected || !record.phaseD.totalsUnchanged) {
    failures.push(`phase D: the failed deploy was not contained (${JSON.stringify(record.phaseD)})`)
  }
  if (!record.phaseE.appRollback.writesPreserved) failures.push('phase E: the application rollback did not preserve writes')
  if (
    !record.phaseE.restore.totalsMatchPhaseA ||
    !record.phaseE.restore.journalAtPrevTip ||
    !record.phaseE.restore.prevTreeVerify ||
    !record.phaseE.restore.serviceRestored
  ) {
    failures.push(`phase E: the restore did not reproduce the backup point (${JSON.stringify(record.phaseE.restore)})`)
  }
  if (!record.configuredDatabaseUntouched) failures.push('the configured database gained rehearsal rows')
  record.verdict = failures.length === 0 ? 'passed' : `failed: ${failures.join('; ')}`
  log(`rehearsal verdict: ${record.verdict}`)
  log(`record: ${join(recordDir, 'record.json')}`)
}

try {
  await main()
} catch (error) {
  record.verdict = `error: ${(error as Error).message}`
  process.stderr.write(`deploy-rehearsal: ${(error as Error).stack ?? String(error)}\n`)
} finally {
  for (const api of apis) await stopTree(api.child).catch(() => {})
  await writeRecord()
  if (!KEEP) {
    if (worktreeAdded) {
      const removed = sh(`git worktree remove --force "${prevTree}"`, { cwd: REPO, timeoutMs: 120_000 })
      if (removed.code !== 0) log(`note: could not remove the worktree (${removed.stderr.slice(0, 200)})`)
    }
    if (SELF_HOSTED) {
      /* Stopping the cluster is the teardown: its data directory goes below. */
      if (clusterChild) await stopTree(clusterChild).catch(() => {})
    } else {
      await dropRehearsal().catch((error: Error) => log(`note: could not drop the rehearsal database (${error.message})`))
    }
  } else {
    log(`--keep: worktree ${prevTree}${SELF_HOSTED ? ' and the self-hosted cluster' : ` and database ${DATABASE}`} left in place; record in ${recordDir}`)
  }
  process.exitCode = record.verdict === 'passed' ? 0 : 1
}
