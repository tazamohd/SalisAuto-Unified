/** Gives every live organization the Saudi garage chart of accounts (F1-02),
 *  its journals and its default-account settings (F1-03) and its payment terms
 *  (F1-05, skipped by name).
 *
 *      npm run db:backfill-finance
 *
 * `POST /auth/register` seeds the template for new tenants; this reaches the
 * ones created before that, and any whose chart lost a template account. It
 * runs `seedFinanceSetup`, which only inserts what is missing — keyed by
 * `(org_id, code)` for accounts and by prefix range for groups — so an
 * organization's own 1100 keeps its name and is never duplicated, and a second
 * run prints zeros. Journals are skipped by code (a branch's cash journal when
 * the branch has one) and an existing settings row only has its NULL roles
 * filled.
 *
 * Listing the organizations is the one cross-tenant read, on the admin
 * connection under the platform scope (as `expiry-sweep.ts` and `seed.ts` do).
 * Each organization is then seeded in its own transaction, with the tenant
 * context set to that organization (`applyTenantContext`), so RLS refuses any
 * row outside it. One organization failing does not stop the rest.
 */
import { sql } from 'drizzle-orm'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { seedFinanceSetup } from '../src/accounting/templates/seed-finance-setup'
import { createDb, type Database } from '../src/db/client'
import { applyTenantContext } from '../src/db/tenant'
import { loadDotEnvFile, loadEnv } from '../src/env'

export interface BackfillLine {
  orgId: string
  name: string
  groupsCreated: number
  accountsCreated: number
  journalsCreated: number
  rolesMapped: number
  paymentTermsCreated: number
  taxesCreated: number
  methodLinesCreated: number
}

export interface BackfillSummary {
  lines: BackfillLine[]
  groupsCreated: number
  accountsCreated: number
  journalsCreated: number
  rolesMapped: number
  paymentTermsCreated: number
  taxesCreated: number
  methodLinesCreated: number
  failed: number
}

export async function backfillFinanceSetup(
  db: Database,
  log: (line: string) => void = () => {},
): Promise<BackfillSummary> {
  const orgs = await db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    return (await tx.execute(sql`
      select o.id as org_id, o.name as name,
             (select u.id from users u
               where u.org_id = o.id and u.role = 'owner' and u.deleted_at is null
               order by u.created_at limit 1) as owner_id
        from organizations o
       where o.deleted_at is null
       order by o.created_at, o.id
    `)) as unknown as { org_id: string; name: string; owner_id: string | null }[]
  })

  const summary: BackfillSummary = {
    lines: [],
    groupsCreated: 0,
    accountsCreated: 0,
    journalsCreated: 0,
    rolesMapped: 0,
    paymentTermsCreated: 0,
    taxesCreated: 0,
    methodLinesCreated: 0,
    failed: 0,
  }
  for (const org of orgs) {
    try {
      const result = await db.transaction(async (tx) => {
        await applyTenantContext(tx, {
          userId: org.owner_id ?? 'system',
          orgId: org.org_id,
          branchId: null,
          role: 'owner',
          scope: 'all',
          name: 'finance-backfill',
        })
        return seedFinanceSetup(tx, { orgId: org.org_id, userId: org.owner_id })
      })
      summary.lines.push({ orgId: org.org_id, name: org.name, ...result })
      summary.groupsCreated += result.groupsCreated
      summary.accountsCreated += result.accountsCreated
      summary.journalsCreated += result.journalsCreated
      summary.rolesMapped += result.rolesMapped
      summary.paymentTermsCreated += result.paymentTermsCreated
      summary.taxesCreated += result.taxesCreated
      summary.methodLinesCreated += result.methodLinesCreated
      log(
        `org ${org.org_id} ${org.name}: +${result.groupsCreated} groups +${result.accountsCreated} accounts +${result.journalsCreated} journals +${result.rolesMapped} default accounts +${result.paymentTermsCreated} payment terms +${result.taxesCreated} taxes +${result.methodLinesCreated} payment method lines`,
      )
    } catch (err) {
      summary.failed += 1
      log(`org ${org.org_id} ${org.name}: FAILED ${err instanceof Error ? err.message : String(err)}`)
    }
  }
  log(
    `total: ${orgs.length} organization(s), +${summary.groupsCreated} groups +${summary.accountsCreated} accounts +${summary.journalsCreated} journals +${summary.rolesMapped} default accounts +${summary.paymentTermsCreated} payment terms +${summary.taxesCreated} taxes +${summary.methodLinesCreated} payment method lines, ${summary.failed} failed`,
  )
  return summary
}

const invokedDirectly = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
if (invokedDirectly) {
  loadDotEnvFile()
  const env = loadEnv()
  /* Only the admin role may take the platform scope; the application DSN
   * would quietly run the runtime role cross-tenant. */
  if (!env.DATABASE_ADMIN_URL) {
    console.error('DATABASE_ADMIN_URL is required: only the admin connection lists the organizations.')
    process.exit(1)
  }
  const admin = createDb(env.DATABASE_ADMIN_URL, 1)
  try {
    const summary = await backfillFinanceSetup(admin.db, (line) => console.log(line))
    if (summary.failed > 0) process.exitCode = 1
  } finally {
    await admin.close()
  }
}
