/** Gives every staff login that has no employee record one (audit task 5.1.2).
 *
 *      npm run db:backfill-staff-employees            # dry run, writes nothing
 *      npm run db:backfill-staff-employees -- --apply # writes the changes
 *
 *  A staff login (a role in the contract's `STAFF_ACCOUNT_ROLES`, so never a
 *  customer, a supplier, a platform `superadmin` or a `test` account) with no live employee record gets one: the unlinked
 *  employee record of the same organization with the same name is linked to
 *  the login when it is the only one with that name, otherwise a new employee
 *  record is created with the next `EMP-####` number, in the status that
 *  matches the account. The same rule `POST /admin/staff` applies as it
 *  creates accounts.
 *
 *  A dry run is the default: it prints what would change per organization and
 *  per login, and writes nothing. Only the explicit `--apply` flag writes.
 *  Running it again after `--apply` finds nothing to do.
 *
 *  Listing the organizations is the one cross-tenant read, on the admin
 *  connection under the platform scope (as `backfill-finance-setup.ts` does).
 *  Each organization is then processed in its own transaction with the tenant
 *  context set to it, so RLS refuses any row outside it. One organization
 *  failing does not stop the rest.
 */
import { sql } from 'drizzle-orm'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createDb, type Database } from '../src/db/client'
import { applyTenantContext, systemPrincipal, type Principal } from '../src/db/tenant'
import { loadDotEnvFile, loadEnv } from '../src/env'
import {
  syncOrganizationStaffEmployeeRecords,
  type StaffRecordChange,
} from '../src/modules/staff-records/staff-records.service'

export interface BackfillStaffEmployeesLine {
  orgId: string
  name: string
  /** Staff logins of the organization with no employee record before the run. */
  missing: number
  created: number
  linked: number
  changes: StaffRecordChange[]
}

export interface BackfillStaffEmployeesSummary {
  apply: boolean
  organizations: number
  organizationsWithMissing: number
  staffMissing: number
  created: number
  linked: number
  failed: number
  lines: BackfillStaffEmployeesLine[]
}

export interface BackfillStaffEmployeesOptions {
  /** Write the changes. Absent or false is a dry run. */
  apply?: boolean
  log?: (line: string) => void
}

/** `--apply` is the only flag that writes; anything else is refused rather
 *  than silently ignored, so a typo cannot be mistaken for a dry run. */
export function parseBackfillArgs(argv: readonly string[]): { apply: boolean } {
  const unknown = argv.filter((arg) => arg !== '--apply')
  if (unknown.length > 0) {
    throw new Error(
      `unknown argument(s): ${unknown.join(', ')} — usage: backfill-staff-employees [--apply]`,
    )
  }
  return { apply: argv.includes('--apply') }
}

/** Who the backfill writes as. Not a person: nobody may link the employee record
 *  tied to their own login (`employees_no_self_link`, 0040), so running as the
 *  owner would refuse the owner's own link and roll their organization back. */
export const STAFF_BACKFILL_USER_ID = '01STAFFRECORDS000000000000'

export async function backfillStaffEmployees(
  db: Database,
  options: BackfillStaffEmployeesOptions = {},
): Promise<BackfillStaffEmployeesSummary> {
  const apply = options.apply === true
  const log = options.log ?? (() => {})

  const orgs = await db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    return (await tx.execute(sql`
      select o.id as org_id, o.name as name
        from organizations o
       where o.deleted_at is null
       order by o.created_at, o.id
    `)) as unknown as { org_id: string; name: string }[]
  })

  const summary: BackfillStaffEmployeesSummary = {
    apply,
    organizations: orgs.length,
    organizationsWithMissing: 0,
    staffMissing: 0,
    created: 0,
    linked: 0,
    failed: 0,
    lines: [],
  }

  for (const org of orgs) {
    try {
      const actor: Principal = {
        ...systemPrincipal(org.org_id, STAFF_BACKFILL_USER_ID),
        name: 'staff-records-backfill',
      }
      const result = await db.transaction(async (tx) => {
        await applyTenantContext(tx, actor)
        return syncOrganizationStaffEmployeeRecords(tx, { orgId: org.org_id, actor, apply })
      })

      summary.lines.push({
        orgId: org.org_id,
        name: org.name,
        missing: result.missing,
        created: result.created,
        linked: result.linked,
        changes: result.changes,
      })
      if (result.missing > 0) {
        summary.organizationsWithMissing += 1
        summary.staffMissing += result.missing
        summary.created += result.created
        summary.linked += result.linked
        log(
          apply
            ? `org ${org.org_id} ${org.name}: created ${result.created} employee record(s), linked ${result.linked} (${result.missing} staff account(s) without one)`
            : `org ${org.org_id} ${org.name}: would create ${result.created} employee record(s), link ${result.linked} (${result.missing} staff account(s) without one)`,
        )
        for (const change of result.changes) {
          if (change.action === 'link') {
            log(
              `  ${apply ? 'linked' : 'would link'} ${change.employeeNumber} to ${change.name} (${change.role})`,
            )
          } else if (change.action === 'create') {
            log(
              `  ${apply ? 'created' : 'would create'} ${change.employeeNumber} for ${change.name} (${change.role})`,
            )
          }
          /* Why a record was created rather than linked, when the name was. */
          if (change.note) log(`    ${change.note}`)
        }
      }
    } catch (err) {
      summary.failed += 1
      log(`org ${org.org_id} ${org.name}: FAILED ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  if (apply) {
    log(
      `applied: created ${summary.created} employee record(s), linked ${summary.linked} across ${summary.organizationsWithMissing} organization(s); ${summary.failed} failed`,
    )
  } else {
    log(
      `dry run: ${summary.staffMissing} staff account(s) without an employee record in ${summary.organizationsWithMissing} organization(s) — would create ${summary.created}, link ${summary.linked}; nothing was written. Run with --apply to write.`,
    )
  }
  return summary
}

const invokedDirectly = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
if (invokedDirectly) {
  let args: { apply: boolean }
  try {
    args = parseBackfillArgs(process.argv.slice(2))
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err))
    process.exit(1)
  }
  loadDotEnvFile()
  const env = loadEnv()
  /* Only the admin connection may take the platform scope; the application
   * DSN would quietly run the runtime role cross-tenant. */
  if (!env.DATABASE_ADMIN_URL) {
    console.error('DATABASE_ADMIN_URL is required: only the admin connection lists the organizations.')
    process.exit(1)
  }
  const admin = createDb(env.DATABASE_ADMIN_URL, 1)
  try {
    const summary = await backfillStaffEmployees(admin.db, {
      apply: args.apply,
      log: (line) => console.log(line),
    })
    if (summary.failed > 0) process.exitCode = 1
  } finally {
    await admin.close()
  }
}
