/** RLS coverage audit (V5-25 / P7 readiness).
 *
 *  Lists every tenant-owned table — any `public` table with an `org_id`
 *  column, plus `organizations` itself, the same definition the restore drill
 *  uses — and fails when either half of the tenancy guarantee is missing:
 *
 *  1. **RLS missing.** The table must have row security ENABLEd and FORCEd,
 *     at least one policy, and at least one policy whose USING or WITH CHECK
 *     references the tenant context (`app_org`). Catalog flags alone are not
 *     trusted: a `USING (true)` policy reads as "secured" in pg_class and
 *     leaks every row, which is why step 2 exists.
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
  ok: boolean
  tables: TableAudit[]
}

function tenantTables(all: TableInfo[]): TableInfo[] {
  return all.filter((t) => t.schema === 'public' && (t.hasOrgId || t.table === 'organizations'))
}

async function orgPredicates(sql: Sql): Promise<Set<string>> {
  const rows = await sql<{ tablename: string }[]>`
    select distinct tablename from pg_policies
    where schemaname = 'public'
      and (coalesce(qual, '') like '%app_org%' or coalesce(with_check, '') like '%app_org%')`
  return new Set(rows.map((r) => r.tablename))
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

    const tables = tenantTables(await listTables(admin))
    const withOrgPredicate = await orgPredicates(admin)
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

    /* The leak reads, per table, as the application role. */
    await app.begin('isolation level repeatable read read only', async (tx) => {
      await setContext(tx, orgA)
      for (const t of tables) {
        const audit = audits.get(t.table)!
        try {
          const [r] = t.hasOrgId
            ? await tx.unsafe<{ n: string }[]>(
                `select count(*)::bigint as n from public.${quoteIdent(t.table)} where org_id is distinct from $1`,
                [orgA],
              )
            : await tx.unsafe<{ n: string }[]>(
                `select count(*)::bigint as n from public.${quoteIdent(t.table)} where id <> $1`,
                [orgA],
              )
          audit.foreignRowsVisible = Number(r?.n ?? 0)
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
          const [r] = await tx.unsafe<{ n: string }[]>(
            `select count(*)::bigint as n from public.${quoteIdent(t.table)}`,
          )
          audit.syntheticRowsVisible = Number(r?.n ?? 0)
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
      if (!audit.orgPredicate) audit.failures.push('no policy references the tenant context (app_org)')
      if (audit.foreignRowsVisible === null && audit.failures.every((f) => !f.startsWith('leak probe')))
        audit.failures.push('cross-tenant leak test missing: table was never probed')
      if ((audit.foreignRowsVisible ?? 0) > 0)
        audit.failures.push(`${audit.foreignRowsVisible} foreign rows visible to the app role`)
      if ((audit.syntheticRowsVisible ?? 0) > 0)
        audit.failures.push(`${audit.syntheticRowsVisible} rows visible under a nonexistent tenant`)
    }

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
      ok: failed.length === 0,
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
