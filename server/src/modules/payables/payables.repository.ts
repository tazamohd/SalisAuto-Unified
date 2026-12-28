/** Accounts payable: data access.
 *
 *  Every query the supplier-bill use cases run lives here, and this is the
 *  only file in the module that imports `drizzle-orm`. Each function takes the
 *  caller's `tx`, so the tenant context `withTenant()` set (and with it
 *  row-level security) applies unchanged. Functions return rows or
 *  `undefined`; deciding what a missing row means is the service's job.
 *
 *  Sums over bigint columns are run as raw SQL and arrive as strings; the
 *  functions here turn them into numbers before returning.
 */
import { and, eq, inArray, isNull, or, sql, type SQL } from 'drizzle-orm'
import type { ApAgingBucket } from '@salis/contract'
import { agingBucketCase } from '../../accounting/aging'
import { auditLog, journalEntries, purchaseOrderLines, purchaseOrders, supplierBillPayments, supplierBills } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type BillRecord = typeof supplierBills.$inferSelect
export type BillInsert = typeof supplierBills.$inferInsert
export type BillPaymentRecord = typeof supplierBillPayments.$inferSelect
export type BillPaymentInsert = typeof supplierBillPayments.$inferInsert

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/* ---------------------------------------------------------- supplier bills */

/** A live bill by id or by code (`BILL-2026-0001`), optionally locked FOR UPDATE. */
export async function findBill(tx: Tx, ref: string, forUpdate = false): Promise<BillRecord | undefined> {
  const base = tx
    .select()
    .from(supplierBills)
    .where(and(isNull(supplierBills.deletedAt), sql`(${supplierBills.id} = ${ref} or ${supplierBills.code} = ${ref})`))
    .limit(1)
  const found = forUpdate ? await base.for('update') : await base
  return found[0]
}

export async function insertBill(tx: Tx, values: BillInsert): Promise<BillRecord | undefined> {
  const [row] = await tx.insert(supplierBills).values(values).returning()
  return row
}

/** Updates the bill only while it is still at `version`; undefined when
 *  someone else changed it first. */
export async function updateBillAtVersion(
  tx: Tx,
  id: string,
  version: number,
  set: Partial<BillInsert>,
): Promise<BillRecord | undefined> {
  const [row] = await tx
    .update(supplierBills)
    .set(set)
    .where(and(eq(supplierBills.id, id), eq(supplierBills.version, version)))
    .returning()
  return row
}

/** Whether `userId` ever created or updated this bill, per the audit trail. */
export async function hasEditedBill(tx: Tx, billId: string, userId: string): Promise<boolean> {
  const [hit] = await tx
    .select({ id: auditLog.id })
    .from(auditLog)
    .where(
      and(
        eq(auditLog.entity, 'supplier_bill'),
        eq(auditLog.entityId, billId),
        inArray(auditLog.action, ['create', 'update']),
        eq(auditLog.actorId, userId),
      ),
    )
    .limit(1)
  return hit !== undefined
}

/** The live drafts `userId` recorded, last edited or ever edited: the set the
 *  post action refuses that person, by the same three checks. */
export async function draftIdsAuthoredBy(tx: Tx, userId: string): Promise<string[]> {
  const authored = tx
    .select({ id: auditLog.entityId })
    .from(auditLog)
    .where(
      and(
        eq(auditLog.entity, 'supplier_bill'),
        inArray(auditLog.action, ['create', 'update']),
        eq(auditLog.actorId, userId),
      ),
    )
  const found = await tx
    .select({ id: supplierBills.id })
    .from(supplierBills)
    .where(
      and(
        isNull(supplierBills.deletedAt),
        eq(supplierBills.status, 'draft'),
        or(
          eq(supplierBills.createdBy, userId),
          eq(supplierBills.updatedBy, userId),
          inArray(supplierBills.id, authored),
        ),
      ),
    )
  return found.map((row) => row.id)
}

/* -------------------------------------------------------- purchase orders */

/** A live purchase order's id and code, locked FOR UPDATE. */
export async function lockPurchaseOrder(tx: Tx, id: string): Promise<{ id: string; code: string } | undefined> {
  const [po] = await tx
    .select({ id: purchaseOrders.id, code: purchaseOrders.code })
    .from(purchaseOrders)
    .where(and(eq(purchaseOrders.id, id), isNull(purchaseOrders.deletedAt)))
    .limit(1)
    .for('update')
  return po
}

/** Σ received × unit price over the order's live lines: the net value its
 *  goods receipts posted. Exact, since both factors are integers. */
export async function receivedValueOfOrder(tx: Tx, purchaseOrderId: string): Promise<number> {
  const [received] = await rows<{ value: string | number | null }>(
    tx,
    sql`select coalesce(sum(received_qty::bigint * unit_price_halalas), 0)::bigint as value
          from purchase_order_lines
         where purchase_order_id = ${purchaseOrderId} and deleted_at is null`,
  )
  return Number(received?.value ?? 0)
}

/** The accrual other live posted bills on the same order have already cleared. */
export async function accrualClearedByOtherBills(tx: Tx, purchaseOrderId: string, billId: string): Promise<number> {
  const [claimed] = await rows<{ value: string | number | null }>(
    tx,
    sql`select coalesce(sum(accrual_cleared_halalas), 0)::bigint as value
          from supplier_bills
         where purchase_order_id = ${purchaseOrderId}
           and id <> ${billId}
           and deleted_at is null
           and status in ('posted', 'partially_paid', 'paid')`,
  )
  return Number(claimed?.value ?? 0)
}

export interface PurchaseOrderSummary {
  id: string
  code: string
  status: string
  supplierName: string
  expectedAt: Date | null
  subtotalHalalas: number
  taxHalalas: number
  totalHalalas: number
}

export async function findPurchaseOrderSummary(tx: Tx, id: string): Promise<PurchaseOrderSummary | undefined> {
  const [order] = await tx
    .select({
      id: purchaseOrders.id,
      code: purchaseOrders.code,
      status: purchaseOrders.status,
      supplierName: purchaseOrders.supplierName,
      expectedAt: purchaseOrders.expectedAt,
      subtotalHalalas: purchaseOrders.subtotalHalalas,
      taxHalalas: purchaseOrders.taxHalalas,
      totalHalalas: purchaseOrders.totalHalalas,
    })
    .from(purchaseOrders)
    .where(and(eq(purchaseOrders.id, id), isNull(purchaseOrders.deletedAt)))
    .limit(1)
  return order
}

export interface PurchaseOrderLineSummary {
  id: string
  partSku: string | null
  description: string
  descriptionAr: string | null
  qty: number
  receivedQty: number
  unitPriceHalalas: number
  sort: number
}

export async function listPurchaseOrderLines(tx: Tx, purchaseOrderId: string): Promise<PurchaseOrderLineSummary[]> {
  return tx
    .select({
      id: purchaseOrderLines.id,
      partSku: purchaseOrderLines.partSku,
      description: purchaseOrderLines.description,
      descriptionAr: purchaseOrderLines.descriptionAr,
      qty: purchaseOrderLines.qty,
      receivedQty: purchaseOrderLines.receivedQty,
      unitPriceHalalas: purchaseOrderLines.unitPriceHalalas,
      sort: purchaseOrderLines.sort,
    })
    .from(purchaseOrderLines)
    .where(and(eq(purchaseOrderLines.purchaseOrderId, purchaseOrderId), isNull(purchaseOrderLines.deletedAt)))
    .orderBy(purchaseOrderLines.sort)
}

/** The order's code, deleted or not: a payment still matches against the
 *  receipts of an order removed after the bill was posted. */
export async function findPurchaseOrderCode(tx: Tx, id: string): Promise<string | undefined> {
  const [po] = await tx
    .select({ code: purchaseOrders.code })
    .from(purchaseOrders)
    .where(eq(purchaseOrders.id, id))
    .limit(1)
  return po?.code
}

/* --------------------------------------------------------------- payments */

export async function insertBillPayment(tx: Tx, values: BillPaymentInsert): Promise<BillPaymentRecord | undefined> {
  const [row] = await tx.insert(supplierBillPayments).values(values).returning()
  return row
}

export async function listBillPayments(tx: Tx, billId: string): Promise<BillPaymentRecord[]> {
  return tx
    .select()
    .from(supplierBillPayments)
    .where(and(eq(supplierBillPayments.supplierBillId, billId), isNull(supplierBillPayments.deletedAt)))
    .orderBy(supplierBillPayments.createdAt)
}

/* ---------------------------------------------------------------- ledger */

export interface PostedLine {
  accountId: string
  debitHalalas: number
  creditHalalas: number
  partnerId: string | null
  dateMaturity: string | null
}

/** The journal lines the bill's own posting wrote, in their original order. */
export async function postedBillLines(tx: Tx, billId: string): Promise<PostedLine[]> {
  const posted = await rows<{
    account_id: string
    debit_halalas: string | number
    credit_halalas: string | number
    partner_id: string | null
    date_maturity: string | null
  }>(
    tx,
    sql`select l.account_id, l.debit_halalas, l.credit_halalas, l.partner_id, l.date_maturity::text as date_maturity
          from journal_lines l
          join journal_entries e on e.id = l.journal_entry_id
         where e.source = 'supplier_bill'
           and e.source_id = ${billId}
           and e.deleted_at is null
           and l.deleted_at is null
         order by l.sort`,
  )
  return posted.map((line) => ({
    accountId: line.account_id,
    debitHalalas: Number(line.debit_halalas),
    creditHalalas: Number(line.credit_halalas),
    partnerId: line.partner_id,
    dateMaturity: line.date_maturity,
  }))
}

/** The goods-receipt entries posted for an order, by its code. */
export async function goodsReceiptEntryIds(tx: Tx, orgId: string, purchaseOrderCode: string): Promise<string[]> {
  const receipts = await tx
    .select({ id: journalEntries.id })
    .from(journalEntries)
    .where(
      and(
        eq(journalEntries.orgId, orgId),
        eq(journalEntries.source, 'goods_receipt'),
        eq(journalEntries.ref, purchaseOrderCode),
        isNull(journalEntries.deletedAt),
      ),
    )
  return receipts.map((r) => r.id)
}

/* ---------------------------------------------------------------- summary */

/** Open bills: posted or partially paid, not deleted. */
const OPEN = sql`deleted_at is null and status in ('posted', 'partially_paid')`

export interface PayablesTotals {
  openCount: number
  outstandingHalalas: number
  overdueHalalas: number
  dueNext7DaysHalalas: number
}

export async function payablesTotals(tx: Tx, asOf: string): Promise<PayablesTotals> {
  const [totals] = await rows<{
    open_count: number
    outstanding: string | number
    overdue: string | number
    due_soon: string | number
  }>(
    tx,
    sql`select
          count(*)::int                                                                  as open_count,
          coalesce(sum(gross_halalas - paid_halalas), 0)::bigint                         as outstanding,
          coalesce(sum(gross_halalas - paid_halalas)
                   filter (where due_date < ${asOf}::date), 0)::bigint                    as overdue,
          coalesce(sum(gross_halalas - paid_halalas)
                   filter (where due_date >= ${asOf}::date
                             and due_date <= ${asOf}::date + 7), 0)::bigint              as due_soon
        from supplier_bills
       where ${OPEN}`,
  )
  return {
    openCount: Number(totals?.open_count ?? 0),
    outstandingHalalas: Number(totals?.outstanding ?? 0),
    overdueHalalas: Number(totals?.overdue ?? 0),
    dueNext7DaysHalalas: Number(totals?.due_soon ?? 0),
  }
}

/** Open bills grouped by aging bucket. The boundaries are `agingBucketCase`
 *  in `accounting/aging.ts`, the CASE the receivables aging also reads. */
export async function payablesByBucket(
  tx: Tx,
  asOf: string,
): Promise<{ bucket: ApAgingBucket; count: number; balanceHalalas: number }[]> {
  const grouped = await rows<{ bucket: ApAgingBucket; n: number; balance: string | number }>(
    tx,
    sql`select
          ${agingBucketCase(asOf, sql`due_date`)}               as bucket,
          count(*)::int                                         as n,
          coalesce(sum(gross_halalas - paid_halalas), 0)::bigint as balance
        from supplier_bills
       where ${OPEN}
       group by 1`,
  )
  return grouped.map((row) => ({ bucket: row.bucket, count: Number(row.n), balanceHalalas: Number(row.balance) }))
}
