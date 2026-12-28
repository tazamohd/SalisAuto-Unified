/** Leave request decision rules: only a submitted request may be decided,
 *  once, by a version-checked write that records the approver, plus the audit
 *  row.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns the updated row; the route presents it. Queries live in
 *  `leave.repository.ts`. The route has already checked the `hr:a` grant and
 *  the body before any of this runs; the "why" is written at the top of
 *  `routes/leave.ts`.
 */
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound } from '../../http/errors'
import { requireDifferentApprover } from '../../security/permissions'
import { assertTransition } from '../../writers/writers'
import * as repo from './leave.repository'
import type { LeaveRow } from './leave.repository'

export type { LeaveRow } from './leave.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** Loads a request that may still be decided. A cross-tenant request is
 *  invisible under RLS and 404s; one already approved or rejected conflicts.
 *  Nobody decides their own leave: it is the employee's request whoever typed
 *  it in, so the test is whose record it is, not who created the row. */
async function loadDecidable(tx: Tx, principal: Principal, ref: string): Promise<LeaveRow> {
  const row = await repo.findLiveLeaveForUpdate(tx, ref)
  if (!row) throw notFound('Leave request')
  if (row.status === 'approved') throw conflict('This leave request is already approved.')
  if (row.status === 'rejected') throw conflict('This leave request is already rejected.')
  requireDifferentApprover(principal, await repo.leaveEmployeeUserId(tx, row.employeeId))
  return row
}

/** submitted → approved. An approval may carry a note; without one the
 *  request keeps the reason it was submitted with. */
export async function approveLeaveRequest(
  tx: Tx,
  principal: Principal,
  id: string,
  note: string | undefined,
  meta: AuditMeta = {},
): Promise<LeaveRow> {
  const before = await loadDecidable(tx, principal, id)
  /* After `loadDecidable`'s "already approved/rejected" 409s, so those keep
   * their words; the table refuses anything else (a legacy status). */
  assertTransition('leaveRequest', before.status, 'approved', { allowSame: false })
  const after = await repo.recordLeaveDecision(tx, before.id, before.version, {
    status: 'approved',
    approverId: principal.userId,
    reason: note ?? before.reason ?? null,
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This leave request changed since you loaded it.')

  await writeAudit(tx, {
    actor: principal,
    action: 'approve',
    entity: 'leave_request',
    entityId: after.id,
    before: { status: before.status },
    after: { status: after.status },
    reason: note ?? null,
    ...meta,
  })
  return after
}

/** submitted → rejected, always with the reason the route has required. */
export async function rejectLeaveRequest(
  tx: Tx,
  principal: Principal,
  id: string,
  reason: string,
  meta: AuditMeta = {},
): Promise<LeaveRow> {
  const before = await loadDecidable(tx, principal, id)
  assertTransition('leaveRequest', before.status, 'rejected', { allowSame: false })
  const after = await repo.recordLeaveDecision(tx, before.id, before.version, {
    status: 'rejected',
    approverId: principal.userId,
    reason,
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This leave request changed since you loaded it.')

  await writeAudit(tx, {
    actor: principal,
    action: 'reject',
    entity: 'leave_request',
    entityId: after.id,
    before: { status: before.status },
    after: { status: after.status },
    reason,
    ...meta,
  })
  return after
}
