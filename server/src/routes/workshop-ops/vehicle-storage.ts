/** Vehicle & tyre storage — check-in, release and the storage summary
 *  (BLK-013 wave 2 · pack AC).
 *
 *  `Vehicle-Storage` was a zero-stat kit. Slots are a generic collection
 *  (`storageSlots`); a stay is written here, because checking in has to lock
 *  the slot and releasing has to compute the fee.
 *
 *  **Money.** A slot carries a daily rate in halalas; the rate is copied onto
 *  the stay at check-in so a later rate change never re-prices a car already
 *  stored. At release the fee is `storageFeeHalalas` — every started day
 *  counts, integer halalas in and out. The fee is a RECORDED charge: nothing
 *  here raises an invoice for it, and the summary says so (`invoiced: false`)
 *  rather than letting the figure read as revenue.
 *
 *  **One item per slot, one slot per item.** Checked under a lock here, and
 *  backed by partial unique indexes in 0029, so two counters cannot put two
 *  cars in one slot or one car in two.
 *
 *  Gated on `vehicles`: `c` to check in, `e` to release, `v` to read — the
 *  counter roles (advisor/frontdesk `vce`) that receive and return cars.
 *
 *  The rules live in `modules/vehicle-storage/vehicle-storage.service.ts`, the
 *  queries in `modules/vehicle-storage/vehicle-storage.repository.ts`.
 */
import type { FastifyInstance } from 'fastify'
import { storageCheckInBody } from '@salis/contract'
import { withTenant } from '../../db/tenant'
import { metaOf, principalOf } from '../../http/context'
import { requirePermission } from '../../security/permissions'
import { presentRow, type RouteDeps } from '../collections'
import * as storage from '../../modules/vehicle-storage/vehicle-storage.service'
import { def, parseBody } from './shared'

export function registerVehicleStorageRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.post('/vehicle-storage/items', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'c')
    const body = parseBody(storageCheckInBody, request.body, 'Invalid check-in.')

    const created = await withTenant(deps.db, principal, async (tx) => {
      const row = await storage.checkIn(tx, principal, body, metaOf(request))
      return presentRow(def('storedItems'), principal, row as Record<string, unknown>)
    })
    reply.code(201)
    return created
  })

  app.post('/vehicle-storage/items/:id/release', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'e')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const after = await storage.release(tx, principal, id, metaOf(request))
      return presentRow(def('storedItems'), principal, after as Record<string, unknown>)
    })
  })

  app.get('/vehicle-storage/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')
    return withTenant(deps.db, principal, (tx) => storage.summary(tx))
  })
}
