/** The staff customer list (BOARD-011): which customers the page holds, what
 *  is said about each, and the figures above it. And one customer's profile
 *  (BOARD-012).
 *
 *  The queries live in `customer-register.repository.ts`. The route decides
 *  what the caller may read and passes it in as `Sight`; anything outside it is
 *  not queried and comes back null. Read-only, so nothing here is audited.
 */
import {
  ACTIVE_CUSTOMER_DAYS,
  customerNotificationChannel,
  tierFor,
  type CustomerProfile,
  type CustomerRegisterFacts,
  type CustomerRegisterFigures,
  type CustomerRegisterQuery,
} from '@salis/contract'
import { orgTimeZoneForCaller } from '../../db/org-timezone'
import type { Principal, Tx } from '../../db/tenant'
import { notFound } from '../../http/errors'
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
  principal: Principal,
  input: CustomerRegisterQuery,
  sight: Sight,
): Promise<{ rows: Listed[]; page: ListResult['page'] }> {
  const found = await repo.listCustomers(tx, principal, input, { contact: sight.contact, plates: sight.vehicles })
  const ids = found.rows.map((row) => String(row.id))

  const cars = new Map(
    (sight.vehicles ? await repo.vehiclesOf(tx, principal, ids) : []).map((row) => [row.customerId, row]),
  )
  const due = sight.vehicles ? await repo.dueAmong(tx, principal, ids) : null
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
  const counts = await repo.figures(tx, principal, { timeZone, activeDays: ACTIVE_CUSTOMER_DAYS })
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

/** What the profile page may additionally say. */
export interface ProfileSight extends Sight {
  declined: boolean
  /** The value of declined work, an estimate price. */
  prices: boolean
  /** The contact choices the customer made in the portal. */
  contactChoices: boolean
}

/** Everything the profile adds to the customer row, less the messaging state,
 *  which the route knows; and the customer it is about, for the read's audit. */
export async function profile(
  tx: Tx,
  principal: Principal,
  id: string,
  sight: ProfileSight,
): Promise<{ customer: { id: string; orgId: string }; profile: Omit<CustomerProfile, 'messaging'> }> {
  const customer = await repo.findCustomer(tx, principal, id)
  if (!customer) throw notFound('Customer')

  const tiers = sight.loyalty ? await readTiers(tx) : []
  const [points] = tiers.length > 0 ? await repo.lifetimePointsOf(tx, [id]) : []
  const [balance] = sight.invoices ? await repo.balancesOf(tx, [id]) : []
  const cars = sight.vehicles ? await repo.profileVehiclesOf(tx, principal, id) : null
  const declined = sight.declined ? await repo.declinedOf(tx, id) : null
  const choices = sight.contactChoices ? await repo.contactChoicesOf(tx, id) : undefined
  const decisions = new Map((await repo.marketingDecisionsOf(tx, id)).map((row) => [row.channel, row]))
  const reviews = sight.loyalty ? await repo.reviewsOf(tx, id) : null

  return {
    customer,
    profile: {
      loyaltyTier: points ? (tierFor(Number(points.lifetime), tiers)?.name ?? null) : null,
      visits: sight.visits ? await repo.visitCountOf(tx, id) : null,
      averageInvoiceHalalas: sight.invoices ? await repo.averageInvoiceOf(tx, id) : null,
      balanceHalalas: sight.invoices ? Number(balance?.balance ?? 0) : null,
      vehicles:
        cars?.map((car) => ({
          id: car.id,
          inShop: sight.visits ? car.in_shop : null,
          reminder: car.reminder_id
            ? {
                id: car.reminder_id,
                serviceType: car.service_type ?? '',
                dueKm: car.due_km,
                dueDate: car.due_date,
                kmLeft: car.km_left,
                due: Boolean(car.due),
              }
            : null,
        })) ?? null,
      declined:
        declined?.map((row) => ({
          ...row,
          valueHalalas: sight.prices ? Number(row.valueHalalas) : null,
          declinedAt: row.declinedAt.toISOString(),
        })) ?? null,
      reviews: reviews?.map((row) => ({ ...row, createdAt: new Date(row.createdAt).toISOString() })) ?? null,
      contact: sight.contactChoices
        ? {
            language: choices?.language === 'ar' || choices?.language === 'en' ? choices.language : null,
            channels: (['whatsapp', 'sms', 'email'] as const).filter((channel) => choices?.[channel]),
          }
        : null,
      marketing: customerNotificationChannel.options.map((channel) => {
        const latest = decisions.get(channel)
        return {
          channel,
          granted: latest ? latest.decision === 'granted' : null,
          decidedAt: latest ? latest.createdAt.toISOString() : null,
        }
      }),
    },
  }
}
