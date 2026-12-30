/** NS7 insurance cases — the connected layer over policies, claims, repairs
 *  and the provider register.
 *
 *  A claim already had a lifecycle (submit → approve → reject → pay) in
 *  `routes/insurance-claims.ts`. What it lacked was the case: the incident that
 *  started it, the people and vehicles involved, the timeline an insurer and a
 *  garage both argue from, the repair permit that lets work start, and the
 *  supplements that follow a first estimate. None of that forks a parallel
 *  insurance application — it hangs off the same claim rows, the same
 *  `insurance` RBAC module (F-034), and the same integer-halalas money.
 *
 *  Named actions only; the new tables are read-only through the generic router:
 *
 *   - POST /insurance-incidents                         record what happened
 *   - POST /insurance-incidents/:id/parties             add a vehicle/person
 *   - POST /insurance-incidents/:id/claims              raise a claim on it
 *   - POST /insurance-incidents/:id/events              timeline entry
 *   - GET  /insurance-claims/:id/case                   the seven case answers
 *   - POST /insurance-claims/:id/events                 claim-side timeline
 *   - POST /insurance-claims/:id/authorize              repair permit (ceiling)
 *   - POST /insurance-claims/:id/supplements            request more cover
 *   - POST /insurance-supplements/:id/respond           insurer decision
 *
 *  `delivery_mode` and `readiness` on the provider register stay separate:
 *  MANUAL/HANDOFF/API is how the org meets the provider today; UNVERIFIED/
 *  BLOCKED/SANDBOX/LIVE is what has actually been proven. No route here claims
 *  a live external integration the org does not hold — LIVE is set only after
 *  authorised evidence is recorded (see `writers.ts`).
 *
 *  Money is never client-summed: an authorization carries its own
 *  `authorizedHalalas`, a supplement its own `amountHalalas`, and the ceiling
 *  check on authorize uses the authorization figure alone.
 *
 *  This file is HTTP only: parse, check the `insurance` grant, open the
 *  tenant transaction and present the rows. The rules are in
 *  `modules/insurance-incidents/insurance-incidents.service.ts` and the
 *  queries in `insurance-incidents.repository.ts`.
 */
import type { FastifyInstance } from 'fastify'
import type { ZodType } from 'zod'
import {
  insuranceCaseEventCreate,
  insuranceClaimCreate,
  insuranceIncidentCreate,
  insuranceIncidentPartyCreate,
  insuranceRepairAuthorizationCreate,
  insuranceSupplementCreate,
  insuranceSupplementRespondBody,
} from '@salis/contract'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import {
  addClaimEvent,
  addIncidentEvent,
  addIncidentParty,
  authorizeRepair,
  claimCase,
  raiseClaim,
  recordIncident,
  respondToSupplement,
  submitSupplement,
} from '../modules/insurance-incidents/insurance-incidents.service'
import { collectionByKey } from '../registry'
import { requireInsuranceFile } from '../security/insurance-file'
import { requirePermission } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'

const CLAIM_MODULE = 'insurance'

function def(key: string) {
  const found = collectionByKey(key)
  if (!found) throw new Error(`collection "${key}" is not registered`)
  return found
}

/** A row as its registered collection presents it to this caller. */
function present(key: string, principal: Principal, row: object): Record<string, unknown> {
  return presentRow(def(key), principal, row as Record<string, unknown>) as Record<
    string,
    unknown
  >
}

/** The body, or a 400 naming the first field that failed. */
function parse<T>(schema: ZodType<T>, body: unknown, fallback: string): T {
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? fallback, issue?.path.join('.'))
  }
  return parsed.data
}

export function registerInsuranceCaseRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* ------------------------------------------------- create an incident */
  app.post('/insurance-incidents', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, CLAIM_MODULE, 'c')
    requireInsuranceFile(principal, 'c')
    const input = parse(insuranceIncidentCreate, request.body, 'Invalid incident.')

    const created = await withTenant(deps.db, principal, async (tx) =>
      present(
        'insuranceIncidents',
        principal,
        await recordIncident(tx, principal, input, metaOf(request)),
      ),
    )
    reply.code(201)
    return created
  })

  /* ------------------------------------------------ add a party to an incident */
  app.post('/insurance-incidents/:id/parties', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, CLAIM_MODULE, 'c')
    requireInsuranceFile(principal, 'c')
    const input = parse(insuranceIncidentPartyCreate, request.body, 'Invalid party.')
    const { id } = request.params as { id: string }

    const created = await withTenant(deps.db, principal, async (tx) =>
      present(
        'insuranceIncidentParties',
        principal,
        await addIncidentParty(tx, principal, id, input, metaOf(request)),
      ),
    )
    reply.code(201)
    return created
  })

  /* -------------------------------------------- raise a claim on an incident */
  app.post('/insurance-incidents/:id/claims', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, CLAIM_MODULE, 'c')
    requireInsuranceFile(principal, 'c')
    const input = parse(insuranceClaimCreate, request.body, 'Invalid claim.')
    const { id } = request.params as { id: string }

    const created = await withTenant(deps.db, principal, async (tx) =>
      present(
        'insuranceClaims',
        principal,
        await raiseClaim(tx, principal, id, input, metaOf(request)),
      ),
    )
    reply.code(201)
    return created
  })

  /* -------------------------------------------------- incident timeline entry */
  app.post('/insurance-incidents/:id/events', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, CLAIM_MODULE, 'c')
    requireInsuranceFile(principal, 'c')
    const input = parse(insuranceCaseEventCreate, request.body, 'Invalid event.')
    const { id } = request.params as { id: string }

    const created = await withTenant(deps.db, principal, async (tx) =>
      present('insuranceCaseEvents', principal, await addIncidentEvent(tx, principal, id, input)),
    )
    reply.code(201)
    return created
  })

  /* ------------------------------------------------------ claim timeline entry */
  app.post('/insurance-claims/:id/events', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, CLAIM_MODULE, 'c')
    requireInsuranceFile(principal, 'c')
    const input = parse(insuranceCaseEventCreate, request.body, 'Invalid event.')
    const { id } = request.params as { id: string }

    const created = await withTenant(deps.db, principal, async (tx) =>
      present('insuranceCaseEvents', principal, await addClaimEvent(tx, principal, id, input)),
    )
    reply.code(201)
    return created
  })

  /* ---------------------------------------------------------- case summary */
  app.get('/insurance-claims/:id/case', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, CLAIM_MODULE, 'v')
    requireInsuranceFile(principal, 'v')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const found = await claimCase(tx, id)
      return {
        ...present('insuranceClaims', principal, found.claim),
        incident: found.incident ? present('insuranceIncidents', principal, found.incident) : null,
        parties: found.parties.map((p) => present('insuranceIncidentParties', principal, p)),
        repairAuthorizations: found.authorizations.map((a) =>
          present('insuranceRepairAuthorizations', principal, a),
        ),
        supplements: found.supplements.map((s) =>
          present('insuranceClaimSupplements', principal, s),
        ),
        timeline: found.timeline.map((e) => present('insuranceCaseEvents', principal, e)),
        whatHappened: found.whatHappened,
        coverageSummary: found.coverageSummary,
        whoActsNext: found.whoActsNext,
        missingItems: found.missingItems,
        nextUpdateDue: found.nextUpdateDue,
        verifiedContributionHalalas: found.verifiedContributionHalalas,
        closureRequirements: found.closureRequirements,
      }
    })
  })

  /* ------------------------------------------------ authorize a repair permit */
  app.post('/insurance-claims/:id/authorize', async (request, reply) => {
    const principal = principalOf(request)
    /* The permit commits the insurer's money up to the authorized figure — an
     * approval-class decision, same ceiling discipline as claim approve. */
    requirePermission(principal, CLAIM_MODULE, 'a')
    requireInsuranceFile(principal, 'a')
    const input = parse(
      insuranceRepairAuthorizationCreate,
      request.body,
      'Invalid authorization.',
    )
    const { id } = request.params as { id: string }

    const created = await withTenant(deps.db, principal, async (tx) =>
      present(
        'insuranceRepairAuthorizations',
        principal,
        await authorizeRepair(tx, principal, id, input, metaOf(request)),
      ),
    )
    reply.code(201)
    return created
  })

  /* ------------------------------------------------------ submit a supplement */
  app.post('/insurance-claims/:id/supplements', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, CLAIM_MODULE, 'c')
    requireInsuranceFile(principal, 'c')
    const input = parse(insuranceSupplementCreate, request.body, 'Invalid supplement.')
    const { id } = request.params as { id: string }

    const created = await withTenant(deps.db, principal, async (tx) =>
      present(
        'insuranceClaimSupplements',
        principal,
        await submitSupplement(tx, principal, id, input, metaOf(request)),
      ),
    )
    reply.code(201)
    return created
  })

  /* --------------------------------------------------- insurer responds */
  app.post('/insurance-supplements/:id/respond', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, CLAIM_MODULE, 'a')
    requireInsuranceFile(principal, 'a')
    const input = parse(insuranceSupplementRespondBody, request.body, 'Invalid response.')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) =>
      present(
        'insuranceClaimSupplements',
        principal,
        await respondToSupplement(tx, principal, id, input, metaOf(request)),
      ),
    )
  })
}
