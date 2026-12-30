/** Vehicle Health Monitoring (BLK-013) — `GET /vehicle-health`.
 *
 *  One health band per vehicle, derived by `vehicleHealthBandOf` in
 *  `@salis/contract` from what this system actually recorded (the rule and its
 *  reasons are stated there):
 *
 *  - the findings on the vehicle's most recent **inspected** job card
 *    (`inspection_findings` via `job_cards.vehicle_id`), and
 *  - uncleared OBD trouble codes (`obd_dtc_readings`) on a device whose plate
 *    matches the vehicle's — `obd_devices` carries a plate and a VIN label but
 *    no vehicle id, and the seeded VIN labels are not valid VINs, so the plate
 *    (compared without spaces, case-insensitively) is the one join available.
 *
 *  The band counts are over **every** vehicle in the caller's scope (§A10);
 *  the rows are the worst-first first `ROW_LIMIT`, with `truncated` saying so.
 *  Every read runs under the caller's own RLS, so a technician's `own` scope,
 *  a manager's branch and another tenant's rows all narrow here exactly as they
 *  do on the collections.
 *
 *  **Not measured, and flagged as such:** service due-ness (no service interval
 *  or schedule exists anywhere in the schema — `daysSinceService` is a fact,
 *  not a verdict), continuous telemetry (OBD readings are point-in-time scans,
 *  and the bridge itself is unconfigured by default), and any percentage
 *  score.
 *
 *  Gated on `vehicles:v` **and** `jobcards:v`: the answer is read from both.
 *  Every role holding the first also holds the second, so no role loses a
 *  screen it could use, and nothing is widened.
 *
 *  The rules live in `modules/vehicle-health/vehicle-health.service.ts` and the
 *  query in its repository; this file checks the grants and answers.
 */
import type { FastifyInstance } from 'fastify'
import { withTenant } from '../db/tenant'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import * as vehicleHealth from '../modules/vehicle-health/vehicle-health.service'

export function registerVehicleHealthRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/vehicle-health', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')
    requirePermission(principal, 'jobcards', 'v')

    return withTenant(deps.db, principal, (tx) => vehicleHealth.assessFleetHealth(tx, principal))
  })
}
