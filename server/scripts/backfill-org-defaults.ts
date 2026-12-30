/** Gives every live organization that has none the default service bays and
 *  default message templates (audit task 6.2.2), the same ones a new
 *  organization gets at sign-up (6.2.1).
 *
 *      npm run db:backfill-org-defaults            # dry run, writes nothing
 *      npm run db:backfill-org-defaults -- --apply # writes the defaults
 *
 *  Each category is decided on its own: an organization with no live service
 *  bay gets the default bays; one that already has any bay is skipped for
 *  bays. Likewise for message templates (SMS, WhatsApp and email templates;
 *  a document template of another kind does not count). So an organization
 *  that set up its own bays but no message templates gets only the templates.
 *  Likewise the part-request approvers (D-096): an organization with no value
 *  gets owner, manager and storekeeper; a list it set is left as it is. One
 *  that was cleared on purpose has no value either, so read the dry run first.
 *
 *  A dry run is the default: it prints what would change per organization and
 *  writes nothing. Only the explicit `--apply` flag writes. Running it again
 *  after `--apply` finds every category taken and creates nothing.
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
import { applyTenantContext } from '../src/db/tenant'
import { loadDotEnvFile, loadEnv } from '../src/env'
import {
  planOrganizationDefaults,
  seedMissingOrganizationDefaults,
} from '../src/modules/org-defaults/org-defaults.service'

export interface BackfillOrgDefaultsLine {
  orgId: string
  name: string
  existingBays: number
  existingMessageTemplates: number
  /** In a dry run: what would be created. With `--apply`: what was created. */
  baysCreated: number
  templatesCreated: number
  partApproversCreated: number
  baysSkipped: boolean
  templatesSkipped: boolean
}

export interface BackfillOrgDefaultsSummary {
  apply: boolean
  organizations: number
  /** Organizations where at least one default row was (or would be) created. */
  organizationsSeeded: number
  baysCreated: number
  templatesCreated: number
  /** Organizations given the default part-request approvers. */
  partApproversCreated: number
  baysSkippedOrganizations: number
  templatesSkippedOrganizations: number
  failed: number
  lines: BackfillOrgDefaultsLine[]
}

export interface BackfillOrgDefaultsOptions {
  /** Write the defaults. Absent or false is a dry run. */
  apply?: boolean
  log?: (line: string) => void
}

/** `--apply` is the only flag that writes; anything else is refused rather
 *  than silently ignored, so a typo cannot be mistaken for a dry run. */
export function parseBackfillArgs(argv: readonly string[]): { apply: boolean } {
  const unknown = argv.filter((arg) => arg !== '--apply')
  if (unknown.length > 0) {
    throw new Error(`unknown argument(s): ${unknown.join(', ')} — usage: backfill-org-defaults [--apply]`)
  }
  return { apply: argv.includes('--apply') }
}

function skipNotes(line: { existingBays: number; existingMessageTemplates: number; baysSkipped: boolean; templatesSkipped: boolean }): string {
  const notes: string[] = []
  if (line.baysSkipped) notes.push(`bays already has ${line.existingBays} — skipped`)
  if (line.templatesSkipped) notes.push(`message templates already has ${line.existingMessageTemplates} — skipped`)
  return notes.length > 0 ? ` (${notes.join('; ')})` : ''
}

export async function backfillOrgDefaults(
  db: Database,
  options: BackfillOrgDefaultsOptions = {},
): Promise<BackfillOrgDefaultsSummary> {
  const apply = options.apply === true
  const log = options.log ?? (() => {})

  const orgs = await db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    return (await tx.execute(sql`
      select o.id as org_id, o.name as name,
             (select u.id from users u
               where u.org_id = o.id and u.role = 'owner' and u.deleted_at is null
               order by u.created_at limit 1) as owner_id,
             (select b.id from branches b
               where b.org_id = o.id and b.is_main = true and b.deleted_at is null
               order by b.created_at limit 1) as branch_id
        from organizations o
       where o.deleted_at is null
       order by o.created_at, o.id
    `)) as unknown as {
      org_id: string
      name: string
      owner_id: string | null
      branch_id: string | null
    }[]
  })

  const summary: BackfillOrgDefaultsSummary = {
    apply,
    organizations: orgs.length,
    organizationsSeeded: 0,
    baysCreated: 0,
    templatesCreated: 0,
    partApproversCreated: 0,
    baysSkippedOrganizations: 0,
    templatesSkippedOrganizations: 0,
    failed: 0,
    lines: [],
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
          name: 'org-defaults-backfill',
        })
        const input = { orgId: org.org_id, branchId: org.branch_id, actorId: org.owner_id }
        if (apply) return seedMissingOrganizationDefaults(tx, input)
        const plan = await planOrganizationDefaults(tx, org.org_id)
        return {
          existingBays: plan.existingBays,
          existingMessageTemplates: plan.existingMessageTemplates,
          baysCreated: plan.wouldCreateBays,
          templatesCreated: plan.wouldCreateMessageTemplates,
          partApproversCreated: plan.hasPartApprovers ? 0 : 1,
          baysSkipped: plan.existingBays > 0,
          templatesSkipped: plan.existingMessageTemplates > 0,
        }
      })

      const line: BackfillOrgDefaultsLine = { orgId: org.org_id, name: org.name, ...result }
      summary.lines.push(line)
      if (line.baysSkipped) summary.baysSkippedOrganizations += 1
      if (line.templatesSkipped) summary.templatesSkippedOrganizations += 1
      summary.partApproversCreated += line.partApproversCreated
      if (line.baysCreated > 0 || line.templatesCreated > 0 || line.partApproversCreated > 0) {
        summary.organizationsSeeded += 1
        summary.baysCreated += line.baysCreated
        summary.templatesCreated += line.templatesCreated
      }
      log(
        apply
          ? `org ${org.org_id} ${org.name}: created ${line.baysCreated} default bay(s), ${line.templatesCreated} default message template(s)${line.partApproversCreated ? ', set the default part-request approvers' : ''}${skipNotes(line)}`
          : `org ${org.org_id} ${org.name}: would create ${line.baysCreated} default bay(s), ${line.templatesCreated} default message template(s)${line.partApproversCreated ? ', set the default part-request approvers' : ''}${skipNotes(line)}`,
      )
    } catch (err) {
      summary.failed += 1
      log(`org ${org.org_id} ${org.name}: FAILED ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  if (apply) {
    log(
      `applied: created ${summary.baysCreated} default bay(s) and ${summary.templatesCreated} default message template(s) across ${summary.organizationsSeeded} organization(s); skipped ${summary.baysSkippedOrganizations} for bays and ${summary.templatesSkippedOrganizations} for message templates; ${summary.failed} failed; default part-request approvers set for ${summary.partApproversCreated} organization(s)`,
    )
  } else {
    log(
      `dry run: would create ${summary.baysCreated} default bay(s) and ${summary.templatesCreated} default message template(s) across ${summary.organizationsSeeded} organization(s); skipped ${summary.baysSkippedOrganizations} for bays and ${summary.templatesSkippedOrganizations} for message templates; default part-request approvers would be set for ${summary.partApproversCreated} organization(s); nothing was written. Run with --apply to write.`,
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
    const summary = await backfillOrgDefaults(admin.db, {
      apply: args.apply,
      log: (line) => console.log(line),
    })
    if (summary.failed > 0) process.exitCode = 1
  } finally {
    await admin.close()
  }
}
