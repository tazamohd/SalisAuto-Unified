/** Leave request decisions: the queries behind approving or rejecting a
 *  submitted request — the locked read and the version-checked update.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. RLS confines every one
 *  to the caller's organization.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import { leaveRequests } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type LeaveRow = typeof leaveRequests.$inferSelect

/** The live request, locked `FOR UPDATE` for the decision. */
export async function findLiveLeaveForUpdate(tx: Tx, id: string): Promise<LeaveRow | undefined> {
  const [row] = await tx
    .select()
    .from(leaveRequests)
    .where(and(eq(leaveRequests.id, id), isNull(leaveRequests.deletedAt)))
    .limit(1)
    .for('update')
  return row
}

/** Records the decision when the row is still at `version`; `undefined` when
 *  it moved on. `decidedAt` is the database's own `now()`. */
export async function recordLeaveDecision(
  tx: Tx,
  id: string,
  version: number,
  decision: { status: 'approved' | 'rejected'; approverId: string; reason: string | null; updatedBy: string },
): Promise<LeaveRow | undefined> {
  const [after] = await tx
    .update(leaveRequests)
    .set({
      status: decision.status,
      approverId: decision.approverId,
      decidedAt: sql`now()`,
      reason: decision.reason,
      updatedBy: decision.updatedBy,
    })
    .where(and(eq(leaveRequests.id, id), eq(leaveRequests.version, version)))
    .returning()
  return after
}
