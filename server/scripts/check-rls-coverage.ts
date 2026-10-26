/** RLS coverage audit (V5-25 / P7 readiness).
 *
 *  Lists every tenant-owned table — any `public` table with an `org_id`
 *  column, plus `organizations` itself, the same definition the restore drill
 *  uses — and fails when either half of the tenancy guarantee is missing:
 *
 *  1. **RLS missing.** The table must have row security ENABLEd and FORCEd,
 *     at least one policy, and at least one policy whose USING or WITH CHECK
 *     references the org context. Every *permissive* policy must scope its
 *     own command: reads through USING, writes through WITH CHECK (INSERT
 *     must declare one; UPDATE/ALL inherit USING when it is omitted) —
 *     permissive policies OR together, so one `USING (true)` or
 *     `WITH CHECK (true)` opens the table for its command no matter what the
 *     others say, while reading as "secured" in pg_class.
 *
 *  2. **Cross-tenant leak test missing.** Every tenant table gets an actual
 *     leak read, per table, as the application role (never the owner): under
 *     the busiest org's context with `app.scope = 'all'` the table must show
 *     zero rows of any other org, and under a synthetic org id that exists
 *     nowhere it must show zero rows at all. A table that cannot be probed is
 *     a failure, not a skip. Tables with no rows pass structurally but are
 *     reported as `observed: false`, because a read of an empty table proves
 *     nothing about enforcement.
 *
 *  The audit refuses to certify what it cannot prove: an unmigrated or wrong
 *  database (no tenant tables), an app connection that is a superuser, has
 *  BYPASSRLS or owns the audited tables (an owner can rewrite the policies
 *  under audit), and an admin/app pair that do not reach the same database
 *  (proved by an advisory-lock handshake, not by comparing URLs).
 *
 *  Run with a migrated database:  npm run audit:rls-coverage
 *  Writes a JSON record (default docs/salis/RLS_COVERAGE.json, override with
 *  --out <path>) and exits non-zero on any failure.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type postgres from 'postgres'
import { loadDotEnvFile, loadEnv } from '../src/env'
import {
  SYNTHETIC_ORG_ID,
  connect,
  listTables,
  quoteIdent,
  redactUrl,
  type TableInfo,
} from './backup-restore-drill'

type Sql = postgres.Sql

const here = dirname(fileURLToPath(import.meta.url))
const DEFAULT_OUTPUT = resolve(here, '..', '..', 'docs', 'salis', 'RLS_COVERAGE.json')

export interface TableAudit {
  table: string
  rlsEnabled: boolean
  rlsForced: boolean
  policies: number
  /** At least one policy predicate references the tenant context. */
  orgPredicate: boolean
  /** Permissive policies whose applicable predicate never touches the tenant
   *  context — a `USING (true)` or `WITH CHECK (true)` shape that ORs the
   *  table open for its command even when a scoped policy also exists. */
  weakPolicies: string[]
  /** Set when the org-predicate rule is waived for this table by a documented
   *  exception (ORG_PREDICATE_EXCEPTIONS). The waiver is reported, not hidden:
   *  the record shows the table was audited and why the rule does not apply. */
  orgPredicateWaivedBy?: { reason: string; documentedIn: string; pinnedBy: string }
  /** Rows of other orgs visible to the app role under the probe org. */
  foreignRowsVisible: number | null
  /** Rows visible under a tenant id that exists nowhere. */
  syntheticRowsVisible: number | null
  /** Whether the table held any rows — an empty table proves nothing. */
  observed: boolean
  failures: string[]
}

export interface CoverageRecord {
  check: 'rls-coverage'
  at: string
  database: string
  appRole: string
  tenantTables: number
  failedTables: number
  unobservedTables: number
  staleExceptions: string[]
  ok: boolean
  tables: TableAudit[]
}

function tenantTables(all: TableInfo[]): TableInfo[] {
  return all.filter((t) => t.schema === 'public' && (t.hasOrgId || t.table === 'organizations'))
}

/** A predicate that consults the tenant context: one of the `app_*()` helpers,
 *  or `current_setting('app.…')` directly (the `*_ns_retired` policies use the
 *  raw form). Anything else — above all a bare `true` — does not scope. */
const TENANT_CONTEXT = /app_(org|branch|user|scope|customer)\(\)|current_setting\('app\./

/** The org predicate specifically, for the table-level coverage flag. */
const ORG_CONTEXT = /app_org\(\)|current_setting\('app\.org_id'/

interface PolicyRow {
  tablename: string
  policyname: string
  cmd: string
  qual: string | null
  with_check: string | null
}

/** Tables where "some policy references app_org" does not apply, and the source
 *  that documents why.
 *
 *  The org-predicate rule below is a heuristic for "this org_id table is
 *  tenanted". A table whose policies are deliberately *tighter* than tenant
 *  scope fails it while being correct. An entry that no longer matches
 *  anything — the table gone, or an org predicate added after all — is
 *  reported as stale and fails the run, so the list cannot quietly outlive
 *  its reasons. */
const ORG_PREDICATE_EXCEPTIONS = [
  {
    table: 'impersonation_sessions',
    reason:
      'Platform-and-subject-only by design: p_platform admits platform scope, p_subject_read/p_subject_end admit the subject\'s own row, and there is deliberately no tenant policy — a tenant administrator must not be able to read who was impersonated in their own organisation. The org-context heuristic addresses tenanted tables; no tenant principal can read this one at all, and its leak probes return zero foreign rows.',
    documentedIn: 'server/drizzle/0112_impersonation_and_account_expiry.sql',
    pinnedBy: 'server/tests/impersonation.test.ts — "is not readable by the tenant whose user was impersonated"',
  },
] as const

async function tenantPolicies(sql: Sql): Promise<PolicyRow[]> {
  return await sql<PolicyRow[]>`
    select tablename, policyname, cmd, qual, with_check from pg_policies
    where schemaname = 'public' and permissive = 'PERMISSIVE'`
}

function orgPredicates(policies: PolicyRow[]): Set<string> {
  return new Set(
    policies
      .filter((p) => ORG_CONTEXT.test(p.qual ?? '') || ORG_CONTEXT.test(p.with_check ?? ''))
      .map((p) => p.tablename),
  )
}

/** Why a permissive policy fails to scope its command, or null when it does.
 *
 *  Reads are governed by USING (omitted means `true`); writes by WITH CHECK,
 *  which INSERT must declare and UPDATE/ALL inherit from USING when omitted —
 *  so a declared-but-unscoped WITH CHECK is a write-side hole even beside a
 *  scoped USING. Permissive policies OR together, so one such policy opens
 *  the table for its command no matter what the others say. */
function weakPolicy(p: PolicyRow): string | null {
  const readSide = p.cmd === 'SELECT' || p.cmd === 'UPDATE' || p.cmd === 'DELETE' || p.cmd === 'ALL'
  if (readSide && !TENANT_CONTEXT.test(p.qual ?? '')) {
    return `${p.policyname} (${p.cmd}): USING ${p.qual === null ? 'omitted (true)' : 'has no tenant context'}`
  }
  const writeSide = p.cmd === 'INSERT' || p.cmd === 'UPDATE' || p.cmd === 'ALL'
  if (writeSide && p.with_check !== null && !TENANT_CONTEXT.test(p.with_check)) {
    return `${p.policyname} (${p.cmd}): WITH CHECK has no tenant context`
  }
  if (p.cmd === 'INSERT' && p.with_check === null) {
    return `${p.policyname} (INSERT): no WITH CHECK`
  }
  return null
}

/** Proves the admin and app connections see the same database: the admin holds
 *  a transaction-scoped advisory lock while the app looks for it in pg_locks,
 *  scoped to its own database's oid. Metadata read on one database must not
 *  certify leak reads run against another. */
async function assertSameDatabase(admin: Sql, app: Sql): Promise<void> {
  const classid = 0x524c53 // 'RLS'
  const objid = (Date.now() % 2 ** 31) ^ process.pid
  let seen = false
  await admin.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(${classid}, ${objid})`
    const [row] = await app<{ n: string }[]>`
      select count(*)::bigint as n from pg_locks
      where locktype = 'advisory' and classid = ${classid} and objid = ${objid}
        and database = (select oid from pg_database where datname = current_database())`
    seen = Number(row?.n ?? 0) > 0
  })
  if (!seen) {
    throw new Error(
      'DATABASE_ADMIN_URL and DATABASE_URL do not reach the same database: ' +
        'an advisory lock taken on the admin connection is invisible to the app connection, ' +
        'so the catalog audit and the leak reads would describe two different databases',
    )
  }
}

/** The org with the most rows across tenant tables — the probe context. */
async function busiestOrg(sql: Sql, tables: TableInfo[]): Promise<string> {
  const totals = new Map<string, number>()
  await sql.begin(async (tx) => {
    await tx`select set_config('app.scope', 'platform', true)`
    for (const t of tables) {
      if (!t.hasOrgId) continue
      const rows = await tx.unsafe<{ org: string | null; n: string }[]>(
        `select org_id::text as org, count(*)::bigint as n from public.${quoteIdent(t.table)} group by org_id`,
      )
      for (const r of rows) {
        if (r.org !== null) totals.set(r.org, (totals.get(r.org) ?? 0) + Number(r.n))
      }
    }
  })
  return [...totals.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? SYNTHETIC_ORG_ID
}

async function setContext(tx: postgres.TransactionSql, org: string): Promise<void> {
  await tx`
    select set_config('app.org_id', ${org}, true),
           set_config('app.scope', 'all', true),
           set_config('app.branch_id', '', true),
           set_config('app.user_id', 'rls-coverage-probe', true),
           set_config('app.customer_id', '', true)`
}

export async function auditRlsCoverage(options: {
  adminUrl: string
  appUrl: string
}): Promise<CoverageRecord> {
  const admin = connect(options.adminUrl)
  const app = connect(options.appUrl)
  try {
    const [role] = await app<{ who: string; rolsuper: boolean; rolbypassrls: boolean }[]>`
      select current_user as who, rolsuper, rolbypassrls from pg_roles where rolname = current_user`
    if (!role) throw new Error('cannot determine the application role')
    if (role.rolsuper || role.rolbypassrls) {
      throw new Error(
        `application role "${role.who}" is a superuser or has BYPASSRLS: every leak read would pass vacuously`,
      )
    }

    await assertSameDatabase(admin, app)

    const tables = tenantTables(await listTables(admin))
    if (tables.length === 0 || !tables.some((t) => t.table === 'organizations')) {
      throw new Error(
        `found ${tables.length} tenant-owned tables and ` +
          `${tables.some((t) => t.table === 'organizations') ? 'an' : 'no'} organizations table: ` +
          'this is not a migrated SALIS database, and an audit of nothing must not pass',
      )
    }

    /* FORCE RLS binds the owner to the policies, so its reads would pass — but
     * the owner can also drop those policies, which is why the drill and this
     * audit insist the application credential is not it. */
    const names = tables.map((t) => t.table)
    const owned = await app<{ tablename: string }[]>`
      select tablename from pg_tables
      where schemaname = 'public' and tableowner = current_user and tablename = any(${names})`
    if (owned.length > 0) {
      throw new Error(
        `application role "${role.who}" owns ${owned.length} of the audited tables (first: ${owned[0]!.tablename}): ` +
          'an owner can rewrite the very policies under audit, so DATABASE_URL must name the non-owner app role',
      )
    }

    const policies = (await tenantPolicies(admin)).filter((p) => names.includes(p.tablename))
    const withOrgPredicate = orgPredicates(policies)
    const weakByTable = new Map<string, string[]>()
    for (const p of policies) {
      const weak = weakPolicy(p)
      if (weak) weakByTable.set(p.tablename, [...(weakByTable.get(p.tablename) ?? []), weak])
    }
    const orgA = await busiestOrg(admin, tables)

    const audits = new Map<string, TableAudit>(
      tables.map((t) => [
        t.table,
        {
          table: t.table,
          rlsEnabled: t.rowSecurity,
          rlsForced: t.forceRowSecurity,
          policies: t.policies,
          orgPredicate: withOrgPredicate.has(t.table),
          weakPolicies: weakByTable.get(t.table) ?? [],
          foreignRowsVisible: null,
          syntheticRowsVisible: null,
          observed: false,
          failures: [],
        },
      ]),
    )

    /* Totals as the admin under platform scope, to know what there was to hide. */
    const totals = new Map<string, number>()
    await admin.begin(async (tx) => {
      await tx`select set_config('app.scope', 'platform', true)`
      for (const t of tables) {
        const [r] = await tx.unsafe<{ n: string }[]>(
          `select count(*)::bigint as n from public.${quoteIdent(t.table)}`,
        )
        totals.set(t.table, Number(r?.n ?? 0))
      }
    })

    /* The leak reads, per table, as the application role. Each read sits in
     * its own savepoint: a statement error otherwise aborts the whole
     * transaction and every later table reports "current transaction is
     * aborted" instead of being probed. */
    const probed = async (tx: postgres.TransactionSql, query: string, params: unknown[]): Promise<number> => {
      await tx`savepoint probe`
      try {
        const [r] = await tx.unsafe<{ n: string }[]>(query, params as never[])
        return Number(r?.n ?? 0)
      } finally {
        await tx`rollback to savepoint probe`
      }
    }
    await app.begin('isolation level repeatable read read only', async (tx) => {
      await setContext(tx, orgA)
      for (const t of tables) {
        const audit = audits.get(t.table)!
        try {
          audit.foreignRowsVisible = t.hasOrgId
            ? await probed(tx, `select count(*)::bigint as n from public.${quoteIdent(t.table)} where org_id is distinct from $1`, [orgA])
            : await probed(tx, `select count(*)::bigint as n from public.${quoteIdent(t.table)} where id <> $1`, [orgA])
        } catch (cause) {
          audit.failures.push(
            `leak probe failed: ${cause instanceof Error ? cause.message : String(cause)}`,
          )
        }
      }
    })
    await app.begin('isolation level repeatable read read only', async (tx) => {
      await setContext(tx, SYNTHETIC_ORG_ID)
      for (const t of tables) {
        const audit = audits.get(t.table)!
        try {
          audit.syntheticRowsVisible = await probed(
            tx,
            `select count(*)::bigint as n from public.${quoteIdent(t.table)}`,
            [],
          )
        } catch (cause) {
          audit.failures.push(
            `synthetic probe failed: ${cause instanceof Error ? cause.message : String(cause)}`,
          )
        }
      }
    })

    for (const audit of audits.values()) {
      audit.observed = (totals.get(audit.table) ?? 0) > 0
      if (!audit.rlsEnabled) audit.failures.push('row security not enabled')
      if (!audit.rlsForced) audit.failures.push('row security not forced')
      if (audit.policies === 0) audit.failures.push('no policies')
      if (!audit.orgPredicate) {
        const exception = ORG_PREDICATE_EXCEPTIONS.find((e) => e.table === audit.table)
        if (exception)
          audit.orgPredicateWaivedBy = {
            reason: exception.reason,
            documentedIn: exception.documentedIn,
            pinnedBy: exception.pinnedBy,
          }
        else audit.failures.push('no policy references the tenant context (app_org)')
      }
      for (const weak of audit.weakPolicies) audit.failures.push(`unscoped permissive policy: ${weak}`)
      if (audit.foreignRowsVisible === null && audit.failures.every((f) => !f.startsWith('leak probe')))
        audit.failures.push('cross-tenant leak test missing: table was never probed')
      if ((audit.foreignRowsVisible ?? 0) > 0)
        audit.failures.push(`${audit.foreignRowsVisible} foreign rows visible to the app role`)
      if ((audit.syntheticRowsVisible ?? 0) > 0)
        audit.failures.push(`${audit.syntheticRowsVisible} rows visible under a nonexistent tenant`)
    }

    /* A stale exception fails the run: the table it excuses has either gained
     * the org predicate after all (the waiver now hides a real question) or
     * no longer exists (the list describes a database that is not there).
     * Either way the entry needs a human to re-read it, which is what the
     * failure is for. */
    const staleExceptions = ORG_PREDICATE_EXCEPTIONS.filter((e) => {
      const audit = audits.get(e.table)
      return !audit || audit.orgPredicate
    }).map((e) => e.table)

    const list = [...audits.values()].sort((a, b) => a.table.localeCompare(b.table))
    const failed = list.filter((a) => a.failures.length > 0)
    return {
      check: 'rls-coverage',
      at: new Date().toISOString(),
      database: redactUrl(options.adminUrl),
      appRole: role.who,
      tenantTables: list.length,
      failedTables: failed.length,
      unobservedTables: list.filter((a) => !a.observed).length,
      /** Exception entries that no longer match anything — reported so the
       *  list is maintained, and counted in `ok`. */
      staleExceptions,
      ok: failed.length === 0 && staleExceptions.length === 0,
      tables: list,
    }
  } finally {
    await app.end({ timeout: 5 })
    await admin.end({ timeout: 5 })
  }
}

async function main(): Promise<void> {
  loadDotEnvFile()
  const env = loadEnv()
  const adminUrl = env.DATABASE_ADMIN_URL ?? env.DATABASE_URL
  const appUrl = env.DATABASE_URL
  const outFlag = process.argv.indexOf('--out')
  const outPath = outFlag !== -1 && process.argv[outFlag + 1] ? resolve(process.argv[outFlag + 1]) : DEFAULT_OUTPUT

  const record = await auditRlsCoverage({ adminUrl, appUrl })

  mkdirSync(dirname(outPath), { recursive: true })
  writeFileSync(outPath, JSON.stringify(record, null, 2) + '\n')

  const failed = record.tables.filter((t) => t.failures.length > 0)
  console.log(
    `rls-coverage: ${record.tenantTables} tenant-owned tables, ` +
      `${record.tenantTables - record.failedTables} covered, ${record.failedTables} failing, ` +
      `${record.unobservedTables} with no rows to observe`,
  )
  for (const t of failed) {
    console.error(`  FAIL ${t.table}: ${t.failures.join('; ')}`)
  }
  for (const table of record.staleExceptions) {
    console.error(`  STALE org-predicate exception for ${table}: the table is gone or now has an org predicate`)
  }
  const waived = record.tables.filter((t) => t.orgPredicateWaivedBy)
  for (const t of waived) {
    console.log(
      `  WAIVED ${t.table}: org-predicate rule waived — see ${t.orgPredicateWaivedBy!.documentedIn}`,
    )
  }
  console.log(`record written to ${outPath}`)
  if (!record.ok) {
    console.error('rls-coverage: FAILED')
    process.exitCode = 1
  }
}

const invokedDirectly = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (invokedDirectly) {
  main().catch((cause) => {
    console.error(`rls-coverage: ${cause instanceof Error ? cause.message : String(cause)}`)
    process.exitCode = 1
  })
}
