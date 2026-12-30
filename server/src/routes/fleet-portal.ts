/** The fleet manager's portal (workshop-flow board `FleetPortal`).
 *
 *    GET  /portal/fleet/overview                   the manager: awaiting, in the workshop, budget
 *    POST /portal/fleet/estimates/:id/decision     the manager: approve | ask | decline
 *    GET  /portal/fleet/photos/:id/file            the manager: one released photo's bytes
 *    GET  /estimates/:id/fleet-decisions           staff: what the fleet said about an estimate
 *    POST /estimates/:id/fleet-questions/:questionId/answer   staff: answer a question, once
 *    GET  /fleets/:id/portal-settings              staff: budget, limit, managers
 *    PUT  /fleets/:id/portal-settings              staff: set them
 *    GET  /fleets/:id/portal-decisions             staff: what the fleet has decided
 *
 *  **Who a row belongs to is decided by the database.** A fleet manager is a
 *  self-scoped portal customer whose `customers` row is flagged
 *  `fleet_portal_manager`; `applyTenantContext` publishes their fleet as
 *  `app.fleet_id` and `drizzle/0164` widens `r_self` on `fleets`, `customers`,
 *  `estimates`, `job_cards` and `vehicles` to that fleet, nothing more. The
 *  reads below add a fleet predicate too, but only as the planner's hint and a
 *  redundant second lock — never as the boundary.
 *
 *  **Every branch, unpaid invoices and bookings** open to the manager through
 *  `drizzle/0228`, for reading, and only in the transactions the service opens
 *  with `openFleetPortal`. The same login's other screens (their own invoices,
 *  bookings, wallet) are unchanged by it. A decision is filed under the
 *  estimate's branch, so the staff doing the work read it.
 *
 *  **A decision is the customer's side of an estimate.** It is recorded in
 *  `fleet_estimate_decisions` and never moves `estimates.status`: the shop
 *  authorises the spend through `POST /estimates/:id/approve`, with its
 *  ceiling and segregation of duties. A fleet saying yes is a fact beside that.
 *
 *  **Replay safety** is the partial unique index of `drizzle/0163`: one final
 *  decision per estimate. Repeating the same final decision answers 200 with
 *  `replayed: true` and writes nothing; the opposite one answers 409.
 *
 *  **Budget** is halalas end to end: `spent` is what the shop approved this
 *  month for the fleet's customers, `pending` is what the fleet approved that
 *  the shop has not, and `remaining = budget - spent - pending` is signed.
 *  "This month" is the Riyadh calendar month (`DEFAULT_ORG_TIMEZONE`); the org
 *  settings row is not readable by a portal login.
 *
 *  The rules live in `modules/fleet-portal/fleet-portal.service.ts` and the
 *  queries in `modules/fleet-portal/fleet-portal.repository.ts`; this file is
 *  the HTTP layer only.
 */
import type { FastifyInstance } from 'fastify'
import { fleetPortalDecisionBody, fleetPortalSettingsUpdate, fleetQuestionAnswerBody } from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { announceFiled } from '../notifications/customer-inbox'
import { events } from '../notifications/events'
import type { MediaStore } from '../storage/media'
import type { RouteDeps } from './collections'
import { CUSTOMER, requirePersona } from './portal'
import * as fleetPortal from '../modules/fleet-portal/fleet-portal.service'

export interface FleetPortalRouteDeps extends RouteDeps {
  mediaStore: MediaStore
}

export function registerFleetPortalRoutes(app: FastifyInstance, deps: FleetPortalRouteDeps): void {
  app.get('/portal/fleet/overview', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, CUSTOMER, 'v')
    return withTenant(deps.db, principal, (tx) => fleetPortal.overview(tx))
  })

  app.post('/portal/fleet/estimates/:id/decision', async (request, reply) => {
    const principal = principalOf(request)
    requirePersona(principal, CUSTOMER, 'e')
    const parsed = fleetPortalDecisionBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid decision.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }
    const { result, estimate } = await withTenant(deps.db, principal, (tx) =>
      fleetPortal.decide(tx, principal, id, parsed.data, metaOf(request)),
    )
    /* After the commit, and not for a replay: staff were told the first time. */
    if (!result.replayed) {
      await deps.notifier?.emit(
        { orgId: principal.orgId, branchId: estimate.branchId, actorUserId: principal.userId },
        events.fleetDecided(result.decision, result.estimateId, estimate.code),
        metaOf(request),
      )
    }
    reply.code(result.replayed ? 200 : 201)
    return result
  })

  /** The bytes of one photo behind an estimate. Its own route because the
   *  general `/inspection-media/:id/file` holds a customer to their own cars
   *  and the login's branch. */
  app.get('/portal/fleet/photos/:id/file', async (request, reply) => {
    const principal = principalOf(request)
    requirePersona(principal, CUSTOMER, 'v')
    const { id } = request.params as { id: string }
    const photo = await withTenant(deps.db, principal, (tx) => fleetPortal.releasedPhoto(tx, id))
    const stream = await deps.mediaStore.read(photo.storageKey, photo.orgId)
    reply.header('content-type', photo.mimeType)
    reply.header('content-disposition', 'inline')
    reply.header('cache-control', 'private, max-age=3600')
    return reply.send(stream)
  })

  app.get('/estimates/:id/fleet-decisions', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) => fleetPortal.estimateDecisions(tx, principal, id))
  })

  app.post('/estimates/:id/fleet-questions/:questionId/answer', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'e')
    const parsed = fleetQuestionAnswerBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid answer.', issue?.path.join('.'))
    }
    const { id, questionId } = request.params as { id: string; questionId: string }
    const { decisions, notice } = await withTenant(deps.db, principal, async (tx) => {
      const answered = await fleetPortal.answerQuestion(tx, principal, id, questionId, parsed.data, metaOf(request))
      return { ...answered, decisions: await fleetPortal.estimateDecisions(tx, principal, id) }
    })
    if (notice) await announceFiled(notice)
    return decisions
  })

  app.get('/fleets/:id/portal-settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'customers', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) => fleetPortal.settingsOf(tx, id))
  })

  app.put('/fleets/:id/portal-settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'customers', 'e')
    const parsed = fleetPortalSettingsUpdate.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid fleet portal settings.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }
    const body = parsed.data

    return withTenant(deps.db, principal, (tx) =>
      fleetPortal.updateSettings(tx, principal, id, body, metaOf(request)),
    )
  })

  app.get('/fleets/:id/portal-decisions', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'customers', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) => fleetPortal.decisions(tx, id))
  })
}
