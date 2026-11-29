/** Insurance claims: submitted against a policy, approved against a ceiling.
 *
 *  The `insuranceClaims` collection is read-only through the generic router
 *  (registry.ts). A claim moves through its lifecycle by the named actions here,
 *  modelled on `routes/estimates.ts`:
 *
 *   - submit  — POST /insurance-claims           records a claim against a policy
 *   - approve — POST /insurance-claims/:id/approve  approve (≤ claimed), gated
 *   - reject  — POST /insurance-claims/:id/reject   refuse, with a reason
 *   - pay     — POST /insurance-claims/:id/pay       settle an approved claim
 *
 *  Approval checks the same three things the estimate does, in order: the
 *  permission, the SAR ceiling for the role (against the *approved* amount), and
 *  segregation of duties (the submitter may not approve). Every transition is
 *  audited. Money is integer halalas; the claimed and approved figures are the
 *  only money values, and neither is a client-computed total.
 *
 *  Gated on `insurance` (F-034 — split from `accounting`, which conflated
 *  ledger authority with claim adjudication). See registry.ts for the full
 *  rationale.
 *
 *  **The ledger.** Two of the four actions post, each in the transaction that
 *  moves the status:
 *
 *   - approve: Dr 1150 Insurance Claims Receivable / Cr 2150 Insurance
 *     Settlements Held, for the approved amount. The insurer now owes it.
 *   - pay:     Dr 1000 Cash & Bank / Cr 1150, for the approved amount. The
 *     insurer's money has arrived.
 *
 *  The credit at approval is a liability, not revenue and not receivables. A
 *  claim relates to a workshop repair whose revenue and receivable were already
 *  recognised against the *customer* when that repair's invoice was issued
 *  (Dr 1100 / Cr 4000 + 2100). Crediting revenue again would double-count the
 *  repair; crediting 1100 directly would move general-ledger receivables with
 *  no invoice's `paid_halalas` moving, and the ledger would stop agreeing with
 *  the invoice subledger — nothing links a claim to an invoice, only to a job
 *  card. So the settlement is held in 2150 on the customer's behalf until it is
 *  applied to their invoice (a feature that does not exist yet; see the gaps in
 *  `docs/21_DOMAIN_DOCUMENTATION/CHART_OF_ACCOUNTS_MAPPING.md`).
 *
 *  submit and reject post nothing: a submission is a request, not a
 *  receivable, and a rejection is only possible before approval, when nothing
 *  has been recognised. An approved claim cannot be rejected, so there is no
 *  reversal path to write.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { insuranceClaimApproveBody, insuranceClaimCreate } from '@salis/contract'
import { postOnce } from '../accounting/posting'
import { writeAudit } from '../audit/audit'
import { nextDocumentCode } from '../db/document-sequences'
import { insuranceClaims, insuranceCaseEvents, insuranceIncidents, insurancePolicies } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, conflict, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import {
  requireApproval,
  requireDifferentApprover,
  requirePermission,
} from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'
import { assertTransition } from '../writers'

const CLAIM_MODULE = 'insurance'

function def() {
  const found = collectionByKey('insuranceClaims')
  if (!found) throw new Error('collection "insuranceClaims" is not registered')
  return found
}

export function registerInsuranceClaimRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* --------------------------------------------------------- submit a claim */
  app.post('/insurance-claims', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, CLAIM_MODULE, 'c')
    const parsed = insuranceClaimCreate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid claim.', issue?.path.join('.'))
    }
    const input = parsed.data

    const created = await withTenant(deps.db, principal, async (tx) => {
      /* The policy must exist in the caller's tenant — RLS makes a cross-tenant
       * policy invisible, so this is a 404 rather than a leak. The claim copies
       * the policy's number and, absent an explicit vehicle, its vehicle. */
      const policy = await loadPolicy(tx, input.policyId)

      const id = ulid()
      const [row] = await tx
        .insert(insuranceClaims)
        .values({
          id,
          orgId: principal.orgId,
          branchId: principal.branchId,
          claimNumber: await nextClaimNumber(tx),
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
        .returning()
      if (!row) throw notFound('Insurance claim')

      /* NS7: a claim raised with an incident id records one timeline entry
       * linking the two. A claim without an incident stands alone. */
      if (input.incidentId) {
        const incident = await tx
          .select({ id: insuranceIncidents.id })
          .from(insuranceIncidents)
          .where(
            and(
              isNull(insuranceIncidents.deletedAt),
              eq(insuranceIncidents.id, input.incidentId),
            ),
          )
          .limit(1)
        if (!incident[0]) throw notFound('Insurance incident')
        await tx.insert(insuranceCaseEvents).values({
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
        ...metaOf(request),
      })
      return presentRow(def(), principal, row as Record<string, unknown>)
    })

    reply.code(201)
    return created
  })

  /* -------------------------------------------------------- approve a claim */
  app.post('/insurance-claims/:id/approve', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, CLAIM_MODULE, 'a')
    const parsed = insuranceClaimApproveBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid approval body.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadClaim(tx, id, { forUpdate: true })
      /* Approving twice is a 409 (it already happened; reload). Paid and
       * rejected cannot reach approved and are a 422 from the lifecycle table
       * (`INSURANCE_CLAIM_STATUS_TRANSITIONS`). */
      if (before.status === 'approved') throw conflict('This claim is already approved.')
      assertTransition('insuranceClaim', before.status, 'approved', { allowSame: false })

      /* The adjuster may approve less than was claimed; omitting the figure
       * approves the claimed amount in full. Never more than was claimed. */
      const approved = parsed.data.approvedAmountHalalas ?? before.amountClaimedHalalas
      if (approved > before.amountClaimedHalalas) {
        throw badRequest(
          'The approved amount cannot exceed the amount claimed.',
          'approvedAmountHalalas',
        )
      }

      /* Ceiling first (against the approved amount), then segregation of duties —
       * the same order as the estimate approval. */
      requireApproval(principal, approved, CLAIM_MODULE)
      requireDifferentApprover(principal, before.submittedBy)

      const [after] = await tx
        .update(insuranceClaims)
        .set({
          status: 'approved',
          amountApprovedHalalas: approved,
          approvedBy: principal.userId,
          approvedAt: sql`now()`,
          /* ── NS7: an approval may record the coverage decision in the same
           *  transaction — never a client-computed total, only the decision
           *  surface the adjuster already owns. ── */
          ...(parsed.data.coverageStatus ? { coverageStatus: parsed.data.coverageStatus } : {}),
          ...(parsed.data.nextAction ? { nextAction: parsed.data.nextAction } : {}),
          updatedBy: principal.userId,
        })
        .where(and(eq(insuranceClaims.id, before.id), eq(insuranceClaims.version, before.version)))
        .returning()
      if (!after) throw conflict('This claim changed since you loaded it.')

      /* Recognise the insurer's debt: Dr 1150 / Cr 2150 for the approved
       * amount (see the header for why the credit is a liability). After the
       * version-checked update, so a failed posting rolls the approval back. */
      await postClaimApproval(tx, principal, after)

      /* NS7 timeline entry for the approval, in the same transaction. */
      await tx.insert(insuranceCaseEvents).values({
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
        reason: parsed.data.reason ?? null,
        ...metaOf(request),
      })
      return presentRow(def(), principal, after as Record<string, unknown>)
    })
  })

  /* --------------------------------------------------------- reject a claim */
  app.post('/insurance-claims/:id/reject', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, CLAIM_MODULE, 'a')
    const { id } = request.params as { id: string }
    const reason = (request.body as { reason?: string } | undefined)?.reason
    if (!reason) throw badRequest('A rejection must say why.', 'reason')

    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadClaim(tx, id, { forUpdate: true })
      /* Rejecting twice is a 409; approved and paid cannot reach rejected
       * and are a 422 from the lifecycle table. */
      if (before.status === 'rejected') throw conflict('This claim is already rejected.')
      assertTransition('insuranceClaim', before.status, 'rejected', { allowSame: false })

      const [after] = await tx
        .update(insuranceClaims)
        .set({ status: 'rejected', updatedBy: principal.userId })
        .where(and(eq(insuranceClaims.id, before.id), eq(insuranceClaims.version, before.version)))
        .returning()
      if (!after) throw conflict('This claim changed since you loaded it.')

      await writeAudit(tx, {
        actor: principal,
        action: 'reject',
        entity: 'insurance_claim',
        entityId: after.id,
        before: { status: before.status },
        after: { status: after.status },
        reason,
        ...metaOf(request),
      })
      return presentRow(def(), principal, after as Record<string, unknown>)
    })
  })

  /* ------------------------------------------------------------ pay a claim */
  app.post('/insurance-claims/:id/pay', async (request) => {
    const principal = principalOf(request)
    /* Paying an approved claim is an edit, not an approval — the approval was
     * the control; settlement follows it. `insurance:e`, which the accountant
     * holds. */
    requirePermission(principal, CLAIM_MODULE, 'e')
    /* Marking money received is a payment: `insurance:e` alone (an advisor
     * holds it to work claims) is not enough, and payments:c is held by advisor too, so payments:e. */
    requirePermission(principal, 'payments', 'e')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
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

      const [after] = await tx
        .update(insuranceClaims)
        .set({ status: 'paid', paidAt: sql`now()`, updatedBy: principal.userId })
        .where(and(eq(insuranceClaims.id, before.id), eq(insuranceClaims.version, before.version)))
        .returning()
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
        ...metaOf(request),
      })
      return presentRow(def(), principal, after as Record<string, unknown>)
    })
  })
}

type ClaimRow = typeof insuranceClaims.$inferSelect
type PolicyRow = typeof insurancePolicies.$inferSelect

async function loadClaim(
  tx: Tx,
  ref: string,
  options: { forUpdate?: boolean } = {},
): Promise<ClaimRow> {
  const base = tx
    .select()
    .from(insuranceClaims)
    .where(
      and(
        isNull(insuranceClaims.deletedAt),
        sql`(${insuranceClaims.id} = ${ref} or ${insuranceClaims.claimNumber} = ${ref})`,
      ),
    )
    .limit(1)
  const rows = options.forUpdate ? await base.for('update') : await base
  const row = rows[0]
  if (!row) throw notFound('Insurance claim')
  return row
}

async function loadPolicy(tx: Tx, ref: string): Promise<PolicyRow> {
  const [row] = await tx
    .select()
    .from(insurancePolicies)
    .where(
      and(
        isNull(insurancePolicies.deletedAt),
        sql`(${insurancePolicies.id} = ${ref} or ${insurancePolicies.policyNumber} = ${ref})`,
      ),
    )
    .limit(1)
  if (!row) throw notFound('Insurance policy')
  return row
}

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

/** The next `INS-CLM-NNNN` in the organization, from the org-wide
 *  `document_sequences` counter rather than a branch-narrowed `count(*)`. */
async function nextClaimNumber(tx: Tx): Promise<string> {
  return nextDocumentCode(tx, 'INS-CLM', { yearly: false })
}
