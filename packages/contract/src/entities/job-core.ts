/** Job core (C1/C2): the data model the fleet, insurance and retail payers
 *  share — HANDOFF §4 and §8, PLAN §2.
 *
 *  A job card has one payer (`retail` · `fleet` · `insurance`). Its estimate is
 *  a series of **versions** (v1, v2…); extra work found during repair is always
 *  a new **supplementary** version that needs a new payer decision, whatever
 *  its amount. Each line carries the payer's decision and, when the payer
 *  adjusted it, the amount they approved. Every decision is an **approval**
 *  recorded against the named user, the time and the channel.
 *
 *  Quality control is a **round** of exactly six fixed items (D-220). A pass is
 *  six out of six; any fail sends the car back for rework, and the next round
 *  re-checks all six. Rework lines are never billed.
 *
 *  Money is integer halalas; VAT is 15% (1500 bps) and computed, never typed. */
import { z } from 'zod'
import { halalas, lineQuantity, nonEmpty, ulid } from '../primitives'

/* ── enums ── */

export const payerType = z.enum(['retail', 'fleet', 'insurance'])
export type PayerType = z.infer<typeof payerType>

/** What a line is. `paint` is new with job core; the legacy `kind` column
 *  (part | labour) is kept in step, with paint read as labour by legacy code. */
export const lineType = z.enum(['part', 'labour', 'paint'])
export type LineType = z.infer<typeof lineType>

export const payerDecision = z.enum(['pending', 'approved', 'adjusted', 'rejected'])
export type PayerDecision = z.infer<typeof payerDecision>

/** `auto`: the fleet's auto-approval limit decided it (logged against the
 *  user who set the limit). `portal`: the payer decided in their portal.
 *  `app`: garage staff recorded the payer's decision in the workshop app. */
export const approvalChannel = z.enum(['auto', 'portal', 'app'])
export type ApprovalChannel = z.infer<typeof approvalChannel>

export const estimateVersionStatus = z.enum(['draft', 'sent', 'revision_requested', 'decided', 'superseded'])
export type EstimateVersionStatus = z.infer<typeof estimateVersionStatus>

/* ── money ── */

export const moneyTotals = z.object({
  subtotalHalalas: halalas,
  vatHalalas: halalas,
  totalHalalas: halalas,
})
export type MoneyTotals = z.infer<typeof moneyTotals>

/** What was asked for and what the payer approved, each with VAT apart. */
export const versionTotals = z.object({ requested: moneyTotals, approved: moneyTotals })
export type VersionTotals = z.infer<typeof versionTotals>

/* ── estimate versions and lines ── */

/** One estimate line as job core reads it: the legacy `estimate_lines` row
 *  extended with the version, the type and the payer's decision. */
export const estimateVersionLine = z.object({
  id: ulid,
  versionId: ulid,
  estimateId: ulid,
  type: lineType,
  description: z.string(),
  descriptionAr: z.string().nullable(),
  qty: z.number(),
  unitHalalas: halalas,
  /** `qty × unitHalalas`, computed by the server. */
  totalHalalas: halalas,
  partSku: z.string().nullable(),
  decision: payerDecision,
  /** Set only on an `adjusted` line: the line total the payer approved. */
  approvedHalalas: halalas.nullable(),
  /** Why a line was adjusted or rejected. */
  reason: z.string().nullable(),
  photoCount: z.number().int().min(0),
  /** Rework after a failed QC round. Never billable, never needs a payer. */
  rework: z.boolean(),
  /** The payer deferred it to the next visit. */
  recommendNextVisit: z.boolean(),
  sort: z.number().int(),
})
export type EstimateVersionLine = z.infer<typeof estimateVersionLine>

export const approval = z.object({
  id: ulid,
  versionId: ulid,
  lineIds: z.array(ulid),
  /** The named user the decision is recorded against. */
  userId: ulid,
  at: z.string(),
  channel: approvalChannel,
  note: z.string().nullable(),
})
export type Approval = z.infer<typeof approval>

export const estimateVersion = z.object({
  id: ulid,
  estimateId: ulid,
  jobCardId: ulid.nullable(),
  versionNo: z.number().int().min(1),
  supplementary: z.boolean(),
  status: estimateVersionStatus,
  note: z.string().nullable(),
  sentAt: z.string().nullable(),
  decidedAt: z.string().nullable(),
  createdAt: z.string(),
  createdBy: z.string().nullable(),
  lines: z.array(estimateVersionLine),
  totals: versionTotals,
  approvals: z.array(approval),
})
export type EstimateVersion = z.infer<typeof estimateVersion>

/** One line as a caller proposes it. Price is the unit price; the total is the
 *  server's. A rework line is only ever added by a failed QC round. */
export const estimateVersionLineInput = z
  .object({
    type: lineType,
    description: nonEmpty.max(300),
    descriptionAr: z.string().trim().max(300).optional(),
    qty: lineQuantity,
    unitHalalas: halalas,
    partSku: z.string().trim().min(1).max(64).optional(),
    photoCount: z.number().int().min(0).max(99).optional(),
  })
  .strict()
export type EstimateVersionLineInput = z.infer<typeof estimateVersionLineInput>

/** `POST /estimates/:id/versions` (a revision) and `POST /estimates/:id/supplements`
 *  (extra work found during repair). */
export const estimateVersionCreate = z
  .object({
    lines: z.array(estimateVersionLineInput).min(1).max(200),
    note: z.string().trim().max(2000).optional(),
  })
  .strict()
export type EstimateVersionCreate = z.infer<typeof estimateVersionCreate>

/** One line's decision. `adjusted` needs the approved amount (below the
 *  requested total) and a reason; `rejected` needs a reason. */
export const lineDecisionInput = z
  .object({
    lineId: ulid,
    decision: payerDecision.exclude(['pending']),
    approvedHalalas: halalas.optional(),
    reason: z.string().trim().max(500).optional(),
    recommendNextVisit: z.boolean().optional(),
  })
  .strict()
  .refine((v) => v.decision !== 'adjusted' || v.approvedHalalas !== undefined, {
    message: 'An adjusted line needs the approved amount.',
    path: ['approvedHalalas'],
  })
  .refine((v) => v.decision === 'adjusted' || v.approvedHalalas === undefined, {
    message: 'Only an adjusted line carries an approved amount.',
    path: ['approvedHalalas'],
  })
  .refine((v) => v.decision === 'approved' || (v.reason ?? '').length > 0, {
    message: 'Say why the line was adjusted or rejected.',
    path: ['reason'],
  })
export type LineDecisionInput = z.infer<typeof lineDecisionInput>

/** `POST /estimate-versions/:id/decisions`. The channel is the server's: a
 *  payer in their portal is `portal`, staff recording it is `app`. */
export const lineDecisionsBody = z
  .object({
    decisions: z.array(lineDecisionInput).min(1).max(200),
    note: z.string().trim().max(2000).optional(),
  })
  .strict()
export type LineDecisionsBody = z.infer<typeof lineDecisionsBody>

/** `POST /estimate-versions/:id/request-revision`. */
export const versionRevisionBody = z.object({ note: nonEmpty.max(2000) }).strict()
export type VersionRevisionBody = z.infer<typeof versionRevisionBody>

/* ── the job's payer ── */

/** Refusals of the job payer, in both languages. */
export const JOB_PAYER_MESSAGES = {
  payerAlreadyDecided: {
    en: 'The payer of this job card has already decided its estimate, so the payer can no longer be changed. Work for another payer needs a new job card.',
    ar: 'قرّرت الجهة الدافعة تقدير بطاقة العمل هذه بالفعل، لذا لا يمكن تغيير الدافع. العمل لحساب دافع آخر يحتاج إلى بطاقة عمل جديدة.',
  },
} as const

/** `PUT /jobs/:id/payer`. A fleet or insurance payer names its partner. */
export const jobPayerBody = z
  .object({
    payerType,
    payerPartnerId: ulid.nullable(),
  })
  .strict()
  .refine((v) => v.payerType === 'retail' || v.payerPartnerId !== null, {
    message: 'A fleet or insurance payer names the partner who pays.',
    path: ['payerPartnerId'],
  })
  .refine((v) => v.payerType !== 'retail' || v.payerPartnerId === null, {
    message: 'A retail job is paid by its customer; it names no payer partner.',
    path: ['payerPartnerId'],
  })
export type JobPayerBody = z.infer<typeof jobPayerBody>

export const jobPayer = z.object({
  jobCardId: ulid,
  payerType,
  payerPartnerId: ulid.nullable(),
  awaitingFleetConfirmation: z.boolean(),
})
export type JobPayer = z.infer<typeof jobPayer>

/* ── quality control ── */

/** The six standard QC items (D-220), in the order the screen shows them. */
export const QC_ITEM_KEYS = [
  'road_test',
  'no_warning_lights',
  'fluid_levels',
  'wheel_nut_torque',
  'no_leaks',
  'clean_no_new_damage',
] as const
export const qcItemKey = z.enum(QC_ITEM_KEYS)
export type QcItemKey = z.infer<typeof qcItemKey>

export const QC_ITEM_LABELS: Readonly<Record<QcItemKey, { en: string; ar: string }>> = {
  road_test: { en: 'Road test', ar: 'اختبار الطريق' },
  no_warning_lights: { en: 'No warning lights', ar: 'لا توجد أضواء تحذيرية' },
  fluid_levels: { en: 'Fluid levels', ar: 'مستويات السوائل' },
  wheel_nut_torque: { en: 'Wheel-nut torque', ar: 'عزم صواميل العجلات' },
  no_leaks: { en: 'No leaks', ar: 'لا توجد تسريبات' },
  clean_no_new_damage: { en: 'Clean, no new damage vs check-in photos', ar: 'نظيفة ولا ضرر جديد مقارنة بصور الاستلام' },
}

export const qcItemResult = z.object({ pass: z.boolean(), reason: z.string().nullable() })
export type QcItemResult = z.infer<typeof qcItemResult>

export const qcRound = z.object({
  id: ulid,
  jobCardId: ulid,
  roundNo: z.number().int().min(1),
  items: z.record(qcItemKey, qcItemResult),
  passed: z.boolean(),
  recordedBy: z.string().nullable(),
  recordedAt: z.string(),
})
export type QcRound = z.infer<typeof qcRound>

/** A rework line a failed round adds to the job's current version. */
export const reworkLineInput = z
  .object({
    type: lineType,
    description: nonEmpty.max(300),
    descriptionAr: z.string().trim().max(300).optional(),
    qty: lineQuantity,
  })
  .strict()
export type ReworkLineInput = z.infer<typeof reworkLineInput>

/** `POST /jobs/:id/qc-rounds`: all six items, every round. A failed item says
 *  why. */
export const qcRoundBody = z
  .object({
    items: z
      .array(
        z
          .object({ key: qcItemKey, pass: z.boolean(), reason: z.string().trim().max(500).optional() })
          .strict()
          .refine((v) => v.pass || (v.reason ?? '').length > 0, {
            message: 'Say why the item failed.',
            path: ['reason'],
          }),
      )
      .length(QC_ITEM_KEYS.length),
    rework: z.array(reworkLineInput).max(50).optional(),
  })
  .strict()
  .refine((v) => new Set(v.items.map((i) => i.key)).size === QC_ITEM_KEYS.length, {
    message: 'Check each of the six items once.',
    path: ['items'],
  })
  .refine((v) => !v.rework?.length || v.items.some((i) => !i.pass), {
    message: 'Rework is recorded with a failed round.',
    path: ['rework'],
  })
export type QcRoundBody = z.infer<typeof qcRoundBody>

/* ── the release gate ── */

/** One check on the way to release. A blocked check says why, in both
 *  languages. */
export const gateCheck = z.object({
  key: z.string(),
  ok: z.boolean(),
  blockingReason: z.string().nullable(),
  blockingReasonAr: z.string().nullable(),
})
export type GateCheck = z.infer<typeof gateCheck>

export const releaseGateResult = z.object({
  canRelease: z.boolean(),
  checks: z.array(gateCheck),
})
export type ReleaseGateResult = z.infer<typeof releaseGateResult>

/** `GET /jobs/:id/release-gate`. */
export const jobReleaseGate = releaseGateResult.extend({
  jobCardId: ulid,
  payerType,
  /** False when the card is on the legacy flow only (a retail card with no
   *  job-core version or QC round): the garage's switchable gates apply. */
  applies: z.boolean(),
})
export type JobReleaseGate = z.infer<typeof jobReleaseGate>

/* ── invoicing hand-off (built by the billing task) ── */

export interface InvoiceDraftLine {
  description: string
  descriptionAr: string | null
  type: LineType
  qty: number
  unitHalalas: number
  partSku: string | null
  sourceLineId: string
}

/** The part of a job card's bill that is invoiced apart from the main one. */
export const INVOICE_SHARES = ['deductible'] as const
export type InvoiceShare = (typeof INVOICE_SHARES)[number]

export interface InvoiceDraft {
  kind: 'b2b' | 'b2c'
  /** The partner who pays; null for the retail customer. */
  payerPartnerId: string | null
  lines: InvoiceDraftLine[]
  /** An invoice-level discount ex VAT (default 0): the insurer's invoice
   *  carries the policyholder's deductible net this way. Never negative. */
  discountHalalas?: number
  /** Set only on an invoice raised beside the card's main one: the
   *  policyholder's deductible next to the insurer's invoice. A card holds one
   *  live main invoice and at most one live invoice per share. */
  share?: InvoiceShare
  totals: MoneyTotals
}
