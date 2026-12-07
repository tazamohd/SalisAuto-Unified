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
 *  **A decision may only be made on a quote that was put forward (SAL-11).**
 *  `draft → approved` used to be legal here, and the approvals inbox listed
 *  every estimate that was not yet approved or rejected — so a draft that had
 *  never been sent to the customer was offered an Approve button, and the API
 *  accepted it. It is not legal now: a draft is not a quote yet (the customer
 *  has been asked to agree to nothing), so it must be sent first. The
 *  approvals queue already read the world this way — it selects `sent`
 *  estimates — and the contract now agrees with it.
 *
 *  A rejection is the customer saying no, so it may also be recorded on an
 *  **expired** estimate: the quote lapsed, and the decline is still the
 *  outcome. An expired estimate is never approved directly — it is past the
 *  validity the customer was quoted.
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
  draft: ['sent', 'expired'],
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

/** Whether an estimate in this state may be **approved** (SAL-11).
 *
 *  Only a quote that was sent: the customer has been asked to agree to it,
 *  and the answer is what the approval records. A draft has to be sent
 *  first; an expired quote is past the validity it was offered under; and
 *  `approved` and `rejected` are final. */
export function estimateMayApprove(status: string): boolean {
  return estimateTargets(status).includes('approved')
}

/** Whether an estimate in this state may be **rejected**.
 *
 *  `sent` and `expired`: a quote that was put forward and one that lapsed
 *  both have an answer to record, and the rejection captures every line as a
 *  declined job. A draft is neither — it was never sent, so there is nothing
 *  to decline. */
export function estimateMayReject(status: string): boolean {
  return estimateTargets(status).includes('rejected')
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

/** A line as submitted on `PATCH /estimates/:id`, whose body replaces the
 *  whole set. `_id` — the same key the envelope presents row ids under — names
 *  the existing line this one updates, so that line keeps its id across the
 *  save. Links into the estimate's lines (`inspectionFindings.estimateLineId`,
 *  `declinedJobs.estimateLineId`) used to be orphaned by every edit, because
 *  the replace minted fresh ids for lines that had not changed. Omitted (a row
 *  the editor just added), or naming a line that is not this estimate's own,
 *  the server mints a fresh id as before — a client can carry an id forward,
 *  never choose one. */
export const estimateLineUpdate = estimateLine.extend({ _id: ulid.optional() })

export type EstimateLineUpdate = z.infer<typeof estimateLineUpdate>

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

export const estimateUpdate = estimateCreate.partial().extend({
  status: estimateStatus.optional(),
  /** Same bounds as create; each line may carry the `_id` it updates. */
  lines: z.array(estimateLineUpdate).min(1).max(200).optional(),
})

export const estimateApproveBody = z.object({
  reason: z.string().max(500).optional(),
  /** Line ids the customer accepted; omitted means all of them. */
  acceptedLineIds: z.array(ulid).optional(),
})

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
  /** Who raised the estimate, and who approved it once one has — the pair the
   *  segregation-of-duties row check reads (F-004 client half). */
  submittedBy: ulid.nullable(),
  approvedBy: ulid.nullable(),
  /** The customer's OTP e-signature, beside the internal approval and never
   *  instead of it: this is the customer saying yes, `approvedBy` is the shop
   *  authorising the spend against the approval ceiling (DF-007). */
  customerSignedAt: isoDateTime.nullable(),
  customerSignatureChannel: z.string().nullable(),
})

export type EstimateRow = z.infer<typeof estimateRow>
