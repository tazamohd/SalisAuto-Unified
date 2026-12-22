/** VIN Decoder (BLK-013) — decode a VIN offline, log the decode, and write a
 *  decoded VIN onto a real vehicle.
 *
 *  The decode itself is `decodeVin` in `@salis/contract`: pure, offline, the
 *  same function the screen runs, so the logged result and the one on screen
 *  cannot disagree.
 *
 *  Beside it, `POST /vin/decode` reports what the deployment's VIN service
 *  (`integrations/vin-service.ts`) says about model, body and engine. With no
 *  service selected — the default — no VIN leaves this server and the answer
 *  says `service.state: 'unconfigured'`. The lookup runs before the tenant
 *  transaction opens, so a slow provider never holds one, and its failure
 *  never fails the decode: the offline result is complete without it. What
 *  the service says is returned, not logged to `vin_decodes` and not written
 *  onto a vehicle.
 *
 *    POST /vin/decode                         decode + log (vehicles:c)
 *    GET  /vin/decodes/summary                log totals   (vehicles:v)
 *    POST /vin/decodes/:id/save-to-vehicle    VIN → vehicle (vehicles:e)
 *
 *  `c` for a decode because it writes a log row; the roles that register
 *  vehicles (owner, manager, advisor, frontdesk, test) are the ones that hold
 *  it. Nothing in the matrix moves.
 *
 *  The summary is an endpoint for the §A10 reason: "decoded today" and
 *  matched/unmatched are counts over every logged decode, and the list caps a
 *  page at 200.
 *
 *  Saving writes only `vehicles.vin`. The offline decoder does not read the
 *  VDS (see the contract) and the service's model name is not persisted, so
 *  nothing is written into `make_model`: the vehicle's own is left as its
 *  owner recorded it. A structurally
 *  invalid VIN, or one whose mandatory check digit fails, is refused; a VIN
 *  another vehicle already carries is a 409 from the unique index, and a
 *  vehicle that already carries a *different* VIN is refused rather than
 *  silently overwritten.
 *
 *  The rules live in `modules/vin/vin.service.ts` and the queries in its
 *  repository; this file parses, checks the grant and presents.
 */
import type { FastifyInstance } from 'fastify'
import { decodeVin, vinDecodeBody, vinSaveToVehicleBody } from '@salis/contract'
import { lookupVinDetails, unconfiguredVinService, type VinService } from '../integrations/vin-service'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'
import * as vin from '../modules/vin/vin.service'

function decodesDef() {
  const def = collectionByKey('vinDecodes')
  if (!def) throw new Error('collection "vinDecodes" is not registered')
  return def
}

function vehiclesDef() {
  const def = collectionByKey('vehicles')
  if (!def) throw new Error('collection "vehicles" is not registered')
  return def
}

export interface VinRouteDeps extends RouteDeps {
  /** The external VIN service. Absent means unconfigured: offline only. */
  vinService?: VinService
}

export function registerVinRoutes(app: FastifyInstance, deps: VinRouteDeps): void {
  const vinService = deps.vinService ?? unconfiguredVinService

  app.post('/vin/decode', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'c')
    const parsed = vinDecodeBody.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid VIN.', issue?.path.join('.'))
    }
    const decoded = decodeVin(parsed.data.vin)
    if (decoded.vin.length === 0) throw badRequest('Enter a VIN to decode.', 'vin')
    const service = await lookupVinDetails(vinService, decoded, request.log)

    const created = await withTenant(deps.db, principal, async (tx) => {
      const row = await vin.recordVinDecode(tx, principal, decoded, metaOf(request))
      return { log: presentRow(decodesDef(), principal, row as unknown as Record<string, unknown>), decode: decoded, service }
    })

    reply.code(201)
    return created
  })

  app.get('/vin/decodes/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')
    return withTenant(deps.db, principal, (tx) => vin.decodeLogTotals(tx))
  })

  app.post('/vin/decodes/:id/save-to-vehicle', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'e')
    const parsed = vinSaveToVehicleBody.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid request.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const saved = await vin.writeDecodedVinToVehicle(tx, principal, id, parsed.data.vehicleId, metaOf(request))
      return {
        log: presentRow(decodesDef(), principal, saved.decode as unknown as Record<string, unknown>),
        vehicle: presentRow(vehiclesDef(), principal, saved.vehicle as unknown as Record<string, unknown>),
      }
    })
  })
}
