/** Estimates. An approved estimate becomes invoice lines; a total above the
 *  approver's ceiling escalates instead of approving (`RBAC.md` §ceilings). */
import { z } from 'zod'
import { halalas, isoDateTime, nonEmpty, ulid } from '../primitives'
import { appRow, TransitionTable } from './common'

export const estimateStatus = z.enum(['draft', 'sent', 'approved', 'rejected', 'expired'])
export type EstimateStatus = z.infer<typeof estimateStatus>

/** The estimate's lifecycle — the money document whose approval is gated on a
 *  ceiling and segregation of duties. Status never moves through a patch
 *  (`estimateUpdate` omits it): a draft is sent, decided (approved or
 *  rejected), and a sent estimate that outlives its `validUntil` expires.
 *  Approved and rejected are decisions and do not reopen — a changed estimate
 *  is a revision, a new row with its own trail. Expired is terminal too: an
 *  expired estimate is refused by the approval route's freshness check, so no
 *  writer may legally move it anywhere. */
export const ESTIMATE_STATUS_TRANSITIONS: TransitionTable<EstimateStatus> = {
  draft: ['sent', 'approved', 'rejected'],
  sent: ['approved', 'rejected', 'expired'],
  approved: [],
  rejected: [],
  expired: [],
}

export const estimateLine = z.object({
  description: nonEmpty.max(300),
  descriptionAr: z.string().max(300).optional(),
  kind: z.enum(['part', 'labour']),
  qty: z.number().min(0.01).max(100_000),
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

/** A general edit may change who and what the estimate is for — never where it
 *  stands. `status` moves only through `POST /estimates/:id/approve` and
 *  `/reject`, which run the ceiling and segregation-of-duties gates; leaving it
 *  off this shape is what keeps a plain PATCH from approving its own spend,
 *  the same bypass `jobCardUpdate` closed for the stage machine. A `status`
 *  key on a PATCH is ignored, not obeyed. */
export const estimateUpdate = estimateCreate.partial()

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
  /** `"SAR 1,250"` — formatted from `totalHalalas` at the boundary. */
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
