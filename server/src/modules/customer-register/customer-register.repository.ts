/** The staff customer list: every query behind `GET /customer-register` and
 *  its figures.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`), so every
 *  row is one the caller's row-level security admits. A technician is narrowed
 *  further, to the customers of their own jobs. A related table is asked
 *  once for the whole set (`id in (select …)`), never once per customer.
 */
import { and, desc, eq, ilike, inArray, isNull, ne, notInArray, or, sql, type SQL } from 'drizzle-orm'
import {
  INVOICE_PAYABLE_STATUSES,
  SERVICE_NEAR_DAYS,
  SERVICE_NEAR_KM,
  normalizePhone,
  plateKey,
  type CustomerRegisterView,
} from '@salis/contract'
import {
  customerFeedback,
  customers,
  declinedJobs,
  invoices,
  jobCards,
  loyaltyEntries,
  marketingConsentRecords,
  portalContactPrefs,
  serviceReminders,
  users,
  vehicles,
} from '../../db/schema'
import type { Principal, Tx } from '../../db/tenant'
import { listRows, type ListResult } from '../../query'
import { collectionByKey } from '../../registry'
import { assignedCustomers, assignedVehicles, onAssignedVehicles } from '../collections/own-scope.repository'

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/** The vehicle is with the workshop until it is delivered: a finished car
 *  waiting to be collected is still in the shop. */
export const IN_SHOP = sql`('pending', 'in_progress', 'completed')`

const PAYABLE = sql`(${sql.join(INVOICE_PAYABLE_STATUSES.map((status) => sql`${status}`), sql`, `)})`

/** A reminder that is due, whether or not the reminder list's sweep has marked
 *  it yet: the same two bounds as `sweepDueServiceReminders`. */
export const REMINDER_DUE = sql`r.deleted_at is null and (
  r.status = 'due'
  or (r.status = 'pending' and (r.due_date <= (now() at time zone 'utc')::date or r.due_km <= v.mileage_km)))`

/** `and …` on an aliased vehicle, keeping the cars the caller may see: an
 *  assigned customer's other cars are no job of theirs. */
const andTheirCar = (tx: Tx, principal: Principal): SQL => {
  const mine = onAssignedVehicles(tx, principal, sql`v.id`)
  return mine ? sql`and ${mine}` : sql``
}

const dueCustomers = (tx: Tx, principal: Principal) => sql`
  select v.customer_id
    from ${serviceReminders} r
    join ${vehicles} v on v.id = r.vehicle_id and v.deleted_at is null
   where v.customer_id is not null and ${REMINDER_DUE} ${andTheirCar(tx, principal)}`

const owingCustomers = sql`
  select i.customer_id
    from ${invoices} i
   where i.deleted_at is null and i.customer_id is not null and i.status in ${PAYABLE}
   group by i.customer_id
  having sum(i.total_halalas - i.paid_halalas - i.credit_applied_halalas) > 0`

/* ──────────────────────────────────────────────────────────────── the page */

function viewCondition(tx: Tx, principal: Principal, view: CustomerRegisterView): SQL | undefined {
  switch (view) {
    case 'individual':
    case 'fleet':
      return eq(customers.type, view)
    case 'due':
      return sql`${customers.id} in (${dueCustomers(tx, principal)})`
    case 'balance':
      return sql`${customers.id} in (${owingCustomers})`
    default:
      return undefined
  }
}

/** Name, email, mobile and plate. `contact` and `plates` are what the caller
 *  may read: a search must not confirm a number the list would hide. */
function searchCondition(
  tx: Tx,
  principal: Principal,
  q: string,
  see: { contact: boolean; plates: boolean },
): SQL | undefined {
  const term = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
  const matches: (SQL | undefined)[] = [ilike(customers.name, term)]
  if (see.contact) {
    matches.push(ilike(customers.email, term), ilike(customers.phone, term))
    const phone = normalizePhone(q)
    if (phone) matches.push(eq(customers.phoneKey, phone))
  }
  if (see.plates) {
    /* By the key the database keeps for each plate, so `ruh-4821` and one
     * typed in Arabic digits find `RUH 4821`. */
    const key = plateKey(q)
    if (key) {
      const plate = `%${key.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
      matches.push(sql`${customers.id} in (
        select v.customer_id from ${vehicles} v
         where v.deleted_at is null and v.customer_id is not null
           and v.plate_key like ${plate} ${andTheirCar(tx, principal)})`)
    }
  }
  return or(...matches)
}

export function listCustomers(
  tx: Tx,
  principal: Principal,
  input: { page: number; pageSize: number; q?: string; view: CustomerRegisterView },
  see: { contact: boolean; plates: boolean },
): Promise<ListResult> {
  const extra = [
    assignedCustomers(tx, principal),
    viewCondition(tx, principal, input.view),
    input.q ? searchCondition(tx, principal, input.q, see) : undefined,
  ].filter((condition): condition is SQL => condition !== undefined)
  return listRows(
    tx,
    collectionByKey('customers')!,
    { page: input.page, pageSize: input.pageSize, includeDeleted: false },
    { extra },
  )
}

/* ─────────────────────────────────────────────── what is said about a row */

export async function vehiclesOf(tx: Tx, principal: Principal, ids: readonly string[]) {
  if (ids.length === 0) return []
  return tx
    .select({
      customerId: vehicles.customerId,
      count: sql<number>`count(*)::int`,
      plate: sql<string>`(array_agg(${vehicles.plate} order by ${vehicles.createdAt}, ${vehicles.id}))[1]`,
      makeModel: sql<string>`(array_agg(${vehicles.makeModel} order by ${vehicles.createdAt}, ${vehicles.id}))[1]`,
    })
    .from(vehicles)
    .where(and(inArray(vehicles.customerId, [...ids]), isNull(vehicles.deletedAt), assignedVehicles(tx, principal)))
    .groupBy(vehicles.customerId)
}

/** A cancelled job is not a visit: the car may never have come in. */
export async function visitsOf(tx: Tx, ids: readonly string[]) {
  if (ids.length === 0) return []
  return tx
    .select({
      customerId: jobCards.customerId,
      lastVisitAt: sql<string | Date>`max(${jobCards.createdAt})`,
      inShop: sql<boolean>`bool_or(${jobCards.status} in ${IN_SHOP})`,
    })
    .from(jobCards)
    .where(and(inArray(jobCards.customerId, [...ids]), isNull(jobCards.deletedAt), ne(jobCards.status, 'cancelled')))
    .groupBy(jobCards.customerId)
}

export async function balancesOf(tx: Tx, ids: readonly string[]) {
  if (ids.length === 0) return []
  return tx
    .select({
      customerId: invoices.customerId,
      balance: sql<string | number>`sum(${invoices.totalHalalas} - ${invoices.paidHalalas} - ${invoices.creditAppliedHalalas})::bigint`,
    })
    .from(invoices)
    .where(
      and(
        inArray(invoices.customerId, [...ids]),
        isNull(invoices.deletedAt),
        inArray(invoices.status, [...INVOICE_PAYABLE_STATUSES]),
      ),
    )
    .groupBy(invoices.customerId)
}

export async function dueAmong(tx: Tx, principal: Principal, ids: readonly string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set()
  const found = await tx
    .select({ id: customers.id })
    .from(customers)
    .where(and(inArray(customers.id, [...ids]), sql`${customers.id} in (${dueCustomers(tx, principal)})`))
  return new Set(found.map((row) => row.id))
}

/** Points earned net of the reversals of earns, as the loyalty ledger counts
 *  them (`ledgerTotals`). */
export async function lifetimePointsOf(tx: Tx, ids: readonly string[]) {
  if (ids.length === 0) return []
  return rows<{ customer_id: string; lifetime: string | number }>(
    tx,
    sql`
      select e.customer_id,
             (coalesce(sum(e.points) filter (where e.kind = 'earn'), 0)
               + coalesce(sum(e.points) filter (where e.kind = 'reversal' and o.kind = 'earn'), 0))::bigint as lifetime
        from ${loyaltyEntries} e
        left join ${loyaltyEntries} o on o.id = e.reverses_entry_id
       where e.customer_id in (${sql.join(ids.map((id) => sql`${id}`), sql`, `)})
       group by e.customer_id
    `,
  )
}

/* ───────────────────────────────────────────────────────────── the figures */

export interface FigureCounts {
  customers: number
  individuals: number
  corporate: number
  added_this_month: number
  corporate_vehicles: number
  active: number
  due: number
  owing: number
}

export async function figures(
  tx: Tx,
  principal: Principal,
  input: { timeZone: string; activeDays: number },
): Promise<FigureCounts> {
  const mine = assignedCustomers(tx, principal)
  const [row] = await rows<FigureCounts>(
    tx,
    sql`
      with c as (select id, type, created_at from ${customers} where deleted_at is null ${mine ? sql`and ${mine}` : sql``})
      select
        count(*)::int                                          as customers,
        count(*) filter (where c.type = 'individual')::int     as individuals,
        count(*) filter (where c.type = 'fleet')::int          as corporate,
        count(*) filter (where c.created_at >=
          date_trunc('month', now() at time zone ${input.timeZone}) at time zone ${input.timeZone})::int as added_this_month,
        (select count(*)::int from ${vehicles} v
          where v.deleted_at is null and v.customer_id in (select id from c where type = 'fleet') ${andTheirCar(tx, principal)}) as corporate_vehicles,
        count(*) filter (where c.id in (
          select j.customer_id from ${jobCards} j
           where j.deleted_at is null and j.customer_id is not null and j.status <> 'cancelled'
             and j.created_at >= now() - make_interval(days => ${input.activeDays})))::int as active,
        count(*) filter (where c.id in (${dueCustomers(tx, principal)}))::int as due,
        count(*) filter (where c.id in (${owingCustomers}))::int as owing
      from c
    `,
  )
  return row!
}

/* ──────────────────────────────────────────────── one customer's profile */

/** How much of each history the profile's activity carries. */
const HISTORY_LIMIT = 50

/** The customer, when the caller may read them. */
export async function findCustomer(tx: Tx, principal: Principal, id: string) {
  const [row] = await tx
    .select({ id: customers.id, orgId: customers.orgId })
    .from(customers)
    .where(and(eq(customers.id, id), isNull(customers.deletedAt), assignedCustomers(tx, principal)))
    .limit(1)
  return row
}

/** What the customer chose in the portal, by their login. */
export async function contactChoicesOf(tx: Tx, id: string) {
  const [row] = await tx
    .select({
      language: portalContactPrefs.preferredLanguage,
      whatsapp: portalContactPrefs.notifyWhatsapp,
      sms: portalContactPrefs.notifySms,
      email: portalContactPrefs.notifyEmail,
    })
    .from(portalContactPrefs)
    .innerJoin(users, and(eq(users.orgId, portalContactPrefs.orgId), eq(users.id, portalContactPrefs.userId)))
    .where(and(eq(users.customerId, id), isNull(users.deletedAt), isNull(portalContactPrefs.deletedAt)))
    .orderBy(desc(portalContactPrefs.updatedAt))
    .limit(1)
  return row
}

/** Their newest marketing decision on each channel. The records are
 *  append-only, so an older grant never outranks a later withdrawal. */
export function marketingDecisionsOf(tx: Tx, id: string) {
  return tx
    .selectDistinctOn([marketingConsentRecords.channel], {
      channel: marketingConsentRecords.channel,
      decision: marketingConsentRecords.decision,
      createdAt: marketingConsentRecords.createdAt,
    })
    .from(marketingConsentRecords)
    .where(eq(marketingConsentRecords.customerId, id))
    .orderBy(marketingConsentRecords.channel, desc(marketingConsentRecords.createdAt), desc(marketingConsentRecords.id))
}

/** As in the list, a cancelled job is not a visit. */
export async function visitCountOf(tx: Tx, id: string): Promise<number> {
  const [row] = await tx
    .select({ count: sql<number>`count(*)::int` })
    .from(jobCards)
    .where(and(eq(jobCards.customerId, id), isNull(jobCards.deletedAt), ne(jobCards.status, 'cancelled')))
  return row?.count ?? 0
}

/** The mean of the invoices that billed them: a draft was never issued, and a
 *  cancelled or rejected one bills nobody. */
export async function averageInvoiceOf(tx: Tx, id: string): Promise<number | null> {
  const [row] = await tx
    .select({ average: sql<string | null>`round(avg(${invoices.totalHalalas}))::bigint` })
    .from(invoices)
    .where(
      and(
        eq(invoices.customerId, id),
        isNull(invoices.deletedAt),
        notInArray(invoices.status, ['draft', 'cancelled', 'rejected']),
      ),
    )
  return row?.average == null ? null : Number(row.average)
}

export interface ProfileVehicleRow {
  id: string
  in_shop: boolean
  reminder_id: string | null
  service_type: string | null
  due_km: number | null
  due_date: string | null
  km_left: number | null
  due: boolean | null
}

/** Their live vehicles, each with whether it is in the shop and the one
 *  reminder that is due or near: a due one first, then the soonest. */
export async function profileVehiclesOf(tx: Tx, principal: Principal, id: string): Promise<ProfileVehicleRow[]> {
  return rows<ProfileVehicleRow>(
    tx,
    sql`
      select v.id,
             exists (select 1 from ${jobCards} j
                      where j.vehicle_id = v.id and j.deleted_at is null and j.status in ${IN_SHOP}) as in_shop,
             n.id as reminder_id, n.service_type, n.due_km, n.due_date::text as due_date,
             (n.due_km - v.mileage_km)::int as km_left, n.is_due as due
        from ${vehicles} v
        left join lateral (
          select r.id, r.service_type, r.due_km, r.due_date, coalesce(${REMINDER_DUE}, false) as is_due
            from ${serviceReminders} r
           where r.vehicle_id = v.id
             and (${REMINDER_DUE}
               or (r.deleted_at is null and r.status = 'pending'
                   and (r.due_km - v.mileage_km <= ${SERVICE_NEAR_KM}
                     or r.due_date <= (now() at time zone 'utc')::date + ${SERVICE_NEAR_DAYS}::int)))
           order by is_due desc, r.due_date nulls last, r.due_km nulls last, r.id
           limit 1
        ) n on true
       where v.customer_id = ${id} and v.deleted_at is null ${andTheirCar(tx, principal)}
       order by v.created_at, v.id
    `,
  )
}

export async function declinedOf(tx: Tx, id: string) {
  return tx
    .select({
      id: declinedJobs.id,
      description: declinedJobs.description,
      vehicleLabel: declinedJobs.vehicleLabel,
      valueHalalas: declinedJobs.valueHalalas,
      declinedAt: declinedJobs.declinedAt,
      estimateId: declinedJobs.estimateId,
    })
    .from(declinedJobs)
    .where(and(eq(declinedJobs.customerId, id), isNull(declinedJobs.deletedAt)))
    .orderBy(desc(declinedJobs.declinedAt), desc(declinedJobs.id))
    .limit(HISTORY_LIMIT)
}

export async function reviewsOf(tx: Tx, id: string) {
  return tx
    .select({
      id: customerFeedback.id,
      rating: customerFeedback.rating,
      comment: customerFeedback.comment,
      createdAt: customerFeedback.createdAt,
    })
    .from(customerFeedback)
    .where(and(eq(customerFeedback.customerId, id), isNull(customerFeedback.deletedAt)))
    .orderBy(desc(customerFeedback.createdAt), desc(customerFeedback.id))
    .limit(HISTORY_LIMIT)
}
