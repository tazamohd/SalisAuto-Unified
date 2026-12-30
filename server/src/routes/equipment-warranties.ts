/** Equipment warranty summaries (F-169, BLK-004).
 *
 *  The whole-scope board for Warranty Management, computed in SQL over every
 *  row the caller's tenant holds — never a page of rows. The one lifecycle
 *  move (active -> claimed, claimed -> active on withdraw) stays an ordinary
 *  field write on `equipmentWarranties` through the generic collection router,
 *  whose writer derives `claimedAt` server-side and refuses a transition the
 *  contract's `WARRANTY_STATUS_TRANSITIONS` does not allow; this file only
 *  answers the counts.
 *
 *  The rules live in `modules/equipment-warranties/equipment-warranties.service.ts`
 *  and the queries in its repository; this file is HTTP only.
 */
import type { FastifyInstance } from 'fastify'
import { withTenant } from '../db/tenant'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import * as equipmentWarranties from '../modules/equipment-warranties/equipment-warranties.service'
import type { RouteDeps } from './collections'

const MODULE = 'accounting'

export function registerEquipmentWarrantyRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /** `GET /equipment-warranties/summary`
   *
   *  Status totals against the server's own calendar day (Asia/Riyadh, the
   *  product's home zone) and the coverage end date, so the same dataset
   *  yields the same numbers on any screen and in any time zone. `expired`
   *  includes every row whose cover has ended, stored status or not. */
  app.get('/equipment-warranties/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, (tx) => equipmentWarranties.warrantyStatusBoard(tx, principal))
  })
}
