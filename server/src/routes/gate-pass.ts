/** A gate pass — the one-time permission for a vehicle to leave the yard (MM-09).
 *
 *  Two things live here that the generic collection router cannot do:
 *
 *  1. **Issuing** a pass (`POST /job-cards/:id/gate-pass`). The pass is born
 *     from the job card in the URL and takes its vehicle, customer and job
 *     code from the job card itself — never from a request body, because the
 *     body of a request at the delivery desk is the one place a wrong id
 *     would release the wrong car.
 *
 *  2. **Spending** it (`POST /gate-passes/scan`). The guard's scan is the
 *     only thing that moves a pass from `issued` to `used`, and it does so
 *     with one conditional `UPDATE ... WHERE status = 'issued'`. The pass is
 *     therefore single-use under concurrency, not just in sequence: two
 *     guards scanning the same code at the same moment produce one exit and
 *     one conflict, never two exits.
 *
 *  There is no `PATCH` on this collection (`gatePassUpdate` is `z.never()`),
 *  so no other route can mark a vehicle out either.
 *
 *  Both routes are gated on `jobcards:e`, the same grant the delivery
 *  hand-off (`server/src/routes/delivery.ts`) and the job-card transition
 *  already require: releasing a customer's vehicle is the advisor's own edit
 *  to the job, not the creation of a new one. A technician holds the grant for
 *  the work on their own cards and is refused the issuing.
 *
 *  The rules (the releasable stages, the D-221 payment gate, the single-use
 *  spend) live in `modules/gate-pass/gate-pass.service.ts` and the queries in
 *  `gate-pass.repository.ts`; this file is HTTP only.
 */
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { gatePassScanBody, type CustomerGatePassResponse } from '@salis/contract'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import { submittableDraftsOf } from '../services/billing'
import { allocateDeductiblePayment } from '../services/insurance/claims'
import type { ZatcaService } from '../zatca/service'
import type { BillingIssuers } from './billing'
import { presentRow, type RouteDeps } from './collections'
import { pickupCodeWrong } from './fleet-flow'
import { CUSTOMER, requirePersona } from './portal'
import { assertMayReleaseCar } from '../modules/workshop/own-work'
import * as gatePass from '../modules/gate-pass/gate-pass.service'

export interface GatePassRouteDeps extends RouteDeps {
  zatca?: ZatcaService
  /** The invoice issue flow of `routes/invoices.ts`; without it the card's
   *  drafts are left for the desk to submit. */
  issuers?: BillingIssuers
}

function passesDef() {
  const found = collectionByKey('gatePasses')
  if (!found) throw new Error('collection "gatePasses" is not registered')
  return found
}

export function registerGatePassRoutes(app: FastifyInstance, deps: GatePassRouteDeps): void {
  /** Once the car has a pass, the card's draft invoices are queued for ZATCA
   *  through billing's own submit path (sign, chain, queue). ZATCA not
   *  configured for the tenant: they stay drafts and nothing is pretended. A
   *  refused issue (an approval ceiling, a missing buyer field) leaves that
   *  draft for the desk; the pass already stands. */
  async function queueCardInvoices(request: FastifyRequest, principal: Principal, jobCardId: string): Promise<void> {
    const issuers = deps.issuers
    if (!issuers) return
    const drafts = await withTenant(deps.db, principal, (tx) =>
      submittableDraftsOf(tx, principal, jobCardId, deps.zatca, (invoiceId, cause) => {
        request.log.warn({ err: cause, invoiceId }, 'gate pass: draft left for the desk')
      }),
    )
    for (const draft of drafts) {
      await issuers.issueInvoice(request, principal, draft.id, { kind: draft.kind }).catch((cause: unknown) => {
        request.log.warn({ err: cause, invoiceId: draft.id }, 'gate pass: ZATCA submission left for the desk')
      })
    }
    if (drafts.length > 0) {
      await withTenant(deps.db, principal, (tx) =>
        allocateDeductiblePayment(tx, principal, jobCardId, metaOf(request)),
      ).catch((cause: unknown) => {
        request.log.warn({ err: cause, jobCardId }, 'gate pass: deductible allocation left for finance')
      })
    }
  }

  /** `POST /job-cards/:id/gate-pass` — issue a pass for a job card.
   *
   *  Idempotent in the way a desk needs it to be: a job card may hold one
   *  *unspent* pass at a time, and asking again returns that same pass rather
   *  than a second code the customer would then have to choose between. Once
   *  the pass has been spent (or has expired), a new one can be issued — a
   *  car that comes back for a second visit leaves with a second exit, and
   *  the first exit stays on the record. */
  app.post('/job-cards/:id/gate-pass', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'e')
    assertMayReleaseCar(principal)
    const { id: jobCardIdParam } = request.params as { id: string }

    const outcome = await withTenant(deps.db, principal, (tx) =>
      gatePass.issueGatePass(deps.db, tx, principal, jobCardIdParam, metaOf(request), request.body),
    )

    if (outcome.fleet) {
      /* The wrong code is on record and the fleet was told; now refuse. */
      if (outcome.fleet.kind === 'wrong_code') throw pickupCodeWrong()
      await queueCardInvoices(request, principal, jobCardIdParam)
      reply.code(outcome.fleet.created ? 201 : 200)
      return outcome.fleet.result
    }
    if (outcome.created) await queueCardInvoices(request, principal, String(outcome.row.jobCardId ?? jobCardIdParam))

    reply.code(outcome.created ? 201 : 200)
    return presentRow(passesDef(), principal, outcome.row)
  })

  /** `POST /gate-passes/scan` — the guard's scanner. Spends the pass and
   *  marks the vehicle out of the yard.
   *
   *  The consumption is one conditional `UPDATE`: `WHERE status = 'issued'`.
   *  If it returns no row, someone else spent the pass first, and the answer
   *  is a conflict rather than a second exit. */
  app.post('/gate-passes/scan', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'e')
    const parsed = gatePassScanBody.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid gate pass code.', issue?.path.join('.'))
    }
    const code = parsed.data.code

    const scanned = await withTenant(deps.db, principal, (tx) =>
      gatePass.scanGatePass(tx, principal, code, metaOf(request)),
    )

    reply.code(200)
    return presentRow(passesDef(), principal, scanned)
  })

  /** `GET /portal/customer/job-cards/:id/gate-pass` — the customer's own pass
   *  (`customerGatePassResponse`), for the portal and the customer app.
   *
   *  No predicate here names the customer: `job_cards.r_self` decides which
   *  cards are theirs and `gate_passes.r_self` narrows the pass to those, so a
   *  card of somebody else's is a 404, the same as one that does not exist.
   *  The latest pass is returned, spent or not; `pass: null` until one is
   *  issued. Staff are refused by the persona gate — they read passes through
   *  the `gatePasses` collection. */
  app.get('/portal/customer/job-cards/:id/gate-pass', async (request): Promise<CustomerGatePassResponse> => {
    const principal = principalOf(request)
    requirePersona(principal, CUSTOMER, 'v')
    const { id: jobCardIdParam } = request.params as { id: string }

    return withTenant(deps.db, principal, (tx) => gatePass.readCustomerGatePass(tx, jobCardIdParam))
  })
}
