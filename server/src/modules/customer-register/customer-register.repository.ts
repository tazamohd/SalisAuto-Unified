/** The staff customer list: every query behind `GET /customer-register` and
 *  its figures.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`), so every
 *  row is one the caller's row-level security admits. A related table is asked
 *  once for the whole set (`id in (select …)`), never once per customer.
 */
import { and, eq, ilike, inArray, isNull, or, sql, type SQL } from 'drizzle-orm'
import { INVOICE_PAYABLE_STATUSES, normalizePhone, type CustomerRegisterView } from '@salis/contract'
import { customers, invoices, jobCards, loyaltyEntries, serviceReminders, vehicles } from '../../db/schema'
import type { Tx } from '../../db/tenant'
import { listRows, type ListResult } from '../../query'
import { collectionByKey } from '../../registry'

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/** The vehicle is with the workshop until it is delivered: a finished car
 *  waiting to be collected is still in the shop. */
const IN_SHOP = sql`('pending', 'in_progress', 'completed')`

const PAYABLE = sql`(${sql.join(INVOICE_PAYABLE_STATUSES.map((status) => sql`${status}`), sql`, `)})`

/** A reminder that is due, whether or not the reminder list's sweep has marked
 *  it yet: the same two bounds as `sweepDueServiceReminders`. */
const REMINDER_DUE = sql`r.deleted_at is null and (
  r.status = 'due'
  or (r.status = 'pending' and (r.due_date <= (now() at time zone 'utc')::date or r.due_km <= v.mileage_km)))`

const dueCustomers = sql`
  select v.customer_id
    from ${serviceReminders} r
    join ${vehicles} v on v.id = r.vehicle_id and v.deleted_at is null
   where v.customer_id is not null and ${REMINDER_DUE}`

const owingCustomers = sql`
  select i.customer_id
    from ${invoices} i
   where i.deleted_at is null and i.customer_id is not null and i.status in ${PAYABLE}
   group by i.customer_id
  having sum(i.total_halalas - i.paid_halalas - i.credit_applied_halalas) > 0`

/* ──────────────────────────────────────────────────────────────── the page */

function viewCondition(view: CustomerRegisterView): SQL | undefined {
  switch (view) {
    case 'individual':
    case 'fleet':
      return eq(customers.type, view)
    case 'due':
      return sql`${customers.id} in (${dueCustomers})`
    case 'balance':
      return sql`${customers.id} in (${owingCustomers})`
    default:
      return undefined
  }
}

/** Name, email, mobile and plate. `contact` and `plates` are what the caller
 *  may read: a search must not confirm a number the list would hide. */
function searchCondition(q: string, see: { contact: boolean; plates: boolean }): SQL | undefined {
  const term = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
  const matches: (SQL | undefined)[] = [ilike(customers.name, term)]
  if (see.contact) {
    matches.push(ilike(customers.email, term), ilike(customers.phone, term))
    const phone = normalizePhone(q)
    if (phone) matches.push(eq(customers.phoneKey, phone))
  }
  if (see.plates) {
    /* Spaces are ignored, so `RUH4821` finds `RUH 4821`. */
    const compact = q.replace(/\s+/g, '')
    if (compact) {
      const plate = `%${compact.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
      matches.push(sql`${customers.id} in (
        select v.customer_id from ${vehicles} v
         where v.deleted_at is null and v.customer_id is not null
           and replace(v.plate, ' ', '') ilike ${plate})`)
    }
  }
  return or(...matches)
}

export function listCustomers(
  tx: Tx,
  input: { page: number; pageSize: number; q?: string; view: CustomerRegisterView },
  see: { contact: boolean; plates: boolean },
): Promise<ListResult> {
  const extra = [viewCondition(input.view), input.q ? searchCondition(input.q, see) : undefined].filter(
    (condition): condition is SQL => condition !== undefined,
  )
  return listRows(
    tx,
    collectionByKey('customers')!,
    { page: input.page, pageSize: input.pageSize, includeDeleted: false },
    { extra },
  )
}

/* ─────────────────────────────────────────────── what is said about a row */

export async function vehiclesOf(tx: Tx, ids: readonly string[]) {
  if (ids.length === 0) return []
  return tx
    .select({
      customerId: vehicles.customerId,
      count: sql<number>`count(*)::int`,
      plate: sql<string>`(array_agg(${vehicles.plate} order by ${vehicles.createdAt}, ${vehicles.id}))[1]`,
      makeModel: sql<string>`(array_agg(${vehicles.makeModel} order by ${vehicles.createdAt}, ${vehicles.id}))[1]`,
    })
    .from(vehicles)
    .where(and(inArray(vehicles.customerId, [...ids]), isNull(vehicles.deletedAt)))
    .groupBy(vehicles.customerId)
}

export async function visitsOf(tx: Tx, ids: readonly string[]) {
  if (ids.length === 0) return []
  return tx
    .select({
      customerId: jobCards.customerId,
      lastVisitAt: sql<string | Date>`max(${jobCards.createdAt})`,
      inShop: sql<boolean>`bool_or(${jobCards.status} in ${IN_SHOP})`,
    })
    .from(jobCards)
    .where(and(inArray(jobCards.customerId, [...ids]), isNull(jobCards.deletedAt)))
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

export async function dueAmong(tx: Tx, ids: readonly string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set()
  const found = await tx
    .select({ id: customers.id })
    .from(customers)
    .where(and(inArray(customers.id, [...ids]), sql`${customers.id} in (${dueCustomers})`))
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

export async function figures(tx: Tx, input: { timeZone: string; activeDays: number }): Promise<FigureCounts> {
  const [row] = await rows<FigureCounts>(
    tx,
    sql`
      with c as (select id, type, created_at from ${customers} where deleted_at is null)
      select
        count(*)::int                                          as customers,
        count(*) filter (where c.type = 'individual')::int     as individuals,
        count(*) filter (where c.type = 'fleet')::int          as corporate,
        count(*) filter (where c.created_at >=
          date_trunc('month', now() at time zone ${input.timeZone}) at time zone ${input.timeZone})::int as added_this_month,
        (select count(*)::int from ${vehicles} v
          where v.deleted_at is null and v.customer_id in (select id from c where type = 'fleet')) as corporate_vehicles,
        count(*) filter (where c.id in (
          select j.customer_id from ${jobCards} j
           where j.deleted_at is null and j.customer_id is not null
             and j.created_at >= now() - make_interval(days => ${input.activeDays})))::int as active,
        count(*) filter (where c.id in (${dueCustomers}))::int as due,
        count(*) filter (where c.id in (${owingCustomers}))::int as owing
      from c
    `,
  )
  return row!
}
