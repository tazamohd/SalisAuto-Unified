/** The staff vehicle list: every query behind `GET /vehicle-register` and its
 *  figures.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`), so every
 *  row is one the caller's row-level security admits. A related table is asked
 *  once for the whole page, never once per vehicle.
 */
import { eq, ilike, isNull, like, or, sql, type SQL } from 'drizzle-orm'
import { PAPER_EXPIRY_DAYS, SERVICE_NEAR_DAYS, SERVICE_NEAR_KM, plateKey, type VehicleRegisterView } from '@salis/contract'
import {
  appointments,
  customers,
  jobCards,
  jobHolds,
  serviceReminders,
  vehicleDocuments,
  vehicles,
} from '../../db/schema'
import type { Principal, Tx } from '../../db/tenant'
import { listRows, type ListResult } from '../../query'
import { collectionByKey } from '../../registry'
import { assignedVehicles } from '../collections/own-scope.repository'
import { IN_SHOP, REMINDER_DUE } from '../customer-register/customer-register.repository'

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

const inShopVehicles = sql`
  select j.vehicle_id from ${jobCards} j
   where j.deleted_at is null and j.vehicle_id is not null and j.status in ${IN_SHOP}`

const dueVehicles = sql`
  select r.vehicle_id from ${serviceReminders} r
    join ${vehicles} v on v.id = r.vehicle_id
   where ${REMINDER_DUE}`

const PAPER_ENDING = sql`d.deleted_at is null
  and d.expiry_date <= (now() at time zone 'utc')::date + ${PAPER_EXPIRY_DAYS}::int`

const paperVehicles = sql`select d.vehicle_id from ${vehicleDocuments} d where ${PAPER_ENDING}`

const fleetCustomers = sql`select c.id from ${customers} c where c.type = 'fleet' and c.deleted_at is null`

/* ──────────────────────────────────────────────────────────────── the page */

function viewCondition(view: VehicleRegisterView): SQL | undefined {
  switch (view) {
    case 'shop':
      return sql`${vehicles.id} in (${inShopVehicles})`
    case 'due':
      return sql`${vehicles.id} in (${dueVehicles})`
    case 'papers':
      return sql`${vehicles.id} in (${paperVehicles})`
    case 'fleet':
      return sql`${vehicles.customerId} in (${fleetCustomers})`
    case 'inactive':
      return eq(vehicles.status, 'inactive')
    case 'ownerless':
      return isNull(vehicles.customerId)
    default:
      return undefined
  }
}

const pattern = (text: string) => `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`

/** Plate, make and model, owner and VIN. A plate is matched on the key the
 *  database keeps for it, so `ruh-4821` and one typed in Arabic digits find
 *  `RUH 4821`. */
function searchCondition(q: string): SQL | undefined {
  const key = plateKey(q)
  return or(
    ilike(vehicles.makeModel, pattern(q)),
    ilike(vehicles.ownerName, pattern(q)),
    ilike(vehicles.vin, pattern(q)),
    key ? like(vehicles.plateKey, pattern(key)) : undefined,
  )
}

/** A technician is given the vehicles of their own jobs and no others. */
export function listVehicles(
  tx: Tx,
  principal: Principal,
  input: { page: number; pageSize: number; q?: string; view: VehicleRegisterView },
): Promise<ListResult> {
  const extra = [
    assignedVehicles(tx, principal),
    viewCondition(input.view),
    input.q ? searchCondition(input.q) : undefined,
  ].filter((condition): condition is SQL => condition !== undefined)
  return listRows(
    tx,
    collectionByKey('vehicles')!,
    { page: input.page, pageSize: input.pageSize, includeDeleted: false },
    { extra },
  )
}

/* ─────────────────────────────────────────────── what is said about a row */

const among = (ids: readonly string[]) => sql`(${sql.join(ids.map((id) => sql`${id}`), sql`, `)})`

/** Which of these vehicles belong to a corporate customer. */
export async function fleetAmong(tx: Tx, ids: readonly string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set()
  const found = await rows<{ id: string }>(
    tx,
    sql`select v.id from ${vehicles} v where v.id in ${among(ids)} and v.customer_id in (${fleetCustomers})`,
  )
  return new Set(found.map((row) => row.id))
}

export interface VisitRow {
  vehicle_id: string
  last_visit_at: string | Date
  in_shop: boolean
  waiting_for_parts: boolean
}

/** A cancelled job is not a visit: the car may never have come in. */
export async function visitsOf(tx: Tx, ids: readonly string[]): Promise<VisitRow[]> {
  if (ids.length === 0) return []
  return rows<VisitRow>(
    tx,
    sql`
      select j.vehicle_id,
             max(j.created_at)             as last_visit_at,
             bool_or(j.status in ${IN_SHOP}) as in_shop,
             bool_or(j.status in ${IN_SHOP} and exists (
               select 1 from ${jobHolds} h
                where h.job_card_id = j.id and h.reason = 'parts'
                  and h.released_at is null and h.deleted_at is null)) as waiting_for_parts
        from ${jobCards} j
       where j.vehicle_id in ${among(ids)} and j.deleted_at is null and j.status <> 'cancelled'
       group by j.vehicle_id
    `,
  )
}

/** The first open booking of today, on the workshop's own calendar. A booking
 *  that was made by plate alone is matched on the plate key. */
export async function bookingsTodayOf(tx: Tx, ids: readonly string[], timeZone: string) {
  if (ids.length === 0) return []
  return rows<{ vehicle_id: string; start_minute: number }>(
    tx,
    sql`
      select v.id as vehicle_id, min(a.start_minute)::int as start_minute
        from ${appointments} a
        join ${vehicles} v
          on v.id = a.vehicle_id
          or (a.vehicle_id is null and v.plate_key = public.salis_plate_key(a.plate))
       where v.id in ${among(ids)} and a.deleted_at is null
         and a.scheduled_date = (now() at time zone ${timeZone})::date
         and a.status in ('awaiting', 'confirmed')
       group by v.id
    `,
  )
}

export interface NextServiceRow {
  vehicle_id: string
  service_type: string
  due_km: number | null
  due_date: string | null
  is_due: boolean
  is_near: boolean
}

/** One reminder per vehicle: a due one first, then the nearest ahead. */
export async function nextServicesOf(tx: Tx, ids: readonly string[]): Promise<NextServiceRow[]> {
  if (ids.length === 0) return []
  return rows<NextServiceRow>(
    tx,
    sql`
      select distinct on (n.vehicle_id) n.vehicle_id, n.service_type, n.due_km, n.due_date::text as due_date,
             n.is_due, n.is_near
        from (
          select r.vehicle_id, r.id, r.service_type, r.due_km, r.due_date,
                 coalesce(${REMINDER_DUE}, false) as is_due,
                 coalesce(r.due_km - v.mileage_km <= ${SERVICE_NEAR_KM}, false)
                   or coalesce(r.due_date <= (now() at time zone 'utc')::date + ${SERVICE_NEAR_DAYS}::int, false) as is_near
            from ${serviceReminders} r
            join ${vehicles} v on v.id = r.vehicle_id
           where r.vehicle_id in ${among(ids)} and r.deleted_at is null and r.status in ('due', 'pending')
        ) n
       order by n.vehicle_id, n.is_due desc, n.is_near desc, n.due_date nulls last, n.due_km nulls last, n.id
    `,
  )
}

/** The paper of each vehicle that runs out first, inside the window. */
export async function papersOf(tx: Tx, ids: readonly string[]) {
  if (ids.length === 0) return []
  return rows<{ vehicle_id: string; kind: string; expiry_date: string; expired: boolean }>(
    tx,
    sql`
      select distinct on (d.vehicle_id) d.vehicle_id, d.kind, d.expiry_date::text as expiry_date,
             d.expiry_date < (now() at time zone 'utc')::date as expired
        from ${vehicleDocuments} d
       where d.vehicle_id in ${among(ids)} and ${PAPER_ENDING}
       order by d.vehicle_id, d.expiry_date, d.id
    `,
  )
}

/* ───────────────────────────────────────────────────────────── the figures */

export interface FigureCounts {
  vehicles: number
  inactive: number
  fleet: number
  ownerless: number
  in_shop: number
  in_bay: number
  due: number
  papers: number
}

export async function figures(tx: Tx, principal: Principal): Promise<FigureCounts> {
  const mine = assignedVehicles(tx, principal)
  const [row] = await rows<FigureCounts>(
    tx,
    sql`
      select
        count(*)::int                                                      as vehicles,
        count(*) filter (where c.status = 'inactive')::int                 as inactive,
        count(*) filter (where c.customer_id in (${fleetCustomers}))::int  as fleet,
        count(*) filter (where c.customer_id is null)::int                 as ownerless,
        count(*) filter (where c.id in (${inShopVehicles}))::int           as in_shop,
        count(*) filter (where c.id in (${inShopVehicles} and j.bay_id is not null))::int as in_bay,
        count(*) filter (where c.id in (${dueVehicles}))::int              as due,
        count(*) filter (where c.id in (${paperVehicles}))::int            as papers
      from (select id, status, customer_id from ${vehicles} where deleted_at is null ${mine ? sql`and ${mine}` : sql``}) c
    `,
  )
  return row!
}
