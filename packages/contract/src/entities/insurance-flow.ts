/** Insurance payer flow (C6) — HANDOFF §6 (FLOW-I, screens I1–I4).
 *
 *  The insurer is a payer partner. Its assessor (role `insurer_assessor`,
 *  scope `external`, bound to one insurer partner through `payer_partner_id`)
 *  is the only one who decides its lines; garage staff never decide for an
 *  insurer. The assessor sees the sale price only, never supplier cost.
 *
 *  Rules this contract encodes:
 *  - Insurer pays = approved subtotal + VAT − deductible. The deductible is a
 *    VAT-inclusive amount the policyholder pays on its own B2C invoice; the
 *    insurer's B2B invoice carries the rest. `invoicesOnRelease` returns both.
 *  - Repair does not start until the authorization (AUTH-YYYY-NNNN) is issued
 *    AND the deductible is paid. Extra work is a supplementary version that
 *    needs a new insurer decision. QC is six of six. Rework is never billed.
 *  - The insurer answers within 24 h of submission (the SLA).
 *  - Short-pay is billing's: accept → credit note, or dispute. Remittances
 *    allocate through billing.
 *  - Najm and every payment rail (mada, Apple Pay, SADAD, bank feeds) are
 *    ports under `server/src/gov/`. Unconfigured, they refuse with
 *    `GovAccessNotConfigured` and the messages below; a Najm check is
 *    `unverified`, never a made-up `matched`.
 *
 *  Codes: CLM-YYYY-NNNN (claim), AUTH-YYYY-NNNN (authorization), RMT-YYYY-NNNN
 *  (remittance), via the repo helper. Money is integer halalas; every total
 *  is computed (rules in `../rules/insurance-flow`). */
import { z } from 'zod'
import { halalas, isoDate, isoDateTime, nonEmpty, ulid } from '../primitives'
import { billingStatus } from './billing'
import type { LocalizedMessage } from './document-verification'
import { insurancePolicyType } from './insurance'
import { gateCheck, lineDecisionInput, lineType, payerDecision, versionTotals } from './job-core'

/* ── enums ── */

/** I1: the eight claim stages, derived by the server, never stored as typed. */
export const INSURANCE_CLAIM_STAGES = [
  'intake',
  'estimate',
  'submit',
  'authorization',
  'repair',
  'qc_release',
  'invoiced',
  'settled',
] as const
export const insuranceClaimStage = z.enum(INSURANCE_CLAIM_STAGES)
export type InsuranceClaimStage = z.infer<typeof insuranceClaimStage>

/** I4: the six steps the policyholder sees. */
export const INSURANCE_CUSTOMER_STEPS = ['checked_in', 'sent', 'approved', 'deductible', 'repair_qc', 'collect_rate'] as const
export const insuranceCustomerStep = z.enum(INSURANCE_CUSTOMER_STEPS)
export type InsuranceCustomerStep = z.infer<typeof insuranceCustomerStep>

/** Where a claim stands for the insurer (I2 queue). */
export const insurerReviewState = z.enum([
  'draft',
  'awaiting_review',
  'awaiting_surveyor',
  'revision_requested',
  'authorized',
  'rejected',
  'in_repair',
  'closed',
])
export type InsurerReviewState = z.infer<typeof insurerReviewState>

export const insurerQueueFilter = z.enum(['all', 'new', 'supplementary'])
export type InsurerQueueFilter = z.infer<typeof insurerQueueFilter>

export const insurerDecisionAction = z.enum(['approve', 'reject', 'request_surveyor'])
export type InsurerDecisionAction = z.infer<typeof insurerDecisionAction>

/** I3: an insurer invoice's payment state. */
export const insuranceInvoicePaymentStatus = z.enum(['paid', 'short_paid', 'overdue', 'within_terms'])
export type InsuranceInvoicePaymentStatus = z.infer<typeof insuranceInvoicePaymentStatus>

/** A validation chip's state. `unverified` is what a check behind an
 *  unconfigured port says; it is never shown as passed. */
export const validationState = z.enum(['ok', 'warn', 'unverified'])
export type ValidationState = z.infer<typeof validationState>

/** The rails a policyholder may pick to pay the deductible (I4). */
export const deductiblePaymentRail = z.enum(['mada', 'apple_pay'])
export type DeductiblePaymentRail = z.infer<typeof deductiblePaymentRail>

/* ── value formats ── */

/** Policy and Najm numbers are stored as typed; their format is the
 *  authority's and is not guessed here. */
const reference = z.string().trim().min(1).max(40)
export const liabilityPct = z.number().int().min(0).max(100)

/** The insurer's SLA: 24 h from submission. */
export const INSURER_SLA_HOURS = 24

/* ── bodies: garage (I1) ── */

/** `PUT /jobs/:id/insurance-claim`: the claim data on an insurance job card.
 *  Editable until the claim is submitted. */
export const insuranceJobClaimUpsert = z
  .object({
    insurerPartnerId: ulid,
    policyNumber: reference,
    najmNumber: reference,
    liabilityPct,
    coverageType: insurancePolicyType,
    accidentDate: isoDate,
    /** The policyholder's deductible, incl. VAT. */
    deductibleHalalas: halalas,
    noteToAssessor: z.string().trim().max(2000).optional(),
  })
  .strict()
export type InsuranceJobClaimUpsert = z.infer<typeof insuranceJobClaimUpsert>

/** `POST /jobs/:id/insurance-claim/submit`: send the current version. */
export const insuranceClaimSubmit = z.object({ noteToAssessor: z.string().trim().max(2000).optional() }).strict()
export type InsuranceClaimSubmit = z.infer<typeof insuranceClaimSubmit>

/* ── bodies: insurer assessor (I2) ── */

/** `POST /portal/insurer/claims/:id/decision`.
 *  `approve` decides every pending line (approved / adjusted / rejected) and
 *  issues the authorization; partial approval is an `approve` with adjusted
 *  or rejected lines. `reject` needs a reason; `request_surveyor` a note. */
export const insurerDecision = z
  .object({
    action: insurerDecisionAction,
    decisions: z.array(lineDecisionInput).max(200).default([]),
    conditions: z.string().trim().max(2000).optional(),
    reason: z.string().trim().max(1000).optional(),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.action === 'approve' && v.decisions.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['decisions'], message: 'Decide every line.' })
    }
    if (v.action !== 'approve' && v.decisions.length > 0) {
      ctx.addIssue({ code: 'custom', path: ['decisions'], message: 'Only an approval carries line decisions.' })
    }
    if (v.action !== 'approve' && !v.reason) {
      ctx.addIssue({ code: 'custom', path: ['reason'], message: 'Say why.' })
    }
  })
export type InsurerDecision = z.infer<typeof insurerDecision>

/* ── bodies: policyholder (I4) ── */

/** `POST /portal/customer/claims/:id/pay-deductible`. Refused with
 *  `GovAccessNotConfigured` until a payment provider is contracted. */
export const deductiblePayBody = z.object({ rail: deductiblePaymentRail }).strict()
export type DeductiblePayBody = z.infer<typeof deductiblePayBody>

/* ── views ── */

export const coverageSplit = z.object({
  /** Requested total incl. VAT (I1) or approved total incl. VAT (I2). */
  totalHalalas: halalas,
  /** Capped at the total. */
  deductibleHalalas: halalas,
  insurerShareHalalas: halalas,
})
export type CoverageSplit = z.infer<typeof coverageSplit>

/** I2 totals: requested (incl. VAT), approved subtotal, VAT, deductible,
 *  insurer pays. */
export const insurerTotals = z.object({
  requestedTotalHalalas: halalas,
  approvedSubtotalHalalas: halalas,
  approvedVatHalalas: halalas,
  approvedTotalHalalas: halalas,
  deductibleHalalas: halalas,
  insurerPaysHalalas: halalas,
})
export type InsurerTotals = z.infer<typeof insurerTotals>

export const insuranceSla = z.object({
  submittedAt: isoDateTime.nullable(),
  dueAt: isoDateTime.nullable(),
  /** Whole hours left, rounded down; 0 once breached. */
  hoursLeft: z.number().int().min(0).nullable(),
  breached: z.boolean(),
})
export type InsuranceSla = z.infer<typeof insuranceSla>

export const insuranceClaimLine = z.object({
  lineId: ulid,
  description: z.string(),
  descriptionAr: z.string().nullable(),
  type: lineType,
  qty: z.number(),
  unitHalalas: halalas,
  totalHalalas: halalas,
  photoCount: z.number().int().min(0),
  photoMediaIds: z.array(ulid),
  decision: payerDecision,
  approvedHalalas: halalas.nullable(),
  reason: z.string().nullable(),
})
export type InsuranceClaimLine = z.infer<typeof insuranceClaimLine>

/** The AI warning for lines without a photo (I1). Suggestion only, never
 *  applied; the label is fixed. */
export const missingPhotoSuggestion = z.object({
  label: z.literal('اقتراح فقط · Suggestion only'),
  lineIds: z.array(ulid),
  message: z.object({ en: z.string(), ar: z.string() }),
})
export type MissingPhotoSuggestion = z.infer<typeof missingPhotoSuggestion>

export const insuranceActivity = z.object({
  at: isoDateTime,
  actorName: z.string().nullable(),
  action: z.string(),
  actionAr: z.string(),
  note: z.string().nullable(),
})
export type InsuranceActivity = z.infer<typeof insuranceActivity>

export const insuranceClaimHeader = z.object({
  claimId: ulid,
  code: z.string(),
  jobCardId: ulid,
  jobCode: z.string(),
  insurerPartnerId: ulid,
  insurerName: z.string(),
  policyNumber: z.string(),
  najmNumber: z.string(),
  liabilityPct,
  coverageType: insurancePolicyType,
  accidentDate: isoDate,
  deductibleHalalas: halalas,
  authorizationCode: z.string().nullable(),
  conditions: z.string().nullable(),
})
export type InsuranceClaimHeader = z.infer<typeof insuranceClaimHeader>

/** `GET /jobs/:id/insurance-claim` (I1). */
export const insuranceJobClaimView = z.object({
  claim: insuranceClaimHeader.nullable(),
  stage: insuranceClaimStage,
  vehicle: z.object({ label: z.string(), plate: z.string(), vin: z.string().nullable(), odometerKm: z.number().int().nullable() }),
  customerName: z.string(),
  versionId: ulid.nullable(),
  supplementary: z.boolean(),
  lines: z.array(insuranceClaimLine),
  totals: versionTotals,
  /** I1 coverage split on the requested total incl. VAT. */
  coverage: coverageSplit,
  sla: insuranceSla,
  suggestion: missingPhotoSuggestion.nullable(),
  photoCount: z.number().int().min(0),
  activity: z.array(insuranceActivity),
  noteToAssessor: z.string().nullable(),
  /** Repair may start: authorization issued and deductible paid. */
  repairChecks: z.array(gateCheck),
  canSubmit: z.boolean(),
})
export type InsuranceJobClaimView = z.infer<typeof insuranceJobClaimView>

export const insurerValidation = z.object({
  policyActive: validationState,
  /** From the Najm port; `unverified` while it is not configured. */
  najmMatched: validationState,
  photoCount: z.number().int().min(0),
  liabilityPct,
  coverageType: insurancePolicyType,
  linesWithoutPhoto: z.array(ulid),
})
export type InsurerValidation = z.infer<typeof insurerValidation>

export const insurerQueueItem = z.object({
  claimId: ulid,
  code: z.string(),
  versionId: ulid.nullable(),
  garageName: z.string(),
  vehicleLabel: z.string(),
  supplementary: z.boolean(),
  state: insurerReviewState,
  /** What the insurer is asked to pay (approved basis once decided). */
  amountHalalas: halalas,
  sla: insuranceSla,
})
export type InsurerQueueItem = z.infer<typeof insurerQueueItem>

/** `GET /portal/insurer/claims/:id` (I2). */
export const insurerReviewView = z.object({
  item: insurerQueueItem,
  claim: insuranceClaimHeader,
  plate: z.string(),
  sentAt: isoDateTime.nullable(),
  validation: insurerValidation,
  lines: z.array(insuranceClaimLine),
  totals: insurerTotals,
  noteToAssessor: z.string().nullable(),
  activity: z.array(insuranceActivity),
})
export type InsurerReviewView = z.infer<typeof insurerReviewView>

export const insurerDecisionResult = z.object({
  claimId: ulid,
  action: insurerDecisionAction,
  state: insurerReviewState,
  authorizationCode: z.string().nullable(),
  totals: insurerTotals,
  decidedAt: isoDateTime,
  replayed: z.boolean(),
})
export type InsurerDecisionResult = z.infer<typeof insurerDecisionResult>

export const insuranceSettlementInvoice = z.object({
  claimId: ulid,
  claimCode: z.string(),
  invoiceId: ulid,
  invoiceCode: z.string(),
  zatcaStatus: billingStatus.nullable(),
  totalHalalas: halalas,
  receivedHalalas: halalas,
  shortPaidHalalas: halalas,
  /** Total − received − short-paid/credited, never below 0. Server-computed. */
  outstandingHalalas: halalas,
  paymentStatus: insuranceInvoicePaymentStatus,
  /** Days overdue, or days left within terms. */
  days: z.number().int().min(0),
  /** An open short-pay waiting for a decision (billing's short-pay id). */
  shortPayId: ulid.nullable(),
})
export type InsuranceSettlementInvoice = z.infer<typeof insuranceSettlementInvoice>

export const insuranceSettlementKpis = z.object({
  invoicedHalalas: halalas,
  invoiceCount: z.number().int().min(0),
  receivedHalalas: halalas,
  paymentCount: z.number().int().min(0),
  shortPaidHalalas: halalas,
  outstandingHalalas: halalas,
  oldestOutstandingDays: z.number().int().min(0).nullable(),
})
export type InsuranceSettlementKpis = z.infer<typeof insuranceSettlementKpis>

export const remittanceView = z.object({
  id: ulid,
  code: z.string(),
  insurerPartnerId: ulid,
  receivedOn: isoDate,
  amountHalalas: halalas,
  /** The billing payment it was recorded as. */
  paymentId: ulid,
  matchedInvoiceIds: z.array(ulid),
  unallocatedHalalas: halalas,
})
export type RemittanceView = z.infer<typeof remittanceView>

/** `GET /insurance/settlement?insurerPartnerId=` (I3). */
export const insuranceSettlementView = z.object({
  insurerPartnerId: ulid.nullable(),
  kpis: insuranceSettlementKpis,
  invoices: z.array(insuranceSettlementInvoice),
  latestRemittance: remittanceView.nullable(),
})
export type InsuranceSettlementView = z.infer<typeof insuranceSettlementView>

/** `POST /insurance/remittances` (I3): a remittance advice recorded as a
 *  billing payment from the insurer and allocated oldest first unless the
 *  lines say otherwise. */
export const remittanceCreate = z
  .object({
    insurerPartnerId: ulid,
    receivedOn: isoDate,
    amountHalalas: halalas.refine((v) => v > 0, 'must be above zero'),
    reference: nonEmpty.max(60),
    allocations: z
      .array(z.object({ invoiceId: ulid, amountHalalas: halalas.refine((v) => v > 0, 'must be above zero') }).strict())
      .max(200)
      .optional(),
  })
  .strict()
export type RemittanceCreate = z.infer<typeof remittanceCreate>

/** `GET /portal/customer/claims/:id` (I4). */
export const customerClaimTracker = z.object({
  claimId: ulid,
  code: z.string(),
  vehicleLabel: z.string(),
  garageName: z.string(),
  state: insurerReviewState,
  currentStep: insuranceCustomerStep,
  steps: z.array(z.object({ step: insuranceCustomerStep, done: z.boolean(), at: isoDateTime.nullable() })),
  deductibleHalalas: halalas,
  deductiblePaid: z.boolean(),
  /** The B2C deductible invoice, once raised. */
  deductibleInvoiceId: ulid.nullable(),
  /** The deductible's B2C invoice figures (net, 15% VAT, total = the
   *  deductible): the raised invoice's own once it exists, otherwise the
   *  server's split. Null while no deductible is set. */
  deductibleTotals: z.object({ subtotalHalalas: halalas, vatHalalas: halalas, totalHalalas: halalas }).nullable(),
})
export type CustomerClaimTracker = z.infer<typeof customerClaimTracker>

/* ── messages ── */

export const INSURANCE_FLOW_MESSAGES = {
  notYourInsurer: {
    en: 'This claim belongs to another insurer.',
    ar: 'هذه المطالبة تخص شركة تأمين أخرى.',
  },
  noInsurerAccount: {
    en: 'This insurer has no assessor account linked yet.',
    ar: 'لا يوجد حساب مقيّم مرتبط بشركة التأمين هذه بعد.',
  },
  staffCannotDecide: {
    en: 'Only the insurer’s assessor can decide these lines.',
    ar: 'لا يقرر هذه البنود إلا مقيّم شركة التأمين.',
  },
  claimMissing: {
    en: 'Enter the claim details (insurer, policy, Najm number, liability) before submitting.',
    ar: 'أدخل بيانات المطالبة (شركة التأمين، الوثيقة، رقم نجم، نسبة المسؤولية) قبل الإرسال.',
  },
  claimLocked: {
    en: 'The claim has been submitted; its details can no longer be changed.',
    ar: 'أُرسلت المطالبة، فلم يعد بالإمكان تعديل بياناتها.',
  },
  notAwaitingReview: {
    en: 'This claim is not waiting for the insurer’s decision.',
    ar: 'هذه المطالبة ليست بانتظار قرار شركة التأمين.',
  },
  decideEveryLine: {
    en: 'Decide every line before approving.',
    ar: 'قرّر كل البنود قبل الاعتماد.',
  },
  approvedAboveRequested: {
    en: 'An adjusted amount must be below the requested amount.',
    ar: 'المبلغ المعدّل يجب أن يكون أقل من المبلغ المطلوب.',
  },
  reasonRequired: {
    en: 'Say why.',
    ar: 'اذكر السبب.',
  },
  authorizationMissing: {
    en: 'Repair cannot start until the insurer issues the authorization.',
    ar: 'لا يبدأ الإصلاح قبل إصدار موافقة شركة التأمين.',
  },
  deductibleUnpaid: {
    en: 'Repair cannot start until the policyholder pays the deductible.',
    ar: 'لا يبدأ الإصلاح قبل سداد العميل لنسبة التحمل.',
  },
  deductibleNotInvoiceable: {
    en: 'This deductible cannot be invoiced to the halala with 15% VAT. Adjust it by one halala.',
    ar: 'لا يمكن فوترة نسبة التحمل هذه بدقة الهللة مع ضريبة ١٥٪. عدّلها بهللة واحدة.',
  },
  claimPhotoNotFound: {
    en: 'This photo is not part of the claim.',
    ar: 'هذه الصورة ليست من مستندات المطالبة.',
  },
  deductibleAlreadyPaid: {
    en: 'The deductible has already been paid.',
    ar: 'تم سداد نسبة التحمل مسبقًا.',
  },
  najmNotConfigured: {
    en: 'Najm report matching is not available yet; the Najm number is stored as entered and shown as unverified.',
    ar: 'مطابقة تقرير نجم غير متاحة بعد؛ يُحفظ رقم نجم كما أُدخل ويظهر كغير موثّق.',
  },
  deductiblePaymentNotConfigured: {
    en: 'Paying the deductible in the app (mada / Apple Pay) is not available yet. Please pay at the workshop.',
    ar: 'سداد نسبة التحمل عبر التطبيق (مدى / Apple Pay) غير متاح بعد. يرجى السداد في الورشة.',
  },
  remittanceOverAmount: {
    en: 'The allocations add up to more than the remittance.',
    ar: 'مجموع التخصيصات أكبر من مبلغ التحويل.',
  },
  remittanceNotInsurerInvoice: {
    en: 'An allocated invoice is not an open invoice of this insurer.',
    ar: 'إحدى الفواتير المخصصة ليست فاتورة مفتوحة لشركة التأمين هذه.',
  },
} as const satisfies Record<string, LocalizedMessage>
export type InsuranceFlowMessageKey = keyof typeof INSURANCE_FLOW_MESSAGES

export const INSURANCE_STAGE_LABELS: Record<InsuranceClaimStage, LocalizedMessage> = {
  intake: { en: 'Intake', ar: 'الاستقبال' },
  estimate: { en: 'Estimate', ar: 'التقدير' },
  submit: { en: 'Submit', ar: 'الإرسال' },
  authorization: { en: 'Authorization', ar: 'الموافقة' },
  repair: { en: 'Repair', ar: 'الإصلاح' },
  qc_release: { en: 'QC & release', ar: 'الفحص والتسليم' },
  invoiced: { en: 'Invoiced', ar: 'الفوترة' },
  settled: { en: 'Settled', ar: 'التسوية' },
}

export const INSURANCE_CUSTOMER_STEP_LABELS: Record<InsuranceCustomerStep, LocalizedMessage> = {
  checked_in: { en: 'Checked in', ar: 'استلام المركبة' },
  sent: { en: 'Sent to insurer', ar: 'إرسال التقدير للتأمين' },
  approved: { en: 'Insurer approved', ar: 'موافقة التأمين' },
  deductible: { en: 'Pay your deductible', ar: 'سداد نسبة التحمل' },
  repair_qc: { en: 'Repair & QC', ar: 'الإصلاح وفحص الجودة' },
  collect_rate: { en: 'Collect & rate', ar: 'الاستلام والتقييم' },
}

export const INSURANCE_PAYMENT_STATUS_LABELS: Record<InsuranceInvoicePaymentStatus, LocalizedMessage> = {
  paid: { en: 'Paid', ar: 'مسددة' },
  short_paid: { en: 'Short-paid', ar: 'خصم من الشركة' },
  overdue: { en: 'Overdue', ar: 'متأخرة' },
  within_terms: { en: 'Within terms', ar: 'ضمن المهلة' },
}

/** The fixed AI-suggestion text for lines without a photo (I1). */
export const MISSING_PHOTO_SUGGESTION_MESSAGE: LocalizedMessage = {
  en: 'Some lines have no photo; insurers often reject unevidenced lines.',
  ar: 'بعض البنود بدون صورة — غالبًا ما ترفض شركات التأمين البنود بلا إثبات.',
}
