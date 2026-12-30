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
 *
 *  This file is HTTP only: the grants, the export's CSV and headers. The
 *  figures are `modules/vehicle-costs/vehicle-costs.service.ts` and the query
 *  `vehicle-costs.repository.ts`.
 */
import type { FastifyInstance, FastifyReply } from 'fastify'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { principalOf } from '../http/context'
import {
  VEHICLE_COST_EXPORT_LIMIT,
  parseIdFilter,
  parseRange,
  readCosts,
} from '../modules/vehicle-costs/vehicle-costs.service'
import { requireInsuranceFile } from '../security/insurance-file'
import { requirePermission } from '../security/permissions'
import { toCsv, type RouteDeps } from './collections'

/* ── the routes ──────────────────────────────────────────────────────────── */

export function registerVehicleCostRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/vehicle-costs', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')
    requirePermission(principal, 'invoices', 'v')
    requirePermission(principal, 'insurance', 'v')
    requireInsuranceFile(principal, 'v')
    requirePermission(principal, 'customers', 'v')

    const range = parseRange(request.query)
    const fleetId = parseIdFilter(request.query, 'fleetId')
    const vehicleId = parseIdFilter(request.query, 'vehicleId')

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
    requireInsuranceFile(principal, 'v')
    requirePermission(principal, 'customers', 'v')

    const range = parseRange(request.query)
    const fleetId = parseIdFilter(request.query, 'fleetId')
    const vehicleId = parseIdFilter(request.query, 'vehicleId')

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
