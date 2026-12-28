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
 *  **Who.** The tenant's own owner, and nobody else. The route requires the
 *  `owner` role on top of `superadmin:v`/`c` (the module the screen is gated
 *  on), which leaves out:
 *    - the platform operator (`superadmin`), whose `platform` scope would
 *      otherwise read every tenant's drills; `r_not_platform` in
 *      `drizzle/0045` refuses that scope at the database as well, so the rule
 *      does not rest on this check alone;
 *    - the all-access `test` account, which holds every module but is not
 *      the business's owner;
 *    - a branch manager, who held `settings:ve` and could open the old Backup
 *      screen — disaster-recovery evidence is the owner's.
 *  No cell of the permission matrix moves to express this: the role check is
 *  narrower than any module grant could be.
 *
 *  Recording a drill lives in `modules/backup-drills/backup-drills.service.ts`,
 *  the queries in its repository.
 */
import type { FastifyInstance } from 'fastify'
import { backupDrillCreate, type BackupDrillView } from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest, forbidden } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import * as backupDrills from '../modules/backup-drills/backup-drills.service'
import type { DrillResultRow } from '../modules/backup-drills/backup-drills.service'

const MODULE = 'superadmin'

/** Drill results are the owner's: see the header. Checked after the module so
 *  a role with no grant at all is refused by the same path as everywhere else. */
function requireOwner(principal: Principal): void {
  if (principal.role !== 'owner') {
    throw forbidden({
      en: "Restore-drill results are the business owner's to read and record.",
      ar: 'نتائج تمارين الاستعادة يطّلع عليها ويسجّلها مالك المنشأة فقط.',
    })
  }
}

export interface BackupDrillDeps {
  db: Database
}

function present(row: DrillResultRow): BackupDrillView {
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
    requireOwner(principal)
    return withTenant(deps.db, principal, async (tx) => {
      const rows = await backupDrills.listDrills(tx)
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
    requireOwner(principal)
    const parsed = backupDrillCreate.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid drill result.', issue?.path.join('.'))
    }
    const input = parsed.data
    if (new Date(input.drilledAt).getTime() > Date.now() + 5 * 60 * 1000) {
      throw badRequest('A drill cannot be recorded as having happened in the future.', 'drilledAt')
    }

    const created = await withTenant(deps.db, principal, async (tx) =>
      present(await backupDrills.recordDrill(tx, principal, input, metaOf(request))),
    )
    reply.code(201)
    return created
  })
}
