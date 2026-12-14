/** Per-vehicle cost of ownership (MM-05): the rules behind
 *  `GET /vehicle-costs` and `GET /vehicle-costs/export`.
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
 *  same join `GET /fleets/:id/metrics` uses). The route checks those grants
 *  before any of this runs.
 *
 *  The query is in `vehicle-costs.repository.ts`; this file parses the
 *  window and filters and turns the raw sums into the API's rows.
 */
import {
  vehicleCostPerKmHalalas,
  vehicleTotalCostHalalas,
  vehicleWorkTie,
  type VehicleCostBuckets,
} from '@salis/contract'
import type { Tx } from '../../db/tenant'
import { badRequest } from '../../http/errors'
import * as repo from './vehicle-costs.repository'
import type { DateRange, TotalsDbRow, VehicleCostDbRow } from './vehicle-costs.repository'

export type { DateRange } from './vehicle-costs.repository'

/** How many vehicle rows one response carries. The fleet rows and the grand
 *  totals are computed over the whole scope, so a cut here cuts the list, not
 *  the arithmetic. */
export const VEHICLE_COST_ROW_LIMIT = 200

/** How many fleet rows one response carries. */
export const FLEET_COST_ROW_LIMIT = 100

/** The export's row cap. The export is a file, not a page, so it may go
 *  further than the screen — but not forever. */
export const VEHICLE_COST_EXPORT_LIMIT = 50_000

/** The driver returns bigint sums as strings and counts as numbers; both come
 *  back here as a plain number of halalas. A null (no rows) reads as zero. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

/* ── the date window ─────────────────────────────────────────────────────── */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export function parseRange(rawQuery: unknown): DateRange {
  const query = (rawQuery ?? {}) as Record<string, unknown>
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

/* ── the query parameters that narrow the report ─────────────────────────── */

/** An optional id filter (`fleetId`, `vehicleId`). A bad id is a 400 rather
 *  than a filter that quietly matches nothing. */
export function parseIdFilter(rawQuery: unknown, key: 'fleetId' | 'vehicleId'): string | null {
  const query = (rawQuery ?? {}) as Record<string, unknown>
  const value = query[key]
  if (value === undefined || value === '') return null
  if (typeof value !== 'string' || !/^[0-9A-HJKMNP-TV-Z]{26}$/.test(value)) {
    throw badRequest(`"${key}" must be a ULID.`, key)
  }
  return value
}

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
export async function readCosts(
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
  const vehicleRows = await repo.vehicleCostRows(tx, range, fleetId, vehicleId, VEHICLE_COST_ROW_LIMIT + 1)
  const fleetRows = await repo.fleetCostRows(tx, range, fleetId, vehicleId, FLEET_COST_ROW_LIMIT + 1)
  const totalsRow = await repo.costTotalsRow(tx, range, fleetId, vehicleId)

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

