/** Vehicle presence (task 3.8.1) — `GET /vehicle-presence`.
 *
 *  How many of the workshop's vehicles are in the yard, counted by the server
 *  from the job cards: a vehicle is in the workshop while one of its cards is
 *  open (`pending` or `in_progress`). The register's own `status` is a
 *  directory flag a person types, so a count taken from it says what the last
 *  person entered rather than what the workshop is doing — the vehicle
 *  register's «Vehicles in the workshop now» figure reads this route.
 *
 *  The count is over the caller's scope: the query runs inside the caller's
 *  own row-level-security transaction, so a technician sees what their scope
 *  covers and another tenant's vehicles are never counted.
 *
 *  Gated on `vehicles:v` **and** `jobcards:v`: the answer is read from both.
 *  Every role holding the first also holds the second, so no role loses a
 *  screen it could use and nothing is widened. The customer role holds both —
 *  it reads the vehicles and the job cards in its portal — so the route
 *  answers it too; row-level security narrows that answer to the caller's own
 *  rows, which is the rule every other read in this codebase follows.
 *
 *  The rules live in `modules/vehicle-presence/vehicle-presence.service.ts`
 *  and the queries in its repository; this file is HTTP only.
 */
import type { FastifyInstance } from 'fastify'
import { withTenant } from '../db/tenant'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import * as vehiclePresence from '../modules/vehicle-presence/vehicle-presence.service'

export function registerVehiclePresenceRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/vehicle-presence', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')
    requirePermission(principal, 'jobcards', 'v')

    return withTenant(deps.db, principal, (tx) => vehiclePresence.presence(tx))
  })
}