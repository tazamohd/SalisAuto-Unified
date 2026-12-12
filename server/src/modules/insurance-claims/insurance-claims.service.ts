/** Insurance claims: the four lifecycle actions (submit, approve, reject, pay)
 *  and the ledger postings two of them make.
 *
 *  The grants (`insurance:c`, `:a`, `:e`) are checked by the route; the
 *  approval ceiling and segregation of duties are checked here, under the
 *  claim's row lock. Queries live in `insurance-claims.repository.ts`. See the
 *  route's header for why approval credits 2150 and not revenue or 1100.
 */
import { ulid } from 'ulid'
import type { InsuranceClaimApproveBody, InsuranceClaimCreate } from '@salis/contract'
import { postOnce } from '../../accounting/posting'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest, conflict, notFound } from '../../http/errors'
import { requireApproval, requireDifferentApprover } from '../../security/permissions'
import { assertTransition } from '../../writers/writers'
import * as repo from './insurance-claims.repository'
import type { ClaimRow, PolicyRow } from './insurance-claims.repository'

export type { ClaimRow } from './insurance-claims.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** The approval ceiling is read against this module's limits. */
const CLAIM_MODULE = 'insurance'

/* ─────────────────────────────────────────────────────────────── lookups */

async function loadClaim(tx: Tx, ref: string, options: { forUpdate?: boolean } = {}): Promise<ClaimRow> {
  const row = await repo.findClaim(tx, ref, options)
  if (!row) throw notFound('Insurance claim')
  return row
}

async function loadPolicy(tx: Tx, ref: string): Promise<PolicyRow> {
  const row = await repo.findPolicy(tx, ref)
  if (!row) throw notFound('Insurance policy')
  return row
}

/* ──────────────────────────────────────────────────────────────── submit */

export async function submitClaim(
  tx: Tx,
  principal: Principal,
  input: InsuranceClaimCreate,
  meta: AuditMeta = {},
): Promise<ClaimRow> {
  /* The policy must exist in the caller's tenant — RLS makes a cross-tenant
   * policy invisible, so this is a 404 rather than a leak. The claim copies
   * the policy's number and, absent an explicit vehicle, its vehicle. */
  const policy = await loadPolicy(tx, input.policyId)

  const id = ulid()
  const row = await repo.insertClaim(tx, {
    id,
    orgId: principal.orgId,
    branchId: principal.branchId,
    claimNumber: await repo.nextClaimNumber(tx),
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
    /* ── NS7 case fields ── */
    incidentId: input.incidentId ?? null,
    incidentType: input.incidentType ?? 'collision',
    faultStatus: input.faultStatus ?? 'unknown',
    claimantType: input.claimantType ?? 'policyholder',
    reportSource: input.reportSource ?? 'manual',
    reportReference: input.reportReference ?? null,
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

  /* NS7: a claim raised with an incident id records one timeline entry
   * linking the two. A claim without an incident stands alone. */
  if (input.incidentId) {
    const incident = await repo.findIncident(tx, input.incidentId)
    if (!incident) throw notFound('Insurance incident')
    await repo.insertCaseEvent(tx, {
      id: ulid(),
      orgId: principal.orgId,
      branchId: principal.branchId,
      claimId: id,
      incidentId: input.incidentId,
      eventType: 'claim_linked',
      summary: `Claim ${row.claimNumber} linked to incident.`,
      actorRole: principal.role,
      actorLabel: principal.userId,
      source: 'system',
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
  }

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'insurance_claim',
    entityId: id,
    after: row,
    ...meta,
  })
  return row
}

/* ─────────────────────────────────────────────────────────────── approve */

export async function approveClaim(
  tx: Tx,
  principal: Principal,
  id: string,
  body: InsuranceClaimApproveBody,
  meta: AuditMeta = {},
): Promise<ClaimRow> {
  const before = await loadClaim(tx, id, { forUpdate: true })
  /* Approving twice is a 409 (it already happened; reload). Paid and
   * rejected cannot reach approved and are a 422 from the lifecycle table
   * (`INSURANCE_CLAIM_STATUS_TRANSITIONS`). */
  if (before.status === 'approved') throw conflict('This claim is already approved.')
  assertTransition('insuranceClaim', before.status, 'approved', { allowSame: false })

  /* The adjuster may approve less than was claimed; omitting the figure
   * approves the claimed amount in full. Never more than was claimed. */
  const approved = body.approvedAmountHalalas ?? before.amountClaimedHalalas
  if (approved > before.amountClaimedHalalas) {
    throw badRequest('The approved amount cannot exceed the amount claimed.', 'approvedAmountHalalas')
  }

  /* Ceiling first (against the approved amount), then segregation of duties —
   * the same order as the estimate approval. */
  requireApproval(principal, approved, CLAIM_MODULE)
  requireDifferentApprover(principal, before.submittedBy)

  const after = await repo.markApproved(tx, before, {
    amountApprovedHalalas: approved,
    approvedBy: principal.userId,
    /* ── NS7: an approval may record the coverage decision in the same
     *  transaction — never a client-computed total, only the decision
     *  surface the adjuster already owns. ── */
    coverageStatus: body.coverageStatus,
    nextAction: body.nextAction,
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This claim changed since you loaded it.')

  /* Recognise the insurer's debt: Dr 1150 / Cr 2150 for the approved
   * amount (see the route header for why the credit is a liability). After
   * the version-checked update, so a failed posting rolls the approval back. */
  await postClaimApproval(tx, principal, after)

  /* NS7 timeline entry for the approval, in the same transaction. */
  await repo.insertCaseEvent(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: principal.branchId,
    claimId: after.id,
    incidentId: after.incidentId,
    eventType: 'claim_approved',
    summary: `Claim ${after.claimNumber} approved for ${(approved / 100).toFixed(2)} SAR.`,
    actorRole: principal.role,
    actorLabel: principal.userId,
    source: 'system',
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })

  await writeAudit(tx, {
    actor: principal,
    action: 'approve',
    entity: 'insurance_claim',
    entityId: after.id,
    before: { status: before.status, amountApprovedHalalas: before.amountApprovedHalalas },
    after: { status: after.status, amountApprovedHalalas: after.amountApprovedHalalas },
    reason: body.reason ?? null,
    ...meta,
  })
  return after
}

/* ──────────────────────────────────────────────────────────────── reject */

export async function rejectClaim(
  tx: Tx,
  principal: Principal,
  id: string,
  reason: string,
  meta: AuditMeta = {},
): Promise<ClaimRow> {
  const before = await loadClaim(tx, id, { forUpdate: true })
  /* Rejecting twice is a 409; approved and paid cannot reach rejected
   * and are a 422 from the lifecycle table. */
  if (before.status === 'rejected') throw conflict('This claim is already rejected.')
  assertTransition('insuranceClaim', before.status, 'rejected', { allowSame: false })

  const after = await repo.markRejected(tx, before, principal.userId)
  if (!after) throw conflict('This claim changed since you loaded it.')

  await writeAudit(tx, {
    actor: principal,
    action: 'reject',
    entity: 'insurance_claim',
    entityId: after.id,
    before: { status: before.status },
    after: { status: after.status },
    reason,
    ...meta,
  })
  return after
}

/* ─────────────────────────────────────────────────────────────────── pay */

export async function payClaim(
  tx: Tx,
  principal: Principal,
  id: string,
  meta: AuditMeta = {},
): Promise<ClaimRow> {
  const before = await loadClaim(tx, id, { forUpdate: true })
  /* Paying twice is a 409; only an approved claim can reach paid, and
   * every other state is a 422 from the lifecycle table. */
  if (before.status === 'paid') throw conflict('This claim has already been paid.')
  assertTransition('insuranceClaim', before.status, 'paid', { allowSame: false })

  /* Catch-up. A claim approved before approvals were posted (the seeded
   * `approved` claim, or any approved on an older build) has no 1150
   * debit, and settling it would drive 1150 negative with nothing behind
   * it. Post the missing recognition first, in this transaction. For a
   * claim whose approval did post, `postOnce` finds the entry and this is
   * a no-op. */
  await postClaimApproval(tx, principal, before, ' (recognised at settlement)')

  const after = await repo.markPaid(tx, before, principal.userId)
  if (!after) throw conflict('This claim changed since you loaded it.')

  /* The insurer pays: Dr 1000 Cash & Bank / Cr 1150, clearing the
   * receivable the approval raised. The amount is the approved figure on
   * the row — the one the approval posted — never a client value. The
   * 409s above are the replay guard; `postOnce` is the belt. */
  const settled = before.amountApprovedHalalas ?? 0
  await postOnce(tx, principal, {
    journal: 'MISC',
    entryDate: todayUtc(),
    ref: after.claimNumber,
    narration: `Insurance claim ${after.claimNumber} settled by the insurer`,
    source: 'insurance_claim_settlement',
    sourceId: after.id,
    /* The insurer is free text on the claim, so no partner (F1-04). */
    lines: [
      { role: 'cash', debitHalalas: settled, name: `Claim ${after.claimNumber}` },
      {
        role: 'insuranceClaimsReceivable',
        creditHalalas: settled,
        name: `Claim ${after.claimNumber}`,
        dateMaturity: todayUtc(),
      },
    ],
  })

  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'insurance_claim',
    entityId: after.id,
    before: { status: before.status },
    after: { status: after.status },
    reason: 'claim settled',
    ...meta,
  })
  return after
}

/* ──────────────────────────────────────────────────────────────── ledger */

/** Recognises an approved claim in the ledger: Dr 1150 / Cr 2150 for the
 *  approved amount. Called by approve, and by pay as a catch-up for claims
 *  approved before approvals posted. Idempotent by (source, claim id) through
 *  `postOnce`; a SAR 0 approval posts nothing. No audit row — the claim's audit
 *  history is the approval itself, and `insurance-loans.test.ts` pins it. */
async function postClaimApproval(
  tx: Tx,
  principal: Principal,
  claim: ClaimRow,
  narrationSuffix = '',
): Promise<void> {
  const amount = claim.amountApprovedHalalas ?? 0
  await postOnce(tx, principal, {
    journal: 'INV',
    entryDate: todayUtc(),
    ref: claim.claimNumber,
    narration: `Insurance claim ${claim.claimNumber} approved against ${claim.policyNumber}${narrationSuffix}`,
    source: 'insurance_claim_approval',
    sourceId: claim.id,
    lines: [
      {
        role: 'insuranceClaimsReceivable',
        debitHalalas: amount,
        name: `Claim ${claim.claimNumber}`,
        dateMaturity: todayUtc(),
      },
      { role: 'insuranceSettlementsHeld', creditHalalas: amount, name: `Claim ${claim.claimNumber}` },
    ],
  })
}

/** Today's date in UTC, `YYYY-MM-DD` — the entry date invoice issue uses. */
function todayUtc(): string {
  return new Date().toISOString().slice(0, 10)
}
