/** The staff vehicle list (BOARD-013).
 *
 *    GET /vehicle-register          one page of vehicles, with what is said about each
 *    GET /vehicle-register/figures  the figures over every vehicle in scope
 *
 *  Both need `vehicles:v`, which also covers a vehicle's reminders and papers.
 *  The rest follows the grant that owns it: whose car it is `customers:v`,
 *  visits and the shop `jobcards:v`, today's booking `appointments:v`. Without
 *  the grant the value is null, and the views built on one (`fleet`,
 *  `ownerless`, `shop`) are refused. A technician's scope holds only their own cards, so for
 *  them these are unknown rather than "no". Staff only: a customer reads their
 *  own cars in the portal.
 *
 *  The vehicle row itself goes through `presentRow`, the collection's own
 *  presenter and redaction, as on `GET /vehicles`.
 */
import type { FastifyInstance } from 'fastify'
import {
  vehicleRegisterQuery,
  type VehicleRegisterFigures,
  type VehicleRegisterPage,
  type VehicleRegisterRow,
} from '@salis/contract'
import { notePlatformRead } from '../audit/platform-reads'
import { withTenant, type Principal } from '../db/tenant'
import { principalOf } from '../http/context'
import { badRequest, forbidden } from '../http/errors'
import * as reminders from '../modules/service-reminders/service-reminders.service'
import * as vehicleRegister from '../modules/vehicle-register/vehicle-register.service'
import type { Notifier } from '../notifications/events'
import { collectionByKey } from '../registry'
import { hasPermission, requirePermission } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'
import { requireStaff } from './crm-loyalty-common'

export interface VehicleRegisterDeps extends RouteDeps {
  notifier?: Notifier
}

function sightOf(principal: Principal): vehicleRegister.Sight {
  const everything = principal.scope !== 'own' && principal.scope !== 'assigned'
  return {
    owners: everything && hasPermission(principal, 'customers', 'v'),
    visits: everything && hasPermission(principal, 'jobcards', 'v'),
    bookings: everything && hasPermission(principal, 'appointments', 'v'),
  }
}

export function registerVehicleRegisterRoutes(app: FastifyInstance, deps: VehicleRegisterDeps): void {
  app.get('/vehicle-register', async (request): Promise<VehicleRegisterPage> => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')
    requireStaff(principal)
    const parsed = vehicleRegisterQuery.safeParse(request.query ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid list query.', issue?.path.join('.'))
    }
    const sight = sightOf(principal)
    const { view } = parsed.data
    if (((view === 'fleet' || view === 'ownerless') && !sight.owners) || (view === 'shop' && !sight.visits)) {
      throw forbidden({
        en: 'Your role cannot narrow the vehicle list this way.',
        ar: 'لا يتيح دورك تصفية قائمة المركبات بهذه الطريقة.',
      })
    }

    const def = collectionByKey('vehicles')!
    return withTenant(deps.db, principal, async (tx) => {
      const found = await vehicleRegister.listPage(tx, principal, parsed.data, sight)
      notePlatformRead(request, def.entity, found.rows.map((item) => item.row))
      return {
        page: found.page,
        rows: found.rows.map((item) => ({
          ...(presentRow(def, principal, item.row) as Omit<VehicleRegisterRow, 'facts'>),
          facts: item.facts,
        })),
      }
    })
  })

  app.get('/vehicle-register/figures', async (request): Promise<VehicleRegisterFigures> => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')
    requireStaff(principal)
    /* As every reader of reminders does: a passed date is observed when
     * somebody looks, and the people who follow it up are told then. */
    const crossed = await withTenant(deps.db, principal, (tx) => reminders.sweepDue(tx, principal))
    await reminders.fileDueNotifications(deps.notifier, crossed)
    return withTenant(deps.db, principal, (tx) => vehicleRegister.figures(tx, principal, sightOf(principal)))
  })
}
