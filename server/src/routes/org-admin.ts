/** Organization administration reads and the one profile write (BLK-013 wave
 *  2, pack AH).
 *
 *  - `PATCH /organization` — the organization's own name and registration
 *    numbers. `routes/organization.ts` is read-only on purpose and says the
 *    write "belongs to whatever owns organization administration"; this is
 *    that. Gated on `admin:e` — tenant administration, owner (and the platform
 *    administrator on its own organization) — not on `settings`, which a
 *    branch-scoped manager can edit: the VAT number is stamped on every
 *    invoice every branch issues, so a branch must not be able to change it.
 *    The VAT and CR numbers are checked against the same formats the invoice
 *    schema uses. The VAT *rate* stays deployment configuration and is not
 *    writable here or anywhere.
 *  - `GET /system/backups` — what is actually recorded about backups. Nothing in
 *    this application takes one (`docs/BACKUP_RESTORE.md`: "Backup automation —
 *    not present in this repository; assumed to be platform-side"), so this
 *    reports exactly that, plus the runs and restore drills ops tooling has
 *    logged to `backup_runs` (`scripts/record-backup-run.ts`). No run is
 *    invented; "nothing recorded" is an answer. The retention period is an
 *    open decision (D-160), reported as such.
 *  - `GET /enterprise/branch-rollup` — per-branch counts and money over the
 *    organization's recorded job cards, invoices and customers, grouped in SQL.
 *    Gated on `execreports:v`, the module the BI and executive screens use. RLS
 *    narrows a branch-scoped caller to their own branch. Franchise groups,
 *    franchise agreements and revenue sharing are not modelled — SALIS is one
 *    organization with branches — so none is reported.
 */
import { and, desc, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { organizationProfileUpdate } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { backupRuns, organizations } from '../db/schema'
import { withTenant } from '../db/tenant'
import { badRequest, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { Env } from '../env'

export interface OrgAdminDeps {
  db: Database
  env: Env
}

type BackupRunRow = typeof backupRuns.$inferSelect

function presentRun(row: BackupRunRow) {
  return {
    id: row.id,
    kind: row.kind,
    outcome: row.outcome,
    startedAt: new Date(row.startedAt).toISOString(),
    completedAt: new Date(row.completedAt).toISOString(),
    durationSeconds: Math.max(
      0,
      Math.round((new Date(row.completedAt).getTime() - new Date(row.startedAt).getTime()) / 1000),
    ),
    dumpIdentifier: row.dumpIdentifier,
    sizeBytes: row.sizeBytes ?? null,
    operator: row.operator,
    notes: row.notes ?? null,
  }
}

export function registerOrgAdminRoutes(app: FastifyInstance, deps: OrgAdminDeps): void {
  app.patch('/organization', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'admin', 'e')
    const parsed = organizationProfileUpdate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid organization profile.', issue?.path.join('.') || undefined)
    }
    const patch = parsed.data

    return withTenant(deps.db, principal, async (tx) => {
      const [before] = await tx
        .select()
        .from(organizations)
        .where(and(eq(organizations.id, principal.orgId), isNull(organizations.deletedAt)))
        .limit(1)
      if (!before) throw notFound('Organization')

      const values: Partial<typeof organizations.$inferInsert> = {}
      if (patch.name !== undefined) values.name = patch.name
      if (patch.nameAr !== undefined) values.nameAr = patch.nameAr && patch.nameAr.length > 0 ? patch.nameAr : null
      if (patch.vatNumber !== undefined) values.vatNumber = patch.vatNumber
      if (patch.crNumber !== undefined) values.crNumber = patch.crNumber

      const [after] = await tx
        .update(organizations)
        .set(values)
        .where(eq(organizations.id, before.id))
        .returning()
      if (!after) throw notFound('Organization')

      const pick = (row: typeof before) => ({
        name: row.name,
        nameAr: row.nameAr,
        vatNumber: row.vatNumber,
        crNumber: row.crNumber,
      })
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'organization',
        entityId: before.id,
        before: pick(before),
        after: pick(after),
        ...metaOf(request),
      })

      return {
        ...pick(after),
        vatRateBps: deps.env.VAT_RATE_BPS,
        vatRateSource: 'deployment-configuration' as const,
      }
    })
  })

  app.get('/system/backups', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'settings', 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const runs = await tx.select().from(backupRuns).orderBy(desc(backupRuns.completedAt)).limit(50)
      const [counts] = (await tx.execute(sql`
        select
          count(*) filter (where kind = 'backup')::int                                   as backups,
          count(*) filter (where kind = 'restore_drill')::int                            as restore_drills,
          count(*) filter (where outcome = 'failed')::int                                as failed,
          max(completed_at) filter (where kind = 'backup' and outcome = 'succeeded')     as last_backup_at,
          max(completed_at) filter (where kind = 'restore_drill' and outcome = 'succeeded') as last_drill_at
        from backup_runs
      `)) as unknown as Array<Record<string, unknown>>

      const presented = runs.map(presentRun)
      const iso = (value: unknown) => (value ? new Date(value as string).toISOString() : null)
      return {
        automation: {
          /* Stated, not probed: no code in this repository schedules or takes a
           * backup. A deployment that runs one records it through the ops
           * script, and it shows below. */
          inRepository: false,
          procedure: 'docs/BACKUP_RESTORE.md',
        },
        retention: { decided: false, decision: 'D-160' },
        lastSuccessfulBackupAt: iso(counts?.last_backup_at),
        lastSuccessfulRestoreDrillAt: iso(counts?.last_drill_at),
        counts: {
          backups: Number(counts?.backups ?? 0),
          restoreDrills: Number(counts?.restore_drills ?? 0),
          failed: Number(counts?.failed ?? 0),
        },
        runs: presented,
      }
    })
  })

  app.get('/enterprise/branch-rollup', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'execreports', 'v')

    return withTenant(deps.db, principal, async (tx) => {
      /* Every figure is grouped by branch in SQL over the rows RLS lets this
       * caller see; `null` is the organization-level bucket (rows recorded
       * with no branch). Money stays integer halalas. */
      const rows = (await tx.execute(sql`
        with jobs as (
          select branch_id,
                 count(*)::int as job_cards,
                 count(*) filter (where status in ('pending','in_progress'))::int as open_job_cards
            from job_cards where deleted_at is null group by branch_id
        ), inv as (
          select branch_id,
                 count(*)::int as issued_invoices,
                 coalesce(sum(total_halalas), 0)::bigint as invoiced_halalas,
                 coalesce(sum(paid_halalas), 0)::bigint  as collected_halalas
            from invoices where deleted_at is null and status not in ('draft','cancelled') group by branch_id
        ), cust as (
          select branch_id, count(*)::int as customers
            from customers where deleted_at is null group by branch_id
        ), keys as (
          select id as branch_id from branches where deleted_at is null
          union select branch_id from jobs
          union select branch_id from inv
          union select branch_id from cust
        )
        select k.branch_id, b.name, b.name_ar, b.city, coalesce(b.is_main, false) as is_main,
               coalesce(j.job_cards, 0) as job_cards, coalesce(j.open_job_cards, 0) as open_job_cards,
               coalesce(i.issued_invoices, 0) as issued_invoices,
               coalesce(i.invoiced_halalas, 0) as invoiced_halalas,
               coalesce(i.collected_halalas, 0) as collected_halalas,
               coalesce(c.customers, 0) as customers
          from keys k
          left join branches b on b.id = k.branch_id
          left join jobs j on j.branch_id is not distinct from k.branch_id
          left join inv  i on i.branch_id is not distinct from k.branch_id
          left join cust c on c.branch_id is not distinct from k.branch_id
         order by coalesce(b.is_main, false) desc, b.name asc nulls last
      `)) as unknown as Array<Record<string, unknown>>

      const branches = rows.map((row) => ({
        branchId: (row.branch_id as string | null) ?? null,
        name: (row.name as string | null) ?? null,
        nameAr: (row.name_ar as string | null) ?? null,
        city: (row.city as string | null) ?? null,
        isMain: Boolean(row.is_main),
        jobCards: Number(row.job_cards),
        openJobCards: Number(row.open_job_cards),
        issuedInvoices: Number(row.issued_invoices),
        invoicedHalalas: Number(row.invoiced_halalas),
        collectedHalalas: Number(row.collected_halalas),
        customers: Number(row.customers),
      }))
      const sum = (pick: (b: (typeof branches)[number]) => number) => branches.reduce((acc, b) => acc + pick(b), 0)
      return {
        branches,
        totals: {
          branches: branches.filter((b) => b.branchId !== null).length,
          jobCards: sum((b) => b.jobCards),
          openJobCards: sum((b) => b.openJobCards),
          issuedInvoices: sum((b) => b.issuedInvoices),
          invoicedHalalas: sum((b) => b.invoicedHalalas),
          collectedHalalas: sum((b) => b.collectedHalalas),
          customers: sum((b) => b.customers),
        },
        /* Said out loud so a screen cannot imply otherwise. */
        franchiseModelled: false,
      }
    })
  })
}
