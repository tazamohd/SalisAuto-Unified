/** Approval links (staff side): the estimate and customer reads, and the
 *  draft-to-sent write, behind issuing and revoking a link.
 *
 *  The link rows themselves are written by `services/approval-link-service.ts`.
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so row
 *  level security already limits it to the caller's organization) and returns
 *  rows, or `undefined` when nothing matched.
 */
import { and, eq, isNull } from 'drizzle-orm'
import { customers, estimates } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export interface EstimateForLink {
  id: string
  code: string
  version: number
  status: string
  customerId: string | null
  validUntil: Date | null
  customerSignedAt: Date | null
}

/** Locked, so a signature landing now is seen before a link goes out. */
export async function findEstimateForLink(tx: Tx, id: string): Promise<EstimateForLink | undefined> {
  const [row] = await tx
    .select({
      id: estimates.id,
      code: estimates.code,
      version: estimates.version,
      status: estimates.status,
      customerId: estimates.customerId,
      validUntil: estimates.validUntil,
      customerSignedAt: estimates.customerSignedAt,
    })
    .from(estimates)
    .where(and(eq(estimates.id, id), isNull(estimates.deletedAt)))
    .limit(1)
    .for('update')
  return row
}

export async function findEstimateId(tx: Tx, id: string): Promise<{ id: string } | undefined> {
  const [row] = await tx
    .select({ id: estimates.id })
    .from(estimates)
    .where(and(eq(estimates.id, id), isNull(estimates.deletedAt)))
    .limit(1)
  return row
}

/** Draft to sent, only if the estimate is still at `version`; `undefined`
 *  means somebody else changed it first. */
export async function markEstimateSent(
  tx: Tx,
  id: string,
  version: number,
  userId: string,
): Promise<{ id: string } | undefined> {
  const [row] = await tx
    .update(estimates)
    .set({ status: 'sent', updatedBy: userId })
    .where(and(eq(estimates.id, id), eq(estimates.version, version)))
    .returning({ id: estimates.id })
  return row
}

export async function findCustomerPhone(tx: Tx, customerId: string): Promise<{ phone: string | null } | undefined> {
  const [row] = await tx
    .select({ phone: customers.phone })
    .from(customers)
    .where(and(eq(customers.id, customerId), isNull(customers.deletedAt)))
    .limit(1)
  return row
}
