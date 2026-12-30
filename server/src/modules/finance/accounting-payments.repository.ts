/** Accounting payments (F1-07): every query the Register Payment wizard and
 *  payment cancel make directly — the payment row, and the invoices or bills
 *  a payment pays, locked.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. The posting, matching
 *  and mirroring queries are the accounting layer's own
 *  (`accounting/account-payments.ts`, `accounting/reconcile.ts`).
 */
import { and, eq, inArray, isNull } from 'drizzle-orm'
import { accountPayments, invoices, supplierBills } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type PaymentRow = typeof accountPayments.$inferSelect

/** One payment by id, as the collection presents it. */
export async function findPayment(tx: Tx, id: string): Promise<PaymentRow | undefined> {
  const [row] = await tx.select().from(accountPayments).where(eq(accountPayments.id, id)).limit(1)
  return row
}

/** One live payment by id, locked for the cancel. */
export async function lockLivePayment(tx: Tx, id: string): Promise<PaymentRow | undefined> {
  const [row] = await tx
    .select()
    .from(accountPayments)
    .where(and(eq(accountPayments.id, id), isNull(accountPayments.deletedAt)))
    .for('update')
    .limit(1)
  return row
}

/** The live invoices among these ids, locked, oldest id first. */
export function lockInvoices(tx: Tx, invoiceIds: readonly string[]) {
  return tx
    .select()
    .from(invoices)
    .where(and(inArray(invoices.id, [...invoiceIds]), isNull(invoices.deletedAt)))
    .orderBy(invoices.id)
    .for('update')
}

/** The live supplier bills among these ids, locked, oldest id first. */
export function lockBills(tx: Tx, billIds: readonly string[]) {
  return tx
    .select()
    .from(supplierBills)
    .where(and(inArray(supplierBills.id, [...billIds]), isNull(supplierBills.deletedAt)))
    .orderBy(supplierBills.id)
    .for('update')
}
