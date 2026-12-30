/** Parts Network: the queries behind accepting a quotation (BLK-004) — the
 *  quotation and its request, the sibling quotations rejected with it, and the
 *  order it raises. Order lines and request/quotation lines are read and
 *  written by `parts-network-lines.ts`.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. RLS confines every one
 *  to the caller's organization.
 */
import { and, eq, isNull, ne } from 'drizzle-orm'
import { partsNetworkOrders, partsNetworkQuotations, partsNetworkRequests } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type QuotationRow = typeof partsNetworkQuotations.$inferSelect
export type RequestRow = typeof partsNetworkRequests.$inferSelect
export type OrderRow = typeof partsNetworkOrders.$inferSelect

/** By the ULID or the human `NQT-0001` code: a 26-character ref is an id. */
export async function findQuotationByRef(tx: Tx, ref: string): Promise<QuotationRow | undefined> {
  const [row] = await tx
    .select()
    .from(partsNetworkQuotations)
    .where(
      and(
        isNull(partsNetworkQuotations.deletedAt),
        ref.length === 26 ? eq(partsNetworkQuotations.id, ref) : eq(partsNetworkQuotations.code, ref),
      ),
    )
    .limit(1)
  return row
}

export async function findRequest(tx: Tx, id: string): Promise<RequestRow | undefined> {
  const [req] = await tx
    .select()
    .from(partsNetworkRequests)
    .where(and(eq(partsNetworkRequests.id, id), isNull(partsNetworkRequests.deletedAt)))
    .limit(1)
  return req
}

export async function markQuotationAccepted(
  tx: Tx,
  id: string,
  now: Date,
  userId: string,
): Promise<QuotationRow | undefined> {
  const [accepted] = await tx
    .update(partsNetworkQuotations)
    .set({ status: 'accepted', acceptedAt: now, rejectedAt: null, updatedBy: userId })
    .where(eq(partsNetworkQuotations.id, id))
    .returning()
  return accepted
}

/** Rejects every other live pending quotation on the request; returns the ones
 *  it moved. */
export function rejectOtherPendingQuotations(tx: Tx, requestId: string, acceptedId: string, now: Date, userId: string) {
  return tx
    .update(partsNetworkQuotations)
    .set({ status: 'rejected', rejectedAt: now, updatedBy: userId })
    .where(
      and(
        eq(partsNetworkQuotations.requestId, requestId),
        ne(partsNetworkQuotations.id, acceptedId),
        eq(partsNetworkQuotations.status, 'pending'),
        isNull(partsNetworkQuotations.deletedAt),
      ),
    )
    .returning({ id: partsNetworkQuotations.id, code: partsNetworkQuotations.code })
}

export async function markRequestOrdered(tx: Tx, id: string, now: Date, userId: string): Promise<void> {
  await tx
    .update(partsNetworkRequests)
    .set({ status: 'ordered', orderedAt: now, updatedBy: userId })
    .where(eq(partsNetworkRequests.id, id))
}

export async function insertOrder(
  tx: Tx,
  values: typeof partsNetworkOrders.$inferInsert,
): Promise<OrderRow | undefined> {
  const [order] = await tx.insert(partsNetworkOrders).values(values).returning()
  return order
}
