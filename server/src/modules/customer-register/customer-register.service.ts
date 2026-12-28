/** The staff customer list (BOARD-011): which customers the page holds, what
 *  is said about each, and the figures above it.
 *
 *  The queries live in `customer-register.repository.ts`. The route decides
 *  what the caller may read and passes it in as `Sight`; anything outside it is
 *  not queried and comes back null. Read-only, so nothing here is audited.
 */
import {
  ACTIVE_CUSTOMER_DAYS,
  tierFor,
  type CustomerRegisterFacts,
  type CustomerRegisterFigures,
  type CustomerRegisterQuery,
} from '@salis/contract'
import { orgTimeZoneForCaller } from '../../db/org-timezone'
import type { Principal, Tx } from '../../db/tenant'
import type { ListResult } from '../../query'
import { readTiers } from '../loyalty/loyalty.service'
import * as repo from './customer-register.repository'

/** What the caller may read about a customer. */
export interface Sight {
  contact: boolean
  vehicles: boolean
  /** Every job card, not only the caller's own: a technician's few cards would
   *  make a regular customer look absent. */
  visits: boolean
  invoices: boolean
  loyalty: boolean
}

type Listed = { row: Record<string, unknown>; facts: CustomerRegisterFacts }

export async function listPage(
  tx: Tx,
  input: CustomerRegisterQuery,
  sight: Sight,
): Promise<{ rows: Listed[]; page: ListResult['page'] }> {
  const found = await repo.listCustomers(tx, input, { contact: sight.contact, plates: sight.vehicles })
  const ids = found.rows.map((row) => String(row.id))

  const cars = new Map(
    (sight.vehicles ? await repo.vehiclesOf(tx, ids) : []).map((row) => [row.customerId, row]),
  )
  const due = sight.vehicles ? await repo.dueAmong(tx, ids) : null
  const visits = new Map((sight.visits ? await repo.visitsOf(tx, ids) : []).map((row) => [row.customerId, row]))
  const balances = new Map(
    (sight.invoices ? await repo.balancesOf(tx, ids) : []).map((row) => [row.customerId, Number(row.balance)]),
  )
  const tiers = sight.loyalty && ids.length > 0 ? await readTiers(tx) : []
  const points = new Map(
    (tiers.length > 0 ? await repo.lifetimePointsOf(tx, ids) : []).map((row) => [row.customer_id, Number(row.lifetime)]),
  )

  return {
    page: found.page,
    rows: found.rows.map((row) => {
      const id = String(row.id)
      const car = cars.get(id)
      const visit = visits.get(id)
      const lifetime = points.get(id)
      return {
        row,
        facts: {
          vehicleCount: sight.vehicles ? (car?.count ?? 0) : null,
          firstVehicle: car ? { plate: car.plate, makeModel: car.makeModel } : null,
          lastVisitAt: visit ? new Date(visit.lastVisitAt).toISOString() : null,
          visitsKnown: sight.visits,
          inShop: sight.visits ? Boolean(visit?.inShop) : null,
          serviceDue: due ? due.has(id) : null,
          balanceHalalas: sight.invoices ? (balances.get(id) ?? 0) : null,
          loyaltyTier: lifetime === undefined ? null : (tierFor(lifetime, tiers)?.name ?? null),
        },
      }
    }),
  }
}

export async function figures(tx: Tx, principal: Principal, sight: Sight): Promise<CustomerRegisterFigures> {
  const timeZone = await orgTimeZoneForCaller(tx, principal)
  const counts = await repo.figures(tx, { timeZone, activeDays: ACTIVE_CUSTOMER_DAYS })
  return {
    customers: counts.customers,
    individuals: counts.individuals,
    corporate: counts.corporate,
    addedThisMonth: counts.added_this_month,
    corporateVehicles: sight.vehicles ? counts.corporate_vehicles : null,
    activeCustomers: sight.visits ? counts.active : null,
    serviceDue: sight.vehicles ? counts.due : null,
    withBalance: sight.invoices ? counts.owing : null,
  }
}
