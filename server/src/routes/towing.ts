/** Towing (BLK-013) — the two reads the generic `towRequests` collection
 *  cannot answer honestly from one page of rows.
 *
 *    GET /towing/summary      counts over every request (§A10)   jobcards:v
 *    GET /towing/route-plan   an optimised pickup order          jobcards:v
 *
 *  **Summary.** Active, delayed and completed-this-month are counts over the
 *  whole tenant scope, and the list caps `pageSize` at 200. "Average response"
 *  is request-to-arrival over the requests that have arrived, from timestamps
 *  the server stamped on the transitions (`WRITERS.towRequests`); it is `null`
 *  — not zero — until one has. "Delayed" is an active request past the ETA the
 *  dispatcher recorded, not arrived yet; a request with no ETA cannot be late
 *  and is not counted as such.
 *
 *  **Route plan.** The open requests (not yet arrived) that carry pickup
 *  coordinates, ordered by `optimiseRoute` from `@salis/contract` — the same
 *  deterministic function the unit tests pin. Distances are great-circle,
 *  straight-line metres: there is no road network in this deployment, and the
 *  response carries `distanceBasis: 'straight_line'` so no screen can present
 *  them as driving distance. Requests without coordinates are counted and
 *  named rather than silently dropped. Capped at `ROUTE_PLAN_MAX_STOPS`, with
 *  the cap reported.
 *
 *  The rules live in `modules/towing/towing.service.ts` and the queries in its
 *  repository.
 */
import type { FastifyInstance } from 'fastify'
import { withTenant } from '../db/tenant'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import * as towing from '../modules/towing/towing.service'
import type { RouteDeps } from './collections'

export function registerTowingRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/towing/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    return withTenant(deps.db, principal, (tx) => towing.summariseTowing(tx))
  })

  app.get('/towing/route-plan', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const { startId } = (request.query ?? {}) as { startId?: string }

    return withTenant(deps.db, principal, (tx) => towing.planTowRoute(tx, startId))
  })
}
