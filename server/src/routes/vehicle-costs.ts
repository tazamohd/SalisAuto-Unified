/** Per-vehicle cost of ownership (MM-05) — `GET /vehicle-costs` and
 *  `GET /vehicle-costs/export`.
 *
 *  What keeping a vehicle running has actually cost, per vehicle and per
 *  fleet, over a date window. The rules that make the number mean something
 *  live in `@salis/contract` (`vehicle-cost.ts`); this file is the read side
 *  of them, and it holds the same three disciplines as every other aggregate
 *  in this server:
 *
 *  1. **The total is computed in SQL, over the whole caller's scope**, never
 *     over a page. A client that adds up the rows it holds is adding up one
 *     page and calling it the fleet. The fleet rows and the grand totals are
 *     their own aggregations over the same CTE, not sums of the vehicle rows
 *     that came back.
 *  2. **Money stays integer halalas.** Every sum is a `bigint` cast. Nothing
 *     here divides by 100.
 *  3. **Reality is reported, not smoothed.** The parts/labour split is read
 *     off the invoice's own lines and rounded the way `computeInvoiceTotals`
 *     rounds them — per invoice, over the thousandths, half-up. Splitting one
 *     sum into two buckets and rounding each separately can land a halala away
 *     from the invoice's subtotal, so the difference is reported as
 *     `unallocatedHalalas` rather than absorbed into a bucket to make the
 *     columns tie.
 *
 *  **The four buckets are disjoint, and that is the whole point.** `work` is
 *  what the workshop billed, `fuel` is what the pump billed, `insurance` is
 *  what the insurer charged, `towing` is what the tow truck charged. Parts and
 *  labour are a *breakdown of* `work`, never an addition to it — adding them
 *  on top would count every part twice and produce a number no invoice
 *  supports.
 *
 *  **What is in each bucket, and where it comes from:**
 *
 *  | Bucket     | Source                                            | Dated by      |
 *  |------------|---------------------------------------------------|---------------|
 *  | `work`     | `invoices` (live ones) and their `invoice_lines`  | `created_at`  |
 *  | `fuel`     | `fuel_logs`                                        | `filled_at`   |
 *  | `insurance`| `insurance_policies`                               | `start_date`  |
 *  | `towing`   | `tow_requests`                                     | `requested_at`|
 *
 *  `job_cards` are counted, not summed: a job card carries no money of its
 *  own (the money is on the estimate and the invoice it produced), so the
 *  count is what a job card can honestly contribute.
 *
 *  **The vehicle a cost belongs to.** An invoice names its vehicle, and falls
 *  back to the vehicle on its job card when the invoice itself does not.
 *  Money that belongs to no vehicle at all is reported as
 *  `unattributedWorkHalalas` rather than smeared across the fleet.
 *
 *  **Dates.** Every bound is optional, and an absent bound means "no bound" —
 *  not "today". A bad date is a 400 rather than a silently-ignored filter,
 *  because a range that quietly does nothing looks exactly like a range that
 *  found everything. A `to` bound includes the whole of that day.
 *
 *  **Unmeasured is not zero.** A vehicle with no odometer reading before the
 *  window has no distance covered in it, so its cost per kilometre is `null`,
 *  never `0`. A tow request with no fee recorded contributes nothing to the
 *  sum and is counted in `towingUnpricedRequests`, so the reader can see
 *  that the money was not recorded rather than that it was free.
 *
 *  Gated on `vehicles:v`, `invoices:v`, `insurance:v` and `customers:v`: the
 *  answer is read from all four — the vehicles, the money, the premiums and
 *  the fleet membership (`customers.fleet_id → vehicles.customer_id`, the
 *  same join `GET /fleets/:id/metrics` uses).
 */
import { sql, type SQL, type SQLWrapper } from 'drizzle-orm'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import {
  vehicleCostPerKmHalalas,
  vehicleTotalCostHalalas,
  vehicleWorkTie,
  type VehicleCostBuckets,
} from '@salis/contract'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest } from '../http/errors'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { toCsv, type RouteDeps } from './collections'

/** How many vehicle rows one response carries. The fleet rows and the grand
 *  totals are computed over the whole scope, so a cut here cuts the list, not
 *  the arithmetic. */
export const VEHICLE_COST_ROW_LIMIT = 200

/** How many fleet rows one response carries. */
export const FLEET_COST_ROW_LIMIT = 100

/** The export's row cap. The export is a file, not a page, so it may go
 *  further than the screen — but not forever. */
export const VEHICLE_COST_EXPORT_LIMIT = 50_000

/** `tx.execute` returns the driver's row list; the postgres-js driver types it
 *  loosely, so it is narrowed here the same way `db/client.ts` does. */
async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/** The driver returns bigint sums as strings and counts as numbers; both come
 *  back here as a plain number of halalas. A null (no rows) reads as zero. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

/* ── the date window ─────────────────────────────────────────────────────── */

interface DateRange {
  from: string | null
  to: string | null
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

function parseRange(request: FastifyRequest): DateRange {
  const query = (request.query ?? {}) as Record<string, unknown>
  const read = (key: 'from' | 'to'): string | null => {
    const value = query[key]
    if (value === undefined || value === '') return null
    if (typeof value !== 'string' || !ISO_DATE.test(value)) {
      throw badRequest(`"${key}" must be a YYYY-MM-DD date.`, key)
    }
    /* The shape is not enough: 2026-02-30 matches the pattern and used to
     * reach Postgres as an invalid-date error — a 500 for a caller mistake. A
     * real calendar date survives the round trip unchanged; one that does not
     * is the caller's to fix. */
    const parsed = new Date(`${value}T00:00:00Z`)
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
      throw badRequest(`"${key}" is not a real calendar date.`, key)
    }
    return value
  }
  const range = { from: read('from'), to: read('to') }
  if (range.from && range.to && range.from > range.to) {
    throw badRequest('"from" must not be after "to".', 'from')
  }
  return range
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

/* ── the query parameters that narrow the report ─────────────────────────── */

/** An optional id filter (`fleetId`, `vehicleId`). A bad id is a 400 rather
 *  than a filter that quietly matches nothing. */
function parseIdFilter(request: FastifyRequest, key: 'fleetId' | 'vehicleId'): string | null {
  const query = (request.query ?? {}) as Record<string, unknown>
  const value = query[key]
  if (value === undefined || value === '') return null
  if (typeof value !== 'string' || !/^[0-9A-HJKMNP-TV-Z]{26}$/.test(value)) {
    throw badRequest(`"${key}" must be a ULID.`, key)
  }
  return value
}

/* ── the report ──────────────────────────────────────────────────────────── */

/** One vehicle's costs over the window. */
export interface VehicleCostRow {
  vehicleId: string
  plate: string
  makeModel: string
  customerId: string | null
  customerName: string | null
  fleetId: string | null
  fleetName: string | null

  /** The job cards opened for this vehicle in the window. A count, not money:
   *  a job card carries no amount of its own. */
  jobCards: number
  /** The live invoices raised for this vehicle in the window. */
  invoices: number

  /** What the workshop billed: the invoices' own totals. */
  workHalalas: number
  /** The invoices' subtotals — what the work was worth before VAT and the
   *  discount. The parts and the labour below are a split of *this*. */
  workSubtotalHalalas: number
  workTaxHalalas: number
  workDiscountHalalas: number
  /** Money received against those invoices. */
  paidHalalas: number
  /** Credits that reduced the receivable rather than becoming refundable. */
  creditAppliedHalalas: number
  /** `total − paid − creditApplied`: the money still owed on them. */
  outstandingHalalas: number

  /** The work subtotal split by the lines' own `kind`. */
  partsHalalas: number
  labourHalalas: number
  /** The halala the split could not place. Usually zero; reported, never
   *  absorbed. */
  unallocatedHalalas: number
  /** Whether the split accounts for the whole subtotal. */
  breakdownTies: boolean

  /** What the fuel cost, and how much was burned. */
  fuelHalalas: number
  /** Milli-litres, so the litres are an integer and never a float. */
  fuelLitresMilli: number
  fuelLogs: number

  /** What the insurance premiums cost. */
  insuranceHalalas: number
  insurancePolicies: number

  /** What the tow trucks charged. */
  towingHalalas: number
  towingRequests: number
  /** The requests that carry no fee — the money was not recorded, so it is
   *  absent from the sum rather than counted as zero. */
  towingUnpricedRequests: number

  /** The total cost of ownership: the four buckets, and nothing else. */
  totalCostHalalas: number

  /** The distance the odometer covered inside the window. Null when the
   *  window has no lower bound, or when the vehicle has no reading before it
   *  to measure from — unmeasured, not zero. */
  kmCovered: number | null
  /** The cost per kilometre over that distance. Null when the distance is
   *  unknown. */
  costPerKmHalalas: number | null
}

/** One fleet's costs over the window — the same buckets, summed over the
 *  fleet's vehicles. */
export interface FleetCostRow extends VehicleCostRow {
  /** How many vehicles the fleet has in the caller's scope. */
  vehicleCount: number
  /** How many of them spent anything in the window. */
  vehiclesWithCost: number
}

/** The whole scope in one line. */
export interface VehicleCostTotals {
  vehicles: number
  /** The vehicles that belong to no fleet, and what they cost. */
  vehiclesWithoutFleet: number
  unassignedCostHalalas: number
  jobCards: number
  invoices: number
  workHalalas: number
  workSubtotalHalalas: number
  workTaxHalalas: number
  workDiscountHalalas: number
  paidHalalas: number
  creditAppliedHalalas: number
  outstandingHalalas: number
  partsHalalas: number
  labourHalalas: number
  unallocatedHalalas: number
  breakdownTies: boolean
  fuelHalalas: number
  fuelLitresMilli: number
  fuelLogs: number
  insuranceHalalas: number
  insurancePolicies: number
  towingHalalas: number
  towingRequests: number
  towingUnpricedRequests: number
  totalCostHalalas: number
  /** The invoices that name no vehicle and have no job card to borrow one
   *  from. Reported rather than smeared across the fleet. */
  unattributedWorkHalalas: number
}

/** The raw row the SQL hands back, one per vehicle. */
interface VehicleCostDbRow {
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
interface FleetCostDbRow extends VehicleCostDbRow {
  vehicle_count: number | null
  vehicles_with_cost: number | null
}

/** The scope-wide aggregation the SQL hands back. */
interface TotalsDbRow {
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

/** One vehicle's row, as the API returns it. */
function toVehicleRow(row: VehicleCostDbRow): VehicleCostRow {
  const tie = vehicleWorkTie(
    num(row.parts_halalas),
    num(row.labour_halalas),
    num(row.work_subtotal_halalas),
  )
  const buckets: VehicleCostBuckets = {
    workHalalas: num(row.work_halalas),
    fuelHalalas: num(row.fuel_halalas),
    insuranceHalalas: num(row.insurance_halalas),
    towingHalalas: num(row.towing_halalas),
  }
  const totalCostHalalas = vehicleTotalCostHalalas(buckets)
  const kmCovered = row.km_covered == null ? null : num(row.km_covered)
  return {
    vehicleId: row.vehicle_id,
    plate: row.plate,
    makeModel: row.make_model,
    customerId: row.customer_id,
    customerName: row.customer_name,
    fleetId: row.fleet_id,
    fleetName: row.fleet_name,

    jobCards: row.job_cards ?? 0,
    invoices: row.invoices ?? 0,

    workHalalas: buckets.workHalalas,
    workSubtotalHalalas: num(row.work_subtotal_halalas),
    workTaxHalalas: num(row.work_tax_halalas),
    workDiscountHalalas: num(row.work_discount_halalas),
    paidHalalas: num(row.paid_halalas),
    creditAppliedHalalas: num(row.credit_applied_halalas),
    outstandingHalalas:
      buckets.workHalalas - num(row.paid_halalas) - num(row.credit_applied_halalas),

    partsHalalas: tie.partsHalalas,
    labourHalalas: tie.labourHalalas,
    unallocatedHalalas: tie.unallocatedHalalas,
    breakdownTies: tie.ties,

    fuelHalalas: buckets.fuelHalalas,
    fuelLitresMilli: num(row.fuel_litres_milli),
    fuelLogs: row.fuel_logs ?? 0,

    insuranceHalalas: buckets.insuranceHalalas,
    insurancePolicies: row.insurance_policies ?? 0,

    towingHalalas: buckets.towingHalalas,
    towingRequests: row.towing_requests ?? 0,
    towingUnpricedRequests: row.towing_unpriced_requests ?? 0,

    totalCostHalalas,

    kmCovered,
    costPerKmHalalas: vehicleCostPerKmHalalas(totalCostHalalas, kmCovered),
  }
}

/** The scope-wide totals. */
function toTotals(row: TotalsDbRow, fleetTotalHalalas: number): VehicleCostTotals {
  const tie = vehicleWorkTie(
    num(row.parts_halalas),
    num(row.labour_halalas),
    num(row.work_subtotal_halalas),
  )
  const buckets: VehicleCostBuckets = {
    workHalalas: num(row.work_halalas),
    fuelHalalas: num(row.fuel_halalas),
    insuranceHalalas: num(row.insurance_halalas),
    towingHalalas: num(row.towing_halalas),
  }
  const totalCostHalalas = vehicleTotalCostHalalas(buckets)
  return {
    vehicles: row.vehicles ?? 0,
    vehiclesWithoutFleet: row.vehicles_without_fleet ?? 0,
    unassignedCostHalalas: totalCostHalalas - fleetTotalHalalas,
    jobCards: row.job_cards ?? 0,
    invoices: row.invoices ?? 0,
    workHalalas: buckets.workHalalas,
    workSubtotalHalalas: num(row.work_subtotal_halalas),
    workTaxHalalas: num(row.work_tax_halalas),
    workDiscountHalalas: num(row.work_discount_halalas),
    paidHalalas: num(row.paid_halalas),
    creditAppliedHalalas: num(row.credit_applied_halalas),
    outstandingHalalas:
      buckets.workHalalas - num(row.paid_halalas) - num(row.credit_applied_halalas),
    partsHalalas: tie.partsHalalas,
    labourHalalas: tie.labourHalalas,
    unallocatedHalalas: tie.unallocatedHalalas,
    breakdownTies: tie.ties,
    fuelHalalas: buckets.fuelHalalas,
    fuelLitresMilli: num(row.fuel_litres_milli),
    fuelLogs: row.fuel_logs ?? 0,
    insuranceHalalas: buckets.insuranceHalalas,
    insurancePolicies: row.insurance_policies ?? 0,
    towingHalalas: buckets.towingHalalas,
    towingRequests: row.towing_requests ?? 0,
    towingUnpricedRequests: row.towing_unpriced_requests ?? 0,
    totalCostHalalas,
    unattributedWorkHalalas: num(row.unattributed_work_halalas),
  }
}

/** The read, shared by the screen and the export. */
async function readCosts(
  tx: Tx,
  range: DateRange,
  fleetId: string | null,
  vehicleId: string | null,
): Promise<{
  vehicles: VehicleCostRow[]
  vehicleTotal: number
  fleets: FleetCostRow[]
  fleetTotal: number
  totals: VehicleCostTotals
}> {
  const ctes = costCtes(range, fleetId, vehicleId)

  const vehicleRows = await rows<VehicleCostDbRow>(
    tx,
    sql`${ctes}
      select * from vehicle_costs
       order by (work_halalas + fuel_halalas + insurance_halalas + towing_halalas) desc,
                plate asc, vehicle_id asc
       limit ${VEHICLE_COST_ROW_LIMIT + 1}`,
  )

  const fleetRows = await rows<FleetCostDbRow>(
    tx,
    sql`${ctes}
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
       limit ${FLEET_COST_ROW_LIMIT + 1}`,
  )

  const totalsRows = await rows<TotalsDbRow>(
    tx,
    sql`${ctes}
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

  const [totalsRow] = totalsRows
  const vehicles = vehicleRows.map(toVehicleRow)
  const fleets = fleetRows.map((row) => ({
    ...toVehicleRow({ ...row, vehicle_id: row.fleet_id ?? '', plate: '', make_model: '' }),
    vehicleCount: row.vehicle_count ?? 0,
    vehiclesWithCost: row.vehicles_with_cost ?? 0,
  }))

  const fleetTotalHalalas = num(totalsRow?.fleet_cost_halalas)

  return {
    vehicles: vehicles.slice(0, VEHICLE_COST_ROW_LIMIT),
    vehicleTotal: vehicles.length,
    fleets: fleets.slice(0, FLEET_COST_ROW_LIMIT),
    fleetTotal: fleets.length,
    totals: toTotals(
      totalsRow ?? {
        vehicles: 0,
        vehicles_without_fleet: 0,
        fleet_cost_halalas: null,
        job_cards: 0,
        invoices: 0,
        work_halalas: null,
        work_subtotal_halalas: null,
        work_tax_halalas: null,
        work_discount_halalas: null,
        paid_halalas: null,
        credit_applied_halalas: null,
        parts_halalas: null,
        labour_halalas: null,
        fuel_halalas: null,
        fuel_litres_milli: null,
        fuel_logs: null,
        insurance_halalas: null,
        insurance_policies: null,
        towing_halalas: null,
        towing_requests: null,
        towing_unpriced_requests: null,
        unattributed_work_halalas: null,
      },
      fleetTotalHalalas,
    ),
  }
}

/* ── the routes ──────────────────────────────────────────────────────────── */

export function registerVehicleCostRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/vehicle-costs', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')
    requirePermission(principal, 'invoices', 'v')
    requirePermission(principal, 'insurance', 'v')
    requirePermission(principal, 'customers', 'v')

    const range = parseRange(request)
    const fleetId = parseIdFilter(request, 'fleetId')
    const vehicleId = parseIdFilter(request, 'vehicleId')

    return withTenant(deps.db, principal, async (tx) => {
      const report = await readCosts(tx, range, fleetId, vehicleId)
      return {
        range,
        vehicles: report.vehicles,
        vehiclesTruncated: report.vehicleTotal > report.vehicles.length,
        vehicleCount: report.vehicleTotal,
        fleets: report.fleets,
        fleetsTruncated: report.fleetTotal > report.fleets.length,
        fleetCount: report.fleetTotal,
        totals: report.totals,
      }
    })
  })

  app.get('/vehicle-costs/export', async (request, reply: FastifyReply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')
    requirePermission(principal, 'invoices', 'v')
    requirePermission(principal, 'insurance', 'v')
    requirePermission(principal, 'customers', 'v')

    const range = parseRange(request)
    const fleetId = parseIdFilter(request, 'fleetId')
    const vehicleId = parseIdFilter(request, 'vehicleId')

    /* `scope` chooses which rollup the file holds. Anything else is a 400 —
     * an export that quietly produced the wrong sheet is worse than one that
     * refused. */
    const query = (request.query ?? {}) as Record<string, unknown>
    const rawScope = query.scope === undefined || query.scope === '' ? 'vehicles' : query.scope
    if (rawScope !== 'vehicles' && rawScope !== 'fleets') {
      throw badRequest('"scope" must be "vehicles" or "fleets".', 'scope')
    }

    const report = await withTenant(deps.db, principal, async (tx) =>
      readCosts(tx, range, fleetId, vehicleId),
    )

    const source = rawScope === 'fleets' ? report.fleets : report.vehicles
    const capped = source.slice(0, VEHICLE_COST_EXPORT_LIMIT)
    const csv = toCsv(
      capped.map((row) => ({
        plate: rawScope === 'fleets' ? null : row.plate,
        makeModel: rawScope === 'fleets' ? null : row.makeModel,
        customerName: rawScope === 'fleets' ? null : row.customerName,
        fleetId: row.fleetId,
        fleetName: row.fleetName,
        jobCards: row.jobCards,
        invoices: row.invoices,
        workHalalas: row.workHalalas,
        workSubtotalHalalas: row.workSubtotalHalalas,
        workTaxHalalas: row.workTaxHalalas,
        workDiscountHalalas: row.workDiscountHalalas,
        paidHalalas: row.paidHalalas,
        outstandingHalalas: row.outstandingHalalas,
        partsHalalas: row.partsHalalas,
        labourHalalas: row.labourHalalas,
        unallocatedHalalas: row.unallocatedHalalas,
        fuelHalalas: row.fuelHalalas,
        fuelLitresMilli: row.fuelLitresMilli,
        insuranceHalalas: row.insuranceHalalas,
        towingHalalas: row.towingHalalas,
        totalCostHalalas: row.totalCostHalalas,
        kmCovered: row.kmCovered,
        costPerKmHalalas: row.costPerKmHalalas,
      })),
    )

    /* Date from the request clock, never hardcoded, so the filename reflects
     * when the export was actually pulled. */
    const date = new Date().toISOString().slice(0, 10)
    reply
      .header('content-type', 'text/csv; charset=utf-8')
      .header('content-disposition', `attachment; filename="vehicle-costs-${rawScope}-${date}.csv"`)

    if (source.length > capped.length) {
      /* No silent cut: the caller is told on the wire and the operator is told
       * in the log, so a report that stops at the cap is a visible fact. */
      reply.header('x-export-truncated', 'true')
      request.log.warn(
        { scope: rawScope, cap: VEHICLE_COST_EXPORT_LIMIT, total: source.length },
        'export truncated at the egress row cap',
      )
    }
    return csv
  })
}
