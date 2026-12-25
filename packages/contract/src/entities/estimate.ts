/** Estimates. An approved estimate becomes invoice lines; a total above the
 *  approver's ceiling escalates instead of approving (`RBAC.md` §ceilings). */
import { z } from 'zod'
import { halalas, isoDateTime, lineQuantity, nonEmpty, ulid } from '../primitives'
import { appRow } from './common'

export const estimateStatus = z.enum(['draft', 'sent', 'approved', 'rejected', 'expired'])
export type EstimateStatus = z.infer<typeof estimateStatus>

/** The estimate lifecycle (`MASTER_BUSINESS_RULES.md` §Workshop; enforced by
 *  `checkTransition('estimate', …)` in `rules/transitions.ts`).
 *
 *  `approved` and `rejected` are reached only through the named actions,
 *  `POST /estimates/:id/approve` (permission, SAR ceiling, segregation of
 *  duties, freshness) and `POST /estimates/:id/reject` (a mandatory reason, and
 *  every line captured as a declined job). A plain edit, `PATCH /estimates/:id`,
 *  may move only among draft, sent and expired: letting it write `approved`
 *  was an approval bypass, and letting it write `rejected` skipped the reason
 *  and the declined-job capture.
 *
 *  **Staff may decide a draft (SAL-D2, product decision 2026-12-19).**
 *  The shop's approval is its authorisation of the spend (ceiling,
 *  segregation of duties, freshness), not the customer's answer, so a
 *  draft may be approved or declined without being sent first. The
 *  customer's agreement is a separate record (the signature on the
 *  approval link or the portal), and repair still waits for both (D-215).
 *  An earlier sent-only rule (SAL-11) was reversed by that decision; the
 *  approvals queue lists drafts and sent estimates alike.
 *
 *  A rejection may also be recorded on an **expired** estimate: the quote
 *  lapsed, and the decline is still the outcome. An expired estimate is
 *  never approved directly — it is past the validity the customer was
 *  quoted.
 *
 *  Both decisions are final. A changed quote after approval or rejection is a
 *  new estimate, never a resurrected one. An expired estimate may be revised
 *  back to a draft (and then re-sent and approved, which re-runs every
 *  approval control) or declined.
 *
 *  Derived from what the routes already allowed: PATCH moved draft and sent
 *  both ways and to expired; approve accepted draft and sent (the approvals
 *  inbox approves fresh drafts); reject accepted draft, sent and expired. */
export const ESTIMATE_STATUS_TRANSITIONS: Readonly<Record<EstimateStatus, readonly EstimateStatus[]>> = {
  draft: ['sent', 'approved', 'rejected', 'expired'],
  sent: ['draft', 'approved', 'rejected', 'expired'],
  approved: [],
  rejected: [],
  expired: ['draft', 'rejected'],
}

/** The status moves this estimate's state allows. Empty for a state the table
 *  does not name, so a legacy or corrupt row fails closed. */
function estimateTargets(status: string): readonly string[] {
  const table = ESTIMATE_STATUS_TRANSITIONS as Readonly<Record<string, readonly string[]>>
  return Object.prototype.hasOwnProperty.call(table, status) ? table[status] : []
}

/** Whether an estimate in this state may be **approved** (SAL-D2).
 *
 *  A draft or a sent quote. An expired quote is past the validity it was
 *  offered under, and `approved` and `rejected` are final. */
export function estimateMayApprove(status: string): boolean {
  return estimateTargets(status).includes('approved')
}

/** Whether an estimate in this state may be **rejected** (SAL-D2).
 *
 *  A draft, a sent quote, or one that lapsed. The rejection captures every
 *  line as a declined job. `approved` and `rejected` are final. */
export function estimateMayReject(status: string): boolean {
  return estimateTargets(status).includes('rejected')
}

/** Whether an estimate can still be edited: its lines, its validity, its
 *  status, or a finding priced onto it.
 *
 *  Not once the shop has approved it or it was rejected; both are final. Not
 *  once the customer has signed it either: the signature is for the lines and
 *  the total they were shown, so a later change would leave their name on a
 *  price they never saw. A changed quote is then a new estimate. */
export function estimateMayEdit(estimate: { status: string; customerSignedAt?: unknown }): boolean {
  return estimate.status !== 'approved' && estimate.status !== 'rejected' && !estimate.customerSignedAt
}

export const estimateLine = z.object({
  description: nonEmpty.max(300),
  descriptionAr: z.string().max(300).optional(),
  kind: z.enum(['part', 'labour']),
  /** Exact to three decimals — see `lineQuantity` and `drizzle/0030`. */
  qty: lineQuantity,
  unitPriceHalalas: halalas,
  partSku: z.string().max(64).optional(),
})

export type EstimateLine = z.infer<typeof estimateLine>

/** No total is accepted from the client — it is summed from the lines by the
 *  server, which is the only place a money value is decided. */
export const estimateCreate = z.object({
  jobCardId: ulid.optional(),
  customerId: ulid.optional(),
  customerName: nonEmpty.max(160),
  vehicleId: ulid.optional(),
  vehicleLabel: nonEmpty.max(120),
  lines: z.array(estimateLine).min(1).max(200),
  validUntil: isoDateTime.optional(),
  notes: z.string().max(2000).optional(),
})

/** A line in an edit. The set sent replaces the set stored, and `id` says
 *  which stored line this one still is, so what points at the line (the
 *  inspection finding behind it, a recorded decline) keeps pointing at it. */
export const estimateLineEdit = estimateLine.extend({
  id: ulid.optional(),
  /** The inspection finding this line was raised for. The finding is linked to
   *  the line in the same write. It must be on the estimate's own job card and
   *  on no other line. */
  findingId: ulid.optional(),
})

export type EstimateLineEdit = z.infer<typeof estimateLineEdit>

export const estimateUpdate = estimateCreate.partial().extend({
  status: estimateStatus.optional(),
  lines: z.array(estimateLineEdit).min(1).max(200).optional(),
  /** Null takes the date off: the quote then has no set validity. */
  validUntil: isoDateTime.nullable().optional(),
})

/** The shop's approval of the spend. It takes no line selection: the
 *  customer chooses lines on the approval link (`approvalLinkSign.
 *  acceptedLineIds`), which declines and retires the rest before staff
 *  approve, and staff decline a single line with
 *  `POST /estimates/:id/lines/:lineId/decline`. Strict, so a selection sent
 *  here is refused rather than dropped and every line approved (FIX-012). */
export const estimateApproveBody = z
  .object({
    reason: z.string().max(500).optional(),
  })
  .strict()

export type EstimateCreate = z.infer<typeof estimateCreate>
export type EstimateUpdate = z.infer<typeof estimateUpdate>

export const estimateRow = appRow({
  id: z.string(),
  cust: z.string(),
  veh: z.string(),
  /** `"1,250 SAR"` — formatted from `totalHalalas` at the boundary. */
  amount: z.string(),
  status: estimateStatus,
  /** The VAT breakdown (F-029). `subtotal + tax - discount = total`, all summed
   *  from the lines by the server so a screen shows a split it never computed. */
  subtotalHalalas: z.number().int().min(0),
  taxHalalas: z.number().int().min(0),
  discountHalalas: z.number().int().min(0),
  totalHalalas: z.number().int().min(0),
  jobCardId: ulid.nullable(),
  /** The customer the estimate's invoice bills. It may differ from the job
   *  card's, so whoever raises the invoice reads the payment term from here. */
  customerId: ulid.nullable(),
  /** Who raised the estimate, and who approved it once one has — the pair the
   *  segregation-of-duties row check reads (F-004 client half). */
  submittedBy: ulid.nullable(),
  approvedBy: ulid.nullable(),
  /** The customer's OTP e-signature, beside the internal approval and never
   *  instead of it: this is the customer saying yes, `approvedBy` is the shop
   *  authorising the spend against the approval ceiling (DF-007). */
  customerSignedAt: isoDateTime.nullable(),
  customerSignatureChannel: z.string().nullable(),
  /** The last instant the quoted price holds (FIX-010), or null when none was
   *  set — in which case no period is assumed. Shown as a calendar day in the
   *  workshop's time (Riyadh); lapsed strictly after this instant, the same
   *  test `checkEstimateFresh` runs before an approval. The registry has
   *  served it since the approval screens needed it; this declares it. */
  validUntil: isoDateTime.nullable(),
  /** Set only on a `staff_on_behalf` signature: who recorded it, why, and how
   *  the customer said yes. Null for every signature the customer made. */
  customerSignedByUserId: ulid.nullable().optional(),
  /** That staff member's display name as it was when they signed. */
  customerSignedByName: z.string().nullable().optional(),
  customerSignatureNote: z.string().nullable().optional(),
  customerSignatureMethod: z.string().nullable().optional(),
})

export type EstimateRow = z.infer<typeof estimateRow>
