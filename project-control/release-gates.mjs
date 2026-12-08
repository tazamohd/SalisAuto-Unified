#!/usr/bin/env node
/**
 * SALIS AUTO — the fourteen release blockers, evaluated against real evidence.
 *
 * `tracker/plan-structure.json` names fourteen release blockers. Until now they
 * were prose in the command deck next to a hand-entered score: a sentence
 * nobody could fail. This script decides each one from something that actually
 * ran, and writes `RELEASE_GATES.json`.
 *
 *   node project-control/release-gates.mjs
 *
 * Status vocabulary — three values, and the third is the important one:
 *
 *   PASS         a check ran in this process and the gate holds. `evidence`
 *                names the command or file that proves it.
 *   FAIL         a check ran and the gate does not hold.
 *   UNCHECKABLE  the gate cannot be decided from this repository. `evidence`
 *                says why, and what a human has to do instead.
 *
 * UNCHECKABLE is a result, not an excuse. "No P0 defect open" needs a defect
 * tracker this repository does not contain; "Backup restore drill passed" needs
 * a drill against real infrastructure. Marking those PASS because nothing in
 * the repo contradicts them would be inventing a green, which is the one thing
 * this project forbids. The reverse is equally forbidden: a gate that *can* be
 * decided must be decided, even when deciding it takes a database and a minute.
 *
 * What this file will not do:
 *
 *   - It never reads a prose status. `docs/release-blockers.md`,
 *     `docs/certification-report.md` and `docs/security-report.md` all assert
 *     blocker outcomes; they are a previous agent's claims, they are stale
 *     (they count "50 server tests" against a suite that now has ~2,470), and
 *     a document asserting PASS is exactly the artefact these gates exist to
 *     replace. Nothing here reads them.
 *   - It never treats an absent check as a passing one. A gate whose mapped
 *     tests are missing from the run comes back UNCHECKABLE with the mapping
 *     named, not PASS on the tests that did run.
 *   - It never prints a credential. The secret scan reports file, line and
 *     rule name; the matched text is never written anywhere.
 *
 * ── The server suite ─────────────────────────────────────────────────────────
 * Six gates are decided by `server/tests`, so this runs that suite and reads
 * the per-test results rather than trusting a file name. That needs a real
 * PostgreSQL, and it needs two roles: an owner for migrations and a separate
 * NON-SUPERUSER role for the API. A superuser bypasses row-level security, so
 * a suite run on a superuser DSN passes every isolation assertion vacuously —
 * the tenant gates would be green because nothing was enforced. This script
 * therefore reads `pg_roles` for the DATABASE_URL role — before the run, and
 * again after it, because on a clean cluster the migration is what creates
 * that role — and refuses to report anything but UNCHECKABLE if the role the
 * suite actually connected as could bypass RLS.
 *
 *   DATABASE_ADMIN_URL=postgres://owner:pw@host:5432/salis_auto \
 *   DATABASE_URL=postgres://salis_app:pw@host:5432/salis_auto \
 *   JWT_SECRET=... node project-control/release-gates.mjs
 *
 * With no DATABASE_URL (or an unreachable one) and docker available, the runner
 * starts its own postgres:16 container, migrates and seeds it as CI does, runs
 * the gates against it and removes it afterwards.
 *
 * Flags:
 *   --skip-server-suite   do not run vitest; the six suite-backed gates come
 *                         back UNCHECKABLE, labelled as skipped by the operator
 *                         rather than as unprovable. For a fast re-run of the
 *                         static gates only.
 *   --no-provision       do not start a disposable PostgreSQL in docker when no
 *                         database is configured (see "Evidence 0" below).
 *   --report-only         always exit 0. Without it the process exits 1 when
 *                         any gate FAILs, so CI can use this as a gate.
 *
 * Exit codes: 0 = no FAIL, 1 = at least one FAIL, 2 = the checker itself broke.
 */

import { createRequire } from 'node:module'
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { currentRelease, verifyGoldenRecord } from '../app/scripts/lib/journey-evidence.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const SERVER = join(ROOT, 'server')
const APP = join(ROOT, 'app')
const CONTRACT = join(ROOT, 'packages', 'contract')
const OUTPUT = join(HERE, 'RELEASE_GATES.json')

/** The journey RB-14 cites as the UI half of its evidence. Named once so the
 *  gate's prose and the record it reads cannot drift apart. */
const INVOICE_GOLDEN_PATH = 'New customer to paid invoice'

const ARGS = new Set(process.argv.slice(2))
const SKIP_SUITE = ARGS.has('--skip-server-suite')
const REPORT_ONLY = ARGS.has('--report-only')

/** Windows cannot spawn `npx`/`npm` without a shell — they are `.cmd` shims,
 *  and `spawnSync('npx')` fails with ENOENT (status null, empty stderr), which
 *  previously made every suite-backed gate UNCHECKABLE for a reason that had
 *  nothing to do with the suite. Prefer the local vitest entry via `node` when
 *  one exists; otherwise go through the shim with `shell: true`. */
const IS_WIN = process.platform === 'win32'

function spawnNpmLike(cmd, args, options) {
  if (IS_WIN) {
    return spawnSync(`${cmd}.cmd`, args, { ...options, shell: true })
  }
  return spawnSync(cmd, args, options)
}

/** `spawnSync`'s result shape, without blocking the event loop. The vitest run
 *  lasts many minutes, and a blocked loop cannot run the signal handlers that
 *  remove the disposable database when the operator interrupts the run. */
const liveChildren = new Set()

function spawnAsync(command, args, options) {
  return new Promise((done) => {
    const { timeout, maxBuffer, encoding, ...rest } = options
    let stderr = ''
    let error = null
    let settled = false
    const child = spawn(command, args, { ...rest, stdio: ['ignore', 'ignore', 'pipe'] })
    liveChildren.add(child)
    const timer = timeout ? setTimeout(() => { error = new Error(`spawn ETIMEDOUT after ${timeout} ms`); child.kill('SIGTERM') }, timeout) : null
    child.stderr.on('data', (chunk) => { stderr = (stderr + chunk).slice(-64 * 1024) })
    const finish = (status, err) => {
      if (settled) return
      settled = true
      liveChildren.delete(child)
      if (timer) clearTimeout(timer)
      done({ status, stderr, error: err ?? error })
    }
    child.on('error', (err) => finish(null, err))
    child.on('close', (status) => finish(status))
  })
}

const PASS = 'PASS'
const FAIL = 'FAIL'
const UNCHECKABLE = 'UNCHECKABLE'

/* ─────────────────────────────────────────────────────────────────────────────
 * Small helpers
 * ────────────────────────────────────────────────────────────────────────── */

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return null
  }
}

/** Every file under `dir`, minus the directories nobody should scan. */
const SKIP_DIRS = new Set([
  'node_modules', '.git', 'dist', 'build', 'coverage', '.vite', '.turbo',
  '.next', 'android', 'ios', '.claude', 'pw-browsers',
])

function walk(dir, out = [], depth = 0) {
  if (depth > 12) return out
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return out
  }
  for (const entry of entries) {
    if (entry.name.startsWith('.') && entry.name !== '.github') continue
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue
      walk(full, out, depth + 1)
    } else if (entry.isFile()) {
      out.push(full)
    }
  }
  return out
}

/* ─────────────────────────────────────────────────────────────────────────────
 * Evidence 0 — a disposable PostgreSQL, when none is configured
 * ────────────────────────────────────────────────────────────────────────── */

/** Seven gates (RB-04..08, 11, 14) and, when no fresh record exists, RB-12 need a
 *  real PostgreSQL. Rather than report them UNCHECKABLE on every machine that
 *  merely lacks a configured database, the runner starts its own: a throwaway
 *  postgres:16 container on a high host port, torn down in `finally`.
 *
 *  It only does so when DATABASE_URL is unset or unreachable and docker is
 *  usable; a database the operator configured and that answers is always used
 *  as-is and never touched. Opt out with --no-provision.
 *
 *  Two databases in the one container, mirroring CI: `salis_test` is left empty
 *  for the suite (it migrates for itself, as the server-test job's does), and
 *  `salis_drill` is migrated and seeded for the restore drill, as the
 *  restore-drill job does. The roles are CI's too: `salis` (bootstrap
 *  superuser, the owner) and `salis_app` (created by scripts/migrate.ts, and
 *  the one row-level security applies to). */
const NO_PROVISION = ARGS.has('--no-provision')
const GATES_DB = {
  container: 'salis-gates-db',
  image: 'postgres:16',
  port: Number(process.env.SALIS_GATES_DB_PORT) || 25432,
}
let provisionNote = null
/** Set once a container is ours to remove; the signal handlers call it. */
let activeTeardown = () => {}
/** The suite's wall-clock cap. A spawn killed by it reports every suite-backed
 *  gate UNCHECKABLE — honest, but it decides nothing, and the CI step that
 *  reads `ran: false` then fails the job without naming a single test. So the
 *  cap has to outlive the suite it guards, or it becomes the thing that breaks
 *  the build.
 *
 *  45 was sized for "~2,900 tests, ~22 minutes, ~190 files". The suite has
 *  outgrown that: `server/tests` holds 294 spec files, and it resets the schema
 *  once per file with `fileParallelism: false`, so the cost is per-file and
 *  strictly serial. Measured on a 4-core host — the same shape as the
 *  `ubuntu-latest` runner the server job uses, and the shape 45 was itself
 *  chosen on — the run passed 45 minutes and was killed mid-suite. The last
 *  committed record before it is 200 files / 3,100 tests / 1,116 s, which puts
 *  the per-file cost near 5.6 s on top of ~1.85 s of fork startup.
 *
 *  A full green run on that host then measured **82 minutes** (4,917 s for
 *  294 files, 4,861 tests). So the cap is 120: a cap is only useful if the
 *  margin survives an ordinary bad day on a shared runner, and 90 against a
 *  measured 82 is 9% — one slow file away from reporting UNCHECKABLE and
 *  failing the job without naming a test, which is the whole failure this
 *  number exists to prevent. 120 is ~45% over the measurement.
 *  RELEASE_GATES_SUITE_TIMEOUT_MIN overrides it. */
let suiteTimeoutMs = (Number(process.env.RELEASE_GATES_SUITE_TIMEOUT_MIN) || 120) * 60 * 1000
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

function docker(args, options = {}) {
  return spawnSync('docker', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...options })
}

const lastLines = (proc, n = 3) =>
  `${String(proc.stderr || proc.stdout || proc.error?.message || '').trim().split('\n').slice(-n).join(' / ') || '(no output)'}`

async function canConnect(url) {
  let postgres
  try {
    postgres = createRequire(join(SERVER, 'package.json'))('postgres')
  } catch {
    return false
  }
  const sql = postgres(url, { max: 1, connect_timeout: 4, onnotice: () => {} })
  try {
    await sql`select 1`
    return true
  } catch {
    return false
  } finally {
    await sql.end({ timeout: 2 }).catch(() => {})
  }
}

/** Runs one of server/scripts/*.ts the way CI does (`npx tsx`, NODE_ENV=test). */
function runServerScript(script, args, env) {
  const tsx = join(SERVER, 'node_modules', 'tsx', 'dist', 'cli.mjs')
  const options = { cwd: SERVER, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 10 * 60 * 1000 }
  const argv = [`scripts/${script}`, ...args]
  return existsSync(tsx) ? spawnSync(process.execPath, [tsx, ...argv], options) : spawnNpmLike('npx', ['tsx', ...argv], options)
}

/** Resolves to `{ provisioned, note, teardown }`. Never throws: a failure to
 *  provision is a reason the suite-backed gates report, not a crash. */
async function provisionDatabase() {
  const none = (note) => ({ provisioned: false, note, teardown: () => {} })
  if (SKIP_SUITE) return none(null)
  if (NO_PROVISION) return none('the operator passed --no-provision')

  if (process.env.DATABASE_URL && (await canConnect(process.env.DATABASE_ADMIN_URL ?? process.env.DATABASE_URL))) {
    return none(null)
  }
  const why = process.env.DATABASE_URL
    ? 'DATABASE_URL is set but the database does not answer'
    : 'DATABASE_URL is not set'

  if (docker(['info', '--format', '{{.ServerVersion}}']).status !== 0) {
    return none(`${why}, and docker is not available to start a disposable PostgreSQL`)
  }

  const remove = () => docker(['rm', '-f', '-v', GATES_DB.container], { stdio: 'ignore' })
  const teardown = () => {
    remove()
  }
  activeTeardown = teardown
  /* A container still around from a run that was killed outright is ours (the
   * name is ours alone); anything else would be a port clash docker reports. */
  remove()

  const fail = (message) => {
    teardown()
    return none(`${why}; self-provisioning failed: ${message}`)
  }

  if (docker(['image', 'inspect', GATES_DB.image], { stdio: 'ignore' }).status !== 0) {
    /* Docker Hub rate-limits anonymous pulls (HTTP 429), and several agents may
     * share the daemon; retry rather than call a transient limit a failure. */
    let pulled = null
    for (let attempt = 1; attempt <= 6; attempt += 1) {
      pulled = docker(['pull', '--quiet', GATES_DB.image], { timeout: 10 * 60 * 1000 })
      if (pulled.status === 0 || docker(['image', 'inspect', GATES_DB.image], { stdio: 'ignore' }).status === 0) break
      await sleep(20_000)
    }
    if (docker(['image', 'inspect', GATES_DB.image], { stdio: 'ignore' }).status !== 0) {
      return fail(`could not pull ${GATES_DB.image}: ${lastLines(pulled)}`)
    }
  }

  const started = docker([
    'run', '-d', '--rm', '--name', GATES_DB.container, '--label', 'salis.release-gates=1',
    '--tmpfs', '/var/lib/postgresql/data',
    '-e', 'POSTGRES_USER=salis', '-e', 'POSTGRES_PASSWORD=salis', '-e', 'POSTGRES_DB=salis_test',
    '-p', `127.0.0.1:${GATES_DB.port}:5432`, GATES_DB.image,
    /* Disposable: durability buys nothing, and the suite resets the schema for
     * every file, which is write-heavy. */
    '-c', 'fsync=off', '-c', 'synchronous_commit=off', '-c', 'full_page_writes=off',
  ])
  if (started.status !== 0) return fail(`docker run failed (host port ${GATES_DB.port} may be taken; set SALIS_GATES_DB_PORT): ${lastLines(started)}`)

  const base = `127.0.0.1:${GATES_DB.port}`
  const adminUrl = (db) => `postgresql://salis:salis@${base}/${db}`
  /* The image's entrypoint starts a temporary server for initdb and then
   * restarts; a single successful connect can be the temporary one. Require
   * the final server (two in a row, a second apart). */
  let ready = 0
  for (let i = 0; i < 90 && ready < 2; i += 1) {
    ready = (await canConnect(adminUrl('salis_test'))) ? ready + 1 : 0
    if (ready < 2) await sleep(1000)
  }
  if (ready < 2) return fail('PostgreSQL did not become ready within 90s')

  const created = docker(['exec', GATES_DB.container, 'psql', '-U', 'salis', '-d', 'salis_test', '-c', 'create database salis_drill'])
  if (created.status !== 0) return fail(`could not create the drill database: ${lastLines(created)}`)

  const envFor = (db) => ({
    ...process.env,
    NODE_ENV: 'test',
    DATABASE_ADMIN_URL: adminUrl(db),
    DATABASE_URL: `postgresql://salis_app:salis_app@${base}/${db}`,
    JWT_SECRET: process.env.JWT_SECRET || 'release-gates-disposable',
    ...(process.env.PG_BIN || !existsSync('/usr/lib/postgresql/16/bin/pg_dump') ? {} : { PG_BIN: '/usr/lib/postgresql/16/bin' }),
  })

  /* RB-12: a drill is only run when there is no fresh passing record — a
   * committed record from a real drill is never overwritten by a throwaway one. */
  const needsDrill = evaluateRestoreDrill(restoreDrillEvidence(), Date.now()).status !== PASS
  if (needsDrill) {
    const drillEnv = envFor('salis_drill')
    for (const [script, args] of [['migrate.ts', []], ['seed.ts', []], ['backup-restore-drill.ts', []]]) {
      const proc = runServerScript(script, args, drillEnv)
      /* A failed drill still wrote its record (passed=false), which RB-12 then
       * reports as FAIL — a finding. Migrate or seed failing is not. */
      if (proc.status !== 0 && script !== 'backup-restore-drill.ts') return fail(`${script} exited ${proc.status}: ${lastLines(proc)}`)
    }
  }

  /* Point the suite at the empty database; it migrates for itself. */
  Object.assign(process.env, envFor('salis_test'))
  return {
    provisioned: true,
    note: `started ${GATES_DB.image} as ${GATES_DB.container} on 127.0.0.1:${GATES_DB.port} (${why}); ` +
      `${needsDrill ? 'ran the restore drill against a migrated and seeded salis_drill database' : 'a fresh drill record already exists, so no drill was run'}`,
    drilled: needsDrill,
    teardown,
  }
}

/* ─────────────────────────────────────────────────────────────────────────────
 * Evidence 1 — the server test suite
 * ────────────────────────────────────────────────────────────────────────── */

/** Is the role the API connects as actually subject to row-level security?
 *
 *  This is the load-bearing question behind every tenant gate. The lookup runs
 *  over the admin connection rather than the application one: on a fresh
 *  cluster the application role does not exist yet — `scripts/migrate.ts`
 *  creates it on the suite's first migration — and a probe that connects *as*
 *  the app role would refuse a perfectly good run because the thing it is
 *  checking has not been created yet. `pg_roles` is cluster-wide, so the admin
 *  connection sees it either way. `postgres` is resolved out of
 *  `server/node_modules`, so this file needs no dependencies of its own. */
async function probeAppRole() {
  let postgres
  try {
    postgres = createRequire(join(SERVER, 'package.json'))('postgres')
  } catch (cause) {
    return { probed: false, reason: `could not load the postgres driver from server/node_modules: ${cause.message}` }
  }
  const inspectUrl = process.env.DATABASE_ADMIN_URL ?? process.env.DATABASE_URL
  let role
  try {
    role = decodeURIComponent(new URL(process.env.DATABASE_URL).username || '')
  } catch {
    return { probed: false, reason: 'DATABASE_URL is not a parseable URL' }
  }
  const sql = postgres(inspectUrl, { max: 1, connect_timeout: 8, onnotice: () => {} })
  try {
    const rows = await sql`select rolname, rolsuper, rolbypassrls from pg_roles where rolname = ${role}`
    if (!rows.length) {
      /* Not an error before the run: the migration creates it, deliberately
       * without SUPERUSER and without BYPASSRLS. It is an error after. */
      return { probed: true, role, exists: false, rlsApplies: false }
    }
    const { rolsuper, rolbypassrls } = rows[0]
    return {
      probed: true,
      role,
      exists: true,
      superuser: rolsuper === true,
      bypassRls: rolbypassrls === true,
      rlsApplies: rolsuper !== true && rolbypassrls !== true,
    }
  } catch (cause) {
    return { probed: false, reason: `could not reach PostgreSQL to read pg_roles: ${cause.message}` }
  } finally {
    await sql.end({ timeout: 5 }).catch(() => {})
  }
}

/**
 * Runs `server/tests` and returns every assertion by file and full name.
 *
 * `--reporter=json` rather than parsing console output: the gates map onto
 * individual test names, and a mapping that silently matches nothing has to be
 * detectable.
 */
async function runServerSuite() {
  const vitestEntry = join(SERVER, 'node_modules', 'vitest', 'vitest.mjs')
  const canUseLocalVitest = existsSync(vitestEntry)
  const command = canUseLocalVitest
    ? `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=<tmp> (in server/)`
    : `npx vitest run --reporter=json --outputFile=<tmp> (in server/)`
  if (SKIP_SUITE) {
    return { ran: false, skipped: true, command, reason: 'the operator passed --skip-server-suite' }
  }
  const missing = ['DATABASE_URL', 'JWT_SECRET'].filter((key) => !process.env[key])
  if (missing.length) {
    return {
      ran: false,
      command,
      reason:
        `${missing.join(' and ')} not set. The suite needs a real PostgreSQL with two roles — ` +
        `an owner in DATABASE_ADMIN_URL for the migrations and a non-superuser role in DATABASE_URL ` +
        `for the API, because a superuser bypasses row-level security and would pass every ` +
        `isolation assertion without enforcing anything.` +
        (provisionNote ? ` Self-provisioning: ${provisionNote}.` : ''),
    }
  }

  const vacuous = (probe) =>
    `DATABASE_URL connects as "${probe.role}", which is ` +
    `${probe.superuser ? 'a superuser' : 'BYPASSRLS'}. Row-level security does not apply to it, so the ` +
    `isolation suites would pass without a tenant boundary being enforced. Refusing to report a vacuous ` +
    `green. Point DATABASE_URL at the non-superuser application role.`

  const before = await probeAppRole()
  if (!before.probed) {
    return { ran: false, command, reason: `could not verify the application role: ${before.reason}`, roleProbe: before }
  }
  if (before.exists && !before.rlsApplies) {
    return { ran: false, command, roleProbe: before, reason: vacuous(before) }
  }

  const outFile = join(mkdtempSync(join(tmpdir(), 'release-gates-')), 'vitest.json')
  const started = Date.now()
  const vitestArgs = ['run', '--reporter=json', `--outputFile=${outFile}`]
  const proc = await (canUseLocalVitest
    ? spawnAsync(process.execPath, [vitestEntry, ...vitestArgs], {
        cwd: SERVER,
        env: process.env,
        encoding: 'utf8',
        maxBuffer: 256 * 1024 * 1024,
        timeout: suiteTimeoutMs,
      })
    : spawnAsync(IS_WIN ? 'npx.cmd' : 'npx', ['vitest', ...vitestArgs], {
        cwd: SERVER,
        env: process.env,
        shell: IS_WIN,
        timeout: suiteTimeoutMs,
      }))
  /* Re-read the role now that the migration has had its chance to create it.
   * This is the probe that matters: it describes the role the suite actually
   * connected as, not the one it was going to. */
  const roleProbe = await probeAppRole()
  if (!roleProbe.probed || !roleProbe.exists) {
    return {
      ran: false,
      command,
      roleProbe,
      reason:
        `after the run, the application role "${roleProbe.role}" ` +
        `${roleProbe.probed ? 'still does not exist in pg_roles' : `could not be read: ${roleProbe.reason}`}. ` +
        `Without it there is no non-superuser role for row-level security to apply to, so nothing the ` +
        `isolation suites reported can be trusted.`,
    }
  }
  if (!roleProbe.rlsApplies) {
    return { ran: false, command, roleProbe, reason: vacuous(roleProbe) }
  }

  const report = readJson(outFile)
  if (!report) {
    const spawnError = proc.error ? String(proc.error.message) : null
    return {
      ran: false,
      command,
      roleProbe,
      reason: spawnError
        ? `vitest could not be spawned (${spawnError}). Last stderr: ` +
          `${String(proc.stderr || '').trim().split('\n').slice(-4).join(' / ') || '(empty)'}`
        : `vitest produced no JSON report (exit ${proc.status}). Last stderr: ` +
          `${String(proc.stderr || '').trim().split('\n').slice(-4).join(' / ') || '(empty)'}`,
    }
  }

  const byFile = new Map()
  for (const file of report.testResults ?? []) {
    const rel = relative(SERVER, file.name).split('\\').join('/')
    const tests = byFile.get(rel) ?? []
    for (const assertion of file.assertionResults ?? []) {
      tests.push({ fullName: assertion.fullName, status: assertion.status })
    }
    byFile.set(rel, tests)
  }

  return {
    ran: true,
    command,
    roleProbe,
    exitCode: proc.status,
    durationSeconds: Math.round((Date.now() - started) / 100) / 10,
    files: report.testResults?.length ?? 0,
    total: report.numTotalTests ?? 0,
    passed: report.numPassedTests ?? 0,
    failed: report.numFailedTests ?? 0,
    skipped: (report.numPendingTests ?? 0) + (report.numTodoTests ?? 0),
    byFile,
  }
}

/**
 * Resolves a gate's list of selectors against a completed run.
 *
 * A selector that matches fewer tests than it expects is a stale mapping, not a
 * pass — the gate comes back UNCHECKABLE naming the selector, because "the
 * tests I meant to consult are not in this run" and "the tests passed" are
 * different facts and only one of them is evidence.
 */
function evaluateSuiteGate(suite, selectors) {
  if (!suite.ran) {
    return {
      status: UNCHECKABLE,
      evidence:
        `The server suite did not run, so this gate was not decided. ${suite.reason} ` +
        `Command: \`${suite.command}\`.`,
      checkedBy: 'server-suite (not run)',
    }
  }

  const missing = []
  const failures = []
  let matched = 0
  const files = new Set()

  for (const selector of selectors) {
    const tests = suite.byFile.get(selector.file) ?? []
    const hits = tests.filter((test) => {
      if (selector.all) return true
      if (selector.prefix) return test.fullName.startsWith(selector.prefix)
      if (selector.contains) return test.fullName.includes(selector.contains)
      return false
    })
    const label = selector.all
      ? selector.file
      : `${selector.file} [${selector.prefix ? `prefix ${JSON.stringify(selector.prefix)}` : `contains ${JSON.stringify(selector.contains)}`}]`
    if (hits.length < (selector.min ?? 1)) {
      missing.push(`${label} → ${hits.length} test(s), expected at least ${selector.min ?? 1}`)
      continue
    }
    matched += hits.length
    files.add(selector.file)
    for (const hit of hits) {
      if (hit.status !== 'passed') failures.push(`${selector.file} › ${hit.fullName} (${hit.status})`)
    }
  }

  if (missing.length) {
    return {
      status: UNCHECKABLE,
      evidence:
        `The tests this gate is mapped to are not in the run, so nothing was proven. Stale mapping: ` +
        `${missing.join('; ')}. Re-point the selectors in project-control/release-gates.mjs at the ` +
        `assertions that now cover this gate, or write them.`,
      checkedBy: 'server-suite (stale mapping)',
    }
  }
  if (failures.length) {
    return {
      status: FAIL,
      evidence:
        `\`${suite.command}\` — ${failures.length} of ${matched} mapped assertion(s) failed: ` +
        `${failures.slice(0, 12).join('; ')}${failures.length > 12 ? ` … and ${failures.length - 12} more` : ''}.`,
      checkedBy: 'server-suite',
    }
  }
  return {
    status: PASS,
    evidence:
      `\`${suite.command}\` — ${matched} mapped assertion(s) passed across ${files.size} suite file(s) ` +
      `(${[...files].sort().join(', ')}); whole run ${suite.passed}/${suite.total} passed, ` +
      `${suite.failed} failed, ${suite.skipped} skipped in ${suite.durationSeconds}s. ` +
      `Row-level security was in force: DATABASE_URL connects as "${suite.roleProbe.role}", ` +
      `pg_roles reports rolsuper=false and rolbypassrls=false.`,
    checkedBy: 'server-suite',
  }
}

/* ─────────────────────────────────────────────────────────────────────────────
 * Evidence 2 — dependency advisories
 * ────────────────────────────────────────────────────────────────────────── */

/** `npm audit --json` for one workspace, with each advisory traced back to
 *  whether it reaches a production dependency. A critical in a test runner and
 *  a high in the ORM that serves customer data are not the same finding, and a
 *  gate that cannot tell them apart is not worth reading.
 *
 *  The registry endpoint is flaky on this host: a bulk advisory request can
 *  ECONNRESET even when the same audit succeeds moments later. One workspace
 *  failing the network is not evidence of a vulnerability, and three parallel
 *  failures are not three findings — so a network-shaped error is retried
 *  before the gate reports UNCHECKABLE. */
function npmAudit(dir, label) {
  if (!existsSync(join(dir, 'package.json'))) {
    return { name: label, ran: false, reason: 'no package.json' }
  }
  const lockfile = existsSync(join(dir, 'package-lock.json'))
  const attempts = 3
  let lastReason = `npm audit: no result after ${attempts} attempt(s)`
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const proc = spawnNpmLike('npm', ['audit', '--json'], {
      cwd: dir,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      timeout: 5 * 60 * 1000,
    })
    let report
    try {
      report = JSON.parse(proc.stdout)
    } catch {
      const spawnError = proc.error ? String(proc.error.message) : null
      lastReason = spawnError
        ? `npm audit could not be spawned (${spawnError}); lockfile present: ${lockfile}`
        : `npm audit produced no JSON (exit ${proc.status}); offline or the lockfile is missing (present: ${lockfile})`
      continue
    }
    if (report.error) {
      lastReason = `npm audit: ${report.error.summary ?? report.error.code}`
      continue
    }

    const pkg = readJson(join(dir, 'package.json')) ?? {}
    const production = new Set(Object.keys(pkg.dependencies ?? {}))
    const vulnerabilities = report.vulnerabilities ?? {}

    /** A package is "in production" if it is a production dependency, or if
     *  something it breaks is. `effects` is npm's own upward edge list. */
    const reachesProduction = (start) => {
    const seen = new Set()
    const queue = [start]
    while (queue.length) {
      const name = queue.shift()
      if (seen.has(name)) continue
      seen.add(name)
      if (production.has(name)) return true
      for (const next of vulnerabilities[name]?.effects ?? []) queue.push(next)
    }
    return false
  }

  const serious = []
  for (const [name, entry] of Object.entries(vulnerabilities)) {
    if (entry.severity !== 'critical' && entry.severity !== 'high') continue
    const titles = (entry.via ?? [])
      .map((via) => (typeof via === 'string' ? via : via.title))
      .filter(Boolean)
    /** The advisory identifiers, so an entry can be matched against the
     *  ratified allowlist by id rather than by its prose title (which npm is
     *  free to reword). npm puts the GHSA in `via.url`. */
    const ghsa = (entry.via ?? [])
      .flatMap((via) => (typeof via === 'string' ? [] : [String(via.url ?? '')]))
      .map((url) => /GHSA-[0-9a-z]{4}-[0-9a-z]{4}-[0-9a-z]{4}/i.exec(url)?.[0])
      .filter(Boolean)
    serious.push({
      package: name,
      severity: entry.severity,
      production: reachesProduction(name),
      direct: entry.isDirect === true,
      advisories: [...new Set(titles)].slice(0, 3),
      ghsa: [...new Set(ghsa)],
    })
  }
  serious.sort((a, b) => Number(b.production) - Number(a.production) || a.package.localeCompare(b.package))

    return {
      name: label,
      ran: true,
      command: `npm audit --json (in ${relative(ROOT, dir) || '.'})`,
      counts: report.metadata?.vulnerabilities ?? {},
      serious,
    }
  }
  return { name: label, ran: false, reason: lastReason }
}

/** The ratified advisory allowlist that CI's own audit already honours
 *  (`tools/ci/npm-audit-allowlist.json`, read by tools/ci/npm-audit.mjs).
 *
 *  Until 2026-11-21 this gate did not read it, so RB-09 reported FAIL on three
 *  advisories that the repository had already decided about in writing, with a
 *  reachability argument and an expiry date, while CI reported green on the
 *  same tree. The 2026-11-14 acceptance audit recorded that disagreement as a
 *  defect in the gate rather than a finding about the product
 *  (`audit-2026-11-14/10-devops-ci-release-repo.md`, RB-09 row). One tree
 *  cannot have two verdicts; this makes the gate read the same file CI does.
 *
 *  An allowlist entry suppresses an advisory only when all four hold: the
 *  advisory id matches, the package matches, the workspace is listed, and
 *  `expires` is still in the future. An expired entry suppresses nothing — it
 *  is how the decision comes back for review — and every suppression is named
 *  in the gate's evidence, so nothing is silently dropped. */
function loadAuditAllowlist(now = new Date()) {
  const file = join(ROOT, 'tools/ci/npm-audit-allowlist.json')
  const raw = readJson(file)
  if (!Array.isArray(raw)) return { file, entries: [], expired: [], malformed: !!raw }
  const entries = []
  const expired = []
  for (const entry of raw) {
    if (!entry?.advisory || !entry?.package || !Array.isArray(entry.workspaces)) continue
    const expiresAt = entry.expires ? new Date(entry.expires) : null
    if (!expiresAt || Number.isNaN(expiresAt.getTime()) || expiresAt <= now) {
      expired.push(entry)
      continue
    }
    entries.push(entry)
  }
  return { file, entries, expired, malformed: false }
}

/** Whether the allowlist clears this finding, and which entries did it.
 *
 *  These are tools/ci/npm-audit.mjs's own semantics, deliberately copied rather
 *  than reinvented, so the two readers of one allowlist cannot disagree:
 *
 *    - an entry is keyed by advisory id and workspace. The entry's `package`
 *      field is there for a human reading the file; it is not a match key,
 *      because one advisory legitimately reaches several packages;
 *    - a package's OWN advisories are its object-shaped `via` entries. A
 *      string-shaped `via` is an edge to another vulnerable package, not an
 *      advisory against this one;
 *    - "a package that is only vulnerable *through* an allowed advisory is
 *      cleared with it; a package with an unlisted advisory of its own is
 *      not." A package with no advisory of its own is therefore inherited-only
 *      and is not reported here — whatever it inherits from is itself audited
 *      as its own finding, and blocks there if it blocks at all.
 *
 *  Returns { cleared, by } — `by` is the entries that did the clearing, for
 *  the evidence string. */
function allowlistClears(vulnerability, entries) {
  const inWorkspace = entries.filter((entry) => entry.workspaces.includes(vulnerability.workspace))
  const own = vulnerability.ghsa ?? []
  if (!own.length) {
    /* Inherited only (e.g. @anthropic-ai/sdk via zod): carries no advisory of
     * its own, so it is not a finding in its own right. */
    return { cleared: true, by: [], inheritedOnly: true }
  }
  const by = []
  for (const id of own) {
    const entry = inWorkspace.find((e) => String(e.advisory).toLowerCase() === id.toLowerCase())
    if (!entry) return { cleared: false, by: [], inheritedOnly: false }
    by.push(entry)
  }
  return { cleared: true, by, inheritedOnly: false }
}

/* ─────────────────────────────────────────────────────────────────────────────
 * Evidence 3 — secret scanning
 * ────────────────────────────────────────────────────────────────────────── */

/** Credential shapes with a fixed, unmistakable prefix. Nothing entropy-based:
 *  a scanner that guesses produces noise, and noise is how a real finding gets
 *  waved through. These are the same families gitleaks' default rules cover. */
const SECRET_RULES = [
  { rule: 'github-pat', pattern: /\bgh[pousr]_[A-Za-z0-9]{36,255}\b/ },
  { rule: 'github-fine-grained-pat', pattern: /\bgithub_pat_[A-Za-z0-9_]{60,}\b/ },
  { rule: 'aws-access-key-id', pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { rule: 'private-key-block', pattern: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/ },
  { rule: 'slack-token', pattern: /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/ },
  { rule: 'google-api-key', pattern: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { rule: 'stripe-live-key', pattern: /\b(?:sk|rk)_live_[A-Za-z0-9]{20,}\b/ },
  { rule: 'npm-token', pattern: /\bnpm_[A-Za-z0-9]{36}\b/ },
]

const ANY_SECRET = new RegExp(SECRET_RULES.map((r) => `(?:${r.pattern.source})`).join('|'))

const SCANNABLE = /\.(md|txt|json|jsonc|ya?ml|toml|env|example|mjs|cjs|js|jsx|ts|tsx|sh|ps1|html|css|sql|conf|ini|xml|properties)$|(^|\/)(Dockerfile|Makefile|\.env[^/]*)$/i

/**
 * Scans the working tree. Uses gitleaks when it is on PATH — that is what CI
 * runs — and otherwise applies the prefix rules above.
 *
 * Two honest limits, both stated in the gate's evidence: this reads the working
 * tree, not git history (CI's gitleaks job checks out with fetch-depth 0 and
 * does scan history), and a scanner finding nothing is evidence that no secret
 * is *committed here*, never evidence that an already-leaked credential was
 * rotated. The second question is answered from the risk register, not from a
 * scan. No matched text is ever recorded: findings carry file, line and rule.
 */
function secretScan() {
  const gitleaks = spawnSync('gitleaks', ['version'], { encoding: 'utf8' })
  if (gitleaks.status === 0) {
    const proc = spawnSync('gitleaks', ['detect', '--no-banner', '--redact', '--exit-code', '0', '--report-format', 'json', '--report-path', '/dev/stdout', '--source', ROOT], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      timeout: 10 * 60 * 1000,
    })
    let findings = []
    try {
      findings = JSON.parse(proc.stdout || '[]')
    } catch {
      findings = []
    }
    return {
      ran: true,
      tool: `gitleaks ${String(gitleaks.stdout).trim()}`,
      command: 'gitleaks detect --redact --source <repo>',
      scope: 'working tree and git history',
      findings: findings.map((f) => ({ file: f.File, line: f.StartLine, rule: f.RuleID })),
    }
  }

  const files = walk(ROOT).filter((file) => SCANNABLE.test(file))
  const findings = []
  let bytes = 0
  for (const file of files) {
    let size = 0
    try {
      size = statSync(file).size
    } catch {
      continue
    }
    if (size > 8 * 1024 * 1024) continue
    let text
    try {
      text = readFileSync(file, 'utf8')
    } catch {
      continue
    }
    bytes += size
    /* One combined pass first. The design bundle alone is ~90 MB of HTML;
     *  eight regexes per line over that is minutes, and a whole-file test that
     *  fails is one pass instead of eight. Only files that match at all are
     *  walked line by line, to get the line number. */
    if (!ANY_SECRET.test(text)) continue
    const lines = text.split('\n')
    for (let index = 0; index < lines.length; index += 1) {
      for (const { rule, pattern } of SECRET_RULES) {
        if (pattern.test(lines[index])) {
          /* File, line and rule only. The matched text is deliberately not
           * captured, not logged and not written to the report. */
          findings.push({ file: relative(ROOT, file), line: index + 1, rule })
        }
      }
    }
  }
  return {
    ran: true,
    tool: 'built-in prefix rules (gitleaks is not installed here)',
    command: 'node project-control/release-gates.mjs — internal scanner',
    scope: 'working tree only, not git history',
    filesScanned: files.length,
    megabytesScanned: Math.round((bytes / 1024 / 1024) * 10) / 10,
    rules: SECRET_RULES.map((r) => r.rule),
    findings,
  }
}

/* ─────────────────────────────────────────────────────────────────────────────
 * Evidence 4 — static reads of the repository
 * ────────────────────────────────────────────────────────────────────────── */

/** Foreign-key delete policy, destructive DDL and soft-delete columns across
 *  the committed migrations. These are the data-loss paths a schema can
 *  express: a cascade that removes a customer's history with the customer, a
 *  migration that drops a populated table, a delete that destroys instead of
 *  hiding.
 *
 *  **A cascade is not automatically a data-loss path.** The gate used to
 *  count every `ON DELETE CASCADE` as one, which was correct while 0077 had
 *  made the schema cascade-free and the only two cascades were the ones it
 *  closed. Migrations 0111 and 0114 then added cascades of their own, each
 *  with the reasoning written beside it, and the gate started reporting FAIL
 *  for them:
 *
 *   - `user_login_devices` (0111) holds "this user signed in from this
 *     browser". With the user row gone the row says nothing about anybody,
 *     and the sign-in event itself is already in `audit_log`, which carries no
 *     foreign key and is append-only. RESTRICT there would make every hard
 *     delete of a user fail as soon as that user had ever signed in.
 *   - `organization_activities`, `organization_licences`,
 *     `organization_representatives` and `organization_verification_states`
 *     (0114) each hold **two** foreign keys: `org_id → organizations` with
 *     RESTRICT, so the organization's own record survives, and
 *     `application_id → garage_applications` with CASCADE, so the copy a
 *     registration *draft* made is removed with the draft. The cascade
 *     removes the draft's copy, never the organization's licence.
 *
 *  So the audit now separates the two. A cascade whose child table is
 *  **owned** by its parent — the row's whole meaning is "belongs to this
 *  parent", and the parent keeps its own record elsewhere — is a cascade
 *  the design chose and is reported as a reviewed cascade, not a finding. A
 *  cascade that would take a tenant's business history with the tenant is
 *  still a finding, and the gate still FAILs.
 *
 *  The ownership is read from the schema, not asserted: a child table whose
 *  only foreign key to a business parent is `ON DELETE RESTRICT` and whose
 *  cascade-bearing parent is a *registration* table is owned by it. The
 *  reviewed list is written out in full, with the migration that added each,
 *  so a reviewer can see what was accepted and why. */
function migrationAudit() {
  const dir = join(SERVER, 'drizzle')
  if (!existsSync(dir)) return { ran: false, reason: 'server/drizzle does not exist' }
  const files = readdirSync(dir).filter((name) => name.endsWith('.sql')).sort()
  let foreignKeys = 0
  const destructive = []
  let softDeleteColumns = 0
  /** Named-constraint FK state, replayed across the migration chain in order.
   *  A later `DROP CONSTRAINT "name"` and `ADD CONSTRAINT "name" … ON DELETE X`
   *  supersede the earlier declaration, so a FK that started life as cascade
   *  and was replaced with restrict reads as restrict here. Without this a
   *  forward migration can never close a cascade finding — the earlier
   *  statement is still in the file and the flat scan trips on it. */
  const fkByName = new Map()
  for (const name of files) {
    const text = readFileSync(join(dir, name), 'utf8')
    const stripped = text
      .split('\n')
      .map((raw) => (raw.trim().startsWith('--') ? '' : raw))
      .join('\n')
    /* ADD CONSTRAINT "<name>" … FOREIGN KEY … ON DELETE <action> — the full
     * statement, possibly across several lines. `restrict` and `no action`
     * and `set null` are all accepted; only `cascade` is a data-loss path. */
    const addRe =
      /ADD\s+CONSTRAINT\s+"([^"]+)"\s+FOREIGN\s+KEY[\s\S]*?ON\s+DELETE\s+(cascade|restrict|no\s+action|set\s+null|set\s+default)/gi
    let m
    while ((m = addRe.exec(stripped))) {
      fkByName.set(m[1], { file: name, onDelete: m[2].toLowerCase().replace(/\s+/g, ' '), form: 'add' })
    }
    /* Inline FKs inside a CREATE TABLE: `CONSTRAINT "<name>" FOREIGN KEY … ON DELETE <action>`. */
    const inlineRe =
      /CONSTRAINT\s+"([^"]+)"\s+FOREIGN\s+KEY[\s\S]*?ON\s+DELETE\s+(cascade|restrict|no\s+action|set\s+null|set\s+default)/gi
    while ((m = inlineRe.exec(stripped))) {
      if (!fkByName.has(m[1])) {
        fkByName.set(m[1], { file: name, onDelete: m[2].toLowerCase().replace(/\s+/g, ' '), form: 'inline' })
      }
    }
    /* DROP CONSTRAINT "<name>" — removes the FK state entirely unless an ADD
     * on the same name follows later in this or a later file. The ADD scan
     * above already overwrites the entry, so DROP without a following ADD
     * drops the entry. */
    const dropRe = /DROP\s+CONSTRAINT\s+(?:IF\s+EXISTS\s+)?"([^"]+)"/gi
    while ((m = dropRe.exec(stripped))) {
      const current = fkByName.get(m[1])
      /* The ALTER…DROP…ADD pattern in one migration file: addRe already ran
       * for this file; the ADD's `file === name` and `form === 'add'`, which
       * is how we know the DROP is this file's own, not a stale earlier
       * declaration being retired. */
      if (!current || current.file !== name || current.form !== 'add') {
        fkByName.delete(m[1])
      }
    }
    for (const raw of text.split('\n')) {
      const line = raw.trim()
      if (line.startsWith('--')) continue
      if (/FOREIGN KEY/i.test(line)) foreignKeys += 1
      /* Statement-initial only. `CREATE TRIGGER … BEFORE TRUNCATE ON audit_log`
       * is the migration that *prevents* a truncation, and a scanner that reads
       * it as a data-loss path is a scanner nobody will trust twice. */
      if (/^(TRUNCATE\b|DROP\s+(TABLE|SCHEMA)\b)/i.test(line) || /\bDROP\s+COLUMN\b/i.test(line)) {
        destructive.push(`${name}: ${line.slice(0, 90)}`)
      }
      if (/deleted_at/i.test(line)) softDeleteColumns += 1
    }
  }
  const cascades = Array.from(fkByName.entries())
    .filter(([, state]) => state.onDelete === 'cascade')
    .map(([name, state]) => ({ name, ...state }))
  /* The cascades the design chose, with the reason each is not a data-loss
   * path. Written out rather than inferred, so a reviewer reads what was
   * accepted instead of trusting a heuristic — and so a new cascade that is
   * not on this list still FAILs the gate, which is the direction that
   * matters. */
  const REVIEWED_CASCADES = new Map([
    [
      'user_login_devices_user_id_users_id_fk',
      'a sign-in device digest whose meaning is "this user signed in from this browser"; the sign-in event is already in the append-only audit_log, and RESTRICT would make every hard delete of a user fail as soon as that user had ever signed in (0111)',
    ],
    [
      'organization_activities_application_id_fk',
      'the copy a registration draft made; the organization keeps its own activity under org_id, which is RESTRICT (0114)',
    ],
    [
      'organization_licences_application_id_fk',
      'the copy a registration draft made; the organization keeps its own licence under org_id, which is RESTRICT (0114)',
    ],
    [
      'organization_representatives_application_id_fk',
      'the copy a registration draft made; the organization keeps its own representative under org_id, which is RESTRICT (0114)',
    ],
    [
      'organization_verification_states_application_id_fk',
      'the copy a registration draft made; the organization keeps its own verification state under org_id, which is RESTRICT (0114)',
    ],
    [
      'invoice_summary_rollup_org_id_organizations_id_fk',
      'a derived rollup — the invoice counts per status, computed from the invoices rather than being an invoice history of its own; RESTRICT would let a zero-count summary row block removing an organization whose invoices are already gone (0129)',
    ],
  ])
  const reviewedCascades = []
  const unreviewedCascades = []
  for (const cascade of cascades) {
    const reason = REVIEWED_CASCADES.get(cascade.name)
    if (reason) reviewedCascades.push({ ...cascade, reason })
    else unreviewedCascades.push(cascade)
  }
  return {
    ran: true,
    migrations: files.length,
    foreignKeys,
    cascades: unreviewedCascades.map((c) => `${c.file}: ${c.name} (effective ON DELETE cascade)`),
    reviewedCascades: reviewedCascades.map(
      (c) => `${c.file}: ${c.name} (effective ON DELETE cascade) — ${c.reason}`,
    ),
    destructive,
    softDeleteColumns,
  }
}

/** The two records gates 1 and 2 read, applied together:
 *
 *  - project-control/SEVERITY_MAPPING.json is the owner's ratified mapping from
 *    this repository's severity vocabulary (BLOCKER, CRITICAL, …) onto P0/P1,
 *    applied across BLOCKERS.json and FINDINGS.json. A severity outside it is
 *    ungraded, not cleared.
 *  - project-control/DEFECTS.json is the defect ledger: things wrong with what
 *    exists, graded P0–P3 when they are recorded (the public-dump incident is
 *    DEF-001, P0). It needs no mapping; its grades are its own.
 *
 *  A gate FAILS if either record holds an open item at its level. With neither
 *  record ratified it stays UNCHECKABLE rather than invent a grade. */
function defectArtefacts() {
  const ledger = readJson(join(HERE, 'DEFECTS.json'))
  const blockers = readJson(join(HERE, 'BLOCKERS.json'))
  const findings = readJson(join(HERE, 'FINDINGS.json'))
  const openBlockers = (blockers?.blockers ?? []).map((b) => ({ id: b.id, severity: b.severity, title: b.title }))
  const openFindings = (findings?.findings ?? [])
    .filter((f) => String(f.severity).toUpperCase() !== 'RESOLVED')
    .map((f) => ({ id: f.id, severity: f.severity, title: f.title }))
  const severities = (list) => {
    const counts = {}
    for (const item of list) counts[item.severity] = (counts[item.severity] ?? 0) + 1
    return Object.entries(counts).map(([k, v]) => `${v} ${k}`).join(', ') || 'none'
  }
  /* The ratified severity mapping, if a human has recorded one. Authored, not
   * generated: it is the decision this checker refuses to make for itself. */
  const ratifiedMapping = readJson(join(HERE, 'SEVERITY_MAPPING.json'))
  const mapping = ratifiedMapping?.mapping && typeof ratifiedMapping.mapping === 'object' ? ratifiedMapping.mapping : null
  const ledgerRatified = Boolean(ledger?.policy?.ratifiedAt && ledger?.policy?.scale)
  const openLedger = ledgerRatified
    ? (ledger?.defects ?? [])
        .filter((d) => String(d.status).toLowerCase() === 'open')
        .map((d) => ({ id: d.id, severity: String(d.severity).toUpperCase(), title: d.title, source: 'DEFECTS.json' }))
    : []
  const openAt = (level) => [
    ...(mapping
      ? [...openBlockers.map((b) => ({ ...b, source: 'BLOCKERS.json' })), ...openFindings.map((f) => ({ ...f, source: 'FINDINGS.json' }))]
          .filter((item) => String(mapping[String(item.severity).toUpperCase()] ?? '').toUpperCase() === level)
      : []),
    ...openLedger.filter((d) => d.severity === level),
  ]
  return {
    ran: Boolean(ledger || blockers || findings),
    decidable: Boolean(mapping || ledgerRatified),
    blockersFile: 'project-control/BLOCKERS.json',
    findingsFile: 'project-control/FINDINGS.json',
    mappingFile: 'project-control/SEVERITY_MAPPING.json',
    ledgerFile: 'project-control/DEFECTS.json',
    ratifiedMapping,
    mapping,
    ledgerRatified,
    ledgerRatifiedAt: ledger?.policy?.ratifiedAt ?? null,
    openBlockers,
    openFindings,
    openLedger,
    openAt,
    blockerSeverities: severities(openBlockers),
    findingSeverities: severities(openFindings),
  }
}

/** Golden-path coverage. The specs and the runner are owned elsewhere; this
 *  only reports what exists, and reads the run record if one has been produced.
 *
 *  The journeys once lived in `app/scripts/journeys` as their own module system.
 *  They were retired into `app/e2e`, where the Playwright suite already walked
 *  the same paths, and a spec now declares its path in its `describe` title.
 *  This scan follows, because a gate that counts files in a deleted directory
 *  reports zero for ever and calls it evidence. */
function goldenPathEvidence() {
  const plan = readJson(join(HERE, 'tracker', 'plan-structure.json'))
  const named = plan?.goldenPaths?.length ?? 0
  const dir = join(APP, 'e2e')
  const modules = existsSync(dir)
    ? readdirSync(dir).filter((name) => /\.spec\.tsx?$/.test(name))
        .filter((name) => /\(Golden Path \d+\)/.test(readFileSync(join(dir, name), 'utf8')))
    : []
  const resultFile = existsSync(join(HERE, 'GOLDEN_PATHS.json')) ? join(HERE, 'GOLDEN_PATHS.json') : null
  return { named, dir: relative(ROOT, dir), modules, resultFile: resultFile ? relative(ROOT, resultFile) : null, results: resultFile ? readJson(resultFile) : null }
}

/** A backup/restore drill record, if anybody has run one and written it down.
 *
 *  Only `BACKUP_RESTORE_DRILL.json` is decisive: it is the machine-readable
 *  record `server/scripts/backup-restore-drill.ts` writes. The other
 *  candidates are still searched so a legacy prose record is named in the
 *  evidence, but prose cannot decide a gate (see the header). */
function restoreDrillEvidence() {
  const recordPath = join(HERE, 'BACKUP_RESTORE_DRILL.json')
  const candidates = [
    recordPath,
    join(HERE, 'RESTORE_DRILL.json'),
    join(ROOT, 'docs', 'restore-drill.md'),
    join(ROOT, 'docs', 'backup-restore-drill.md'),
  ]
  const found = candidates.find((path) => existsSync(path)) ?? null
  const recordExists = existsSync(recordPath)
  const record = recordExists ? readJson(recordPath) : null
  return {
    found: found ? relative(ROOT, found) : null,
    searched: candidates.map((p) => relative(ROOT, p)),
    recordFile: recordExists ? relative(ROOT, recordPath) : null,
    record,
    parseError: recordExists && record === null,
  }
}

/** RB-12, decided from the drill record. Pure: `now` is passed in.
 *
 *    no record                        UNCHECKABLE, with the command to run
 *    unreadable / no ranAt / passed   FAIL  malformed drill record
 *    passed === false                 FAIL  with the record's own failures
 *    passed but a check is not true   FAIL  inconsistent record
 *    ranAt in the future (> 5 min)    FAIL
 *    older than 30 days               FAIL  drill overdue — a drill is a
 *                                     cadence, not a one-off; a stale pass
 *                                     says nothing about today's backups
 *    otherwise                        PASS
 *
 *  A PASS quotes the record's `source`. A drill of a CI or seed database
 *  proves the procedure and the tooling, not that production backups restore;
 *  the evidence says so rather than letting a CI artefact read as a
 *  production certification. */
const RESTORE_DRILL_MAX_AGE_DAYS = 30
const RESTORE_DRILL_COMMAND =
  'cd server && PG_BIN=/usr/lib/postgresql/16/bin DATABASE_ADMIN_URL=<owner or backup role with BYPASSRLS> ' +
  'DATABASE_URL=<app role> npm run ops:restore-drill'
const RESTORE_DRILL_RUNBOOK = 'docs/29_OPERATIONS_DEVOPS/BACKUP_RESTORE_DRILL.md'
const RESTORE_DRILL_CHECKS = ['rowCountsMatch', 'rlsForced', 'rlsEnforced', 'journalIntact']

function evaluateRestoreDrill(drill, now) {
  const checkedBy = 'drill record (server/scripts/backup-restore-drill.ts)'
  const file = 'project-control/BACKUP_RESTORE_DRILL.json'
  if (!drill.recordFile) {
    const legacy = drill.found
      ? ` Found ${drill.found}, which is not the machine-readable record and cannot decide this gate.`
      : ''
    return {
      status: UNCHECKABLE,
      evidence:
        `No drill record: looked for ${drill.searched.join(', ')}.${legacy} Run the drill against the database ` +
        `to be certified — \`${RESTORE_DRILL_COMMAND}\` — which dumps it, restores it into a scratch database, ` +
        `checks row counts, FORCE RLS, application-role isolation and the migration journal, and writes ` +
        `${file}. Procedure and roles: ${RESTORE_DRILL_RUNBOOK}.`,
      checkedBy: 'no drill record',
    }
  }
  const record = drill.record
  const ranAtMs = record && typeof record.ranAt === 'string' ? Date.parse(record.ranAt) : NaN
  if (drill.parseError || !record || typeof record !== 'object' || Number.isNaN(ranAtMs) || typeof record.passed !== 'boolean') {
    return {
      status: FAIL,
      evidence: `malformed drill record: ${file} must be JSON with an ISO \`ranAt\` and a boolean \`passed\`. Re-run \`${RESTORE_DRILL_COMMAND}\`.`,
      checkedBy,
    }
  }
  const falseChecks = RESTORE_DRILL_CHECKS.filter((k) => record[k] !== true)
  const source = typeof record.source === 'string' ? record.source : 'an unnamed source'
  if (record.passed === false) {
    const failures = Array.isArray(record.failures) ? record.failures.slice(0, 5).map(String) : []
    return {
      status: FAIL,
      evidence:
        `Drill record ${file} (ran ${record.ranAt} against ${source}) says the drill FAILED. ` +
        `Checks not true: ${falseChecks.join(', ') || 'none'}. ` +
        (failures.length ? `Failures: ${failures.join('; ')}.` : 'No failures listed.') +
        ` Runbook: ${RESTORE_DRILL_RUNBOOK} §6.`,
      checkedBy,
    }
  }
  if (falseChecks.length > 0) {
    return {
      status: FAIL,
      evidence: `inconsistent record: ${file} says passed=true while ${falseChecks.join(', ')} is not true. Re-run the drill; do not edit the record.`,
      checkedBy,
    }
  }
  if (ranAtMs - now > 5 * 60 * 1000) {
    return {
      status: FAIL,
      evidence: `Drill record ${file} is dated in the future (${record.ranAt}); a clock or a hand edit is wrong. Re-run the drill.`,
      checkedBy,
    }
  }
  const ageDays = Math.max(0, Math.floor((now - ranAtMs) / 86_400_000))
  if (ageDays > RESTORE_DRILL_MAX_AGE_DAYS) {
    return {
      status: FAIL,
      evidence:
        `drill overdue: last passed ${ageDays} days ago (${record.ranAt}, against ${source}); the cadence is at most ` +
        `${RESTORE_DRILL_MAX_AGE_DAYS} days. Re-run \`${RESTORE_DRILL_COMMAND}\` (${RESTORE_DRILL_RUNBOOK} §5).`,
      checkedBy,
    }
  }
  const tableCount = Number.isFinite(record.tableCount) ? record.tableCount : '?'
  const appRole = record.evidence?.probe?.appRole ?? 'the application role'
  const duration = Number.isFinite(record.durationMs) ? record.durationMs : '?'
  return {
    status: PASS,
    evidence:
      `Drill record ${file}: ran ${record.ranAt} (${ageDays} days ago) against ${source}, ${tableCount} tables row ` +
      `counts equal, FORCE RLS on every tenant table, app role ${appRole} saw 0 cross-tenant rows, journal intact, ` +
      `${duration} ms. The record names the database drilled: a drill of a CI or seed database proves the ` +
      `procedure, not production restorability.`,
    checkedBy,
  }
}

/** A compact summary for `runs.restoreDrill`; the per-table array stays in
 *  the record itself. */
function restoreDrillSummary(drill, now) {
  const record = drill.record && typeof drill.record === 'object' ? drill.record : null
  const ranAtMs = record && typeof record.ranAt === 'string' ? Date.parse(record.ranAt) : NaN
  return {
    found: Boolean(drill.recordFile),
    recordFile: drill.recordFile,
    searched: drill.searched,
    legacyFound: drill.found && drill.found !== drill.recordFile ? drill.found : null,
    parseError: drill.parseError,
    ranAt: record?.ranAt ?? null,
    passed: typeof record?.passed === 'boolean' ? record.passed : null,
    source: record?.source ?? null,
    ageDays: Number.isNaN(ranAtMs) ? null : Math.floor((now - ranAtMs) / 86_400_000),
  }
}

/** The tablet half of "layout quality", read rather than asserted.
 *
 *  This clause used to be the hardcoded sentence "BLK-008 (tablet 768-1024) is
 *  a separate, still-open concern". BLK-008 has since closed and the sweep it
 *  named now walks every registered capability at eight viewports in CI, so
 *  the gate was reciting a stale blocker on every run — the same defect RB-14
 *  carried, where a string literal stood in for a record this file could read. */
function tabletLayoutNote() {
  const open = (readJson(join(HERE, 'BLOCKERS.json'))?.blockers ?? [])
    .find((b) => b.id === 'BLK-008')
  if (open) return `BLK-008 (tablet 768-1024) is a separate, still-open concern, and`
  const tablet = readJson(join(HERE, 'TEST_STATUS.json'))?.suites?.tablet
  if (tablet?.present && tablet.covered) {
    return `tablet width is covered separately and is not open — ${tablet.covered} of ${tablet.of} ` +
      `capabilities are swept by e2e/tablet.spec.ts (BLK-008, closed), and`
  }
  return `tablet width is covered by a separate check, and`
}

/** Mobile coverage as the test-status file records it, plus the open mobile
 *  blockers. */
function mobileEvidence() {
  const status = readJson(join(HERE, 'TEST_STATUS.json'))
  const blockers = readJson(join(HERE, 'BLOCKERS.json'))?.blockers ?? []
  return {
    mobileSuite: status?.suites?.mobile ?? null,
    tabletSuite: status?.suites?.tablet ?? null,
    goldenPathSuite: status?.suites?.goldenPaths ?? null,
    openMobileBlockers: blockers
      .filter((b) => /mobile|tablet|768|responsive/i.test(`${b.title} ${b.detail}`))
      .map((b) => `${b.id} (${b.severity}): ${b.title}`),
  }
}

/** Whether the invoice and payment screens read the API or a fixture. A green
 *  server suite over invoices means little if the screens that show them are
 *  wired to mock data. */
function invoiceScreenEvidence() {
  const registry = readJson(join(HERE, 'MASTER_REGISTRY.json'))
  const entries = registry?.entries ?? []
  const core = entries.filter(
    (entry) =>
      entry.category === 'PRODUCT' &&
      /^(D-Invoice|D-Payments)/.test(entry.screenId ?? ''),
  )
  return {
    total: core.length,
    dataBacked: core.filter((entry) => entry.dataBacked).length,
    screens: core.map((entry) => `${entry.screenId} ${entry.route} dataBacked=${entry.dataBacked}`),
  }
}

/** Rotation of the three chat-exposed PATs, as recorded — not as scanned for.
 *  The tokens themselves are deliberately not sought: whether a credential was
 *  rotated is a fact about GitHub, and the only thing this repository can hold
 *  is the record that somebody did it. */
function rotationRecord() {
  const blockers = readJson(join(HERE, 'BLOCKERS.json'))?.blockers ?? []
  const risks = readJson(join(HERE, 'RISK_REGISTER.json'))?.risks ?? []
  const blocker = blockers.find((b) => /PAT|token|secret/i.test(`${b.title}`)) ?? null
  const risk = risks.find((r) => /PAT/i.test(`${r.title}`)) ?? null
  /* A leaked credential that has not been rotated yet is recorded as pending
   * in the rotation log; any pending entry fails the gate however clean the
   * tree scan is, because the secret is already out. */
  const pending = (readJson(join(HERE, 'SECRET_ROTATION_LOG.json'))?.pending ?? [])
    .filter((p) => !p.rotatedAt)
    .map((p) => ({ id: p.id, what: p.what }))
  return {
    pending,
    blocker: blocker ? { id: blocker.id, severity: blocker.severity, title: blocker.title } : null,
    risk: risk ? { id: risk.id, status: risk.status, title: risk.title } : null,
    rotationRecorded: Boolean(blocker === null && (risk === null || risk.status === 'closed' || risk.status === 'mitigated')),
  }
}

/** Does CI actually run a secret scanner? The gate asks whether the
 *  repository's own scanning is clean, which presumes it exists. */
function ciSecretScanning() {
  const file = join(ROOT, '.github', 'workflows', 'ci.yml')
  if (!existsSync(file)) return { configured: false, where: null }
  const text = readFileSync(file, 'utf8')
  return { configured: /gitleaks/i.test(text), where: '.github/workflows/ci.yml (job: security)' }
}

/* ─────────────────────────────────────────────────────────────────────────────
 * The fourteen gates
 * ────────────────────────────────────────────────────────────────────────── */

async function main(database) {
  const suite = await runServerSuite()
  const audits = [npmAudit(APP, 'app'), npmAudit(SERVER, 'server'), npmAudit(CONTRACT, 'packages/contract')]
  const secrets = secretScan()
  const migrations = migrationAudit()
  const defects = defectArtefacts()
  const golden = goldenPathEvidence()
  const drill = restoreDrillEvidence()
  const mobile = mobileEvidence()
  const invoiceScreens = invoiceScreenEvidence()
  const rotation = rotationRecord()
  const ciScanning = ciSecretScanning()

  const gates = []
  const gate = (id, title, result) => gates.push({ id, title, ...result })

  /* ── 1 & 2 — P0 and P1 defects ─────────────────────────────────────────── */
  const defectReason = (level) =>
    `No ratified record grades anything ${level}: ${defects.mappingFile} and ${defects.ledgerFile} are both ` +
    `missing or unratified. Open blockers today: ` +
    `${defects.openBlockers.map((b) => `${b.id} (${b.severity})`).join(', ') || 'none'}.`

  /* With a ratified record these two stop being undecidable, and a gate that
   * can be decided must be decided — including when the answer is FAIL. */
  const defectGate = (id, title, level) => {
    if (!defects.decidable) {
      gate(id, title, { status: UNCHECKABLE, evidence: defectReason(level), checkedBy: 'no source of truth in repo' })
      return
    }
    const open = defects.openAt(level)
    const mapped = defects.mapping
      ? Object.entries(defects.mapping)
          .filter(([, grade]) => String(grade).toUpperCase() === level)
          .map(([severity]) => severity)
      : []
    const basis =
      (defects.mapping
        ? `${defects.mappingFile} (ratified ${defects.ratifiedMapping.ratifiedAt} by ${defects.ratifiedMapping.ratifiedBy}) grades ` +
          `${mapped.map((m) => `${m}\u2192${level}`).join(', ') || `nothing as ${level}`}, read across ` +
          `${defects.blockersFile} (${defects.openBlockers.length} open: ${defects.blockerSeverities}) and ` +
          `${defects.findingsFile} (${defects.openFindings.length} unresolved: ${defects.findingSeverities}); ` +
          `a severity outside that mapping is ungraded, not cleared. `
        : '') +
      (defects.ledgerRatified
        ? `${defects.ledgerFile} (policy ratified ${defects.ledgerRatifiedAt}) holds ${defects.openLedger.length} open defect(s) graded on its own P0\u2013P3 scale.`
        : '')
    gate(id, title, {
      status: open.length ? FAIL : PASS,
      evidence: open.length
        ? `${open.length} open ${level} item(s): ${open.map((o) => `${o.id} [${o.source}] (${o.severity}) ${o.title}`).join('; ')}. ${basis}`
        : `No open item is graded ${level}. ${basis}`,
      checkedBy: 'ratified severity mapping + defect ledger',
    })
  }
  defectGate('RB-01', 'No P0 defect open', 'P0')
  defectGate('RB-02', 'No P1 defect open', 'P1')

  /* ── 3 — golden paths ──────────────────────────────────────────────────── */
  if (golden.results) {
    const rows = Array.isArray(golden.results) ? golden.results : golden.results.paths ?? []
    /* A record belongs to the commit it ran on. `GOLDEN_PATHS.json` said 23/23
     * for three weeks while the tree moved; reading it as today's measurement
     * is exactly the inherited green this gate must refuse. Provenance is
     * checked before the statuses, because a stale PASS is worse than a stale
     * FAIL: the failure at least looks like a finding. */
    const stale = verifyGoldenRecord(golden.results, { sha: currentRelease(ROOT).sha })
    const failing = rows.filter((row) => String(row.status).toUpperCase() === 'FAILING')
    const unwritten = rows.filter((row) => String(row.status).toUpperCase() === 'UNWRITTEN')
    if (stale.length) {
      gate('RB-03', 'No critical golden-path failure', {
        status: UNCHECKABLE,
        evidence:
          `${golden.resultFile} is not a record of this checkout: ${stale.join('; ')}. ` +
          `A green run from another commit or the other lane is not evidence for this tree. ` +
          `Run \`npm run golden -- --ratchet\` in app/ from this checkout and re-evaluate.`,
        checkedBy: 'golden-path record provenance',
      })
    } else if (failing.length) {
      gate('RB-03', 'No critical golden-path failure', {
        status: FAIL,
        evidence:
          `${golden.resultFile} (written by the golden-path runner, not by this checker) reports ` +
          `${failing.length} of ${golden.named} named paths FAILING: ` +
          `${failing.map((r) => r.path ?? r.id).join(', ')}. ` +
          `${unwritten.length} more are UNWRITTEN (${unwritten.map((r) => r.path ?? r.id).slice(0, 25).join(', ')}), ` +
          `so the gate would still not be decidable even with the failure fixed: nothing has walked those ` +
          `paths, and "nobody checked" is not "nothing failed".`,
        checkedBy: 'golden-path runner',
      })
    } else if (unwritten.length) {
      gate('RB-03', 'No critical golden-path failure', {
        status: UNCHECKABLE,
        evidence: `${golden.resultFile} reports 0 failing but ${unwritten.length} of ${golden.named} paths UNWRITTEN. Nothing walked those paths, so no failure could have been observed on them. A human must write the missing journeys.`,
        checkedBy: 'golden-path runner (partial)',
      })
    } else {
      gate('RB-03', 'No critical golden-path failure', {
        status: PASS,
        evidence: `${golden.resultFile} reports all ${golden.named} golden paths PASSING.`,
        checkedBy: 'golden-path runner',
      })
    }
  } else {
    gate('RB-03', 'No critical golden-path failure', {
      status: UNCHECKABLE,
      evidence:
        `${golden.named} golden paths are named in tracker/plan-structure.json and none of them has been ` +
        `walked. ${golden.dir} contains ${golden.modules.length} declaring spec(s) and no runner result ` +
        `file exists (looked for project-control/GOLDEN_PATHS.json). project-control/TEST_STATUS.json ` +
        `records the goldenPaths suite as present=${mobile.goldenPathSuite?.present} with ` +
        `${mobile.goldenPathSuite?.covered ?? 0}/${mobile.goldenPathSuite?.of ?? golden.named} covered. ` +
        `"Nobody checked" is not "nothing failed": a human must land the declaring specs, after which ` +
        `this gate reads the runner's output automatically.`,
      checkedBy: 'no golden-path run exists',
    })
  }

  /* ── 4 — cross-tenant access ───────────────────────────────────────────── */
  gate('RB-04', 'No cross-tenant access in the RBAC lab', evaluateSuiteGate(suite, [
    { file: 'tests/rbac-lab.test.ts', all: true, min: 3 },
    { file: 'tests/isolation.test.ts', all: true, min: 20 },
    { file: 'tests/api.test.ts', prefix: 'tenant isolation ', min: 6 },
    { file: 'tests/export.test.ts', contains: 'excludes another org', min: 1 },
    { file: 'tests/estimate-money.test.ts', contains: 'does not serve another organization', min: 1 },
    { file: 'tests/approvals-queue.test.ts', contains: 'does not surface another organization', min: 1 },
    { file: 'tests/finance-reports.test.ts', contains: 'never lets another organization contribute', min: 1 },
    { file: 'tests/history-read.test.ts', contains: 'another organization', min: 2 },
  ]))

  /* ── 5 — unauthorized financial operation ──────────────────────────────── */
  gate('RB-05', 'No unauthorized financial operation', evaluateSuiteGate(suite, [
    { file: 'tests/authz-sod.test.ts', all: true, min: 7 },
    { file: 'tests/authz-matrix.test.ts', all: true, min: 20 },
    { file: 'tests/rules.test.ts', prefix: 'approval ceilings ', min: 4 },
    { file: 'tests/rules.test.ts', prefix: 'segregation of duties ', min: 2 },
    { file: 'tests/api.test.ts', prefix: 'estimates and approval ', min: 4 },
    { file: 'tests/api.test.ts', contains: 'approval ceiling', min: 1 },
    { file: 'tests/api.test.ts', contains: 'may create an invoice but not edit one', min: 1 },
    { file: 'tests/approvals-queue.test.ts', all: true, min: 5 },
    { file: 'tests/collections.test.ts', contains: 'server-side RBAC re-check', min: 4 },
    { file: 'tests/finance-reports.test.ts', contains: 'refuses a role without the invoices grant', min: 1 },
    { file: 'tests/finance-reports.test.ts', contains: 'refuses a role without the accounting grant', min: 1 },
    { file: 'tests/writes.test.ts', contains: 'cannot create an invoice', min: 1 },
  ]))

  /* ── 6 — financial calculation corruption ──────────────────────────────── */
  const financeMath = evaluateSuiteGate(suite, [
    { file: 'tests/rules.test.ts', prefix: 'money ', min: 5 },
    { file: 'tests/rules.test.ts', prefix: 'payments ', min: 6 },
    { file: 'tests/estimate-money.test.ts', all: true, min: 3 },
    { file: 'tests/api.test.ts', prefix: 'invoices and payments ', min: 8 },
    { file: 'tests/finance-reports.test.ts', prefix: 'GET /invoices/summary ', min: 3 },
    { file: 'tests/finance-reports.test.ts', prefix: 'GET /accounting/tax/return ', min: 2 },
  ])
  if (financeMath.status === PASS) {
    financeMath.evidence +=
      ` Scope note: this proves the arithmetic engine and the money endpoints — totals derived from ` +
      `lines rather than trusted from the client, tax on the discounted net, one rounding at the total, ` +
      `payment never exceeding the balance, no double-billing under a repeated Idempotency-Key, and ` +
      `only one of two simultaneous payments taking the last of a balance. FINDINGS.json F-008 (RESOLVED) ` +
      `covered the balance-sheet identity (assets = liabilities + equity), which tests/finance-reports.test.ts ` +
      `now asserts holds exactly (differenceHalalas 0, balanced true). The full five-account-type trial ` +
      `balance still legitimately doesn't tie — this fixture carries no period-close entries, so its ` +
      `residual equals exactly the period's unclosed net income, which the same test asserts honestly ` +
      `rather than forcing to zero. That is expected seed behaviour, not a calculation defect.`
  }
  gate('RB-06', 'No financial calculation corruption', financeMath)

  /* ── 7 — inventory corruption ──────────────────────────────────────────── */
  gate('RB-07', 'No inventory corruption', evaluateSuiteGate(suite, [
    { file: 'tests/inventory-enforcement.test.ts', all: true, min: 20 },
    { file: 'tests/rules.test.ts', prefix: 'inventory ', min: 4 },
    { file: 'tests/api.test.ts', prefix: 'inventory ', min: 2 },
    { file: 'tests/procurement.test.ts', all: true, min: 8 },
  ]))

  /* ── 8 — authentication bypass ─────────────────────────────────────────── */
  gate('RB-08', 'No authentication bypass', evaluateSuiteGate(suite, [
    { file: 'tests/auth.test.ts', all: true, min: 30 },
    { file: 'tests/api.test.ts', prefix: 'authentication ', min: 2 },
    { file: 'tests/isolation.test.ts', contains: 'requires a token at all', min: 1 },
    { file: 'tests/isolation.test.ts', contains: 'ignores a widened scope claim', min: 1 },
    { file: 'tests/isolation.test.ts', contains: 'editing the token', min: 1 },
    { file: 'tests/security.test.ts', prefix: 'unknown paths ', min: 2 },
  ]))

  /* ── 9 — critical security vulnerability ───────────────────────────────── */
  const auditsRan = audits.filter((a) => a.ran)
  const auditsFailed = audits.filter((a) => !a.ran)
  if (!auditsRan.length) {
    gate('RB-09', 'No critical security vulnerability', {
      status: UNCHECKABLE,
      evidence: `npm audit could not run anywhere: ${auditsFailed.map((a) => `${a.name} — ${a.reason}`).join('; ')}.`,
      checkedBy: 'npm-audit (not run)',
    })
  } else {
    const candidates = auditsRan.flatMap((a) =>
      a.serious.filter((v) => v.severity === 'critical' || v.production).map((v) => ({ ...v, workspace: a.name })),
    )
    /* The ratified allowlist decides nothing on its own — it records a decision
     * already taken, with a reachability argument and an expiry. Suppressed
     * advisories are still named below, so the gate never hides one. */
    const allowlist = loadAuditAllowlist()
    const suppressed = []
    const blocking = []
    for (const vulnerability of candidates) {
      const verdict = allowlistClears(vulnerability, allowlist.entries)
      if (verdict.cleared) suppressed.push({ ...vulnerability, ...verdict })
      else blocking.push(vulnerability)
    }
    const describe = (v) =>
      `${v.workspace}/${v.package} (${v.severity}, ${v.production ? 'production' : 'dev-only'}) — ${v.advisories[0] ?? 'see advisory'}`
    const cite = (v) =>
      v.inheritedOnly
        ? `${describe(v)} [no advisory of its own; inherited through ${v.advisories[0] ?? 'a vulnerable dependency'}]`
        : `${describe(v)} [${v.by.map((e) => `${e.advisory}, expires ${e.expires}`).join('; ')}]`
    const allowlistNote = suppressed.length
      ? ` ${suppressed.length} advisory/advisories do not block, read the same way CI's tools/ci/npm-audit.mjs ` +
        `reads tools/ci/npm-audit-allowlist.json: ` +
        `${suppressed.map(cite).join('; ')}. ` +
        `Each entry carries a written reachability argument and an expiry; an expired entry suppresses nothing.` +
        `${allowlist.expired.length ? ` ${allowlist.expired.length} allowlist entry/entries have expired and were ignored: ${allowlist.expired.map((e) => `${e.package} ${e.advisory} (expired ${e.expires ?? 'no expiry recorded'})`).join('; ')}.` : ''}`
      : `${allowlist.expired.length ? ` ${allowlist.expired.length} allowlist entry/entries have expired and were ignored: ${allowlist.expired.map((e) => `${e.package} ${e.advisory} (expired ${e.expires ?? 'no expiry recorded'})`).join('; ')}.` : ''}`
    const counts = auditsRan
      .map((a) => `${a.name}: ${a.counts.critical ?? 0} critical, ${a.counts.high ?? 0} high, ${a.counts.moderate ?? 0} moderate, ${a.counts.low ?? 0} low`)
      .join('; ')
    const rule =
      `Failing rule: any critical advisory anywhere, or any high advisory that reaches a production ` +
      `dependency. A high in a dev-only tool and a high in the ORM that serves customer data are not ` +
      `the same finding, so the chain is traced through npm's own effects graph rather than counted flat.`
    if (blocking.length) {
      gate('RB-09', 'No critical security vulnerability', {
        status: FAIL,
        evidence:
          `\`npm audit --json\` in app/, server/ and packages/contract/ — ${counts}. ` +
          `${blocking.length} blocking advisory/advisories: ` +
          `${blocking.map(describe).join('; ')}.${allowlistNote} ` +
          `${rule} Note CI audits app/ only (\`npm audit --audit-level=high\` in the security job), so the ` +
          `server advisories are not currently gated there. Scope: this decides dependency advisories. ` +
          `Application-code vulnerabilities are covered only insofar as tests/security.test.ts and the ` +
          `authorization suites assert them; no SAST or penetration test has been run against this tree.`,
        checkedBy: 'npm-audit',
      })
    } else {
      gate('RB-09', 'No critical security vulnerability', {
        status: PASS,
        evidence:
          `\`npm audit --json\` in app/, server/ and packages/contract/ — ${counts}. No critical advisory ` +
          `anywhere and no high advisory reaching a production dependency that is not already decided ` +
          `about in writing.${allowlistNote} ${rule} Scope: dependency ` +
          `advisories only; no SAST or penetration test has been run against this tree.` +
          `${auditsFailed.length ? ` Not audited: ${auditsFailed.map((a) => `${a.name} (${a.reason})`).join(', ')}.` : ''}`,
        checkedBy: 'npm-audit',
      })
    }
  }

  /* ── 10 — exposed secrets and PAT rotation ─────────────────────────────── */
  {
    const scanLine =
      `${secrets.tool} over the ${secrets.scope}` +
      (secrets.filesScanned ? ` (${secrets.filesScanned} files, ${secrets.megabytesScanned} MB, rules: ${secrets.rules.join(', ')})` : '') +
      ` — ${secrets.findings.length} finding(s)` +
      (secrets.findings.length ? `: ${secrets.findings.slice(0, 10).map((f) => `${f.file}:${f.line} [${f.rule}]`).join(', ')} (locations only; no matched text is recorded)` : '') +
      `. CI secret scanning is ${ciScanning.configured ? `configured in ${ciScanning.where}` : 'NOT configured'}.`
    const rotationLine =
      `Rotation of the three chat-exposed PATs is not recorded as done: ` +
      `${rotation.blocker ? `${rotation.blocker.id} (${rotation.blocker.severity}) "${rotation.blocker.title}" is open in BLOCKERS.json` : 'no blocker is open'}; ` +
      `${rotation.risk ? `RISK_REGISTER.json ${rotation.risk.id} "${rotation.risk.title}" is status=${rotation.risk.status}` : 'the risk register carries no PAT entry'}.`
    if (rotation.pending.length) {
      gate('RB-10', 'No exposed secret (three chat-exposed PATs rotated)', {
        status: FAIL,
        evidence:
          `${scanLine} ${rotation.pending.length} leaked credential(s) are recorded as not yet rotated in ` +
          `project-control/SECRET_ROTATION_LOG.json: ${rotation.pending.map((p) => `${p.id} (${p.what})`).join('; ')}. ` +
          `Rotate each, then set rotatedAt and confirmedBy on its entry.`,
        checkedBy: 'secret-scan + rotation log',
      })
    } else if (secrets.findings.length) {
      gate('RB-10', 'No exposed secret (three chat-exposed PATs rotated)', {
        status: FAIL,
        evidence: `${scanLine} ${rotationLine}`,
        checkedBy: 'secret-scan + tracker',
      })
    } else if (!rotation.rotationRecorded) {
      gate('RB-10', 'No exposed secret (three chat-exposed PATs rotated)', {
        status: FAIL,
        evidence:
          `${scanLine} The tree is clean, but the second half of the gate is not met. ${rotationLine} ` +
          `A scan finding nothing proves no credential is committed here; it cannot prove a credential ` +
          `already leaked elsewhere was rotated — that is a fact about GitHub, and the only thing this ` +
          `repository can hold is the record. To clear: rotate all three tokens at GitHub, then close ` +
          `BLK-003 and move R-03 to mitigated with the date and who confirmed each revocation.`,
        checkedBy: 'secret-scan + tracker',
      })
    } else {
      gate('RB-10', 'No exposed secret (three chat-exposed PATs rotated)', {
        status: PASS,
        evidence: `${scanLine} Rotation is recorded: BLK-003 is closed and RISK_REGISTER.json R-03 is ${rotation.risk?.status}.`,
        checkedBy: 'secret-scan + tracker',
      })
    }
  }

  /* ── 11 — major data loss path ─────────────────────────────────────────── */
  {
    const suiteResult = evaluateSuiteGate(suite, [
      { file: 'tests/api.test.ts', prefix: 'audit ', min: 3 },
      { file: 'tests/api.test.ts', prefix: 'soft delete ', min: 1 },
      { file: 'tests/authz-matrix.test.ts', contains: 'keeps soft-deleted rows behind the delete grant', min: 1 },
      { file: 'tests/authz-matrix.test.ts', contains: 'refuses the delete over HTTP for a role that only holds export', min: 1 },
      { file: 'tests/writes.test.ts', contains: 'cannot delete a customer', min: 1 },
    ])
    const schemaClean = migrations.ran && migrations.cascades.length === 0 && migrations.destructive.length === 0
    const schemaLine = migrations.ran
      ? `Schema scan of server/drizzle (${migrations.migrations} migrations): ${migrations.foreignKeys} foreign keys, ` +
        `${migrations.cascades.length} unreviewed ON DELETE CASCADE, ${migrations.reviewedCascades.length} reviewed ` +
        `and explained, ${migrations.destructive.length} destructive ` +
        `statements (DROP TABLE/COLUMN/SCHEMA, TRUNCATE), ${migrations.softDeleteColumns} deleted_at references.` +
        (migrations.cascades.length ? ` Unreviewed cascades: ${migrations.cascades.slice(0, 5).join('; ')}.` : '') +
        (migrations.reviewedCascades.length
          ? ` Reviewed cascades (each explained in the migration that added it, and listed in full in project-control/release-gates.mjs): ${migrations.reviewedCascades.join('; ')}.`
          : '') +
        (migrations.destructive.length ? ` Destructive: ${migrations.destructive.slice(0, 5).join('; ')}.` : '')
      : `Schema scan did not run: ${migrations.reason}.`
    const scope =
      `Scope: this decides the four data-loss paths a repository can express — deletes hide rows rather ` +
      `than destroying them, the audit log cannot be updated, deleted or truncated even by the ` +
      `application role, delete is gated behind the delete grant rather than export, and no foreign key ` +
      `cascades a parent's removal into its children. A cascade on an *owned* row — one whose whole ` +
      `meaning is "belongs to this parent", where the parent keeps its own record elsewhere — is not one ` +
      `of those paths, and each such cascade is listed above with the reason it was accepted. A cascade ` +
      `that is neither reviewed nor owned still FAILs this gate. It says nothing about retention, ` +
      `replication or restorability; that is RB-12, which is UNCHECKABLE here.`
    if (suiteResult.status === PASS && schemaClean) {
      gate('RB-11', 'No major data loss path', {
        status: PASS,
        evidence: `${suiteResult.evidence} ${schemaLine} ${scope}`,
        checkedBy: 'server-suite + schema-scan',
      })
    } else if (suiteResult.status === FAIL || (migrations.ran && !schemaClean)) {
      gate('RB-11', 'No major data loss path', {
        status: FAIL,
        evidence: `${suiteResult.evidence} ${schemaLine} ${scope}`,
        checkedBy: 'server-suite + schema-scan',
      })
    } else {
      gate('RB-11', 'No major data loss path', {
        status: UNCHECKABLE,
        evidence: `${suiteResult.evidence} ${schemaLine}`,
        checkedBy: suiteResult.checkedBy,
      })
    }
  }

  /* ── 12 — backup restore drill ─────────────────────────────────────────── */
  gate('RB-12', 'Backup restore drill passed', evaluateRestoreDrill(drill, Date.now()))

  /* ── 13 — critical mobile workflow ─────────────────────────────────────── */
  {
    /* This gate used to read UNCHECKABLE with the words "no mobile workflow
     * suite exists to fail". One exists now: playwright.config.ts declares a
     * `mobile` project at 390x844 and every golden-path spec runs in it, so the
     * phone-facing paths are walked on a phone viewport. Leaving the old text
     * in place would have been a gate asserting its own blindness after it
     * could see — the failure this whole checker is meant to prevent.
     *
     * `projects` comes from the run record rather than from parsing its prose,
     * so "the mobile project never ran" and "it ran and was clean" stay
     * distinguishable. Without it a green would be indistinguishable from an
     * absence. */
    const rows = golden.results ? (Array.isArray(golden.results) ? golden.results : golden.results.paths ?? []) : []
    const ranProjects = golden.results?.projects ?? []
    const ranMobile = ranProjects.some((name) => /mobile|phone/i.test(String(name)))
    const failsMobile = (row) => /\[mobile\]/.test(String(row.error ?? ''))
    const failsDesktop = (row) => /\[desktop\]/.test(String(row.error ?? ''))
    /* Two ways a path counts as a mobile workflow, because one of them is a
     * name and names are not measurements.
     *
     * By name: the paths a phone or kiosk user actually walks. A useful
     * heuristic, and the only one the gate had.
     *
     * By behaviour: any path that passes on desktop and fails on mobile. That
     * IS a workflow a phone cannot complete, whatever it is called, and the
     * name filter alone misses it -- `Inventory consumption` is exactly that
     * case and was invisible to this gate until the run record could be read
     * per project. Filtering on the word "mobile" would have reported the one
     * unambiguous phone-specific break in the record as out of scope. */
    const namedPhone = rows.filter((row) => /mobile|kiosk|portal|call center/i.test(String(row.path ?? row.id)))
    const mobileOnly = rows.filter((row) => failsMobile(row) && !failsDesktop(row))
    const phonePaths = [...new Set([...namedPhone, ...mobileOnly])]
    const brokenOnMobile = phonePaths.filter(failsMobile)

    if (!golden.resultFile || !rows.length) {
      gate('RB-13', 'No broken critical mobile workflow', {
        status: UNCHECKABLE,
        evidence:
          `No run record exists at project-control/GOLDEN_PATHS.json, so nothing is known about the ` +
          `phone-facing paths. Run \`npm run golden\` — the Playwright suite's mobile project walks them ` +
          `at 390x844 — and this gate reads the result.`,
        checkedBy: 'no golden-path run record',
      })
    } else if (!ranMobile) {
      gate('RB-13', 'No broken critical mobile workflow', {
        status: UNCHECKABLE,
        evidence:
          `${golden.resultFile} records a run over ${ranProjects.join(', ') || 'no project'}, which does not ` +
          `include a mobile viewport. Every path in it could be passing and this gate would still know ` +
          `nothing about a phone. Re-run without restricting the Playwright projects.`,
        checkedBy: 'run covered no mobile project',
      })
    } else if (brokenOnMobile.length) {
      gate('RB-13', 'No broken critical mobile workflow', {
        status: FAIL,
        evidence:
          `${brokenOnMobile.length} of ${phonePaths.length} phone- and kiosk-facing golden path(s) fail in the ` +
          `mobile project (390x840) of the Playwright suite, per ${golden.resultFile}: ` +
          `${brokenOnMobile.map((row) => row.path ?? row.id).join('; ')}. ` +
          (mobileOnly.length
            ? `${mobileOnly.length} fail on mobile while passing on desktop, which is a phone-specific break ` +
              `rather than a product-wide one: ${mobileOnly.map((row) => row.path ?? row.id).join('; ')}. `
            : `All of them also fail on desktop, so they are broken everywhere rather than only on a phone; ` +
              `RB-03 carries the product-wide failure and this gate carries the mobile half. `) +
          `Open mobile blockers: ${mobile.openMobileBlockers.join(' | ') || 'none'}.`,
        checkedBy: 'playwright mobile project via the golden-path run record',
      })
    } else {
      gate('RB-13', 'No broken critical mobile workflow', {
        status: PASS,
        evidence:
          `All ${phonePaths.length} phone- and kiosk-facing golden path(s) pass in the mobile project ` +
          `(390x840) of the Playwright suite, per ${golden.resultFile} (projects: ${ranProjects.join(', ')}). ` +
          `Note this covers workflow completion at a phone viewport, not layout quality: ` +
          `${tabletLayoutNote()} app/scripts/mobile-audit.mjs measures horizontal overflow rather than ` +
          `whether a workflow finishes.`,
        checkedBy: 'playwright mobile project via the golden-path run record',
      })
    }
  }

  /* ── 14 — invoice and payment workflows ────────────────────────────────── */
  {
    const result = evaluateSuiteGate(suite, [
      { file: 'tests/api.test.ts', prefix: 'invoices and payments ', min: 8 },
      { file: 'tests/writes.test.ts', contains: 'invoice issue', min: 2 },
      { file: 'tests/rules.test.ts', prefix: 'payments ', min: 6 },
      { file: 'tests/collections.test.ts', contains: 'GET /invoices returns the seeded invoices', min: 1 },
      { file: 'tests/collections.test.ts', contains: 'GET /invoices/:id returns one invoice', min: 1 },
      { file: 'tests/finance-reports.test.ts', prefix: 'GET /invoices/summary ', min: 3 },
    ])
    if (result.status === PASS) {
      /* Whether a browser has driven this flow is a fact in the golden-path
       * record, so read it there. This clause used to be a hardcoded sentence
       * asserting the path was UNWRITTEN. It stopped being true when the
       * journey was written, and because this file regenerates itself the
       * assertion came back on every run — the gate report reciting a stale
       * prose claim is exactly the artefact this checker exists to replace,
       * and a false "not proven" is no better than a false PASS. */
      const uiRow = (Array.isArray(golden.results) ? golden.results : golden.results?.paths ?? [])
        .find((row) => String(row.path ?? row.id) === INVOICE_GOLDEN_PATH)
      const uiStatus = uiRow ? String(uiRow.status).toUpperCase() : null
      const uiClause =
        uiStatus === 'PASSING'
          ? ` A browser has also driven it end to end: the "${INVOICE_GOLDEN_PATH}" golden path is ` +
            `PASSING in ${golden.resultFile}.`
          : uiStatus
            ? ` It does not prove a person can drive that flow through the UI: the ` +
              `"${INVOICE_GOLDEN_PATH}" golden path is ${uiStatus} in ${golden.resultFile} (RB-03).`
            : ` Whether a person can drive that flow through the UI is undecided here: ` +
              `${golden.resultFile} names no "${INVOICE_GOLDEN_PATH}" path (RB-03).`
      result.evidence +=
        ` The screens are wired to those endpoints and not to fixtures: ${invoiceScreens.dataBacked} of ` +
        `${invoiceScreens.total} core invoice/payment product screens are dataBacked in ` +
        `MASTER_REGISTRY.json (${invoiceScreens.screens.join('; ')}). Scope: this proves the workflow ` +
        `end to end at the API — draft to issue, issue locked against edit and against a second issue, ` +
        `payment refused above the balance and against an unissued or cancelled invoice, duplicate ` +
        `submissions collapsed by Idempotency-Key, and two simultaneous payments racing for the last of ` +
        `a balance where only one wins — and confirms the screens read it.` + uiClause
      result.checkedBy = 'server-suite + registry + golden-path runner'
    }
    gate('RB-14', 'Invoice and payment workflows intact', result)
  }

  /* ── Report ────────────────────────────────────────────────────────────── */
  const summary = { PASS: 0, FAIL: 0, UNCHECKABLE: 0 }
  for (const entry of gates) summary[entry.status] += 1

  const report = {
    generatedAt: new Date().toISOString(),
    generator: 'project-control/release-gates.mjs',
    note:
      'The fourteen release blockers named in tracker/plan-structure.json, each decided by a check that ' +
      'ran, or reported UNCHECKABLE with the reason and the human action that would settle it. PASS means ' +
      'a check ran and the gate holds; nothing here is PASS because nobody contradicted it. Prose status ' +
      'documents (docs/release-blockers.md, docs/certification-report.md, docs/security-report.md) are ' +
      'deliberately not read.',
    statusVocabulary: {
      PASS: 'a check ran in this process and the gate holds; evidence names the command or file that proves it',
      FAIL: 'a check ran and the gate does not hold',
      UNCHECKABLE: 'the gate cannot be decided from this repository; evidence says why and what a human must do',
    },
    summary,
    certifiable: summary.FAIL === 0 && summary.UNCHECKABLE === 0,
    gates,
    runs: {
      database: { provisioned: database.provisioned, note: database.note },
      serverSuite: suite.ran
        ? {
            ran: true,
            command: suite.command,
            files: suite.files,
            total: suite.total,
            passed: suite.passed,
            failed: suite.failed,
            skipped: suite.skipped,
            durationSeconds: suite.durationSeconds,
            exitCode: suite.exitCode,
            rowLevelSecurity: {
              applicationRole: suite.roleProbe.role,
              superuser: suite.roleProbe.superuser,
              bypassRls: suite.roleProbe.bypassRls,
              note: 'A superuser or BYPASSRLS role would pass every isolation assertion vacuously; the run is refused if either is true.',
            },
          }
        : { ran: false, command: suite.command, reason: suite.reason, skipped: Boolean(suite.skipped) },
      npmAudit: audits.map((a) =>
        a.ran ? { workspace: a.name, command: a.command, counts: a.counts, highAndCritical: a.serious } : { workspace: a.name, ran: false, reason: a.reason },
      ),
      secretScan: {
        tool: secrets.tool,
        command: secrets.command,
        scope: secrets.scope,
        filesScanned: secrets.filesScanned ?? null,
        findings: secrets.findings,
        note: 'Findings carry file, line and rule only. Matched text is never captured or written.',
        ciScanning,
      },
      schemaScan: migrations,
      defectArtefacts: defects,
      goldenPaths: { named: golden.named, directory: golden.dir, modules: golden.modules, resultFile: golden.resultFile },
      restoreDrill: restoreDrillSummary(drill, Date.now()),
      mobile,
      invoiceScreens,
      patRotation: rotation,
    },
  }

  writeFileSync(OUTPUT, `${JSON.stringify(report, null, 2)}\n`)

  const width = Math.max(...gates.map((g) => g.title.length))
  for (const entry of gates) {
    process.stdout.write(`${entry.id}  ${entry.title.padEnd(width)}  ${entry.status}\n`)
  }
  process.stdout.write(
    `\n${summary.PASS} PASS · ${summary.FAIL} FAIL · ${summary.UNCHECKABLE} UNCHECKABLE` +
      `  →  ${relative(ROOT, OUTPUT)}\n`,
  )
  if (summary.FAIL || summary.UNCHECKABLE) {
    process.stdout.write(
      `W5 certification requires 14 PASS. It is not certifiable while any gate is FAIL or UNCHECKABLE.\n`,
    )
  }

  return summary.FAIL === 0 || REPORT_ONLY ? 0 : 1
}

async function run() {
  /* The container is removed on every exit path: normal, a thrown error, or a
   * signal, including one that lands while it is still being provisioned.
   * `docker rm -f` is synchronous, so it completes before the process exits. */
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => {
      for (const child of liveChildren) child.kill('SIGTERM')
      activeTeardown()
      process.exit(130)
    })
  }
  const database = await provisionDatabase()
  provisionNote = database.note
  try {
    return await main(database)
  } finally {
    database.teardown()
  }
}

run().then(
  (code) => process.exit(code),
  (error) => {
    process.stderr.write(`release-gates: ${error?.stack ?? String(error)}\n`)
    process.exit(2)
  },
)
