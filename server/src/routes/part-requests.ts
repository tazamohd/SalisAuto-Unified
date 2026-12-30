/** A technician's request for more parts on a job, and the two people who act
 *  on it (GL-05, `drizzle/0135_job_part_requests.sql`).
 *
 *    POST /portal/technician/part-requests   technician  raise a request on an assigned job
 *    GET  /jobs/:id/issued-parts             jobcards:v  the parts issued to the workshop for a card
 *    GET  /part-requests                     jobcards:v  the approval and issue queue
 *    POST /part-requests/:id/approve         D-096 role  approve
 *    POST /part-requests/:id/decline         D-096 role  decline (waiting or approved), with a note
 *    POST /part-requests/:id/issue           inventory:e issue an approved request from stock
 *
 *  The technician reads their own requests on `GET /portal/technician/parts`
 *  (`listOwnPartRequests`, in the module's service), next to the parts already quoted and billed
 *  on their jobs.
 *
 *  **Who approves is the organization's decision.** The approver must hold a
 *  role listed under `inventory.partRequestApproverRoles` (D-096). A new
 *  organization is seeded with owner, manager and storekeeper (the owner's
 *  decision); an older one that never set the list can decide nothing, and the
 *  refusal names the open decision. Whoever raised a request never decides it, whatever role
 *  they hold; `job_part_requests_independent_chk` refuses it again at the row.
 *
 *  **Issuing goes through the inventory ledger.** `bookMovement` is the same
 *  function `POST /inventory/:id/movement` runs: part row lock, stock rule,
 *  "Issue stock" SOD evidence, ledger row, audit entry. The request row is
 *  locked first, so a retry of an issue that committed finds it `issued` and
 *  books nothing — which is why this route, unlike the bare movement route,
 *  needs no Idempotency-Key: the request itself is the dedupe key.
 *
 *  **No prices.** Nothing here selects a cost, a sell price or a margin; the
 *  table has no such column.
 *
 *  The rules live in `modules/part-requests/part-requests.service.ts` and the
 *  queries in its repository; this file is HTTP only. */
import type { FastifyInstance } from 'fastify'
import {
  PART_REQUEST_APPROVER_ROLES_KEY,
  jobPartRequestApprove,
  jobPartRequestCreate,
  jobPartRequestDecline,
  jobPartRequestIssue,
  jobPartRequestStatus,
} from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { events } from '../notifications/events'
import { hasPermission, requirePermission } from '../security/permissions'
import * as partRequests from '../modules/part-requests/part-requests.service'
import { DECISION_ID, presentPartRequest } from '../modules/part-requests/part-requests.service'
import { TECHNICIAN, parse, requirePersona } from './portal'
import type { RouteDeps } from './collections'
import { registerPartsFlowRoutes } from './parts-flow'

export function registerPartRequestRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* C4: the spare parts flow, whose lines are these rows. */
  registerPartsFlowRoutes(app, deps)

  /* ---------------------------------------------------------- technician */
  app.post('/portal/technician/part-requests', async (request, reply) => {
    const principal = principalOf(request)
    requirePersona(principal, TECHNICIAN, 'v')
    /* Asking for parts on a job is work on the job: the same `jobcards:e` a
     * technician already holds to move their own job along. */
    requirePermission(principal, 'jobcards', 'e')
    const body = parse(jobPartRequestCreate, request.body)

    const created = await withTenant(deps.db, principal, (tx) =>
      partRequests.createRequest(tx, principal, body, metaOf(request)),
    )
    reply.code(201)
    return presentPartRequest(created)
  })

  /* --------------------------------------------------------- issued parts */

  /** `GET /jobs/:id/issued-parts` — the parts the workshop was given for
   *  this job card.
   *
   *  **The parts a job consumed are its issued part requests, not its invoice
   *  lines.** An invoice line is what was billed: it may carry a markup and it
   *  may sit on a different job. A part request that reached `issued` is what
   *  the storekeeper handed over for this card, so that is what the job card
   *  shows.
   *
   *  `jobcards:v` and the caller's own row-level security: under a
   *  technician's `own` scope another technician's card is the same 404 a
   *  missing card is. No price: a part request carries none. */
  app.get('/jobs/:id/issued-parts', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) => partRequests.issuedPartsOnJob(tx, id))
  })

  /* --------------------------------------------------------------- queue */
  app.get<{ Querystring: { status?: string } }>('/part-requests', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const status = request.query.status
    if (status !== undefined && !jobPartRequestStatus.safeParse(status).success) {
      throw badRequest(`Unknown part request status (${status}).`, 'status')
    }
    const { rows, roles, warnings } = await withTenant(deps.db, principal, (tx) => partRequests.queue(tx, principal, status))
    return {
      rows: rows.map(presentPartRequest),
      /* Per open request, by id: no approved estimate, or a repeat. */
      warnings,
      approval: {
        decision: DECISION_ID,
        key: PART_REQUEST_APPROVER_ROLES_KEY,
        configured: roles !== null,
        roles: roles ?? [],
        /* Whether this caller's role is one of them. Their own requests are
         * still refused per row — the screen checks `requestedBy`. */
        canDecide: roles !== null && roles.includes(principal.role),
      },
      canIssue: hasPermission(principal, 'inventory', 'e'),
    }
  })

  /* ------------------------------------------------------------- approve */
  app.post('/part-requests/:id/approve', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const body = parse(jobPartRequestApprove, request.body ?? {})
    const { id } = request.params as { id: string }

    const after = await withTenant(deps.db, principal, (tx) =>
      partRequests.approveRequest(tx, principal, id, body, metaOf(request)),
    )
    return presentPartRequest(after)
  })

  /* ------------------------------------------------------------- decline */
  app.post('/part-requests/:id/decline', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const body = parse(jobPartRequestDecline, request.body ?? {})
    const { id } = request.params as { id: string }

    const after = await withTenant(deps.db, principal, (tx) =>
      partRequests.declineRequest(tx, principal, id, body, metaOf(request)),
    )
    return presentPartRequest(after)
  })

  /* --------------------------------------------------------------- issue */
  app.post('/part-requests/:id/issue', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'inventory', 'e')
    const body = parse(jobPartRequestIssue, request.body ?? {})
    const { id } = request.params as { id: string }

    const issued = await withTenant(deps.db, principal, (tx) =>
      partRequests.issueRequest(deps.db, tx, principal, id, body, metaOf(request)),
    )

    if (issued.lowStock) {
      const { sku, branchId } = issued.lowStock
      await deps.notifier?.emit(
        { orgId: principal.orgId, branchId, actorUserId: principal.userId },
        events.stockLow(sku),
        metaOf(request),
      )
    }
    return { request: presentPartRequest(issued.row), part: issued.part }
  })
}
