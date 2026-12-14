/** Tyre management — tread measurements and the tyre summary
 *  (BLK-013 wave 2 · pack AC).
 *
 *  Sets and tyres are ordinary generic collections (`tyreSets`, `tyres`). A
 *  tread measurement is not: it is appended to an append-only ledger
 *  (`tyre_measurements`, whose trigger refuses UPDATE and DELETE) and, in the
 *  same transaction, becomes the tyre's current reading. Depth is an integer of
 *  tenths of a millimetre, so `72` is 7.2 mm and no float ever touches it.
 *
 *  Gated on `vehicles:e` OR `jobcards:e`. Tyres belong to the vehicle, so the
 *  counter roles that manage vehicles record them; but tread is measured in the
 *  bay by a technician, who holds `jobcards:e` and only `vehicles:v`. Accepting
 *  either letter lets the person holding the gauge record what it reads without
 *  widening `vehicles` for technicians.
 *
 *  The rules live in `modules/tyres/tyres.service.ts` and the queries in its
 *  repository; this file parses, checks the grant and presents.
 */
import type { FastifyInstance } from 'fastify'
import { tyreMeasurementCreate } from '@salis/contract'
import { withTenant } from '../../db/tenant'
import { metaOf, principalOf } from '../../http/context'
import { requirePermission } from '../../security/permissions'
import { presentRow, type RouteDeps } from '../collections'
import * as tyres from '../../modules/tyres/tyres.service'
import { def, parseBody, requireAnyPermission } from './shared'

export function registerTyreRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.post('/tyres/:id/measurements', async (request, reply) => {
    const principal = principalOf(request)
    requireAnyPermission(principal, [
      ['vehicles', 'e'],
      ['jobcards', 'e'],
    ])
    const body = parseBody(tyreMeasurementCreate, request.body, 'Invalid measurement.')
    const { id } = request.params as { id: string }

    const created = await withTenant(deps.db, principal, async (tx) => {
      const row = await tyres.recordTreadMeasurement(tx, principal, id, body, metaOf(request))
      return presentRow(def('tyreMeasurements'), principal, row as Record<string, unknown>)
    })
    reply.code(201)
    return created
  })

  app.get('/vehicles/tyres/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')
    return withTenant(deps.db, principal, (tx) => tyres.tyreSummary(tx))
  })
}
