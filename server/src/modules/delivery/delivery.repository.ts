/** Delivery sign-off: the queries behind capturing a customer's signature at
 *  hand-back — whether one already exists for the job card, and the insert.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. RLS confines every one
 *  to the caller's organization.
 */
import { and, eq, isNull } from 'drizzle-orm'
import { deliverySignoffs, jobCards } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type SignoffRow = typeof deliverySignoffs.$inferSelect

/** The live sign-off already captured for a job card, if any. */
export async function findLiveSignoffForJob(tx: Tx, jobCardId: string): Promise<{ id: string } | undefined> {
  const [existing] = await tx
    .select({ id: deliverySignoffs.id })
    .from(deliverySignoffs)
    .where(and(eq(deliverySignoffs.jobCardId, jobCardId), isNull(deliverySignoffs.deletedAt)))
    .limit(1)
  return existing
}

/** Locks the card and returns the customer's name on it now. An erasure takes the
 *  same lock (`retention/erasure-request-service.ts`), so a signature cannot be
 *  filed under a name that is being erased. */
export async function lockJobCustomerName(tx: Tx, jobCardId: string): Promise<string | undefined> {
  const [row] = await tx
    .select({ customerName: jobCards.customerName })
    .from(jobCards)
    .where(eq(jobCards.id, jobCardId))
    .for('no key update')
  return row?.customerName
}

export async function insertSignoff(tx: Tx, values: Record<string, unknown>): Promise<SignoffRow | undefined> {
  const [row] = await tx
    .insert(deliverySignoffs)
    .values(values as never)
    .returning()
  return row
}
