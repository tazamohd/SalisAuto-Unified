/** The insurer portal — what an insurance company sees and decides about the
 *  repair estimates its linked workshops send it
 *  (`server/src/partner/insurer/`, `server/drizzle/0165`–`0167`).
 *
 *  Nothing here re-models a workshop's file. An insurer's *claim review* is a
 *  thin row that names a workshop's `repair_cases` row (the estimate, its
 *  photos, the Najm reference the workshop typed, the deductible) and holds
 *  only what the insurer owns: the status, who is looking at it, the
 *  line-by-line verdicts, the survey and the decision. The workshop's rows are
 *  reached through the partner link and RLS, never copied.
 *
 *  Money is integer halalas. The 15 % VAT is derived with `VAT_RATE_BPS` by the
 *  server; no client figure is trusted. */
import { z } from 'zod'
import { halalas, isoDateTime, ulid } from '../primitives'

/* ------------------------------------------------------------------ states */

/** Where a review stands in the insurer's own workflow.
 *  `new` — arrived, nobody has acted. `needs_info` — the insurer asked the
 *  workshop for something. `survey` — a field survey is wanted or booked.
 *  `approved` / `rejected` — decided. */
export const INSURER_REVIEW_STATUSES = ['new', 'needs_info', 'survey', 'approved', 'rejected'] as const
export const insurerReviewStatus = z.enum(INSURER_REVIEW_STATUSES)
export type InsurerReviewStatus = z.infer<typeof insurerReviewStatus>

/** The claims board's tabs. Derived on the server from the review status and
 *  the workshop's repair stage, never stored. */
export const INSURER_CLAIM_PHASES = ['review', 'repair', 'completed', 'rejected'] as const
export const insurerClaimPhase = z.enum(INSURER_CLAIM_PHASES)
export type InsurerClaimPhase = z.infer<typeof insurerClaimPhase>

/** A verdict on one estimate line. */
export const INSURER_LINE_VERDICTS = ['accept', 'alternative', 'reduce', 'reject'] as const
export const insurerLineVerdict = z.enum(INSURER_LINE_VERDICTS)
export type InsurerLineVerdict = z.infer<typeof insurerLineVerdict>

/** The photographs a survey must carry before it can be sent
 *  (INSSurvey: front, rear, right, left, odometer, chassis number, two
 *  close-ups of the damage). */
export const INSURER_SURVEY_SLOTS = [
  'front',
  'rear',
  'right',
  'left',
  'odometer',
  'vin',
  'damage_close_1',
  'damage_close_2',
] as const
export const insurerSurveySlot = z.enum(INSURER_SURVEY_SLOTS)
export type InsurerSurveySlot = z.infer<typeof insurerSurveySlot>

export const INSURER_SURVEY_STATUSES = ['requested', 'scheduled', 'submitted', 'cancelled'] as const
export const insurerSurveyStatus = z.enum(INSURER_SURVEY_STATUSES)
export type InsurerSurveyStatus = z.infer<typeof insurerSurveyStatus>

export const INSURER_BATCH_STATUSES = ['draft', 'approved', 'paid', 'cancelled'] as const
export const insurerBatchStatus = z.enum(INSURER_BATCH_STATUSES)
export type InsurerBatchStatus = z.infer<typeof insurerBatchStatus>

/** What a workshop's invoice for an approved claim is compared to. */
export const INSURER_SETTLEMENT_STATES = ['ready', 'mismatch', 'no_invoice', 'batched', 'paid'] as const
export const insurerSettlementState = z.enum(INSURER_SETTLEMENT_STATES)
export type InsurerSettlementState = z.infer<typeof insurerSettlementState>

/** Defaults the boards print under «المهل» before an insurer changes them. */
export const INSURER_DEFAULT_ESTIMATE_DECISION_HOURS = 4
export const INSURER_DEFAULT_SURVEY_HOURS = 24
export const INSURER_DEFAULT_PAYMENT_TERMS_DAYS = 7
/** A second claim on the same chassis inside this window is flagged for a person to look at. */
export const INSURER_REPEAT_CLAIM_DAYS = 60

/* ------------------------------------------------------------------- lines */

export const insurerLineDecision = z.object({
  lineId: ulid,
  verdict: insurerLineVerdict,
  /** What the insurer will pay for this line, ex-VAT. */
  approvedHalalas: halalas,
  reason: z.string().max(300).nullable(),
  source: z.enum(['review', 'survey']),
})
export type InsurerLineDecision = z.infer<typeof insurerLineDecision>

export const insurerEstimateLine = z.object({
  id: ulid,
  lineNo: z.number().int(),
  description: z.string(),
  kind: z.enum(['part', 'labour', 'paint']),
  qty: z.number(),
  unitHalalas: halalas,
  amountHalalas: halalas,
  /** The reviewer's verdict, when one is recorded. */
  decision: insurerLineDecision.nullable(),
  /** The surveyor's verdict, when a survey has been sent. */
  surveyDecision: insurerLineDecision.nullable(),
})
export type InsurerEstimateLine = z.infer<typeof insurerEstimateLine>

/** One verdict as it arrives. `approvedHalalas` is required for `alternative`
 *  and `reduce`, ignored for `accept` (the line's own amount) and `reject` (0). */
export const insurerLineVerdictInput = z
  .object({
    lineId: ulid,
    verdict: insurerLineVerdict,
    approvedHalalas: halalas.optional(),
    reason: z.string().trim().max(300).optional(),
  })
  .strict()
export type InsurerLineVerdictInput = z.infer<typeof insurerLineVerdictInput>

/* ------------------------------------------------------------------- claims */

export const insurerClaimSummary = z.object({
  id: ulid,
  repairCaseId: ulid,
  caseNumber: z.string(),
  /** The insurer's own claim reference, as the workshop typed it. */
  claimRef: z.string(),
  workshopOrgId: ulid,
  workshopName: z.string(),
  vehicleLabel: z.string(),
  holderName: z.string(),
  status: insurerReviewStatus,
  phase: insurerClaimPhase,
  submittedAt: isoDateTime,
  /** `submittedAt` plus the insurer's own decision window; null once decided. */
  dueAt: isoDateTime.nullable(),
  estimateHalalas: halalas,
  approvedHalalas: halalas.nullable(),
  assignedToMemberId: ulid.nullable(),
  assignedToName: z.string().nullable(),
  /** Referred for investigation by a person. */
  flagged: z.boolean(),
  /** Another claim on the same chassis arrived within `INSURER_REPEAT_CLAIM_DAYS`. */
  repeatClaim: z.boolean(),
  /** The estimate is above the signed-in member's approval limit. */
  aboveMyLimit: z.boolean(),
})
export type InsurerClaimSummary = z.infer<typeof insurerClaimSummary>

export const insurerClaimCounts = z.object({
  open: z.number().int(),
  mine: z.number().int(),
  dueToday: z.number().int(),
  needsDecision: z.number().int(),
  newEstimates: z.number().int(),
  awaitingSurvey: z.number().int(),
  readyToPay: z.number().int(),
})
export type InsurerClaimCounts = z.infer<typeof insurerClaimCounts>

export const insurerClaimList = z.object({
  items: z.array(insurerClaimSummary),
  counts: insurerClaimCounts,
  /** The insurer's own windows, for the «المهل» panel. */
  deadlines: z.object({
    estimateDecisionHours: z.number().int(),
    surveyHours: z.number().int(),
    paymentTermsDays: z.number().int(),
  }),
})
export type InsurerClaimList = z.infer<typeof insurerClaimList>

export const insurerTimelineEntry = z.object({
  id: ulid,
  at: isoDateTime,
  type: z.enum([
    'submitted',
    'assigned',
    'info_requested',
    'survey_requested',
    'survey_scheduled',
    'survey_submitted',
    'approved',
    'rejected',
    'flagged',
    'payment_correction_requested',
    'batched',
    'paid',
  ]),
  actorName: z.string().nullable(),
  note: z.string().nullable(),
  amountHalalas: halalas.nullable(),
})
export type InsurerTimelineEntry = z.infer<typeof insurerTimelineEntry>

export const insurerSurveySummary = z.object({
  id: ulid,
  status: insurerSurveyStatus,
  surveyorMemberId: ulid.nullable(),
  surveyorName: z.string().nullable(),
  scheduledFor: isoDateTime.nullable(),
  submittedAt: isoDateTime.nullable(),
  note: z.string().nullable(),
  shots: z.array(z.object({ id: ulid, slot: insurerSurveySlot })),
})
export type InsurerSurveySummary = z.infer<typeof insurerSurveySummary>

/** The reference the workshop typed from the printed accident report. It is
 *  shown as exactly that. Nothing on this object came from Najm. */
export const insurerNajmReference = z.object({
  reference: z.string().nullable(),
  enteredBy: z.literal('workshop'),
  verified: z.literal(false),
})
export type InsurerNajmReference = z.infer<typeof insurerNajmReference>

export const insurerClaimDetail = z.object({
  summary: insurerClaimSummary,
  policyNo: z.string(),
  lossDate: z.string(),
  holderPhoneLast4: z.string().nullable(),
  najm: insurerNajmReference,
  deductibleHalalas: halalas,
  lines: z.array(insurerEstimateLine),
  photos: z.array(z.object({ id: ulid, phase: z.enum(['damage', 'after']), caption: z.string().nullable() })),
  /** Σ of the line amounts, ex-VAT. */
  subtotalHalalas: halalas,
  /** What the reviewer's verdicts add up to, ex-VAT; null before a decision. */
  approvedHalalas: halalas.nullable(),
  vatHalalas: halalas.nullable(),
  /** approved + VAT − deductible: what the insurer pays the workshop. */
  payableHalalas: z.number().int().nullable(),
  decisionNote: z.string().nullable(),
  decidedByName: z.string().nullable(),
  decidedAt: isoDateTime.nullable(),
  infoRequest: z.string().nullable(),
  flagNote: z.string().nullable(),
  survey: insurerSurveySummary.nullable(),
  timeline: z.array(insurerTimelineEntry),
})
export type InsurerClaimDetail = z.infer<typeof insurerClaimDetail>

/* --------------------------------------------------------------- decisions */

export const INSURER_DECISIONS = ['approve_adjusted', 'approve_full', 'reject'] as const
export const insurerDecisionKind = z.enum(INSURER_DECISIONS)
export type InsurerDecisionKind = z.infer<typeof insurerDecisionKind>

export const insurerDecisionBody = z
  .object({
    decision: insurerDecisionKind,
    /** One verdict per estimate line for `approve_adjusted`. */
    lines: z.array(insurerLineVerdictInput).max(200).optional(),
    note: z.string().trim().max(1000).optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.decision === 'approve_adjusted' && !(value.lines && value.lines.length)) {
      ctx.addIssue({ code: 'custom', path: ['lines'], message: 'Give a verdict for every estimate line.' })
    }
    if (value.decision === 'reject' && !value.note) {
      ctx.addIssue({ code: 'custom', path: ['note'], message: 'Say why the claim is rejected.' })
    }
  })
export type InsurerDecisionBody = z.infer<typeof insurerDecisionBody>

export const insurerDecisionResult = z.object({
  id: ulid,
  status: insurerReviewStatus,
  approvedHalalas: halalas.nullable(),
  payableHalalas: z.number().int().nullable(),
})
export type InsurerDecisionResult = z.infer<typeof insurerDecisionResult>

export const insurerInfoRequestBody = z.object({ note: z.string().trim().min(1, 'Say what is missing.').max(1000) }).strict()
export type InsurerInfoRequestBody = z.infer<typeof insurerInfoRequestBody>

export const insurerAssignBody = z.object({ memberId: ulid.nullable() }).strict()
export type InsurerAssignBody = z.infer<typeof insurerAssignBody>

export const insurerFlagBody = z.object({ note: z.string().trim().min(1, 'Say why.').max(1000) }).strict()
export type InsurerFlagBody = z.infer<typeof insurerFlagBody>

/* ----------------------------------------------------------------- surveys */

export const insurerSurveyRequestBody = z
  .object({
    surveyorMemberId: ulid.optional(),
    scheduledFor: isoDateTime.optional(),
    note: z.string().trim().max(1000).optional(),
  })
  .strict()
export type InsurerSurveyRequestBody = z.infer<typeof insurerSurveyRequestBody>

export const insurerSurveyScheduleBody = z
  .object({ surveyorMemberId: ulid.optional(), scheduledFor: isoDateTime })
  .strict()
export type InsurerSurveyScheduleBody = z.infer<typeof insurerSurveyScheduleBody>

export const insurerSurveySubmitBody = z
  .object({
    note: z.string().trim().max(1000).optional(),
    lines: z.array(insurerLineVerdictInput).min(1).max(200),
  })
  .strict()
export type InsurerSurveySubmitBody = z.infer<typeof insurerSurveySubmitBody>

export const insurerSurveyListItem = z.object({
  id: ulid,
  reviewId: ulid,
  claimRef: z.string(),
  caseNumber: z.string(),
  workshopName: z.string(),
  vehicleLabel: z.string(),
  status: insurerSurveyStatus,
  surveyorMemberId: ulid.nullable(),
  surveyorName: z.string().nullable(),
  scheduledFor: isoDateTime.nullable(),
  requestedAt: isoDateTime,
  shotsDone: z.number().int(),
  shotsRequired: z.number().int(),
})
export type InsurerSurveyListItem = z.infer<typeof insurerSurveyListItem>

export const insurerSurveyDetail = z.object({
  survey: insurerSurveySummary,
  reviewId: ulid,
  claimRef: z.string(),
  caseNumber: z.string(),
  workshopName: z.string(),
  vehicleLabel: z.string(),
  lines: z.array(insurerEstimateLine),
  missingSlots: z.array(insurerSurveySlot),
})
export type InsurerSurveyDetail = z.infer<typeof insurerSurveyDetail>

/* ------------------------------------------------------------- settlements */

export const insurerSettlementItem = z.object({
  reviewId: ulid,
  claimRef: z.string(),
  caseNumber: z.string(),
  workshopOrgId: ulid,
  workshopName: z.string(),
  /** approved + VAT − deductible. */
  payableHalalas: halalas,
  /** The total on the workshop's insurer invoice, when one is linked. */
  invoiceTotalHalalas: halalas.nullable(),
  /** invoice − payable; non-zero is a mismatch the workshop is asked to correct. */
  differenceHalalas: z.number().int().nullable(),
  state: insurerSettlementState,
  batchId: ulid.nullable(),
})
export type InsurerSettlementItem = z.infer<typeof insurerSettlementItem>

export const insurerWorkshopSettlement = z.object({
  workshopOrgId: ulid,
  workshopName: z.string(),
  items: z.array(insurerSettlementItem),
  readyHalalas: halalas,
})
export type InsurerWorkshopSettlement = z.infer<typeof insurerWorkshopSettlement>

export const insurerBatch = z.object({
  id: ulid,
  batchNumber: z.string(),
  status: insurerBatchStatus,
  totalHalalas: halalas,
  workshopCount: z.number().int(),
  itemCount: z.number().int(),
  createdByName: z.string().nullable(),
  approvedByName: z.string().nullable(),
  approvedAt: isoDateTime.nullable(),
  paidAt: isoDateTime.nullable(),
  /** The bank reference a person typed when they recorded the transfer. */
  paymentReference: z.string().nullable(),
  createdAt: isoDateTime,
})
export type InsurerBatch = z.infer<typeof insurerBatch>

export const insurerPayments = z.object({
  ready: z.array(insurerWorkshopSettlement),
  batches: z.array(insurerBatch),
  paymentTermsDays: z.number().int(),
})
export type InsurerPayments = z.infer<typeof insurerPayments>

export const insurerBatchCreateBody = z
  .object({ reviewIds: z.array(ulid).min(1, 'Choose at least one claim.').max(200) })
  .strict()
export type InsurerBatchCreateBody = z.infer<typeof insurerBatchCreateBody>

export const insurerBatchPaidBody = z
  .object({
    reference: z.string().trim().min(3, 'Enter the bank reference.').max(80),
    paidOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'expected YYYY-MM-DD'),
  })
  .strict()
export type InsurerBatchPaidBody = z.infer<typeof insurerBatchPaidBody>

export const insurerCorrectionBody = z.object({ note: z.string().trim().max(500).optional() }).strict()
export type InsurerCorrectionBody = z.infer<typeof insurerCorrectionBody>

/* ----------------------------------------------------------------- network */

export const insurerNetworkWorkshop = z.object({
  linkId: ulid,
  workshopOrgId: ulid,
  workshopName: z.string(),
  linkStatus: z.enum(['pending_partner', 'pending_workshop', 'active', 'declined', 'revoked']),
  /** Claims this insurer has received from the workshop. */
  claimCount: z.number().int(),
  /** Mean of the workshop's submitted estimates, in halalas; null with no claims. */
  averageEstimateHalalas: z.number().int().nullable(),
  /** Mean days from repair start to customer sign-off over finished repairs; null with none. */
  averageRepairDays: z.number().nullable(),
  watched: z.boolean(),
  watchNote: z.string().nullable(),
  reviewScheduledFor: isoDateTime.nullable(),
  since: isoDateTime,
})
export type InsurerNetworkWorkshop = z.infer<typeof insurerNetworkWorkshop>

export const insurerNetwork = z.object({
  workshops: z.array(insurerNetworkWorkshop),
  counts: z.object({ active: z.number().int(), invited: z.number().int(), watched: z.number().int() }),
})
export type InsurerNetwork = z.infer<typeof insurerNetwork>

export const insurerWatchBody = z
  .object({
    watched: z.boolean(),
    note: z.string().trim().max(500).optional(),
    reviewScheduledFor: isoDateTime.optional(),
  })
  .strict()
export type InsurerWatchBody = z.infer<typeof insurerWatchBody>

/* ---------------------------------------------------------------- settings */

export const insurerSettings = z.object({
  estimateDecisionHours: z.number().int().min(1).max(168),
  surveyHours: z.number().int().min(1).max(336),
  paymentTermsDays: z.number().int().min(0).max(90),
})
export type InsurerSettings = z.infer<typeof insurerSettings>

export const insurerSettingsUpdate = insurerSettings.partial().strict().refine((v) => Object.keys(v).length > 0, 'Nothing to change.')
export type InsurerSettingsUpdate = z.infer<typeof insurerSettingsUpdate>

/** One external dependency and whether this platform can reach it. Every
 *  entry is `available: false` today; the reason is the wording the port
 *  raised, in both languages. */
export const insurerIntegration = z.object({
  key: z.enum(['najm', 'insurer_licence', 'payout_rail']),
  available: z.boolean(),
  reason: z.object({ en: z.string(), ar: z.string() }).nullable(),
})
export type InsurerIntegration = z.infer<typeof insurerIntegration>

/* -------------------------------------------------------------------- home */

export const insurerHome = z.object({
  counts: insurerClaimCounts,
  /** The claims that need a person next, oldest deadline first (at most five). */
  attention: z.array(insurerClaimSummary),
  month: z.object({
    claims: z.number().int(),
    decided: z.number().int(),
    /** Mean hours from arrival to decision over this month's decided claims; null with none. */
    averageDecisionHours: z.number().nullable(),
    /** Mean approved amount (ex-VAT) over this month's approvals; null with none. */
    averageApprovedHalalas: z.number().int().nullable(),
    /** Σ (estimate − approved) over this month's approvals: what review saved. */
    savedHalalas: halalas,
  }),
  networkSize: z.number().int(),
})
export type InsurerHome = z.infer<typeof insurerHome>

/* --------------------------------------------------- workshop-side hand-over */

/** A workshop sends a repair case that has reached the insurer-review stage to
 *  a linked insurer partner. */
export const insurerSubmitBody = z.object({ insurerPartnerId: ulid }).strict()
export type InsurerSubmitBody = z.infer<typeof insurerSubmitBody>

/** What the workshop reads back about a case it sent: the insurer's status and
 *  decision, in the workshop's own tenant. */
export const insurerReviewForWorkshop = z.object({
  id: ulid,
  repairCaseId: ulid,
  insurerPartnerId: ulid,
  status: insurerReviewStatus,
  infoRequest: z.string().nullable(),
  approvedHalalas: halalas.nullable(),
  decisionNote: z.string().nullable(),
  decidedByName: z.string().nullable(),
  decidedAt: isoDateTime.nullable(),
  submittedAt: isoDateTime,
})
export type InsurerReviewForWorkshop = z.infer<typeof insurerReviewForWorkshop>

/* ------------------------------------------- workshop-side review reading */

/** One linked insurer a workshop may hand a case to. */
export const insurerHandoverOption = z.object({
  partnerOrgId: ulid,
  name: z.string(),
  nameAr: z.string().nullable(),
})
export type InsurerHandoverOption = z.infer<typeof insurerHandoverOption>

export const insurerHandoverOptions = z.object({ insurers: z.array(insurerHandoverOption) })
export type InsurerHandoverOptions = z.infer<typeof insurerHandoverOptions>

/** What the insurer decided on one estimate line, beside the line as the
 *  workshop priced it. `verdict` is null while the insurer has not ruled. */
export const insurerWorkshopLineVerdict = z.object({
  lineId: ulid,
  lineNo: z.number().int(),
  description: z.string(),
  kind: z.enum(['part', 'labour', 'paint']),
  amountHalalas: halalas,
  verdict: insurerLineVerdict.nullable(),
  approvedHalalas: halalas.nullable(),
  reason: z.string().nullable(),
  /** Whether the reviewer or the surveyor made this ruling. */
  source: z.enum(['review', 'survey']).nullable(),
})
export type InsurerWorkshopLineVerdict = z.infer<typeof insurerWorkshopLineVerdict>

/** The surveyor's visit, as the workshop needs to prepare for it. */
export const insurerWorkshopSurvey = z.object({
  status: insurerSurveyStatus,
  surveyorName: z.string().nullable(),
  scheduledFor: isoDateTime.nullable(),
  submittedAt: isoDateTime.nullable(),
  note: z.string().nullable(),
  shotsDone: z.number().int(),
  shotsRequired: z.number().int(),
})
export type InsurerWorkshopSurvey = z.infer<typeof insurerWorkshopSurvey>

/** Where the money for an approved claim stands, derived from the workshop's
 *  own insurer invoice and the insurer's batch; null until approved. */
export const insurerReviewSettlement = z.object({
  state: insurerSettlementState,
  payableHalalas: halalas,
  invoiceTotalHalalas: halalas.nullable(),
  /** invoice - payable; non-zero means the insurer will ask for a correction. */
  differenceHalalas: z.number().int().nullable(),
  paidAt: isoDateTime.nullable(),
})
export type InsurerReviewSettlement = z.infer<typeof insurerReviewSettlement>

/** The full picture of one review for the workshop that sent it. */
export const insurerReviewDetailForWorkshop = insurerReviewForWorkshop.extend({
  insurerName: z.string(),
  insurerNameAr: z.string().nullable(),
  estimateRev: z.number().int(),
  estimateHalalas: halalas,
  /** The policyholder's excess on this case, deducted from what the insurer pays. */
  deductibleHalalas: halalas,
  /** approved + VAT - deductible, frozen at the decision. */
  payableHalalas: z.number().int().nullable(),
  lines: z.array(insurerWorkshopLineVerdict),
  survey: insurerWorkshopSurvey.nullable(),
  settlement: insurerReviewSettlement.nullable(),
  timeline: z.array(insurerTimelineEntry),
})
export type InsurerReviewDetailForWorkshop = z.infer<typeof insurerReviewDetailForWorkshop>

export const insurerReviewsForCase = z.object({ reviews: z.array(insurerReviewDetailForWorkshop) })
export type InsurerReviewsForCase = z.infer<typeof insurerReviewsForCase>

/** One row of the workshop's insurer-decisions list. */
export const insurerReviewListItem = z.object({
  reviewId: ulid,
  repairCaseId: ulid,
  caseNumber: z.string(),
  claimRef: z.string(),
  vehicleLabel: z.string(),
  holderName: z.string(),
  insurerPartnerId: ulid,
  insurerName: z.string(),
  insurerNameAr: z.string().nullable(),
  status: insurerReviewStatus,
  estimateHalalas: halalas,
  approvedHalalas: halalas.nullable(),
  submittedAt: isoDateTime,
  decidedAt: isoDateTime.nullable(),
})
export type InsurerReviewListItem = z.infer<typeof insurerReviewListItem>

/** A case at the insurer-review stage that has not gone to any insurer yet. */
export const insurerUnsentCase = z.object({
  repairCaseId: ulid,
  caseNumber: z.string(),
  claimRef: z.string(),
  vehicleLabel: z.string(),
  holderName: z.string(),
  /** False while the policyholder's consent to share the file is missing. */
  consentRecorded: z.boolean(),
})
export type InsurerUnsentCase = z.infer<typeof insurerUnsentCase>

export const insurerReviewList = z.object({
  reviews: z.array(insurerReviewListItem),
  unsent: z.array(insurerUnsentCase),
})
export type InsurerReviewList = z.infer<typeof insurerReviewList>
