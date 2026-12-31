/** The staff vehicle list (BOARD-013): which vehicles the page holds, what is
 *  said about each, and the figures above it.
 *
 *  The queries live in `vehicle-register.repository.ts`. The route decides what
 *  the caller may read and passes it in as `Sight`; anything outside it is not
 *  queried and comes back null. Read-only, so nothing here is audited.
 */
import type { VehicleRegisterFacts, VehicleRegisterFigures, VehicleRegisterQuery } from '@salis/contract'
import { orgTimeZoneForCaller } from '../../db/org-timezone'
import type { Principal, Tx } from '../../db/tenant'
import type { ListResult } from '../../query'
import * as repo from './vehicle-register.repository'

/** What the caller may read about a vehicle beyond its own row. */
export interface Sight {
  /** Every customer, so that whose car it is can be said. */
  owners: boolean
  /** Every job card, not only the caller's own: a technician's few cards would
   *  make a regular car look absent. */
  visits: boolean
  /** Every booking. */
  bookings: boolean
}

type Listed = { row: Record<string, unknown>; facts: VehicleRegisterFacts }

export async function listPage(
  tx: Tx,
  principal: Principal,
  input: VehicleRegisterQuery,
  sight: Sight,
): Promise<{ rows: Listed[]; page: ListResult['page'] }> {
  const found = await repo.listVehicles(tx, principal, input)
  const ids = found.rows.map((row) => String(row.id))
  const byVehicle = <T extends { vehicle_id: string }>(list: T[]) => new Map(list.map((item) => [item.vehicle_id, item]))

  const fleet = sight.owners ? await repo.fleetAmong(tx, ids) : null
  const visits = byVehicle(sight.visits ? await repo.visitsOf(tx, ids) : [])
  const bookings = byVehicle(
    sight.bookings ? await repo.bookingsTodayOf(tx, ids, await orgTimeZoneForCaller(tx, principal)) : [],
  )
  const services = byVehicle(await repo.nextServicesOf(tx, ids))
  const papers = byVehicle(await repo.papersOf(tx, ids))

  return {
    page: found.page,
    rows: found.rows.map((row) => {
      const id = String(row.id)
      const visit = visits.get(id)
      const service = services.get(id)
      const paper = papers.get(id)
      return {
        row,
        facts: {
          fleet: fleet ? fleet.has(id) : null,
          inShop: sight.visits ? Boolean(visit?.in_shop) : null,
          waitingForParts: sight.visits ? Boolean(visit?.waiting_for_parts) : null,
          lastVisitAt: visit ? new Date(visit.last_visit_at).toISOString() : null,
          bookedTodayMinute: bookings.get(id)?.start_minute ?? null,
          nextService: service
            ? {
                serviceType: service.service_type,
                dueKm: service.due_km,
                dueDate: service.due_date,
                state: service.is_due ? 'due' : service.is_near ? 'near' : 'later',
              }
            : null,
          paper: paper ? { kind: paper.kind, expiryDate: paper.expiry_date, expired: paper.expired } : null,
        },
      }
    }),
  }
}

export async function figures(tx: Tx, principal: Principal, sight: Sight): Promise<VehicleRegisterFigures> {
  const counts = await repo.figures(tx, principal)
  return {
    vehicles: counts.vehicles,
    inactive: counts.inactive,
    fleet: sight.owners ? counts.fleet : null,
    individuals: sight.owners ? counts.vehicles - counts.fleet : null,
    ownerless: sight.owners ? counts.ownerless : null,
    inShop: sight.visits ? counts.in_shop : null,
    inBay: sight.visits ? counts.in_bay : null,
    serviceDue: counts.due,
    papersExpiring: counts.papers,
  }
}
