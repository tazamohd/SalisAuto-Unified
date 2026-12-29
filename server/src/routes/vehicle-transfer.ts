/** A car changes hands (BOARD-014).
 *
 *    POST /vehicles/:id/transfer-owner   { customerId, date }
 *
 *  `vehicles:e`, staff only: a customer cannot give a car away in the portal.
 *  The rules live in `modules/vehicle-transfer/vehicle-transfer.service.ts`.
 */
import type { FastifyInstance } from 'fastify'
import { vehicleTransferOwner } from '@salis/contract'
import { withTenant } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import * as transfer from '../modules/vehicle-transfer/vehicle-transfer.service'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import { parseBody, requireStaff } from './crm-loyalty-common'

export function registerVehicleTransferRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.post('/vehicles/:id/transfer-owner', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'e')
    requireStaff(principal)
    const { id } = request.params as { id: string }
    const input = parseBody(vehicleTransferOwner, request.body, 'The transfer needs a new owner and a date.')
    return withTenant(deps.db, principal, (tx) => transfer.transferOwner(tx, principal, id, input, metaOf(request)))
  })
}
