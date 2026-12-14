/** BLK-013 pack S: accounts payable and refunds.
 *
 *  Part of `COLLECTIONS` (`registry/collections.ts`), which spreads these in
 *  place, so the order below is the order of the final list. */
import * as s from '../../db/schema'
import { count, meta, sarString } from '../../present'
import { define, type CollectionDef } from '../types'

export const PAYABLE_COLLECTIONS: readonly CollectionDef[] = [
  /* ── BLK-013 pack S: accounts payable & refunds ── */
  define({
    /** Supplier bills — accounts payable (`drizzle/0038`, `routes/payables.ts`).
     *
     *  Gated on `accounting`: the accountant records, edits and pays; the owner
     *  (and any role holding `accounting:a`) posts and voids under the ceiling.
     *
     *  **Not writable**, deliberately, and it must stay so. The generic router
     *  would register `PATCH /accounting/supplier-bills/:id` and `DELETE …/:id`
     *  with no posting behind them: an `accounting:d` holder could soft-delete
     *  a POSTED bill and orphan its journal entry (and silently drop its input
     *  VAT from the return), and a PATCH could rewrite a posted bill's money.
     *  Every write is a bespoke action in `routes/payables.ts` — create and
     *  draft edit through `WRITERS.supplierBills`, then post / pay / void —
     *  exactly the expenses precedent above. */
    key: 'supplierBills',
    path: 'accounting/supplier-bills',
    table: s.supplierBills,
    module: 'accounting',
    entity: 'supplier_bill',
    search: ['code', 'supplierName', 'supplierBillNumber'],
    sortable: ['code', 'billDate', 'dueDate', 'grossHalalas', 'status', 'supplierName', 'createdAt'],
    filterable: ['status', 'supplierId', 'purchaseOrderId'],
    defaultSort: { column: 'dueDate', dir: 'asc' },
    codeColumn: 'code',
    present: (row) => {
      const gross = count(row.grossHalalas)
      const paid = count(row.paidHalalas)
      const iso = (value: Date | string | null) => (value ? new Date(value).toISOString() : null)
      return {
        ...meta(row),
        id: row.code,
        code: row.code,
        supplierId: row.supplierId,
        supplier: row.supplierName,
        supplierBillNumber: row.supplierBillNumber,
        supplierVatNumber: row.supplierVatNumber ?? null,
        billDate: row.billDate,
        dueDate: row.dueDate,
        purchaseOrderId: row.purchaseOrderId ?? null,
        purchaseOrderCode: row.purchaseOrderCode ?? null,
        expenseAccountCode: row.expenseAccountCode,
        status: row.status,
        netHalalas: count(row.netHalalas),
        vatHalalas: count(row.vatHalalas),
        grossHalalas: gross,
        paidHalalas: paid,
        balanceHalalas: gross - paid,
        accrualClearedHalalas: count(row.accrualClearedHalalas),
        net: sarString(row.netHalalas),
        vat: sarString(row.vatHalalas),
        gross: sarString(row.grossHalalas),
        balance: sarString(gross - paid),
        postedAt: iso(row.postedAt),
        voidedAt: iso(row.voidedAt),
        voidReason: row.voidReason ?? null,
        notes: row.notes ?? null,
      }
    },
  }),
  /* ── end pack S ── */
]
