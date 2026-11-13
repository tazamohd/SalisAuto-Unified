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
 *  Both decisions are final. A changed quote after approval or rejection is a
 *  new estimate, never a resurrected one. An expired estimate may be revised
 *  back to a draft (and then re-sent and approved, which re-runs every
 *  approval control) or declined, but never approved directly: it is past the
 *  validity the customer was quoted.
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

export const estimateUpdate = estimateCreate.partial().extend({
  status: estimateStatus.optional(),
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
