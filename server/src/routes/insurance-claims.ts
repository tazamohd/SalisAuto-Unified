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
 *
 *  The lifecycle rules and ledger postings live in
 *  `modules/insurance-claims/insurance-claims.service.ts`, and the queries in
 *  `insurance-claims.repository.ts` beside it; this file is HTTP only.
 */
import type { FastifyInstance } from 'fastify'
import { insuranceClaimApproveBody, insuranceClaimCreate } from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { requireInsuranceFile } from '../security/insurance-file'
import { requirePermission } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'
import * as claims from '../modules/insurance-claims/insurance-claims.service'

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
    requireInsuranceFile(principal, 'c')
    const parsed = insuranceClaimCreate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid claim.', issue?.path.join('.'))
    }
    const input = parsed.data

    const row = await withTenant(deps.db, principal, (tx) =>
      claims.submitClaim(tx, principal, input, metaOf(request)),
    )
    const created = presentRow(def(), principal, row as Record<string, unknown>)

    reply.code(201)
    return created
  })

  /* -------------------------------------------------------- approve a claim */
  app.post('/insurance-claims/:id/approve', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, CLAIM_MODULE, 'a')
    requireInsuranceFile(principal, 'a')
    const parsed = insuranceClaimApproveBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid approval body.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    const after = await withTenant(deps.db, principal, (tx) =>
      claims.approveClaim(tx, principal, id, parsed.data, metaOf(request)),
    )
    return presentRow(def(), principal, after as Record<string, unknown>)
  })

  /* --------------------------------------------------------- reject a claim */
  app.post('/insurance-claims/:id/reject', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, CLAIM_MODULE, 'a')
    requireInsuranceFile(principal, 'a')
    const { id } = request.params as { id: string }
    const reason = (request.body as { reason?: string } | undefined)?.reason
    if (!reason) throw badRequest('A rejection must say why.', 'reason')

    const after = await withTenant(deps.db, principal, (tx) =>
      claims.rejectClaim(tx, principal, id, reason, metaOf(request)),
    )
    return presentRow(def(), principal, after as Record<string, unknown>)
  })

  /* ------------------------------------------------------------ pay a claim */
  app.post('/insurance-claims/:id/pay', async (request) => {
    const principal = principalOf(request)
    /* Paying an approved claim is an edit, not an approval — the approval was
     * the control; settlement follows it. `insurance:e`, which the accountant
     * holds. */
    requirePermission(principal, CLAIM_MODULE, 'e')
    requireInsuranceFile(principal, 'e')
    /* Marking money received is a payment: `insurance:e` alone (an advisor
     * holds it to work claims) is not enough, and payments:c is held by advisor too, so payments:e. */
    requirePermission(principal, 'payments', 'e')
    const { id } = request.params as { id: string }

    const after = await withTenant(deps.db, principal, (tx) =>
      claims.payClaim(tx, principal, id, metaOf(request)),
    )
    return presentRow(def(), principal, after as Record<string, unknown>)
  })
}
