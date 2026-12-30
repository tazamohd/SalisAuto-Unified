/** Procurement data access: the only file in this module that builds queries.
 *
 *  Every function takes the caller's transaction (`tx`), so row-level security
 *  and row locks are whatever the caller opened with `withTenant`. Nothing here
 *  decides anything; the rules live in `procurement.service.ts`. */
import { and, eq, isNull, sql, type SQL } from 'drizzle-orm'
import {
  inventoryMovements,
  parts,
  purchaseOrderLines,
  purchaseOrders,
  requisitionLines,
  requisitions,
  suppliers,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type RequisitionRow = typeof requisitions.$inferSelect
export type PurchaseOrderRow = typeof purchaseOrders.$inferSelect
export type PurchaseOrderLineRow = typeof purchaseOrderLines.$inferSelect
export type SupplierRow = typeof suppliers.$inferSelect
export type PartRow = typeof parts.$inferSelect

/** The database clock, for a timestamp column in a patch. */
export const NOW: SQL = sql`now()`

/* ------------------------------------------------------------ lookups */

/** A live requisition by id or code, optionally locked for the transaction. */
export async function findRequisition(tx: Tx, ref: string, forUpdate = false): Promise<RequisitionRow | undefined> {
  const base = tx
    .select()
    .from(requisitions)
    .where(and(isNull(requisitions.deletedAt), sql`(${requisitions.id} = ${ref} or ${requisitions.code} = ${ref})`))
    .limit(1)
  const rows = forUpdate ? await base.for('update') : await base
  return rows[0]
}

/** A live purchase order by id or code, optionally locked for the transaction. */
export async function findPurchaseOrder(
  tx: Tx,
  ref: string,
  forUpdate = false,
): Promise<PurchaseOrderRow | undefined> {
  const base = tx
    .select()
    .from(purchaseOrders)
    .where(
      and(isNull(purchaseOrders.deletedAt), sql`(${purchaseOrders.id} = ${ref} or ${purchaseOrders.code} = ${ref})`),
    )
    .limit(1)
  const rows = forUpdate ? await base.for('update') : await base
  return rows[0]
}

/** A live supplier by id or code. */
export async function findSupplier(tx: Tx, ref: string): Promise<SupplierRow | undefined> {
  const [row] = await tx
    .select()
    .from(suppliers)
    .where(and(isNull(suppliers.deletedAt), sql`(${suppliers.id} = ${ref} or ${suppliers.code} = ${ref})`))
    .limit(1)
  return row
}

/* -------------------------------------------------------- requisitions */

export async function insertRequisition(
  tx: Tx,
  values: typeof requisitions.$inferInsert,
): Promise<RequisitionRow | undefined> {
  const [row] = await tx.insert(requisitions).values(values).returning()
  return row
}

export async function deleteRequisitionLines(tx: Tx, requisitionId: string): Promise<void> {
  await tx.delete(requisitionLines).where(eq(requisitionLines.requisitionId, requisitionId))
}

export async function listRequisitionLines(tx: Tx, requisitionId: string) {
  return tx
    .select()
    .from(requisitionLines)
    .where(and(eq(requisitionLines.requisitionId, requisitionId), isNull(requisitionLines.deletedAt)))
    .orderBy(requisitionLines.sort)
}

/* ----------------------------------------------------- purchase orders */

export async function insertPurchaseOrder(
  tx: Tx,
  values: Omit<typeof purchaseOrders.$inferInsert, 'orderedAt'> & { orderedAt: Date | SQL | null },
): Promise<PurchaseOrderRow | undefined> {
  const [row] = await tx.insert(purchaseOrders).values(values).returning()
  return row
}

export async function insertPurchaseOrderLines(
  tx: Tx,
  values: (typeof purchaseOrderLines.$inferInsert)[],
): Promise<void> {
  await tx.insert(purchaseOrderLines).values(values)
}

export async function deletePurchaseOrderLines(tx: Tx, purchaseOrderId: string): Promise<void> {
  await tx.delete(purchaseOrderLines).where(eq(purchaseOrderLines.purchaseOrderId, purchaseOrderId))
}

/** An order's live lines in their sort order; `forUpdate` locks them all under
 *  one SELECT … FOR UPDATE. */
export async function listPurchaseOrderLines(
  tx: Tx,
  purchaseOrderId: string,
  options: { forUpdate?: boolean; sorted?: boolean } = {},
): Promise<PurchaseOrderLineRow[]> {
  const where = and(eq(purchaseOrderLines.purchaseOrderId, purchaseOrderId), isNull(purchaseOrderLines.deletedAt))
  if (options.forUpdate) {
    return tx.select().from(purchaseOrderLines).where(where).orderBy(purchaseOrderLines.sort).for('update')
  }
  if (options.sorted === false) return tx.select().from(purchaseOrderLines).where(where)
  return tx.select().from(purchaseOrderLines).where(where).orderBy(purchaseOrderLines.sort)
}

export async function setLineReceivedQty(tx: Tx, lineId: string, receivedQty: number, updatedBy: string) {
  await tx.update(purchaseOrderLines).set({ receivedQty, updatedBy }).where(eq(purchaseOrderLines.id, lineId))
}

/* ---------------------------------------------------------------- stock */

/** A live part by SKU, locked so the on-hand read is the on-hand written. */
export async function findPartBySkuForUpdate(tx: Tx, sku: string): Promise<PartRow | undefined> {
  const [row] = await tx
    .select()
    .from(parts)
    .where(and(eq(parts.sku, sku), isNull(parts.deletedAt)))
    .limit(1)
    .for('update')
  return row
}

export async function setPartStock(
  tx: Tx,
  partId: string,
  values: { onHand: number; costHalalas: number | null; updatedBy: string },
): Promise<PartRow | undefined> {
  const [row] = await tx.update(parts).set(values).where(eq(parts.id, partId)).returning()
  return row
}

export async function insertInventoryMovement(tx: Tx, values: typeof inventoryMovements.$inferInsert): Promise<void> {
  await tx.insert(inventoryMovements).values(values)
}

/* ------------------------------------------------------------- updates */

/** An optimistic-concurrency update guarded on the row's version. Returns the
 *  new row, or `undefined` when it changed underfoot. Only the two procurement
 *  headers are passed here, both of which carry `id` and `version`; the cast
 *  keeps the call sites clean without a generic that the driver's column types
 *  fight. */
export async function updateVersioned<T extends { id: string; version: number }>(
  tx: Tx,
  table: 'requisition' | 'purchaseOrder',
  before: T,
  patch: Record<string, unknown>,
): Promise<T | undefined> {
  const target = table === 'requisition' ? requisitions : purchaseOrders
  const [after] = await tx
    .update(target)
    .set(patch)
    .where(and(eq(target.id, before.id), eq(target.version, before.version)))
    .returning()
  return after as unknown as T | undefined
}
