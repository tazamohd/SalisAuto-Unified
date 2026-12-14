/** Restore-drill results (BLK-013): reading the tenant's drills and recording
 *  a new one, append-only, with its audit row.
 *
 *  Queries live in `backup-drills.repository.ts`. Who may read and record a
 *  drill (the tenant's owner, on top of `superadmin:v`/`c`) is checked by the
 *  route, where the reasons are written down; the route also validates the
 *  body before any transaction opens and presents the rows.
 */
import { ulid } from 'ulid'
import type { z } from 'zod'
import type { backupDrillCreate } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { notFound } from '../../http/errors'
import * as repo from './backup-drills.repository'
import type { DrillResultRow } from './backup-drills.repository'

export type { DrillResultRow } from './backup-drills.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** How many drills the list returns. */
const DRILL_LIST_LIMIT = 200

export function listDrills(tx: Tx): Promise<DrillResultRow[]> {
  return repo.listDrillResults(tx, DRILL_LIST_LIMIT)
}

export async function recordDrill(
  tx: Tx,
  principal: Principal,
  input: z.infer<typeof backupDrillCreate>,
  meta: AuditMeta = {},
): Promise<DrillResultRow> {
  const row = await repo.insertDrillResult(tx, {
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
  if (!row) throw notFound('Drill result')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'backup_drill_result',
    entityId: row.id,
    after: row,
    ...meta,
  })
  return row
}
