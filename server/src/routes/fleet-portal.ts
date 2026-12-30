/** The fleet manager's portal (workshop-flow board `FleetPortal`).
 *
 *    GET  /portal/fleet/overview                   the manager: awaiting, in the workshop, budget
 *    POST /portal/fleet/estimates/:id/decision     the manager: approve | ask | decline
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
import { fleetPortalDecisionBody, fleetPortalSettingsUpdate } from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import { CUSTOMER, requirePersona } from './portal'
import * as fleetPortal from '../modules/fleet-portal/fleet-portal.service'

export function registerFleetPortalRoutes(app: FastifyInstance, deps: RouteDeps): void {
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
    const result = await withTenant(deps.db, principal, (tx) =>
      fleetPortal.decide(tx, principal, id, parsed.data, metaOf(request)),
    )
    reply.code(result.replayed ? 200 : 201)
    return result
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
