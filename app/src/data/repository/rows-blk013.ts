/** The row types BLK-013 packs S and U added to the repository: supplier bills,
 *  staff shifts and performance reviews. Ported from the monolithic
 *  `data/repository.ts` on main when it was merged into the split layout, and
 *  kept apart from `rows.ts` so that file stays under the 1,000-line ceiling.
 *  `rows.ts` imports them for the `Repository` interface; import from
 *  `@/data/repository`. Depends on `types.ts` only. */
import type { EntityMeta } from './types'

/* ── BLK-013 pack S: accounts payable & refunds ─────────────────────────── */

export type SupplierBillStatus = 'draft' | 'posted' | 'partially_paid' | 'paid' | 'void'

/** One supplier bill, as `GET /accounting/supplier-bills` presents it
 *  (server/src/registry.ts `supplierBills`). Money is integer halalas beside a
 *  formatted string; `balanceHalalas` is gross − paid, computed by the server.
 *  `accrualClearedHalalas` is the part of the net a linked purchase order's
 *  goods receipts had already put into payables. */
export interface SupplierBillRow extends EntityMeta {
  id: string
  code: string
  supplierId: string
  supplier: string
  supplierBillNumber: string
  supplierVatNumber: string | null
  billDate: string
  dueDate: string
  purchaseOrderId: string | null
  purchaseOrderCode: string | null
  expenseAccountCode: string
  status: SupplierBillStatus
  netHalalas: number
  vatHalalas: number
  grossHalalas: number
  paidHalalas: number
  balanceHalalas: number
  accrualClearedHalalas: number
  net: string
  vat: string
  gross: string
  balance: string
  postedAt: string | null
  voidedAt: string | null
  voidReason: string | null
  notes: string | null
}

/* ── BLK-013 pack U: staff scheduling & reviews ── */

/** One shift, as `GET /staff-schedules` presents it. `startMinute`/`endMinute`
 *  are minutes from `workDate`'s midnight; an overnight shift's end runs past
 *  1440 and carries `overnight: true`, and `startTime`/`endTime` are the
 *  server's `HH:MM` formatting of the two. `publishedAt` is derived from the
 *  `published` flag server-side, never posted; the branch comes from the
 *  employee. A technician's read returns published shifts only (RLS). */
export interface StaffScheduleRow extends EntityMeta {
  employeeId: string
  employeeName: string
  /** `YYYY-MM-DD`. */
  workDate: string
  startMinute: number
  endMinute: number
  startTime: string
  endTime: string
  overnight: boolean
  roleLabel: string | null
  bay: string | null
  published: boolean
  publishedAt: string | null
  notes: string | null
}

/** A criterion reviews are rated on — organisation configuration, org-wide.
 *  Retired with `active: false`, never renamed: `code` is the key every stored
 *  rating uses. */
export interface PerformanceCriterionRow extends EntityMeta {
  code: string
  label: string
  labelAr: string | null
  description: string | null
  sort: number
  active: boolean
}

/** One performance review, as `GET /performance-reviews` presents it.
 *  `ratings` is `{criterionCode: 1..5}`; `averageRating` is derived from it by
 *  the server and is null — never 0 — while nothing is rated. `status` moves
 *  only through `POST /performance-reviews/:id/submit` and `/acknowledge`
 *  (`screens/hr/performance-api.ts`), never a PATCH. */
export interface PerformanceReviewRow extends EntityMeta {
  employeeId: string
  employeeName: string
  reviewerId: string
  reviewerName: string
  periodStart: string
  periodEnd: string
  ratings: Record<string, number>
  averageRating: number | null
  comments: string | null
  employeeComment: string | null
  status: 'draft' | 'submitted' | 'acknowledged'
  submittedAt: string | null
  acknowledgedAt: string | null
}

/* ── end pack U ── */
