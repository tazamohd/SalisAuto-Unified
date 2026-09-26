/** Supplier bills and the payments against them — accounts payable (BLK-013,
 *  Batch 4 pack S).
 *
 *  A supplier bill is the supplier's own tax invoice, recorded against the
 *  workshop: who sent it, their number for it, the date it was issued (the
 *  input-VAT tax point), when it falls due, and its net / VAT / gross in
 *  integer halalas. Before this nothing in the schema recorded a supplier tax
 *  invoice at all — goods receipts post net, expenses carry one gross figure —
 *  which is why the VAT return reported input VAT as "not recorded".
 *
 *  The money is entered by the caller (it is the SUPPLIER's document, not one
 *  this system prices), but the server still owns the one derived figure:
 *  `gross = net + vat` is recomputed on every write and pinned by a CHECK, so
 *  a client cannot send a gross that disagrees with its parts.
 *
 *  Every status move is a named action with ledger consequences — post, pay,
 *  void — so the collection is not writable through the generic router, and
 *  the update schema carries no `status` field at all. */
import { z } from 'zod'
import { halalas, isoDate, nonEmpty, ulid, vatNumber } from '../primitives'
import { paymentMethod } from './payment'

export const supplierBillStatus = z.enum(['draft', 'posted', 'partially_paid', 'paid', 'void'])
export type SupplierBillStatus = z.infer<typeof supplierBillStatus>

/** The supplier-bill lifecycle (enforced by `checkTransition('supplierBill', …)`
 *  in `rules/transitions.ts`). Each move is one action:
 *
 *  - draft → posted is **post** (`POST /accounting/supplier-bills/:id/post`):
 *    `accounting:a`, the approval ceiling on the gross, segregation of duties
 *    against whoever recorded it, and the ledger entry (expense-or-accrual +
 *    input VAT against accounts payable) in the same transaction.
 *  - posted → partially_paid / paid, and partially_paid → paid, are **pay**
 *    (`POST …/:id/payments`, `Idempotency-Key` required): Dr accounts payable /
 *    Cr cash for the amount, under a cumulative-per-bill ceiling.
 *  - draft → void and posted → void are **void** (`POST …/:id/void`, a reason
 *    required). A posted bill may be voided only while nothing has been paid
 *    against it — which the table enforces on its own, because a posted bill
 *    has `paid = 0` by CHECK (`supplier_bills_paid_matches_status`), and the
 *    moment money moves it is partially_paid or paid, neither of which lists
 *    void. Voiding a posted bill posts the exact mirror of its entry.
 *  - paid and void are final. A mistaken paid bill is corrected by a new
 *    document (a supplier credit), not by moving this one. */
export const SUPPLIER_BILL_STATUS_TRANSITIONS: Readonly<
  Record<SupplierBillStatus, readonly SupplierBillStatus[]>
> = {
  draft: ['posted', 'void'],
  posted: ['partially_paid', 'paid', 'void'],
  partially_paid: ['paid'],
  paid: [],
  void: [],
}

/** A four-digit chart-of-accounts code. The server additionally requires it to
 *  be a live Expense-class account in the caller's chart. */
const accountCode = z.string().regex(/^\d{4}$/, 'expected a four-digit account code')

const supplierBillFields = {
  supplierId: ulid,
  /** The supplier's own tax-invoice number — the duplicate-bill control keys
   *  on it (unique per supplier, case-insensitive, among live non-void bills). */
  supplierBillNumber: nonEmpty.max(64),
  /** The supplier tax invoice's date: the input-VAT tax point. */
  billDate: isoDate,
  dueDate: isoDate,
  netHalalas: halalas,
  vatHalalas: halalas,
  /** Required when VAT is claimed: ZATCA only allows an input-tax claim
   *  against a valid tax invoice, which carries the supplier's VAT number. */
  supplierVatNumber: vatNumber.optional(),
  /** Links the bill to the purchase order whose goods receipts already
   *  accrued the net into accounts payable, so posting clears that accrual
   *  rather than crediting payables twice. */
  purchaseOrderId: ulid.optional(),
  /** Defaults to 6000 Operating Expenses. */
  expenseAccountCode: accountCode.optional(),
  notes: z.string().max(2000).optional(),
}

type BillShape = {
  billDate?: string
  dueDate?: string
  netHalalas?: number
  vatHalalas?: number
  supplierVatNumber?: string | null
}

/** The refinements shared by create and update. On update each runs only when
 *  every side of it is present in the patch; the server re-checks the merged
 *  row (and the database CHECKs are the last word). */
function refineBill(value: BillShape, ctx: z.RefinementCtx, partial: boolean): void {
  if (value.billDate && value.dueDate && value.dueDate < value.billDate) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'The due date cannot be before the bill date.',
      path: ['dueDate'],
    })
  }
  if (value.vatHalalas !== undefined && value.vatHalalas > 0 && !value.supplierVatNumber) {
    /* On an update a VAT number already on the row satisfies this; the
     * server checks the merged row, so the patch-level check only fires on
     * create. */
    if (!partial) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "A bill that carries VAT needs the supplier's VAT number — input tax is only claimable on a valid tax invoice.",
        path: ['supplierVatNumber'],
      })
    }
  }
  if (
    !partial &&
    value.netHalalas !== undefined &&
    value.vatHalalas !== undefined &&
    value.netHalalas + value.vatHalalas <= 0
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'A supplier bill must be for more than SAR 0.',
      path: ['netHalalas'],
    })
  }
}

export const supplierBillCreate = z
  .object(supplierBillFields)
  .superRefine((value, ctx) => refineBill(value, ctx, false))
export type SupplierBillCreate = z.infer<typeof supplierBillCreate>

/** A draft's edit. No `status`: every status move is an action. `.strict()` so
 *  a body that tries to set `status` (or any other unknown key) is a 400 that
 *  names it, rather than a silently stripped field that reads as success. */
export const supplierBillUpdate = z
  .object({
    supplierId: supplierBillFields.supplierId.optional(),
    supplierBillNumber: supplierBillFields.supplierBillNumber.optional(),
    billDate: isoDate.optional(),
    dueDate: isoDate.optional(),
    netHalalas: halalas.optional(),
    vatHalalas: halalas.optional(),
    /* `null` clears it — a draft recorded against the wrong order, or with a
     * VAT number it turns out not to carry, is corrected in place. */
    supplierVatNumber: vatNumber.nullable().optional(),
    purchaseOrderId: ulid.nullable().optional(),
    expenseAccountCode: accountCode.optional(),
    notes: z.string().max(2000).nullable().optional(),
  })
  .strict()
  .superRefine((value, ctx) => refineBill(value, ctx, true))
export type SupplierBillUpdate = z.infer<typeof supplierBillUpdate>

export const supplierBillPaymentCreate = z.object({
  /** Omitted means the whole remaining balance. */
  amountHalalas: halalas.refine((v) => v > 0, 'a payment must be greater than zero').optional(),
  method: paymentMethod,
  paidOn: isoDate.optional(),
  reference: z.string().max(64).optional(),
  note: z.string().max(500).optional(),
})
export type SupplierBillPaymentCreate = z.infer<typeof supplierBillPaymentCreate>

export const supplierBillVoid = z.object({
  reason: nonEmpty.max(500),
})
export type SupplierBillVoid = z.infer<typeof supplierBillVoid>

/** Accounts-payable aging buckets, by whole days past the due date on the
 *  as-of date: not yet due (or due today), 1–30, 31–60, 61–90, over 90. The
 *  server's summary SQL and `apAgingBucket` (`rules/payables.ts`) both use
 *  these boundaries, and a test runs both over the same fixtures. */
export const AP_AGING_BUCKETS = ['current', 'd1_30', 'd31_60', 'd61_90', 'd90_plus'] as const
export type ApAgingBucket = (typeof AP_AGING_BUCKETS)[number]
