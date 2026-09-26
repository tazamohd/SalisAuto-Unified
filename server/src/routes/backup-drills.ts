/** `GET /backup/drills` / `POST /backup/drills` — restore-drill results, the
 *  only backup fact this system can honestly report (BLK-013).
 *
 *  `Backup.tsx` and `DataBackup.tsx` used to render fabricated backup history
 *  (`BK-0048`, `4.2 GB`, `AWS S3`, "18 min") and were then converted to honest
 *  gap states. There is still no backup subsystem in this repository — backup
 *  automation is platform-side (`docs/BACKUP_RESTORE.md` §5), so no schedule,
 *  size, destination or retention figure exists here to show, and none is
 *  invented. What *can* exist is the one deliverable §4 names: "Record the
 *  date, the operator, the dump identifier, the elapsed time and the outcome …
 *  A drill with no recorded result did not happen." That record is
 *  `backup_drill_results`, append-only.
 *
 *  `releaseBlocker` is true until at least one drill has been recorded with a
 *  `pass` outcome — the §5 open item ("Restore drill result: Not recorded —
 *  release blocker") computed from the table rather than restated.
 *
 *  **Who.** Gated on the `superadmin` module, which the matrix grants to
 *  exactly `owner` and `superadmin` (plus the all-access `test` account) — the
 *  owner of the business and the platform operator who runs the restore.
 *  Nobody else: a branch manager holds `settings:ve` and could open the old
 *  Backup screen, but disaster-recovery evidence is the owner's, and no cell of
 *  the matrix moves to express that.
 */
import { desc } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { backupDrillCreate, type BackupDrillView } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { backupDrillResults } from '../db/schema'
import { withTenant } from '../db/tenant'
import { badRequest, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'

const MODULE = 'superadmin'

export interface BackupDrillDeps {
  db: Database
}

type DrillRow = typeof backupDrillResults.$inferSelect

function present(row: DrillRow): BackupDrillView {
  return {
    id: row.id,
    drilledAt: new Date(row.drilledAt).toISOString(),
    performedBy: row.performedBy,
    performedByName: row.performedByName ?? null,
    backupLabel: row.backupLabel,
    restoreTarget: row.restoreTarget,
    durationSeconds: row.durationSeconds,
    rowsVerified: Number(row.rowsVerified),
    outcome: row.outcome === 'pass' ? 'pass' : 'fail',
    notes: row.notes ?? null,
    createdAt: new Date(row.createdAt).toISOString(),
  }
}

export function registerBackupDrillRoutes(app: FastifyInstance, deps: BackupDrillDeps): void {
  app.get('/backup/drills', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const rows = await tx
        .select()
        .from(backupDrillResults)
        .orderBy(desc(backupDrillResults.drilledAt), desc(backupDrillResults.createdAt), desc(backupDrillResults.id))
        .limit(200)
      const drills = rows.map(present)
      const lastPass = drills.find((d) => d.outcome === 'pass') ?? null
      return {
        drills,
        latest: drills[0] ?? null,
        lastPass,
        releaseBlocker: lastPass === null,
        /* Named rather than zeroed: this system has no backup subsystem to
         * read a schedule, a size or a destination from. */
        scheduleTracked: false,
        sizeTracked: false,
      }
    })
  })

  app.post('/backup/drills', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const parsed = backupDrillCreate.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid drill result.', issue?.path.join('.'))
    }
    const input = parsed.data
    if (new Date(input.drilledAt).getTime() > Date.now() + 5 * 60 * 1000) {
      throw badRequest('A drill cannot be recorded as having happened in the future.', 'drilledAt')
    }

    const created = await withTenant(deps.db, principal, async (tx) => {
      const [row] = await tx
        .insert(backupDrillResults)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: null,
          drilledAt: new Date(input.drilledAt),
          /* The performer is the caller, never a name typed into the form. */
          performedBy: principal.userId,
          performedByName: principal.name ?? null,
          backupLabel: input.backupLabel,
          restoreTarget: input.restoreTarget,
          durationSeconds: input.durationSeconds,
          rowsVerified: input.rowsVerified,
          outcome: input.outcome,
          notes: input.notes ?? null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Drill result')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'backup_drill_result',
        entityId: row.id,
        after: row,
        ...metaOf(request),
      })
      return present(row)
    })
    reply.code(201)
    return created
  })
}
