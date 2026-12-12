/** Per-vehicle cost of ownership (MM-05): the one query behind
 *  `GET /vehicle-costs` and its export.
 *
 *  Every figure comes from the CTE `costCtes` builds — one definition, so the
 *  vehicle rows, the fleet rows and the scope totals are three aggregations
 *  of the *same* per-vehicle figures and cannot drift apart. Each function
 *  takes the caller's `tx` (opened by `withTenant()`, so the aggregation is
 *  over the caller's RLS scope) and returns the driver's raw rows; turning
 *  them into the API's figures is `vehicle-costs.service.ts`.
 */
import { sql, type SQL, type SQLWrapper } from 'drizzle-orm'
import type { Tx } from '../../db/tenant'

/** `tx.execute` returns the driver's row list; the postgres-js driver types it
 *  loosely, so it is narrowed here the same way `db/client.ts` does. */
async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

export interface DateRange {
  from: string | null
  to: string | null
}

/** The range predicate for a **date** column (no time of day), as a list of
 *  SQL fragments to `and` into a WHERE. Empty when the caller named no
 *  bounds. */
function dateRangeOn(column: SQLWrapper, range: DateRange): SQL[] {
  const parts: SQL[] = []
  if (range.from) parts.push(sql`${column} >= ${range.from}::date`)
  if (range.to) parts.push(sql`${column} <= ${range.to}::date`)
  return parts
}

/** The range predicate for a **timestamp** column, as a list of SQL fragments.
 *
 *  A timestamp bound is inclusive of the whole of the named day: the `to` day
 *  is closed at the next midnight, not at midnight of that day, so an invoice
 *  raised at 16:00 on the last day of the window is inside it. */
function instantRangeOn(column: SQLWrapper, range: DateRange): SQL[] {
  const parts: SQL[] = []
  if (range.from) parts.push(sql`${column} >= ${range.from}::date`)
  if (range.to) parts.push(sql`${column} < (${range.to}::date + interval '1 day')`)
  return parts
}

/** `and` of a fragment list, or an always-true fragment when it is empty. */
function andAll(parts: SQL[]): SQL {
  if (parts.length === 0) return sql`true`
  if (parts.length === 1) return parts[0]
  return sql`(${parts.reduce((left, right) => sql`${left} and ${right}`)})`
}

/** The raw row the SQL hands back, one per vehicle. */
export interface VehicleCostDbRow {
  vehicle_id: string
  plate: string
  make_model: string
  customer_id: string | null
  customer_name: string | null
  fleet_id: string | null
  fleet_name: string | null
  job_cards: number | null
  invoices: number | null
  work_halalas: string | null
  work_subtotal_halalas: string | null
  work_tax_halalas: string | null
  work_discount_halalas: string | null
  paid_halalas: string | null
  credit_applied_halalas: string | null
  parts_halalas: string | null
  labour_halalas: string | null
  fuel_halalas: string | null
  fuel_litres_milli: string | null
  fuel_logs: number | null
  insurance_halalas: string | null
  insurance_policies: number | null
  towing_halalas: string | null
  towing_requests: number | null
  towing_unpriced_requests: number | null
  km_covered: string | null
}

/** The fleet aggregation the SQL hands back. */
export interface FleetCostDbRow extends VehicleCostDbRow {
  vehicle_count: number | null
  vehicles_with_cost: number | null
}

/** The scope-wide aggregation the SQL hands back. */
export interface TotalsDbRow {
  vehicles: number | null
  vehicles_without_fleet: number | null
  /** What the fleet's vehicles cost, over every fleet in the scope. */
  fleet_cost_halalas: string | null
  job_cards: number | null
  invoices: number | null
  work_halalas: string | null
  work_subtotal_halalas: string | null
  work_tax_halalas: string | null
  work_discount_halalas: string | null
  paid_halalas: string | null
  credit_applied_halalas: string | null
  parts_halalas: string | null
  labour_halalas: string | null
  fuel_halalas: string | null
  fuel_litres_milli: string | null
  fuel_logs: number | null
  insurance_halalas: string | null
  insurance_policies: number | null
  towing_halalas: string | null
  towing_requests: number | null
  towing_unpriced_requests: number | null
  unattributed_work_halalas: string | null
}

/** The shared CTE every query in this file reads from.
 *
 *  It is one definition on purpose: the vehicle rows, the fleet rows and the
 *  scope totals are three aggregations of the *same* per-vehicle figures, so
 *  they cannot drift apart. */
function costCtes(range: DateRange, fleetId: string | null, vehicleId: string | null): SQL {
  const invoiceWindow = andAll(instantRangeOn(sql`i.created_at`, range))
  const jobCardWindow = andAll(instantRangeOn(sql`j.created_at`, range))
  const fuelWindow = andAll(instantRangeOn(sql`f.filled_at`, range))
  const insuranceWindow = andAll(dateRangeOn(sql`p.start_date`, range))
  const towWindow = andAll(instantRangeOn(sql`t.requested_at`, range))

  /* The odometer is read twice: the reading at the end of the window and the
   * last one before it. The distance covered inside the window is the gap
   * between them — the reading at the end minus the reading at the start. A
   * window with no lower bound, or a vehicle with no earlier reading, has no
   * distance to report, and says so. */
  const odometerEnd = range.to
    ? sql`o.recorded_at < (${range.to}::date + interval '1 day')`
    : sql`true`
  const odometerStart = range.from ? sql`o.recorded_at < ${range.from}::date` : sql`false`

  const fleetFilter = fleetId ? sql`and c.fleet_id = ${fleetId}` : sql``
  const vehicleFilter = vehicleId ? sql`and v.id = ${vehicleId}` : sql``

  return sql`
    with work as (
      /* The live invoices in the window, and the vehicle each belongs to.
       * A draft was never issued and a cancelled one was withdrawn: neither
       * is a cost. An invoice that names no vehicle borrows the one on its
       * job card, and an invoice with neither is unattributed. */
      select i.id as invoice_id,
             coalesce(i.vehicle_id, jc.vehicle_id) as vehicle_id,
             i.subtotal_halalas, i.tax_halalas, i.discount_halalas,
             i.total_halalas, i.paid_halalas, i.credit_applied_halalas
        from invoices i
        left join job_cards jc on jc.id = i.job_card_id and jc.deleted_at is null
       where i.deleted_at is null
         and i.status not in ('draft', 'cancelled')
         and ${invoiceWindow}
    ),
    work_lines as (
      /* The lines' own thousandths, summed per invoice and rounded once —
       * the way computeInvoiceTotals rounds the invoice's subtotal, so the
       * split lands on the same halala the invoice did. */
      select w.invoice_id,
             div(sum(case when l.kind = 'part'
                          then l.qty * 1000 * l.unit_price_halalas
                          else 0 end) + 500, 1000)::bigint as parts_halalas,
             div(sum(case when l.kind = 'labour'
                          then l.qty * 1000 * l.unit_price_halalas
                          else 0 end) + 500, 1000)::bigint as labour_halalas
        from work w
        join invoice_lines l on l.invoice_id = w.invoice_id and l.deleted_at is null
       group by w.invoice_id
    ),
    job_card_stats as (
      select j.vehicle_id, count(*)::int as job_cards
        from job_cards j
       where j.deleted_at is null
         and j.vehicle_id is not null
         and ${jobCardWindow}
       group by j.vehicle_id
    ),
    work_stats as (
      select w.vehicle_id,
             count(*)::int as invoices,
             sum(w.total_halalas)::bigint as work_halalas,
             sum(w.subtotal_halalas)::bigint as work_subtotal_halalas,
             sum(w.tax_halalas)::bigint as work_tax_halalas,
             sum(w.discount_halalas)::bigint as work_discount_halalas,
             sum(w.paid_halalas)::bigint as paid_halalas,
             sum(w.credit_applied_halalas)::bigint as credit_applied_halalas,
             sum(coalesce(wl.parts_halalas, 0))::bigint as parts_halalas,
             sum(coalesce(wl.labour_halalas, 0))::bigint as labour_halalas
        from work w
        left join work_lines wl on wl.invoice_id = w.invoice_id
       where w.vehicle_id is not null
       group by w.vehicle_id
    ),
    fuel_stats as (
      select f.vehicle_id,
             sum(f.total_halalas)::bigint as fuel_halalas,
             sum(f.litres * 1000)::bigint as fuel_litres_milli,
             count(*)::int as fuel_logs
        from fuel_logs f
       where f.deleted_at is null
         and ${fuelWindow}
       group by f.vehicle_id
    ),
    insurance_stats as (
      select p.vehicle_id,
             sum(p.premium_halalas)::bigint as insurance_halalas,
             count(*)::int as insurance_policies
        from insurance_policies p
       where p.deleted_at is null
         and p.vehicle_id is not null
         and ${insuranceWindow}
       group by p.vehicle_id
    ),
    towing_stats as (
      select t.vehicle_id,
             sum(coalesce(t.fee_halalas, 0))::bigint as towing_halalas,
             count(*)::int as towing_requests,
             count(*) filter (where t.fee_halalas is null)::int as towing_unpriced_requests
        from tow_requests t
       where t.deleted_at is null
         and t.vehicle_id is not null
         and t.status <> 'cancelled'
         and ${towWindow}
       group by t.vehicle_id
    ),
    odometer_stats as (
      select o.vehicle_id,
             (max(o.km) filter (where ${odometerEnd})
              - max(o.km) filter (where ${odometerStart}))::bigint as km_covered
        from odometer_readings o
       where o.deleted_at is null
       group by o.vehicle_id
    ),
    unattributed_work as (
      /* The work this report cannot place on any vehicle the caller can see:
       * an invoice that names no vehicle and has no job card to borrow one
       * from, or one whose vehicle is deleted or outside the caller's scope.
       * Reported rather than smeared across the fleet, because money that
       * went somewhere is not money that went nowhere. */
      select coalesce(sum(w.total_halalas), 0)::bigint as unattributed_work_halalas
        from work w
       where w.vehicle_id is null
          or not exists (select 1 from vehicles v
                          where v.id = w.vehicle_id and v.deleted_at is null)
    ),
    vehicle_costs as (
      /* One row per vehicle in the caller's scope, carrying every bucket.
       * A vehicle with no cost in the window is still here, with zeros: a
       * cost report that hid the cheap cars would flatter the fleet. */
      select v.id as vehicle_id,
             v.plate, v.make_model,
             v.customer_id,
             c.name as customer_name,
             c.fleet_id,
             f.name as fleet_name,
             coalesce(jc.job_cards, 0)::int as job_cards,
             coalesce(w.invoices, 0)::int as invoices,
             coalesce(w.work_halalas, 0)::bigint as work_halalas,
             coalesce(w.work_subtotal_halalas, 0)::bigint as work_subtotal_halalas,
             coalesce(w.work_tax_halalas, 0)::bigint as work_tax_halalas,
             coalesce(w.work_discount_halalas, 0)::bigint as work_discount_halalas,
             coalesce(w.paid_halalas, 0)::bigint as paid_halalas,
             coalesce(w.credit_applied_halalas, 0)::bigint as credit_applied_halalas,
             coalesce(w.parts_halalas, 0)::bigint as parts_halalas,
             coalesce(w.labour_halalas, 0)::bigint as labour_halalas,
             coalesce(fu.fuel_halalas, 0)::bigint as fuel_halalas,
             coalesce(fu.fuel_litres_milli, 0)::bigint as fuel_litres_milli,
             coalesce(fu.fuel_logs, 0)::int as fuel_logs,
             coalesce(ip.insurance_halalas, 0)::bigint as insurance_halalas,
             coalesce(ip.insurance_policies, 0)::int as insurance_policies,
             coalesce(tw.towing_halalas, 0)::bigint as towing_halalas,
             coalesce(tw.towing_requests, 0)::int as towing_requests,
             coalesce(tw.towing_unpriced_requests, 0)::int as towing_unpriced_requests,
             od.km_covered
        from vehicles v
        left join customers c on c.id = v.customer_id and c.deleted_at is null
        left join fleets f on f.id = c.fleet_id and f.deleted_at is null
        left join job_card_stats jc on jc.vehicle_id = v.id
        left join work_stats w on w.vehicle_id = v.id
        left join fuel_stats fu on fu.vehicle_id = v.id
        left join insurance_stats ip on ip.vehicle_id = v.id
        left join towing_stats tw on tw.vehicle_id = v.id
        left join odometer_stats od on od.vehicle_id = v.id
       where v.deleted_at is null
         ${fleetFilter}
         ${vehicleFilter}
    )
  `
}

/** The columns every aggregation of `vehicle_costs` sums. */
const SUM_COLUMNS = `
  sum(job_cards)::int as job_cards,
  sum(invoices)::int as invoices,
  sum(work_halalas)::bigint as work_halalas,
  sum(work_subtotal_halalas)::bigint as work_subtotal_halalas,
  sum(work_tax_halalas)::bigint as work_tax_halalas,
  sum(work_discount_halalas)::bigint as work_discount_halalas,
  sum(paid_halalas)::bigint as paid_halalas,
  sum(credit_applied_halalas)::bigint as credit_applied_halalas,
  sum(parts_halalas)::bigint as parts_halalas,
  sum(labour_halalas)::bigint as labour_halalas,
  sum(fuel_halalas)::bigint as fuel_halalas,
  sum(fuel_litres_milli)::bigint as fuel_litres_milli,
  sum(fuel_logs)::int as fuel_logs,
  sum(insurance_halalas)::bigint as insurance_halalas,
  sum(insurance_policies)::int as insurance_policies,
  sum(towing_halalas)::bigint as towing_halalas,
  sum(towing_requests)::int as towing_requests,
  sum(towing_unpriced_requests)::int as towing_unpriced_requests
`

/** Every vehicle in scope, costliest first, at most `limit` of them. */
export async function vehicleCostRows(
  tx: Tx,
  range: DateRange,
  fleetId: string | null,
  vehicleId: string | null,
  limit: number,
): Promise<VehicleCostDbRow[]> {
  return rows<VehicleCostDbRow>(
    tx,
    sql`${costCtes(range, fleetId, vehicleId)}
      select * from vehicle_costs
       order by (work_halalas + fuel_halalas + insurance_halalas + towing_halalas) desc,
                plate asc, vehicle_id asc
       limit ${limit}`,
  )
}

/** Every fleet in scope, its vehicles' costs summed, costliest first, at
 *  most `limit` of them. */
export async function fleetCostRows(
  tx: Tx,
  range: DateRange,
  fleetId: string | null,
  vehicleId: string | null,
  limit: number,
): Promise<FleetCostDbRow[]> {
  return rows<FleetCostDbRow>(
    tx,
    sql`${costCtes(range, fleetId, vehicleId)}
      select fleet_id, fleet_name,
             count(*)::int as vehicle_count,
             count(*) filter (where work_halalas + fuel_halalas + insurance_halalas + towing_halalas > 0)::int
               as vehicles_with_cost,
             ${sql.raw(SUM_COLUMNS)}
        from vehicle_costs
       where fleet_id is not null
       group by fleet_id, fleet_name
       order by (sum(work_halalas) + sum(fuel_halalas) + sum(insurance_halalas) + sum(towing_halalas)) desc,
                fleet_id asc
       limit ${limit}`,
  )
}

/** The whole scope in one row. */
export async function costTotalsRow(
  tx: Tx,
  range: DateRange,
  fleetId: string | null,
  vehicleId: string | null,
): Promise<TotalsDbRow | undefined> {
  const [row] = await rows<TotalsDbRow>(
    tx,
    sql`${costCtes(range, fleetId, vehicleId)}
      select count(*)::int as vehicles,
             count(*) filter (where fleet_id is null)::int as vehicles_without_fleet,
             /* What the fleet's vehicles cost, over every fleet in the scope —
              * not over the fleet rows that came back, which are capped. */
             sum(case when fleet_id is not null
                      then work_halalas + fuel_halalas + insurance_halalas + towing_halalas
                      else 0 end)::bigint as fleet_cost_halalas,
             (select unattributed_work_halalas from unattributed_work) as unattributed_work_halalas,
             ${sql.raw(SUM_COLUMNS)}
        from vehicle_costs`,
  )
  return row
}
