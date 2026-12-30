/** Insurance policies, claims and the NS7 case layer (incidents, timeline,
 *  repair authorisations, supplements, provider register).
 *
 *  A policy is the cover a customer holds on a vehicle; a claim is a request
 *  against a policy, which may relate to a workshop repair. Both are read-only
 *  across the generic router — a claim moves through its lifecycle by named
 *  actions (submit, approve, reject, pay), modelled on the estimate approval so
 *  the ceiling and segregation-of-duties controls are the same ones. Money is
 *  an integer count of halalas; no total is ever computed on the client.
 *
 *  NS7 adds the connected-case layer without forking a parallel insurance
 *  application: one incident may involve multiple vehicles, claimants, insurers
 *  and claims; facts/liability, damage, coverage, repair permit, work, parts
 *  and money stay separate decision surfaces.
 */
import { z } from 'zod'
import { halalas, isoDate, nonEmpty, ulid } from '../primitives'
import { appRow } from './common'

export const insurancePolicyType = z.enum(['comprehensive', 'third_party', 'own_damage'])
export type InsurancePolicyType = z.infer<typeof insurancePolicyType>

export const insurancePolicyStatus = z.enum(['active', 'expired', 'cancelled'])
export type InsurancePolicyStatus = z.infer<typeof insurancePolicyStatus>

/** The insurance-policy lifecycle (enforced by
 *  `checkTransition('insurancePolicy', …)` in `rules/transitions.ts`). No write
 *  route exists yet; any future one must call `assertTransition`. A lapsed or
 *  cancelled policy is final, and a renewal is a new policy. */
export const INSURANCE_POLICY_STATUS_TRANSITIONS: Readonly<Record<InsurancePolicyStatus, readonly InsurancePolicyStatus[]>> = {
  active: ['expired', 'cancelled'],
  expired: [],
  cancelled: [],
}

export const insuranceClaimStatus = z.enum([
  'submitted',
  'under_review',
  'approved',
  'rejected',
  'paid',
])
export type InsuranceClaimStatus = z.infer<typeof insuranceClaimStatus>

/** The insurance-claim lifecycle (enforced by
 *  `checkTransition('insuranceClaim', …)` in `rules/transitions.ts`), matching
 *  `routes/insurance-claims.ts`: approve and reject act on a submitted claim or
 *  one under review; pay settles an approved claim. Nothing writes
 *  under_review yet (seed rows only). Rejected and paid are final. */
export const INSURANCE_CLAIM_STATUS_TRANSITIONS: Readonly<Record<InsuranceClaimStatus, readonly InsuranceClaimStatus[]>> = {
  submitted: ['under_review', 'approved', 'rejected'],
  under_review: ['approved', 'rejected'],
  approved: ['paid'],
  rejected: [],
  paid: [],
}

/* ── NS7 case enums ── */

export const insuranceIncidentType = z.enum([
  'collision',
  'theft',
  'vandalism',
  'fire',
  'flood',
  'glass',
  'animal',
  'debris',
  'breakdown',
  'property_damage',
  'other',
])
export type InsuranceIncidentType = z.infer<typeof insuranceIncidentType>

export const insuranceFaultStatus = z.enum(['own_fault', 'no_fault', 'shared', 'disputed', 'unknown'])
export type InsuranceFaultStatus = z.infer<typeof insuranceFaultStatus>

export const insuranceReportSource = z.enum(['manual', 'najm', 'moroor', 'insurer', 'garage'])
export type InsuranceReportSource = z.infer<typeof insuranceReportSource>

export const insuranceLiabilityStatus = z.enum(['confirmed', 'pending', 'disputed', 'not_applicable'])
export type InsuranceLiabilityStatus = z.infer<typeof insuranceLiabilityStatus>

export const insuranceCoverageStatus = z.enum(['pending', 'covered', 'partial', 'denied', 'review_required'])
export type InsuranceCoverageStatus = z.infer<typeof insuranceCoverageStatus>

export const insuranceClaimantType = z.enum(['policyholder', 'third_party', 'representative', 'beneficiary'])
export type InsuranceClaimantType = z.infer<typeof insuranceClaimantType>

export const insuranceIncidentPartyRole = z.enum([
  'insured_vehicle',
  'other_vehicle',
  'claimant',
  'driver',
  'witness',
  'beneficiary',
])
export type InsuranceIncidentPartyRole = z.infer<typeof insuranceIncidentPartyRole>

export const insuranceRepairAuthStatus = z.enum(['authorized', 'revoked', 'exhausted', 'expired', 'superseded'])
export type InsuranceRepairAuthStatus = z.infer<typeof insuranceRepairAuthStatus>

/** A new authorization on the same claim supersedes the live one. The enum also
 *  names `revoked`, `exhausted` and `expired`; nothing writes them, so no move
 *  leads there. */
export const INSURANCE_REPAIR_AUTH_STATUS_TRANSITIONS: Readonly<Record<InsuranceRepairAuthStatus, readonly InsuranceRepairAuthStatus[]>> = {
  authorized: ['superseded'],
  revoked: [],
  exhausted: [],
  expired: [],
  superseded: [],
}

export const insuranceSupplementStatus = z.enum(['submitted', 'approved', 'rejected', 'withdrawn'])
export type InsuranceSupplementStatus = z.infer<typeof insuranceSupplementStatus>

/** The insurer answers a supplement once; a partial answer approves the reduced
 *  amount. `withdrawn` is in the enum but nothing writes it. */
export const INSURANCE_SUPPLEMENT_STATUS_TRANSITIONS: Readonly<Record<InsuranceSupplementStatus, readonly InsuranceSupplementStatus[]>> = {
  submitted: ['approved', 'rejected'],
  approved: [],
  rejected: [],
  withdrawn: [],
}

export const insuranceProviderCategory = z.enum([
  'insurer',
  'broker',
  'najm',
  'taqdeer',
  'moroor',
  'elm_ertah',
  'mojaz',
  'payment',
  'parts',
  'towing',
  'rental',
  'financier',
  'dispute_committee',
  'other',
])
export type InsuranceProviderCategory = z.infer<typeof insuranceProviderCategory>

export const insuranceProviderDeliveryMode = z.enum(['MANUAL', 'HANDOFF', 'API'])
export type InsuranceProviderDeliveryMode = z.infer<typeof insuranceProviderDeliveryMode>

export const insuranceProviderReadiness = z.enum(['UNVERIFIED', 'BLOCKED', 'SANDBOX', 'LIVE'])
export type InsuranceProviderReadiness = z.infer<typeof insuranceProviderReadiness>

/* ── NS7 create / action bodies ── */

export const insuranceIncidentCreate = z.object({
  occurredAt: z.string().datetime({ offset: true }),
  location: z.string().max(300).optional(),
  city: z.string().max(120).optional(),
  description: nonEmpty.max(2000),
  incidentType: insuranceIncidentType.default('collision'),
  faultStatus: insuranceFaultStatus.default('unknown'),
  reportSource: insuranceReportSource.default('manual'),
  reportReference: z.string().max(80).optional(),
  reportDate: z.string().max(40).optional(),
  customerId: ulid.optional(),
  notes: z.string().max(2000).optional(),
})
export type InsuranceIncidentCreate = z.infer<typeof insuranceIncidentCreate>

export const insuranceIncidentPartyCreate = z.object({
  incidentId: ulid,
  partyRole: insuranceIncidentPartyRole,
  vehicleId: ulid.optional(),
  vehicleLabel: z.string().max(160).optional(),
  driverName: z.string().max(200).optional(),
  driverLicense: z.string().max(40).optional(),
  claimantName: z.string().max(200).optional(),
  customerId: ulid.optional(),
  insurerName: z.string().max(160).optional(),
  policyNumber: z.string().max(40).optional(),
  notes: z.string().max(2000).optional(),
})
export type InsuranceIncidentPartyCreate = z.infer<typeof insuranceIncidentPartyCreate>

/** Submitting a claim. The claimed amount is what the customer asks for; the
 *  approved amount is decided later, by the adjuster, at approval. No total is
 *  accepted beyond the single claimed figure. NS7 adds optional case fields;
 *  they never override the server-derived claim number or status. */
export const insuranceClaimCreate = z.object({
  policyId: ulid,
  vehicleId: ulid.optional(),
  vehicleLabel: z.string().max(160).optional(),
  /** A claim may relate to a repair, or to none. */
  jobCardId: ulid.optional(),
  amountClaimedHalalas: halalas,
  incidentDate: isoDate,
  description: nonEmpty.max(2000),
  /* ── NS7 case fields ── */
  incidentId: ulid.optional(),
  incidentType: insuranceIncidentType.optional(),
  faultStatus: insuranceFaultStatus.optional(),
  claimantType: insuranceClaimantType.optional(),
  reportSource: insuranceReportSource.optional(),
  reportReference: z.string().max(80).optional(),
  liabilityStatus: insuranceLiabilityStatus.optional(),
  coverageStatus: insuranceCoverageStatus.optional(),
  totalLossFlag: z.boolean().optional(),
  customerContributionHalalas: halalas.optional(),
  nextAction: z.string().max(240).optional(),
  closureNotes: z.string().max(2000).optional(),
})
export type InsuranceClaimCreate = z.infer<typeof insuranceClaimCreate>

/** Approving a claim. The adjuster may approve less than was claimed; omitting
 *  the figure approves the claimed amount in full. The approved amount is what
 *  the ceiling is checked against. NS7: an optional coverage decision. */
export const insuranceClaimApproveBody = z.object({
  approvedAmountHalalas: halalas.optional(),
  reason: z.string().max(500).optional(),
  coverageStatus: insuranceCoverageStatus.optional(),
  nextAction: z.string().max(240).optional(),
})
export type InsuranceClaimApproveBody = z.infer<typeof insuranceClaimApproveBody>

export const insuranceRepairAuthorizationCreate = z.object({
  claimId: ulid,
  jobCardId: ulid.optional(),
  authorizedRepairer: z.string().max(200).optional(),
  scopeSummary: nonEmpty.max(2000),
  authorizedHalalas: halalas,
  customerContributionHalalas: halalas.default(0),
  expiresAt: z.string().datetime({ offset: true }).optional(),
  externalRef: z.string().max(120).optional(),
  notes: z.string().max(2000).optional(),
})
export type InsuranceRepairAuthorizationCreate = z.infer<typeof insuranceRepairAuthorizationCreate>

export const insuranceSupplementCreate = z.object({
  claimId: ulid,
  authorizationId: ulid.optional(),
  description: nonEmpty.max(2000),
  amountHalalas: halalas,
  evidenceRefs: z.array(z.string().max(200)).max(50).optional(),
})
export type InsuranceSupplementCreate = z.infer<typeof insuranceSupplementCreate>

export const insuranceSupplementRespondBody = z.object({
  insurerResponse: z.enum(['approved', 'rejected', 'partial']),
  responseNotes: z.string().max(2000).optional(),
  /** Required when `partial`: the amount the insurer accepts. */
  approvedAmountHalalas: halalas.optional(),
})
export type InsuranceSupplementRespondBody = z.infer<typeof insuranceSupplementRespondBody>

export const insuranceCaseEventCreate = z.object({
  claimId: ulid.optional(),
  incidentId: ulid.optional(),
  eventType: nonEmpty.max(40),
  summary: nonEmpty.max(2000),
  source: z.enum(['system', 'staff', 'customer', 'insurer', 'external']).default('system'),
  externalRef: z.string().max(120).optional(),
  data: z.string().max(8000).optional(),
})
export type InsuranceCaseEventCreate = z.infer<typeof insuranceCaseEventCreate>

export const insuranceProviderCreate = z.object({
  code: nonEmpty.max(60),
  name: nonEmpty.max(200),
  category: insuranceProviderCategory,
  deliveryMode: insuranceProviderDeliveryMode.default('MANUAL'),
  readiness: insuranceProviderReadiness.default('UNVERIFIED'),
  capabilities: z.array(z.string().max(200)).min(1).max(50),
  officialUrl: z.string().max(400).optional(),
  evidenceDate: z.string().max(40).optional(),
  eligibility: z.string().max(2000).optional(),
  documentation: z.string().max(2000).optional(),
  fees: z.string().max(2000).optional(),
  dataPermissions: z.string().max(2000).optional(),
  sandbox: z.string().max(2000).optional(),
  owner: z.string().max(120).optional(),
  activationBlocker: z.string().max(2000).optional(),
  notes: z.string().max(2000).optional(),
})
export type InsuranceProviderCreate = z.infer<typeof insuranceProviderCreate>

export const insuranceProviderUpdate = z
  .object({
    name: z.string().max(200).optional(),
    category: insuranceProviderCategory.optional(),
    deliveryMode: insuranceProviderDeliveryMode.optional(),
    readiness: insuranceProviderReadiness.optional(),
    capabilities: z.array(z.string().max(200)).min(1).max(50).optional(),
    officialUrl: z.string().max(400).optional(),
    evidenceDate: z.string().max(40).optional(),
    eligibility: z.string().max(2000).optional(),
    documentation: z.string().max(2000).optional(),
    fees: z.string().max(2000).optional(),
    dataPermissions: z.string().max(2000).optional(),
    sandbox: z.string().max(2000).optional(),
    owner: z.string().max(120).optional(),
    activationBlocker: z.string().max(2000).optional(),
    notes: z.string().max(2000).optional(),
  })
  .strict()
export type InsuranceProviderUpdate = z.infer<typeof insuranceProviderUpdate>

/* ── NS7 row schemas ── */

export const insuranceIncidentRow = appRow({
  incidentNumber: z.string(),
  occurredAt: z.string(),
  location: z.string().nullable(),
  city: z.string().nullable(),
  description: z.string(),
  incidentType: insuranceIncidentType,
  faultStatus: insuranceFaultStatus,
  reportSource: insuranceReportSource,
  reportReference: z.string().nullable(),
  reportDate: z.string().nullable(),
  customerId: ulid.nullable(),
})
export type InsuranceIncidentRow = z.infer<typeof insuranceIncidentRow>

export const insuranceCaseEventRow = appRow({
  claimId: ulid.nullable(),
  incidentId: ulid.nullable(),
  eventType: z.string(),
  summary: z.string(),
  actorRole: z.string().nullable(),
  actorLabel: z.string().nullable(),
  source: z.enum(['system', 'staff', 'customer', 'insurer', 'external']),
  externalRef: z.string().nullable(),
})
export type InsuranceCaseEventRow = z.infer<typeof insuranceCaseEventRow>

export const insuranceRepairAuthorizationRow = appRow({
  authorizationNumber: z.string(),
  claimId: ulid,
  jobCardId: ulid.nullable(),
  authorizedRepairer: z.string().nullable(),
  scopeSummary: z.string(),
  authorized: z.string(),
  authorizedHalalas: z.number().int().min(0),
  customerContribution: z.string(),
  customerContributionHalalas: z.number().int().min(0),
  status: insuranceRepairAuthStatus,
  authorizedAt: z.string(),
  expiresAt: z.string().nullable(),
  source: z.string(),
  externalRef: z.string().nullable(),
})
export type InsuranceRepairAuthorizationRow = z.infer<typeof insuranceRepairAuthorizationRow>

export const insuranceSupplementRow = appRow({
  supplementNumber: z.string(),
  claimId: ulid,
  authorizationId: ulid.nullable(),
  description: z.string(),
  amount: z.string(),
  amountHalalas: z.number().int().min(0),
  status: insuranceSupplementStatus,
  insurerResponse: z.enum(['approved', 'rejected', 'partial']).nullable(),
  respondedAt: z.string().nullable(),
})
export type InsuranceSupplementRow = z.infer<typeof insuranceSupplementRow>

export const insuranceProviderRow = appRow({
  code: z.string(),
  name: z.string(),
  category: insuranceProviderCategory,
  deliveryMode: insuranceProviderDeliveryMode,
  readiness: insuranceProviderReadiness,
  capabilities: z.array(z.string()),
  officialUrl: z.string().nullable(),
  evidenceDate: z.string().nullable(),
  activationBlocker: z.string().nullable(),
})
export type InsuranceProviderRow = z.infer<typeof insuranceProviderRow>

export const insurancePolicyRow = appRow({
  /** `INS-POL-0001` — the human policy number the design shows. */
  policyNumber: z.string(),
  insurer: z.string(),
  type: insurancePolicyType,
  holder: z.string(),
  customerId: ulid.nullable(),
  vehicleId: ulid.nullable(),
  vehicleLabel: z.string(),
  /** `"1,200 SAR"` — formatted from `premiumHalalas` at the boundary. */
  premium: z.string(),
  premiumHalalas: z.number().int().min(0),
  coverage: z.string(),
  coverageHalalas: z.number().int().min(0),
  start: z.string(),
  end: z.string(),
  status: insurancePolicyStatus,
})
export type InsurancePolicyRow = z.infer<typeof insurancePolicyRow>

export const insuranceClaimRow = appRow({
  /** `INS-CLM-0001` — the human claim number. */
  claimNumber: z.string(),
  policyId: ulid.nullable(),
  policyNumber: z.string(),
  vehicleId: ulid.nullable(),
  vehicleLabel: z.string(),
  jobCardId: ulid.nullable(),
  amountClaimed: z.string(),
  amountClaimedHalalas: z.number().int().min(0),
  /** Null until the claim is approved. */
  amountApproved: z.string().nullable(),
  amountApprovedHalalas: z.number().int().min(0).nullable(),
  status: insuranceClaimStatus,
  incidentDate: z.string(),
  description: z.string(),
  /** Who raised the claim, and who approved it once one has — the segregation
   *  of duties pair, as on the estimate. */
  submittedBy: ulid.nullable(),
  approvedBy: ulid.nullable(),
  /* ── NS7 case fields ── */
  incidentId: ulid.nullable(),
  incidentType: insuranceIncidentType,
  faultStatus: insuranceFaultStatus,
  claimantType: insuranceClaimantType,
  reportSource: insuranceReportSource,
  reportReference: z.string().nullable(),
  liabilityStatus: insuranceLiabilityStatus,
  coverageStatus: insuranceCoverageStatus,
  totalLossFlag: z.boolean(),
  customerContribution: z.string(),
  customerContributionHalalas: z.number().int().min(0),
  nextAction: z.string().nullable(),
  nextUpdateDue: z.string().nullable(),
})
export type InsuranceClaimRow = z.infer<typeof insuranceClaimRow>

/** The case summary a customer and a garage both need: what happened, what is
 *  covered, who acts next, what is missing, expected next update, verified
 *  amount, closure requirements. Estimate ≠ confirmed amount; target ≠
 *  guaranteed date. */
export const insuranceCaseSummary = z.object({
  claim: insuranceClaimRow,
  incident: insuranceIncidentRow.nullable(),
  parties: z.array(
    appRow({
      partyRole: z.string(),
      vehicleLabel: z.string().nullable(),
      claimantName: z.string().nullable(),
      insurerName: z.string().nullable(),
    }),
  ),
  repairAuthorizations: z.array(insuranceRepairAuthorizationRow),
  supplements: z.array(insuranceSupplementRow),
  timeline: z.array(insuranceCaseEventRow),
  /** The seven case answers, server-computed. */
  whatHappened: z.string(),
  coverageSummary: z.string(),
  whoActsNext: z.string(),
  missingItems: z.array(z.string()),
  nextUpdateDue: z.string().nullable(),
  verifiedContributionHalalas: z.number().int().min(0),
  closureRequirements: z.array(z.string()),
})
export type InsuranceCaseSummary = z.infer<typeof insuranceCaseSummary>
