/** Backup and restore drill: dump a database, restore it into a fresh scratch
 *  database, and prove the restored copy is the same system, not just the same
 *  bytes.
 *
 *      cd server && PG_BIN=/usr/lib/postgresql/16/bin npm run ops:restore-drill
 *      … [--out <path>] [--keep-scratch] [--keep-dump]
 *
 *  A backup nobody has restored is a hope. This script restores one and checks
 *  four properties, each of which a plausible-looking restore can silently lose:
 *
 *    rowCountsMatch  every table (public.* and drizzle.__drizzle_migrations)
 *                    has the same row count on both sides. The source counts
 *                    are taken inside the transaction whose snapshot pg_dump
 *                    dumps (`pg_export_snapshot` + `--snapshot`), so "equal" is
 *                    exact even while the source takes writes.
 *    rlsForced       every tenant table (has `org_id`, plus `organizations`) is
 *                    ENABLE + FORCE row level security in the restored copy,
 *                    the set of forced tables equals the source's, and each
 *                    table carries the same number of policies.
 *    rlsEnforced     the catalog can say FORCE while a stray permissive policy
 *                    lets everything through, so the flags are not trusted on
 *                    their own: the non-superuser application role connects to
 *                    the restored copy and must see zero rows of any other
 *                    tenant, and zero rows at all under a tenant id that exists
 *                    nowhere. A superuser or BYPASSRLS application role fails
 *                    this outright — it would pass every read vacuously.
 *    journalIntact   drizzle's migration journal is row-for-row identical, so
 *                    the next `migrate` neither re-applies nor skips anything.
 *
 *  The result goes to `project-control/BACKUP_RESTORE_DRILL.json` (or `--out`),
 *  which release gate RB-12 reads. The record names the database drilled: a
 *  drill of a CI or seed database proves the procedure and the tooling, not
 *  that production backups restore. It carries no row data and no password.
 *
 *  Things that look like shortcuts and are deliberately not taken — see
 *  docs/29_OPERATIONS_DEVOPS/BACKUP_RESTORE_DRILL.md for the operator's side:
 *
 *    - No `--enable-row-security`. pg_dump runs with row_security off and
 *      aborts on any table RLS applies to; with FORCE that includes a plain
 *      owner. The flag "fixes" that by dumping only the rows the policies let
 *      through — a partial backup that looks complete. The dump role must be a
 *      superuser or BYPASSRLS, and the preflight refuses anything else by name.
 *    - No `--no-owner` / `--no-privileges` on restore. The application role's
 *      GRANTs are part of the system; a restore without them is unusable, and
 *      the isolation probe would (correctly) fail on it.
 *    - No password on argv. Child processes get libpq environment variables;
 *      every URL that reaches a log or the record is redacted to
 *      `user@host:port/db`.
 *    - The scratch database is the only database ever dropped, only when this
 *      run created it, and never when its name equals the source's.
 */
import { execFile, spawn } from 'node:child_process'
import { accessSync, constants as fsConstants, readFileSync } from 'node:fs'
import { chmod, mkdir, mkdtemp, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import postgres from 'postgres'

type Sql = postgres.Sql

const here = dirname(fileURLToPath(import.meta.url))
export const REPO_JOURNAL = resolve(here, '..', 'drizzle', 'meta', '_journal.json')
export const DEFAULT_DRILL_OUTPUT = resolve(here, '..', '..', 'project-control', 'BACKUP_RESTORE_DRILL.json')
export const DRILL_COMMAND = 'cd server && npm run ops:restore-drill'

/** `??` falls through on null and undefined but not on an empty string, so a
 *  `DRILL_OUTPUT=` line in an .env file (or an unset `${{ runner.temp }}`
 *  expansion in a workflow) used to be taken as a real path. The drill then did
 *  the whole expensive job — dump, restore, four verifications — and died on
 *  the last line with `ENOENT: open ''`, discarding the result. That is how
 *  release gate RB-12 went stale: the drill was being run and was passing, and
 *  the record it is read from was never written. An empty or whitespace-only
 *  value means "not set". */
function configuredPath(value: string | undefined): string | undefined {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

/** Tenant id used for the "sees nothing at all" pass. 26 characters like a
 *  ULID, so it satisfies any length expectation, and it exists in no table. */
export const SYNTHETIC_ORG_ID = 'DRILLPROBE'.padEnd(26, '0')

/* ─────────────────────────────────────────────────────────────────────────────
 * Binaries, versions and connection plumbing
 * ────────────────────────────────────────────────────────────────────────── */

/** `PG_BIN/<name>` when PG_BIN is set, else the bare name for PATH lookup.
 *
 *  A set PG_BIN that does not hold the binary is an error, never a silent
 *  fallback to PATH: the whole reason to set it is that PATH has the wrong
 *  major version (Ubuntu's pg_wrapper, a Homebrew 17 next to a 16 server), and
 *  falling back would reintroduce exactly that skew.
 *
 *  On Windows the client ships as `pg_dump.exe`; the bare name is looked up
 *  first so a PATH-resolved binary without an extension still wins, then the
 *  `.exe` sibling. Both go through the same existence check — a set PG_BIN
 *  that holds neither is still an error. */
export function resolvePgBinary(name: 'pg_dump' | 'pg_restore', env: NodeJS.ProcessEnv = process.env): string {
  const dir = env.PG_BIN?.trim()
  if (!dir) return name
  const candidates = process.platform === 'win32' ? [join(dir, name), join(dir, `${name}.exe`)] : [join(dir, name)]
  for (const path of candidates) {
    try {
      accessSync(path, fsConstants.X_OK)
      return path
    } catch {
      /* try the next candidate */
    }
  }
  throw new Error(`PG_BIN=${dir} has no executable ${name}`)
}

/** The major version out of `pg_dump --version`, e.g.
 *  "pg_dump (PostgreSQL) 16.13 (Ubuntu 16.13-0ubuntu0.24.04.1)" → 16. */
export function parsePgMajor(versionOutput: string): number {
  const match = /\(PostgreSQL\)\s+(\d+)/.exec(versionOutput) ?? /\b(\d+)\.\d+/.exec(versionOutput)
  if (!match?.[1]) throw new Error(`cannot parse a PostgreSQL version from "${versionOutput.trim()}"`)
  return Number(match[1])
}

/** libpq environment for a child process, built from a connection URL, so the
 *  password never appears on a command line (argv is readable in `ps`). */
export function libpqEnv(url: string): NodeJS.ProcessEnv {
  const parsed = new URL(url)
  const env: NodeJS.ProcessEnv = { PGAPPNAME: 'salis-restore-drill' }
  if (parsed.hostname) env.PGHOST = decodeURIComponent(parsed.hostname)
  if (parsed.port) env.PGPORT = parsed.port
  if (parsed.username) env.PGUSER = decodeURIComponent(parsed.username)
  if (parsed.password) env.PGPASSWORD = decodeURIComponent(parsed.password)
  const db = decodeURIComponent(parsed.pathname.replace(/^\//, ''))
  if (db) env.PGDATABASE = db
  const sslmode = parsed.searchParams.get('sslmode')
  if (sslmode) env.PGSSLMODE = sslmode
  return env
}

/** `user@host:port/db` — the only form a URL is ever logged or recorded in. */
export function redactUrl(url: string): string {
  try {
    const parsed = new URL(url)
    const user = decodeURIComponent(parsed.username || '')
    const port = parsed.port || '5432'
    const db = decodeURIComponent(parsed.pathname.replace(/^\//, ''))
    return `${user ? `${user}@` : ''}${parsed.hostname}:${port}/${db}`
  } catch {
    return '<unparseable url>'
  }
}

/** Replaces anything URL-shaped in a message with its redacted form. Error
 *  text from libpq or the driver can echo a DSN back. */
export function scrubUrls(text: string): string {
  return text.replace(/postgres(?:ql)?:\/\/[^\s'"`]+/gi, (m) => redactUrl(m))
}

export function databaseOf(url: string): string {
  return decodeURIComponent(new URL(url).pathname.replace(/^\//, ''))
}

export function userOf(url: string): string {
  return decodeURIComponent(new URL(url).username || '')
}

export function swapDatabase(url: string, database: string): string {
  const parsed = new URL(url)
  parsed.pathname = `/${database}`
  return parsed.toString()
}

/** The application URL pointed at another cluster/database: the app role's
 *  own user and password, the target's host, port, database and query. */
export function retarget(appUrl: string, targetUrl: string): string {
  const app = new URL(appUrl)
  const target = new URL(targetUrl)
  target.username = app.username
  target.password = app.password
  return target.toString()
}

/** `${sourceDb}_drill_${yyyymmddHHMMss}_${pid}`, folded to an identifier that
 *  needs no quoting and fits PostgreSQL's 63-byte limit. */
export function scratchDatabaseName(sourceDb: string, now: Date = new Date(), pid: number = process.pid): string {
  const stamp = now.toISOString().replace(/[-:T]/g, '').slice(0, 14)
  const suffix = `_drill_${stamp}_${pid}`
  const base = sourceDb.toLowerCase().replace(/[^a-z0-9_]/g, '_')
  const name = `${base.slice(0, 63 - suffix.length)}${suffix}`.replace(/[^a-z0-9_]/g, '_')
  if (name === sourceDb) throw new Error('scratch database name collides with the source')
  return name
}

export function quoteIdent(name: string): string {
  return `"${name.replace(/"/g, '""')}"`
}

export function connect(url: string): Sql {
  return postgres(url, { max: 1, onnotice: () => {}, prepare: false, connection: { application_name: 'salis-restore-drill' } })
}

/** Runs a binary without a shell and resolves with stdout, or rejects with
 *  stderr (URLs scrubbed). */
export function runTool(
  bin: string,
  args: string[],
  env: NodeJS.ProcessEnv = {},
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(bin, args, {
      env: { ...process.env, ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: false,
    })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString()
    })
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString()
    })
    child.on('error', (error) => reject(new Error(scrubUrls(`${bin}: ${error.message}`))))
    child.on('close', (code) => {
      if (code === 0) resolvePromise({ stdout, stderr })
      else reject(new Error(scrubUrls(`${bin} exited ${code}: ${stderr.trim() || stdout.trim()}`)))
    })
  })
}

export function toolVersion(bin: string): Promise<string> {
  return new Promise((resolvePromise, reject) => {
    execFile(bin, ['--version'], { shell: false }, (error, stdout) => {
      if (error) reject(new Error(`${bin} --version failed: ${error.message}`))
      else resolvePromise(stdout.trim())
    })
  })
}

export async function serverMajor(sql: Sql): Promise<number> {
  const rows = await sql<{ v: string }[]>`select current_setting('server_version_num') as v`
  return Math.floor(Number(rows[0]?.v) / 10000)
}

/** pg_dump sets row_security off and aborts on any table RLS applies to. With
 *  FORCE, that is every tenant table for any role that is neither superuser
 *  nor BYPASSRLS — table owner included. Refuse up front, by name. */
export async function assertCanBypassRls(sql: Sql, purpose: string): Promise<void> {
  const rows = await sql<{ who: string; ok: boolean }[]>`
    select current_user as who, (rolsuper or rolbypassrls) as ok from pg_roles where rolname = current_user`
  const row = rows[0]
  if (!row) throw new Error(`${purpose}: cannot determine the connected role`)
  if (!row.ok) {
    throw new Error(
      `${purpose}: role "${row.who}" is neither superuser nor BYPASSRLS. Under FORCE ROW LEVEL SECURITY ` +
        'pg_dump cannot read tenant tables as it; use a dedicated LOGIN BYPASSRLS backup role ' +
        '(BACKUP_DATABASE_URL / DRILL_SOURCE_URL). Never --enable-row-security: it silently dumps a partial backup.',
    )
  }
}

/* ─────────────────────────────────────────────────────────────────────────────
 * Dump and restore
 * ────────────────────────────────────────────────────────────────────────── */

export async function pgDump(options: {
  url: string
  file: string
  snapshot?: string
  env?: NodeJS.ProcessEnv
}): Promise<void> {
  const bin = resolvePgBinary('pg_dump', options.env)
  const args = ['--format=custom', '--no-password', `--file=${options.file}`]
  if (options.snapshot) args.push(`--snapshot=${options.snapshot}`)
  await runTool(bin, args, libpqEnv(options.url))
  /* A dump carries password hashes and personal data: owner-only. */
  await chmod(options.file, 0o600)
}

export async function pgRestore(options: { url: string; file: string; env?: NodeJS.ProcessEnv }): Promise<void> {
  const bin = resolvePgBinary('pg_restore', options.env)
  /* --exit-on-error + --single-transaction: any error fails the restore (and
   * rolls it back) rather than scrolling past as a warning. Owners and ACLs are
   * kept on purpose — see the header. */
  await runTool(
    bin,
    ['--no-password', '--exit-on-error', '--single-transaction', `--dbname=${databaseOf(options.url)}`, options.file],
    libpqEnv(options.url),
  )
}

/** `pg_restore --list`: proves the archive's table of contents is readable
 *  without restoring it. */
export async function pgRestoreList(file: string, env?: NodeJS.ProcessEnv): Promise<void> {
  await runTool(resolvePgBinary('pg_restore', env), ['--list', file])
}

/* ─────────────────────────────────────────────────────────────────────────────
 * Catalog inspection
 * ────────────────────────────────────────────────────────────────────────── */

export interface TableInfo {
  schema: string
  table: string
  /** `schema.table`, the key every comparison uses. */
  name: string
  rowSecurity: boolean
  forceRowSecurity: boolean
  hasOrgId: boolean
  policies: number
}

/** Every ordinary and partitioned (parent) table outside the system schemas —
 *  public.* and drizzle.__drizzle_migrations alike. */
export async function listTables(sql: Sql): Promise<TableInfo[]> {
  const rows = await sql<
    { schema: string; table: string; rls: boolean; force: boolean; has_org: boolean; policies: number }[]
  >`
    select n.nspname as schema, c.relname as table,
           c.relrowsecurity as rls, c.relforcerowsecurity as force,
           exists (select 1 from pg_attribute a
                    where a.attrelid = c.oid and a.attname = 'org_id' and not a.attisdropped) as has_org,
           (select count(*) from pg_policy p where p.polrelid = c.oid)::int as policies
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
     where c.relkind in ('r', 'p')
       and not c.relispartition
       and n.nspname not in ('pg_catalog', 'information_schema')
       and n.nspname not like 'pg_toast%'
     order by n.nspname, c.relname`
  return rows.map((r) => ({
    schema: r.schema,
    table: r.table,
    name: `${r.schema}.${r.table}`,
    rowSecurity: r.rls,
    forceRowSecurity: r.force,
    hasOrgId: r.has_org,
    policies: Number(r.policies),
  }))
}

/** Row counts per table. Must run as a role RLS does not apply to (or inside a
 *  transaction with row_security off, which then errors rather than
 *  undercounting). */
export async function countRows(sql: Sql, tables: TableInfo[]): Promise<Map<string, number>> {
  const counts = new Map<string, number>()
  for (const t of tables) {
    const rows = await sql.unsafe<{ n: string }[]>(
      `select count(*)::bigint as n from ${quoteIdent(t.schema)}.${quoteIdent(t.table)}`,
    )
    counts.set(t.name, Number(rows[0]?.n ?? 0))
  }
  return counts
}

export interface CountRow {
  table: string
  source: number | null
  restored: number | null
  match: boolean
}

export function compareCounts(
  source: Map<string, number>,
  restored: Map<string, number>,
): { match: boolean; rows: CountRow[]; mismatches: CountRow[] } {
  const names = [...new Set([...source.keys(), ...restored.keys()])].sort()
  const rows = names.map((table) => {
    const s = source.has(table) ? (source.get(table) as number) : null
    const r = restored.has(table) ? (restored.get(table) as number) : null
    return { table, source: s, restored: r, match: s !== null && r !== null && s === r }
  })
  const mismatches = rows.filter((r) => !r.match)
  return { match: mismatches.length === 0, rows, mismatches }
}

/** The tables that must be ENABLE + FORCE: every table with an `org_id`, plus
 *  `organizations` (the tenant table itself). Tables without RLS by design —
 *  public intake queues, OTP challenges, health rows — carry no `org_id`, so
 *  they fall outside this without a hardcoded exception list. */
function mustBeForced(t: TableInfo): boolean {
  return t.schema === 'public' && (t.hasOrgId || t.table === 'organizations')
}

export function checkForcedTables(tables: TableInfo[]): { ok: boolean; required: number; notForced: string[] } {
  const required = tables.filter(mustBeForced)
  const notForced = required.filter((t) => !(t.rowSecurity && t.forceRowSecurity)).map((t) => t.name)
  return { ok: notForced.length === 0, required: required.length, notForced }
}

/** Single-database variant for deploy-migrate: is every tenant table forced? */
export async function checkForcedRls(sql: Sql): Promise<{ ok: boolean; required: number; notForced: string[] }> {
  return checkForcedTables(await listTables(sql))
}

export function verifyRlsCatalog(
  sourceTables: TableInfo[],
  restoredTables: TableInfo[],
): { rlsForced: boolean; forcedTables: number; notForced: string[]; policyMismatches: string[]; forcedSetMismatches: string[] } {
  const required = checkForcedTables(restoredTables)
  const forced = (ts: TableInfo[]) => new Set(ts.filter((t) => t.rowSecurity && t.forceRowSecurity).map((t) => t.name))
  const sForced = forced(sourceTables)
  const rForced = forced(restoredTables)
  const forcedSetMismatches = [
    ...[...sForced].filter((n) => !rForced.has(n)).map((n) => `${n}: forced in source, not in restore`),
    ...[...rForced].filter((n) => !sForced.has(n)).map((n) => `${n}: forced in restore, not in source`),
  ]
  const sPolicies = new Map(sourceTables.map((t) => [t.name, t.policies]))
  const policyMismatches = restoredTables
    .filter((t) => (sPolicies.get(t.name) ?? 0) !== t.policies)
    .map((t) => `${t.name}: ${sPolicies.get(t.name) ?? 0} policies in source, ${t.policies} restored`)
  for (const t of sourceTables) {
    if (t.policies > 0 && !restoredTables.some((r) => r.name === t.name)) {
      policyMismatches.push(`${t.name}: ${t.policies} policies in source, table missing from restore`)
    }
  }
  return {
    rlsForced: required.ok && forcedSetMismatches.length === 0 && policyMismatches.length === 0,
    forcedTables: rForced.size,
    notForced: [...required.notForced, ...forcedSetMismatches],
    policyMismatches,
    forcedSetMismatches,
  }
}

/* ─────────────────────────────────────────────────────────────────────────────
 * The isolation probe
 * ────────────────────────────────────────────────────────────────────────── */

export interface ProbeResult {
  rlsEnforced: boolean
  appRole: string
  superuser: boolean | null
  bypassRls: boolean | null
  tablesProbed: number
  /** Rows of another tenant the app role could read under tenant A. */
  foreignRowsVisible: number
  /** Rows the app role could read under a tenant id that exists nowhere. */
  syntheticRowsVisible: number
  /** Whether there was anything to hide. A probe of an empty database proves
   *  nothing about enforcement. */
  observed: boolean
  reason?: string
}

/** Connects as the application role and tries to read across tenants.
 *
 *  Independent of the catalog flags on purpose: FORCE with a stray
 *  `USING (true)` permissive policy reads as "forced" in pg_class and leaks
 *  every row. Only a read proves the read is blocked.
 *
 *  `app.scope = 'all'` is the system principal's scope (src/db/tenant.ts): it
 *  passes the restrictive branch/own/self policies, so the only thing standing
 *  between the probe and another tenant's rows is the tenant policy itself. */
export async function probeAppRoleIsolation(options: {
  appUrl: string
  adminSql: Sql
  requireObservation: boolean
}): Promise<ProbeResult> {
  const appRole = userOf(options.appUrl)
  const base: ProbeResult = {
    rlsEnforced: false,
    appRole,
    superuser: null,
    bypassRls: null,
    tablesProbed: 0,
    foreignRowsVisible: 0,
    syntheticRowsVisible: 0,
    observed: false,
  }
  const [adminRole] = await options.adminSql<{ who: string }[]>`select current_user as who`

  const app = connect(options.appUrl)
  try {
    const [role] = await app<{ who: string; rolsuper: boolean; rolbypassrls: boolean }[]>`
      select current_user as who, rolsuper, rolbypassrls from pg_roles where rolname = current_user`
    if (!role) return { ...base, reason: 'cannot determine the application role' }
    base.appRole = role.who
    base.superuser = role.rolsuper
    base.bypassRls = role.rolbypassrls
    if (role.rolsuper || role.rolbypassrls) {
      return {
        ...base,
        reason: `application role "${role.who}" is a superuser or has BYPASSRLS: it would pass every isolation read vacuously`,
      }
    }
    if (adminRole && role.who === adminRole.who) {
      return { ...base, reason: `application role "${role.who}" is the admin role; the probe cannot prove anything` }
    }

    const tables = (await listTables(options.adminSql)).filter((t) => t.schema === 'public' && t.hasOrgId)

    /* Admin side: who owns what. Platform scope in a transaction so this works
     * for a non-bypass owner too (it is ignored by a superuser). */
    const byTable = new Map<string, { total: number; byOrg: Map<string, number> }>()
    const orgTotals = new Map<string, number>()
    await options.adminSql.begin(async (tx) => {
      await tx`select set_config('app.scope', 'platform', true)`
      for (const t of tables) {
        const rows = await tx.unsafe<{ org: string | null; n: string }[]>(
          `select org_id::text as org, count(*)::bigint as n from public.${quoteIdent(t.table)} group by org_id`,
        )
        const byOrg = new Map<string, number>()
        let total = 0
        for (const r of rows) {
          const n = Number(r.n)
          total += n
          const key = r.org ?? '<null>'
          byOrg.set(key, n)
          if (r.org !== null) orgTotals.set(r.org, (orgTotals.get(r.org) ?? 0) + n)
        }
        byTable.set(t.table, { total, byOrg })
      }
    })
    const orgA = [...orgTotals.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? SYNTHETIC_ORG_ID
    const foreignExists = [...byTable.values()].some((v) => v.total - (v.byOrg.get(orgA) ?? 0) > 0)
    const anyExists = [...byTable.values()].some((v) => v.total > 0)
    const observed = foreignExists || anyExists

    let foreign = 0
    let synthetic = 0
    const setContext = async (tx: postgres.TransactionSql, org: string) => {
      await tx`
        select set_config('app.org_id', ${org}, true),
               set_config('app.scope', 'all', true),
               set_config('app.branch_id', '', true),
               set_config('app.user_id', 'drill-probe', true),
               set_config('app.customer_id', '', true)`
    }
    await app.begin('isolation level repeatable read read only', async (tx) => {
      await setContext(tx, orgA)
      for (const t of tables) {
        const [r] = await tx.unsafe<{ n: string }[]>(
          `select count(*)::bigint as n from public.${quoteIdent(t.table)} where org_id is distinct from $1`,
          [orgA],
        )
        foreign += Number(r?.n ?? 0)
      }
      const [o] = await tx<{ n: string }[]>`select count(*)::bigint as n from organizations where id <> ${orgA}`
      foreign += Number(o?.n ?? 0)
    })
    await app.begin('isolation level repeatable read read only', async (tx) => {
      await setContext(tx, SYNTHETIC_ORG_ID)
      for (const t of tables) {
        const [r] = await tx.unsafe<{ n: string }[]>(`select count(*)::bigint as n from public.${quoteIdent(t.table)}`)
        synthetic += Number(r?.n ?? 0)
      }
      const [o] = await tx<{ n: string }[]>`select count(*)::bigint as n from organizations`
      synthetic += Number(o?.n ?? 0)
    })

    const result: ProbeResult = {
      ...base,
      tablesProbed: tables.length,
      foreignRowsVisible: foreign,
      syntheticRowsVisible: synthetic,
      observed,
      rlsEnforced: foreign === 0 && synthetic === 0,
    }
    if (!result.rlsEnforced) {
      result.reason = `application role saw ${foreign} cross-tenant and ${synthetic} synthetic-tenant rows`
    } else if (!observed && options.requireObservation) {
      result.rlsEnforced = false
      result.reason = 'vacuous: no tenant rows to probe'
    }
    return result
  } catch (error) {
    if ((error as { code?: string }).code === '42501') {
      return { ...base, reason: 'app role lacks grants in restored DB' }
    }
    throw error
  } finally {
    await app.end({ timeout: 5 })
  }
}

/* ─────────────────────────────────────────────────────────────────────────────
 * Migration journal
 * ────────────────────────────────────────────────────────────────────────── */

export interface JournalRow {
  id: number
  hash: string
  created_at: string
}

export async function readJournal(sql: Sql | postgres.TransactionSql): Promise<JournalRow[]> {
  const rows = await sql<{ id: number; hash: string; created_at: string }[]>`
    select id, hash, created_at::text as created_at from drizzle.__drizzle_migrations order by id`
  return rows.map((r) => ({ id: Number(r.id), hash: r.hash, created_at: r.created_at }))
}

export function repoJournalWhens(path: string = REPO_JOURNAL): string[] {
  const journal = JSON.parse(readFileSync(path, 'utf8')) as { entries: { when: number }[] }
  return journal.entries.map((e) => String(e.when))
}

export function verifyJournal(
  sourceRows: JournalRow[],
  restoredRows: JournalRow[],
  repoJournalPath: string = REPO_JOURNAL,
): { journalIntact: boolean; sourceEntries: number; restoredEntries: number; repoEntries: number; matchesRepo: boolean } {
  const key = (rows: JournalRow[]) => JSON.stringify(rows.map((r) => [r.id, r.hash, r.created_at]))
  let repo: string[] = []
  try {
    repo = repoJournalWhens(repoJournalPath)
  } catch {
    repo = []
  }
  const restoredSet = [...new Set(restoredRows.map((r) => r.created_at))].sort()
  const repoSet = [...new Set(repo)].sort()
  return {
    /* An empty journal on both sides is "identical" but is no evidence of
     * anything; the drill runs against migrated databases. */
    journalIntact: sourceRows.length > 0 && key(sourceRows) === key(restoredRows),
    sourceEntries: sourceRows.length,
    restoredEntries: restoredRows.length,
    repoEntries: repo.length,
    /* Informational only: a production database may lag this checkout. */
    matchesRepo: JSON.stringify(restoredSet) === JSON.stringify(repoSet),
  }
}

/* ─────────────────────────────────────────────────────────────────────────────
 * The drill
 * ────────────────────────────────────────────────────────────────────────── */

export interface DrillOptions {
  sourceUrl?: string
  appUrl?: string
  targetAdminUrl?: string
  outFile?: string
  workDir?: string
  keepScratch?: boolean
  keepDump?: boolean
  write?: boolean
  env?: NodeJS.ProcessEnv
  log?: (line: string) => void
  /** TEST-ONLY seam: called with the scratch database's admin URL after the
   *  restore and before any verification, so a test can tamper with the copy
   *  and prove each check fails. Never set by the CLI. */
  afterRestore?: (restoredAdminUrl: string) => Promise<void>
}

export interface DrillRecord {
  schemaVersion: 1
  ranAt: string
  source: string
  target: string | null
  durationMs: number
  tableCount: number
  tables: CountRow[]
  rowCountsMatch: boolean
  rlsForced: boolean
  rlsEnforced: boolean
  journalIntact: boolean
  passed: boolean
  failures: string[]
  evidence: {
    command: string
    dumpFormat: 'custom'
    dumpBytes: number | null
    consistentSnapshot: boolean
    toolVersions: { pgDump: string | null; pgRestore: string | null; sourceServer: number | null; targetServer: number | null }
    rls: { forcedTables: number; notForced: string[]; policyMismatches: string[] } | null
    probe: ProbeResult | null
    journal: ReturnType<typeof verifyJournal> | null
    /** RTO evidence (RC3): how long each phase took, and how big the source
     *  was, so a drill of a production-sized database states its own restore
     *  time instead of leaving it to be guessed from `durationMs`. Optional so
     *  records written before RC3 still read. */
    timings?: { dumpMs: number | null; restoreMs: number | null; verifyMs: number | null }
    sourceDatabaseBytes?: number | null
    sourceRows?: number | null
  }
}

export async function writeRecord(outFile: string, record: DrillRecord): Promise<void> {
  await mkdir(dirname(outFile), { recursive: true })
  await writeFile(outFile, `${JSON.stringify(record, null, 2)}\n`)
}

export async function runDrill(options: DrillOptions = {}): Promise<DrillRecord> {
  const env = options.env ?? process.env
  const log = options.log ?? (() => {})
  const started = Date.now()
  const ranAt = new Date(started).toISOString()
  const sourceUrl = options.sourceUrl ?? env.DRILL_SOURCE_URL ?? env.DATABASE_ADMIN_URL
  const appUrl = options.appUrl ?? env.DATABASE_URL
  const outFile = configuredPath(options.outFile) ?? configuredPath(env.DRILL_OUTPUT) ?? DEFAULT_DRILL_OUTPUT

  const record: DrillRecord = {
    schemaVersion: 1,
    ranAt,
    source: sourceUrl ? redactUrl(sourceUrl) : '<unset>',
    target: null,
    durationMs: 0,
    tableCount: 0,
    tables: [],
    rowCountsMatch: false,
    rlsForced: false,
    rlsEnforced: false,
    journalIntact: false,
    passed: false,
    failures: [],
    evidence: {
      command: DRILL_COMMAND,
      dumpFormat: 'custom',
      dumpBytes: null,
      consistentSnapshot: false,
      toolVersions: { pgDump: null, pgRestore: null, sourceServer: null, targetServer: null },
      rls: null,
      probe: null,
      journal: null,
      timings: { dumpMs: null, restoreMs: null, verifyMs: null },
      sourceDatabaseBytes: null,
      sourceRows: null,
    },
  }

  let source: Sql | null = null
  let maintenance: Sql | null = null
  let restored: Sql | null = null
  let scratchName: string | null = null
  let created = false
  let workDir: string | null = null
  let dumpFile: string | null = null

  try {
    if (!sourceUrl) throw new Error('no source database: set DRILL_SOURCE_URL or DATABASE_ADMIN_URL')
    if (!appUrl) throw new Error('no application role: set DATABASE_URL (the non-superuser app role)')
    const targetAdminUrl = options.targetAdminUrl ?? env.DRILL_TARGET_ADMIN_URL ?? sourceUrl
    const sourceDb = databaseOf(sourceUrl)

    /* Preflight: binaries, versions, and a dump role that can see every row. */
    const pgDumpBin = resolvePgBinary('pg_dump', env)
    const pgRestoreBin = resolvePgBinary('pg_restore', env)
    const dumpVersion = await toolVersion(pgDumpBin)
    const restoreVersion = await toolVersion(pgRestoreBin)
    record.evidence.toolVersions.pgDump = dumpVersion
    record.evidence.toolVersions.pgRestore = restoreVersion

    source = connect(sourceUrl)
    maintenance = connect(swapDatabase(targetAdminUrl, 'postgres'))
    const sourceServer = await serverMajor(source)
    const targetServer = await serverMajor(maintenance)
    record.evidence.toolVersions.sourceServer = sourceServer
    record.evidence.toolVersions.targetServer = targetServer
    const dumpMajor = parsePgMajor(dumpVersion)
    const restoreMajor = parsePgMajor(restoreVersion)
    if (dumpMajor < sourceServer) {
      throw new Error(`pg_dump ${dumpMajor} is older than the source server ${sourceServer}; set PG_BIN to a ${sourceServer} client`)
    }
    if (dumpMajor > targetServer) {
      throw new Error(`pg_dump ${dumpMajor} is newer than the restore target ${targetServer}; its output may not restore there (set PG_BIN)`)
    }
    if (restoreMajor < dumpMajor) {
      throw new Error(`pg_restore ${restoreMajor} is older than pg_dump ${dumpMajor} and may not read its archive (set PG_BIN)`)
    }
    await assertCanBypassRls(source, 'backup source')
    log(`preflight   pg_dump ${dumpMajor}, pg_restore ${restoreMajor}, source server ${sourceServer}, target server ${targetServer}`)

    workDir = await mkdtemp(join(options.workDir ?? env.DRILL_WORK_DIR ?? tmpdir(), 'salis-drill-'))
    await chmod(workDir, 0o700)
    dumpFile = join(workDir, `${sourceDb}.dump`)

    /* One snapshot for the dump, the counts, the catalog and the journal. */
    let sourceTables: TableInfo[] = []
    let sourceCounts = new Map<string, number>()
    let sourceJournal: JournalRow[] = []
    const file = dumpFile
    const [size] = await source<{ bytes: string }[]>`select pg_database_size(current_database())::text as bytes`
    record.evidence.sourceDatabaseBytes = size ? Number(size.bytes) : null
    const dumpStarted = Date.now()
    await source.begin('isolation level repeatable read read only', async (tx) => {
      /* row_security off: the counts then error, exactly as pg_dump would,
       * instead of silently undercounting if RLS somehow applied. */
      await tx`set local row_security = off`
      const [snap] = await tx<{ id: string }[]>`select pg_export_snapshot() as id`
      if (!snap) throw new Error('pg_export_snapshot returned nothing')
      await pgDump({ url: sourceUrl, file, snapshot: snap.id, env })
      sourceTables = await listTables(tx as unknown as Sql)
      sourceCounts = await countRows(tx as unknown as Sql, sourceTables)
      sourceJournal = await readJournal(tx)
    })
    record.evidence.consistentSnapshot = true
    record.evidence.timings!.dumpMs = Date.now() - dumpStarted
    record.evidence.sourceRows = [...sourceCounts.values()].reduce((sum, n) => sum + n, 0)
    record.evidence.dumpBytes = (await stat(file)).size
    log(`dump        ${record.evidence.dumpBytes} bytes, ${sourceTables.length} tables, snapshot-consistent`)

    /* Scratch database: created here, so it is ours to drop. */
    scratchName = scratchDatabaseName(sourceDb)
    if (scratchName === sourceDb) throw new Error('refusing: scratch database name equals the source')
    const restoredAdminUrl = swapDatabase(targetAdminUrl, scratchName)
    record.target = redactUrl(restoredAdminUrl)
    await maintenance.unsafe(`create database ${quoteIdent(scratchName)} template template0`)
    created = true
    const restoreStarted = Date.now()
    await pgRestore({ url: restoredAdminUrl, file, env })
    record.evidence.timings!.restoreMs = Date.now() - restoreStarted
    const verifyStarted = Date.now()
    log(`restore     into ${record.target}`)

    if (options.afterRestore) await options.afterRestore(restoredAdminUrl)

    restored = connect(restoredAdminUrl)
    const restoredTables = await listTables(restored)
    let restoredCounts = new Map<string, number>()
    let restoredJournal: JournalRow[] = []
    await restored.begin('isolation level repeatable read read only', async (tx) => {
      await tx`set local row_security = off`
      restoredCounts = await countRows(tx as unknown as Sql, restoredTables)
      restoredJournal = await readJournal(tx)
    })

    const counts = compareCounts(sourceCounts, restoredCounts)
    record.tables = counts.rows
    record.tableCount = counts.rows.length
    record.rowCountsMatch = counts.match
    for (const m of counts.mismatches) {
      record.failures.push(`row count ${m.table}: source ${m.source ?? 'absent'}, restored ${m.restored ?? 'absent'}`)
    }

    const rls = verifyRlsCatalog(sourceTables, restoredTables)
    record.rlsForced = rls.rlsForced
    record.evidence.rls = { forcedTables: rls.forcedTables, notForced: rls.notForced, policyMismatches: rls.policyMismatches }
    for (const n of rls.notForced) record.failures.push(`rls not forced: ${n}`)
    for (const p of rls.policyMismatches) record.failures.push(`rls policies: ${p}`)

    const probe = await probeAppRoleIsolation({
      appUrl: retarget(appUrl, restoredAdminUrl),
      adminSql: restored,
      requireObservation: true,
    })
    record.rlsEnforced = probe.rlsEnforced
    record.evidence.probe = probe
    if (!probe.rlsEnforced) record.failures.push(`isolation probe: ${probe.reason ?? 'failed'}`)

    const journal = verifyJournal(sourceJournal, restoredJournal)
    record.journalIntact = journal.journalIntact
    record.evidence.journal = journal
    if (!journal.journalIntact) {
      record.failures.push(
        `migration journal differs: source ${journal.sourceEntries} entries, restored ${journal.restoredEntries}`,
      )
    }
    record.evidence.timings!.verifyMs = Date.now() - verifyStarted
  } catch (error) {
    record.failures.push(scrubUrls((error as Error).message ?? String(error)))
  } finally {
    if (restored) await restored.end({ timeout: 5 }).catch(() => {})
    if (maintenance && created && scratchName && !options.keepScratch) {
      try {
        await maintenance.unsafe(`drop database if exists ${quoteIdent(scratchName)} with (force)`)
      } catch (error) {
        record.failures.push(`could not drop scratch database ${scratchName}: ${scrubUrls((error as Error).message)}`)
      }
    }
    if (maintenance) await maintenance.end({ timeout: 5 }).catch(() => {})
    if (source) await source.end({ timeout: 5 }).catch(() => {})
    if (workDir && !options.keepDump) await rm(workDir, { recursive: true, force: true }).catch(() => {})
    else if (dumpFile && options.keepDump) log(`kept dump   ${dumpFile}`)
    if (scratchName && created && options.keepScratch) log(`kept scratch ${scratchName}`)
  }

  record.durationMs = Date.now() - started
  record.passed =
    record.rowCountsMatch && record.rlsForced && record.rlsEnforced && record.journalIntact && record.failures.length === 0
  if (options.write !== false) await writeRecord(outFile, record)
  return record
}

/* ─────────────────────────────────────────────────────────────────────────────
 * CLI
 * ────────────────────────────────────────────────────────────────────────── */

export function parseDrillArgs(argv: string[]): { outFile?: string; keepScratch: boolean; keepDump: boolean } {
  const out: { outFile?: string; keepScratch: boolean; keepDump: boolean } = { keepScratch: false, keepDump: false }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--keep-scratch') out.keepScratch = true
    else if (arg === '--keep-dump') out.keepDump = true
    else if (arg === '--out') {
      const value = argv[i + 1]
      if (!value || value.startsWith('--')) throw new Error('--out needs a path')
      out.outFile = resolve(value)
      i += 1
    } else {
      /* Credentials come from the environment only, never flags (argv is
       * world-readable in `ps`). */
      throw new Error(`unknown argument ${arg}`)
    }
  }
  return out
}

async function main(): Promise<void> {
  const { loadDotEnvFile } = await import('../src/env')
  loadDotEnvFile()
  let args: ReturnType<typeof parseDrillArgs>
  try {
    args = parseDrillArgs(process.argv.slice(2))
  } catch (error) {
    process.stderr.write(`${(error as Error).message}\nusage: backup-restore-drill [--out <path>] [--keep-scratch] [--keep-dump]\n`)
    process.exitCode = 2
    return
  }
  const outFile = configuredPath(args.outFile) ?? configuredPath(process.env.DRILL_OUTPUT) ?? DEFAULT_DRILL_OUTPUT
  const record = await runDrill({
    outFile,
    keepScratch: args.keepScratch,
    keepDump: args.keepDump,
    log: (line) => process.stdout.write(`${line}\n`),
  })
  const mark = (ok: boolean) => (ok ? 'ok  ' : 'FAIL')
  process.stdout.write(
    [
      `source      ${record.source}`,
      `${mark(record.rowCountsMatch)} row counts      ${record.tableCount} tables`,
      `${mark(record.rlsForced)} rls forced      ${record.evidence.rls?.forcedTables ?? 0} forced tables`,
      `${mark(record.rlsEnforced)} rls enforced    app role ${record.evidence.probe?.appRole ?? '?'} saw ${record.evidence.probe?.foreignRowsVisible ?? '?'} cross-tenant rows`,
      `${mark(record.journalIntact)} journal         ${record.evidence.journal?.restoredEntries ?? 0} entries`,
      ...record.failures.slice(0, 20).map((f) => `  - ${f}`),
      `${record.passed ? 'PASSED' : 'FAILED'} in ${record.durationMs} ms → ${outFile}`,
      '',
    ].join('\n'),
  )
  process.exitCode = record.passed ? 0 : 1
}

const invokedDirectly = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
if (invokedDirectly) {
  main().catch((error: unknown) => {
    process.stderr.write(`${scrubUrls((error as Error).stack ?? String(error))}\n`)
    process.exitCode = 1
  })
}
