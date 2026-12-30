/** Insurance cases: the rules for incidents, parties, claim timelines,
 *  repair permits and supplements (NS7).
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them. Queries live in
 *  `insurance-incidents.repository.ts`. The route has already checked the
 *  `insurance` grant (`c`, `v` or `a`) before any of this runs; the one money
 *  check that depends on the amount — `requireApproval` on a repair permit —
 *  is made here, because only here is the figure known to be valid.
 *
 *  **Money is never client-summed.** An authorization carries its own
 *  `authorizedHalalas`, a supplement its own `amountHalalas`, and the ceiling
 *  check on authorize uses the authorization figure alone.
 *
 *  **The path is the authority.** A body that names a different incident or
 *  claim than the URL is a 400, never a silent fork.
 */
import { ulid } from 'ulid'
import type {
  InsuranceCaseEventCreate,
  InsuranceClaimCreate,
  InsuranceIncidentCreate,
  InsuranceIncidentPartyCreate,
  InsuranceRepairAuthorizationCreate,
  InsuranceSupplementCreate,
  InsuranceSupplementRespondBody,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import { nextDocumentCode } from '../../db/document-sequences'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest, conflict, notFound } from '../../http/errors'
import { requireApproval } from '../../security/permissions'
import { assertTransition } from '../../writers/writers'
import * as repo from './insurance-incidents.repository'
import type {
  CaseEventRecord,
  ClaimRecord,
  IncidentPartyRecord,
  IncidentRecord,
  RepairAuthorizationRecord,
  SupplementRecord,
} from './insurance-incidents.repository'

export type {
  CaseEventRecord,
  ClaimRecord,
  IncidentPartyRecord,
  IncidentRecord,
  RepairAuthorizationRecord,
  SupplementRecord,
} from './insurance-incidents.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** The approval ceiling a repair permit is checked against. */
const APPROVAL_MODULE = 'insurance'

const sar = (halalas: number): string => (halalas / 100).toFixed(2)

/* ─────────────────────────────────────────────────────────────── loaders */

async function loadIncident(tx: Tx, ref: string): Promise<IncidentRecord> {
  const row = await repo.findIncident(tx, ref)
  if (!row) throw notFound('Insurance incident')
  return row
}

async function loadClaim(
  tx: Tx,
  ref: string,
  options: { forUpdate?: boolean } = {},
): Promise<ClaimRecord> {
  const row = await repo.findClaim(tx, ref, options)
  if (!row) throw notFound('Insurance claim')
  return row
}

/* ─────────────────────────────────────────────────────────────── timeline */

interface CaseEventFields {
  claimId?: string | null
  incidentId?: string | null
  eventType: string
  summary: string
  source: string
  externalRef?: string | null
  data?: string | null
}

/** One timeline entry, attributed to the caller. */
async function appendEvent(
  tx: Tx,
  principal: Principal,
  fields: CaseEventFields,
): Promise<CaseEventRecord> {
  const row = await repo.insertCaseEvent(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: principal.branchId,
    claimId: fields.claimId ?? null,
    incidentId: fields.incidentId ?? null,
    eventType: fields.eventType,
    summary: fields.summary,
    actorRole: principal.role ?? null,
    actorLabel: principal.userId,
    source: fields.source,
    externalRef: fields.externalRef ?? null,
    data: fields.data ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Insurance case event')
  return row
}

/* ─────────────────────────────────────────────────────────────── incidents */

/** Records what happened; the incident opens its own timeline. */
export async function recordIncident(
  tx: Tx,
  principal: Principal,
  input: InsuranceIncidentCreate,
  meta: AuditMeta = {},
): Promise<IncidentRecord> {
  const id = ulid()
  const row = await repo.insertIncident(tx, {
    id,
    orgId: principal.orgId,
    branchId: principal.branchId,
    incidentNumber: await nextDocumentCode(tx, 'INS-INC', { yearly: false }),
    occurredAt: new Date(input.occurredAt),
    location: input.location ?? null,
    city: input.city ?? null,
    description: input.description,
    incidentType: input.incidentType,
    faultStatus: input.faultStatus,
    reportSource: input.reportSource,
    reportReference: input.reportReference ?? null,
    reportDate: input.reportDate ?? null,
    customerId: input.customerId ?? null,
    notes: input.notes ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Insurance incident')

  await appendEvent(tx, principal, {
    incidentId: id,
    eventType: 'incident_recorded',
    summary: `Incident ${row.incidentNumber} recorded (${row.incidentType}).`,
    source: 'staff',
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'insurance_incident',
    entityId: id,
    after: row,
    ...meta,
  })
  return row
}

/** Adds a vehicle or person to an incident. */
export async function addIncidentParty(
  tx: Tx,
  principal: Principal,
  incidentRef: string,
  input: InsuranceIncidentPartyCreate,
  meta: AuditMeta = {},
): Promise<IncidentPartyRecord> {
  const incident = await loadIncident(tx, incidentRef)
  if (input.incidentId && input.incidentId !== incident.id) {
    throw badRequest('The party must name the incident being edited.', 'incidentId')
  }
  const id = ulid()
  const row = await repo.insertIncidentParty(tx, {
    id,
    orgId: principal.orgId,
    branchId: principal.branchId,
    incidentId: incident.id,
    partyRole: input.partyRole,
    vehicleId: input.vehicleId ?? null,
    vehicleLabel: input.vehicleLabel ?? null,
    driverName: input.driverName ?? null,
    driverLicense: input.driverLicense ?? null,
    claimantName: input.claimantName ?? null,
    customerId: input.customerId ?? null,
    insurerName: input.insurerName ?? null,
    policyNumber: input.policyNumber ?? null,
    notes: input.notes ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Insurance incident party')

  await appendEvent(tx, principal, {
    incidentId: incident.id,
    eventType: 'party_added',
    summary: `Party ${row.partyRole} added to ${incident.incidentNumber}.`,
    source: 'staff',
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'insurance_incident_party',
    entityId: id,
    after: row,
    ...meta,
  })
  return row
}

/** Raises a claim on an incident. Facts the claim does not state are taken
 *  from the incident and the policy. */
export async function raiseClaim(
  tx: Tx,
  principal: Principal,
  incidentId: string,
  input: InsuranceClaimCreate,
  meta: AuditMeta = {},
): Promise<ClaimRecord> {
  if (input.incidentId && input.incidentId !== incidentId) {
    throw badRequest('The claim must join the incident on the path.', 'incidentId')
  }
  const incident = await loadIncident(tx, incidentId)
  const policy = await repo.findPolicy(tx, input.policyId)
  if (!policy) throw notFound('Insurance policy')

  const claimId = ulid()
  const row = await repo.insertClaim(tx, {
    id: claimId,
    orgId: principal.orgId,
    branchId: principal.branchId,
    claimNumber: await nextDocumentCode(tx, 'INS-CLM', { yearly: false }),
    policyId: policy.id,
    policyNumber: policy.policyNumber,
    vehicleId: input.vehicleId ?? policy.vehicleId ?? null,
    vehicleLabel: input.vehicleLabel ?? policy.vehicleLabel,
    jobCardId: input.jobCardId ?? null,
    amountClaimedHalalas: input.amountClaimedHalalas,
    amountApprovedHalalas: null,
    status: 'submitted',
    incidentDate: input.incidentDate,
    description: input.description,
    submittedBy: principal.userId,
    incidentId: incident.id,
    incidentType: input.incidentType ?? incident.incidentType,
    faultStatus: input.faultStatus ?? incident.faultStatus,
    claimantType: input.claimantType ?? 'policyholder',
    reportSource: input.reportSource ?? incident.reportSource,
    reportReference: input.reportReference ?? incident.reportReference,
    liabilityStatus: input.liabilityStatus ?? 'pending',
    coverageStatus: input.coverageStatus ?? 'pending',
    totalLossFlag: input.totalLossFlag ?? false,
    customerContributionHalalas: input.customerContributionHalalas ?? 0,
    nextAction: input.nextAction ?? 'Awaiting insurer coverage decision',
    closureNotes: input.closureNotes ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Insurance claim')

  await appendEvent(tx, principal, {
    claimId,
    incidentId: incident.id,
    eventType: 'claim_submitted',
    summary: `Claim ${row.claimNumber} submitted against ${policy.policyNumber}.`,
    source: 'staff',
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'insurance_claim',
    entityId: claimId,
    after: row,
    ...meta,
  })
  return row
}

/** A timeline entry on the incident itself (not on one of its claims). */
export async function addIncidentEvent(
  tx: Tx,
  principal: Principal,
  incidentRef: string,
  input: InsuranceCaseEventCreate,
): Promise<CaseEventRecord> {
  if (input.claimId) {
    throw badRequest('Use the claim timeline for claim-linked events.', 'claimId')
  }
  const incident = await loadIncident(tx, incidentRef)
  return appendEvent(tx, principal, {
    incidentId: incident.id,
    eventType: input.eventType,
    summary: input.summary,
    source: input.source,
    externalRef: input.externalRef ?? null,
    data: input.data ?? null,
  })
}

/** A timeline entry on a claim; it also carries the claim's incident. */
export async function addClaimEvent(
  tx: Tx,
  principal: Principal,
  claimRef: string,
  input: InsuranceCaseEventCreate,
): Promise<CaseEventRecord> {
  if (input.incidentId) {
    throw badRequest('Use the incident timeline for incident-linked events.', 'incidentId')
  }
  const claim = await loadClaim(tx, claimRef)
  return appendEvent(tx, principal, {
    claimId: claim.id,
    incidentId: claim.incidentId,
    eventType: input.eventType,
    summary: input.summary,
    source: input.source,
    externalRef: input.externalRef ?? null,
    data: input.data ?? null,
  })
}

/* ─────────────────────────────────────────────────────────── case summary */

/** Everything an insurer and a garage both read about one claim, plus the
 *  answers worked out from it: what happened, what is covered, who acts
 *  next, what is missing and what closes the case. */
export interface ClaimCase {
  claim: ClaimRecord
  incident: IncidentRecord | null
  parties: IncidentPartyRecord[]
  authorizations: RepairAuthorizationRecord[]
  supplements: SupplementRecord[]
  timeline: CaseEventRecord[]
  whatHappened: string
  coverageSummary: string
  whoActsNext: string
  missingItems: string[]
  nextUpdateDue: string | null
  verifiedContributionHalalas: number
  closureRequirements: string[]
}

function missingItemsOf(
  claim: ClaimRecord,
  incident: IncidentRecord | null,
  pendingSupplements: number,
  authorizations: number,
): string[] {
  const missing: string[] = []
  if (claim.liabilityStatus === 'pending' || claim.liabilityStatus === 'disputed') {
    missing.push('Liability determination from the insurer or Najm/Moroor report.')
  }
  if (claim.coverageStatus === 'pending' || claim.coverageStatus === 'review_required') {
    missing.push('Coverage decision on the claim.')
  }
  if (!incident && !claim.incidentDate) missing.push('Incident facts.')
  if (!incident?.reportReference && !claim.reportReference) {
    missing.push('Official report reference (Najm/Moroor/insurer).')
  }
  if (pendingSupplements > 0) {
    missing.push(`${pendingSupplements} supplement(s) awaiting an insurer response.`)
  }
  if (claim.status === 'approved' && authorizations === 0) {
    missing.push('Repair authorization before workshop work starts.')
  }
  return missing
}

function whoActsNextOf(claim: ClaimRecord, pendingSupplements: number): string {
  switch (claim.status) {
    case 'submitted':
      return 'Insurer — coverage and liability review.'
    case 'under_review':
      return 'Insurer — finish the review and decide coverage.'
    case 'approved':
      return pendingSupplements > 0
        ? 'Insurer — respond to the pending supplement(s).'
        : 'Workshop — obtain the repair authorization and proceed.'
    case 'rejected':
      return 'Customer or broker — appeal or close the case.'
    default:
      return 'Closed — settlement recorded.'
  }
}

function coverageSummaryOf(claim: ClaimRecord): string {
  return [
    `Claim status: ${claim.status}.`,
    `Coverage: ${claim.coverageStatus}.`,
    `Liability: ${claim.liabilityStatus}.`,
    `Fault: ${claim.faultStatus}.`,
    claim.totalLossFlag ? 'Flagged total loss.' : null,
    claim.amountApprovedHalalas != null
      ? `Approved ${sar(claim.amountApprovedHalalas)} SAR.`
      : 'No approved amount yet — estimate ≠ confirmed.',
  ]
    .filter(Boolean)
    .join(' ')
}

function closureRequirementsOf(claim: ClaimRecord): string[] {
  if (claim.status === 'paid') return ['Settlement recorded.']
  if (claim.status === 'rejected') return ['Reason recorded.']
  return [
    'Insurer coverage decision.',
    'Repair authorization and workshop completion.',
    'Settlement applied to the customer invoice.',
  ]
}

/** The case behind one claim. */
export async function claimCase(tx: Tx, claimRef: string): Promise<ClaimCase> {
  const claim = await loadClaim(tx, claimRef)
  const incident = claim.incidentId
    ? ((await repo.findIncidentById(tx, claim.incidentId)) ?? null)
    : null
  const parties = incident ? await repo.listIncidentParties(tx, incident.id) : []
  const authorizations = await repo.listClaimAuthorizations(tx, claim.id)
  const supplements = await repo.listClaimSupplements(tx, claim.id)
  const timeline = await repo.listClaimEvents(tx, claim.id)

  const pending = supplements.filter((s) => s.status === 'submitted').length
  return {
    claim,
    incident,
    parties,
    authorizations,
    supplements,
    timeline,
    whatHappened: incident
      ? `${incident.description} (${incident.incidentType}, ${incident.faultStatus} fault).`
      : claim.description,
    coverageSummary: coverageSummaryOf(claim),
    whoActsNext: whoActsNextOf(claim, pending),
    missingItems: missingItemsOf(claim, incident, pending, authorizations.length),
    nextUpdateDue: claim.nextUpdateDue ? new Date(claim.nextUpdateDue).toISOString() : null,
    verifiedContributionHalalas: claim.customerContributionHalalas,
    closureRequirements: closureRequirementsOf(claim),
  }
}

/* ────────────────────────────────────────────────────────── repair permit */

/** Issues a repair permit on an approved claim, up to the caller's approval
 *  ceiling. A new permit supersedes the live one instead of stacking. */
export async function authorizeRepair(
  tx: Tx,
  principal: Principal,
  claimRef: string,
  input: InsuranceRepairAuthorizationCreate,
  meta: AuditMeta = {},
): Promise<RepairAuthorizationRecord> {
  const claim = await loadClaim(tx, claimRef, { forUpdate: true })
  if (input.claimId !== claim.id) {
    throw badRequest('The authorization must name the claim on the path.', 'claimId')
  }
  /* Only an approved claim can carry a permit: nothing has been decided
   * to spend against while the claim is still submitted or under review. */
  if (claim.status !== 'approved') {
    throw conflict('A repair authorization needs an approved claim first.')
  }
  if (input.jobCardId && claim.jobCardId && input.jobCardId !== claim.jobCardId) {
    throw badRequest('This claim is already linked to a different job card.', 'jobCardId')
  }

  requireApproval(principal, input.authorizedHalalas, APPROVAL_MODULE)

  await repo.supersedeLiveAuthorizations(tx, claim.id, principal.userId)

  const id = ulid()
  const row = await repo.insertAuthorization(tx, {
    id,
    orgId: principal.orgId,
    branchId: principal.branchId,
    authorizationNumber: await nextDocumentCode(tx, 'INS-RAA', { yearly: false }),
    claimId: claim.id,
    jobCardId: input.jobCardId ?? claim.jobCardId,
    authorizedRepairer: input.authorizedRepairer ?? null,
    scopeSummary: input.scopeSummary,
    authorizedHalalas: input.authorizedHalalas,
    customerContributionHalalas: input.customerContributionHalalas,
    status: 'authorized',
    expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
    source: 'insurer',
    externalRef: input.externalRef ?? null,
    notes: input.notes ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Insurance repair authorization')

  await repo.setClaimNextAction(
    tx,
    claim.id,
    'Workshop — proceed under the repair authorization.',
    principal.userId,
  )
  await appendEvent(tx, principal, {
    claimId: claim.id,
    incidentId: claim.incidentId,
    eventType: 'repair_authorized',
    summary: `Repair authorized to ${sar(input.authorizedHalalas)} SAR.`,
    source: 'insurer',
    externalRef: input.externalRef ?? null,
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'insurance_repair_authorization',
    entityId: id,
    after: row,
    ...meta,
  })
  return row
}

/* ──────────────────────────────────────────────────────────── supplements */

/** Asks the insurer for more cover on an open claim. */
export async function submitSupplement(
  tx: Tx,
  principal: Principal,
  claimRef: string,
  input: InsuranceSupplementCreate,
  meta: AuditMeta = {},
): Promise<SupplementRecord> {
  const claim = await loadClaim(tx, claimRef, { forUpdate: true })
  if (input.claimId !== claim.id) {
    throw badRequest('The supplement must name the claim on the path.', 'claimId')
  }
  if (claim.status === 'rejected' || claim.status === 'paid') {
    throw conflict(`A ${claim.status} claim cannot take supplements.`)
  }
  if (
    input.authorizationId &&
    !(await repo.authorizationBelongsToClaim(tx, input.authorizationId, claim.id))
  ) {
    throw notFound('Insurance repair authorization')
  }

  const id = ulid()
  const row = await repo.insertSupplement(tx, {
    id,
    orgId: principal.orgId,
    branchId: principal.branchId,
    supplementNumber: await nextDocumentCode(tx, 'INS-SUP', { yearly: false }),
    claimId: claim.id,
    authorizationId: input.authorizationId ?? null,
    description: input.description,
    amountHalalas: input.amountHalalas,
    status: 'submitted',
    insurerResponse: null,
    respondedAt: null,
    respondedBy: null,
    responseNotes: null,
    evidenceRefs: input.evidenceRefs ? JSON.stringify(input.evidenceRefs) : null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Insurance claim supplement')

  await repo.setClaimNextAction(
    tx,
    claim.id,
    'Insurer — respond to the supplement.',
    principal.userId,
  )
  await appendEvent(tx, principal, {
    claimId: claim.id,
    incidentId: claim.incidentId,
    eventType: 'supplement_submitted',
    summary: `Supplement ${row.supplementNumber} submitted for ${sar(input.amountHalalas)} SAR.`,
    source: 'staff',
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'insurance_claim_supplement',
    entityId: id,
    after: row,
    ...meta,
  })
  return row
}

/** Records the insurer's answer to a supplement. A partial answer approves a
 *  reduced figure, never more than was asked. An approved supplement is not a
 *  ledger posting by itself — the settlement path owns money movement — but
 *  it does move the claim's "next action". */
export async function respondToSupplement(
  tx: Tx,
  principal: Principal,
  supplementId: string,
  input: InsuranceSupplementRespondBody,
  meta: AuditMeta = {},
): Promise<SupplementRecord> {
  if (input.insurerResponse === 'partial' && input.approvedAmountHalalas == null) {
    throw badRequest('A partial response needs an approved amount.', 'approvedAmountHalalas')
  }
  const before = await repo.findSupplement(tx, supplementId)
  if (!before) throw notFound('Insurance claim supplement')
  if (before.status !== 'submitted') {
    throw conflict('This supplement has already been responded to.')
  }

  const claim = await loadClaim(tx, before.claimId, { forUpdate: true })
  const partial = input.insurerResponse === 'partial'
  if (partial && input.approvedAmountHalalas! > before.amountHalalas) {
    throw badRequest(
      'The approved amount cannot exceed the supplement amount.',
      'approvedAmountHalalas',
    )
  }

  /* partial approves a reduced figure — still approved */
  const status = input.insurerResponse === 'rejected' ? 'rejected' : 'approved'
  assertTransition('insuranceSupplement', before.status, status)

  const after = await repo.recordSupplementResponse(tx, before.id, before.version, {
    status,
    insurerResponse: input.insurerResponse,
    respondedBy: principal.userId,
    responseNotes: input.responseNotes ?? null,
    amountHalalas: partial
      ? (input.approvedAmountHalalas ?? before.amountHalalas)
      : before.amountHalalas,
  })
  if (!after) throw conflict('This supplement changed since you loaded it.')

  const stillPending = await repo.hasPendingSupplement(tx, claim.id)
  await repo.setClaimNextAction(
    tx,
    claim.id,
    stillPending
      ? 'Insurer — respond to the remaining supplement(s).'
      : status === 'approved'
        ? 'Workshop — proceed; supplement approved.'
        : 'Workshop or customer — review the rejected supplement.',
    principal.userId,
  )
  await appendEvent(tx, principal, {
    claimId: claim.id,
    incidentId: claim.incidentId,
    eventType: 'supplement_responded',
    summary: `Supplement ${after.supplementNumber} ${status} (${input.insurerResponse}).`,
    source: 'insurer',
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'insurance_claim_supplement',
    entityId: after.id,
    before: { status: before.status },
    after: { status: after.status, insurerResponse: after.insurerResponse },
    reason: input.responseNotes ?? null,
    ...meta,
  })
  return after
}
