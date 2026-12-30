import { errorWording, accessToken, request, type ErrorBody } from './http'
import { RepositoryError } from './types'
import { API_URL } from './active'
import type { ReportRange } from './apis-core'

/* The MM-05 slice, out of `apis-vehicle.ts` because that file had reached the
 * 1,000-line budget the UX ratchet enforces. The names are unchanged: the
 * vehicle slice re-exports this file, so every importer sees them as before. */

/* ── MM-05: per-vehicle cost of ownership ── */
/* What keeping a vehicle running has cost, per vehicle and per fleet.
 *
 * Every money figure below is an integer count of **halalas**, the wire unit
 * every other finance accessor in this file uses, and none of them is summed
 * here — the server owns the arithmetic over the whole scope, and this client
 * only displays what came back. The four buckets (work, fuel, insurance,
 * towing) are disjoint: `partsHalalas` and `labourHalalas` are a *breakdown
 * of* `workHalalas`, never an addition to it. */

/** One vehicle's costs over the window. */
export interface VehicleCostRow {
  vehicleId: string
  plate: string
  makeModel: string
  customerId: string | null
  customerName: string | null
  fleetId: string | null
  fleetName: string | null
  /** The job cards opened for the vehicle in the window. A count, not money. */
  jobCards: number
  /** The live invoices raised for the vehicle in the window. */
  invoices: number
  /** What the workshop billed: the invoices' own totals. */
  workHalalas: number
  /** The invoices' subtotals — the work's worth before VAT and discount. The
   *  parts and the labour below are a split of *this*. */
  workSubtotalHalalas: number
  workTaxHalalas: number
  workDiscountHalalas: number
  paidHalalas: number
  creditAppliedHalalas: number
  /** `total − paid − creditApplied`: the money still owed. */
  outstandingHalalas: number
  /** The work subtotal split by the invoice lines' own `kind`. */
  partsHalalas: number
  labourHalalas: number
  /** The halala the split could not place. Usually zero; reported, never
   *  absorbed into a bucket to make the columns tie. */
  unallocatedHalalas: number
  /** Whether the split accounts for the whole subtotal. */
  breakdownTies: boolean
  fuelHalalas: number
  /** Milli-litres, so the litres are an integer and never a float. */
  fuelLitresMilli: number
  fuelLogs: number
  insuranceHalalas: number
  insurancePolicies: number
  towingHalalas: number
  towingRequests: number
  /** The requests that carry no fee: the money was not recorded, so it is
   *  absent from the sum rather than counted as zero. */
  towingUnpricedRequests: number
  /** The total cost of ownership: the four buckets, and nothing else. */
  totalCostHalalas: number
  /** The distance covered inside the window. Null when it was not measured —
   *  never zero. */
  kmCovered: number | null
  /** The cost per kilometre over that distance. Null when the distance is
   *  unknown. */
  costPerKmHalalas: number | null
}

/** One fleet's costs — the same buckets, summed over the fleet's vehicles. */
export interface FleetCostRow extends VehicleCostRow {
  vehicleCount: number
  vehiclesWithCost: number
}

/** The whole scope in one line. */
export interface VehicleCostTotals {
  vehicles: number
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
   *  from. */
  unattributedWorkHalalas: number
}

export interface VehicleCostReport {
  range: { from: string | null; to: string | null }
  vehicles: VehicleCostRow[]
  vehiclesTruncated: boolean
  vehicleCount: number
  fleets: FleetCostRow[]
  fleetsTruncated: boolean
  fleetCount: number
  totals: VehicleCostTotals
}

/** The window, narrowed to one fleet when `fleetId` is set — the server's own
 *  `fleetId` filter, so the totals are that fleet's rather than the scope's. */
export type VehicleCostQuery = ReportRange & { fleetId?: string }

export interface VehicleCostApi {
  /** `GET /vehicle-costs` — the per-vehicle rollup, the per-fleet rollup and
   *  the scope totals, all computed by the server over the caller's whole
   *  scope, or over one fleet's vehicles when `fleetId` is given. */
  report(range: VehicleCostQuery): Promise<VehicleCostReport>
  /** `GET /vehicle-costs/export` — the same figures as a CSV file. */
  exportCsv(range: ReportRange & { scope?: 'vehicles' | 'fleets' }): Promise<string>
}

function costQuery(range: VehicleCostQuery, extra?: string): string {
  const params = new URLSearchParams()
  if (range.from) params.set('from', range.from)
  if (range.to) params.set('to', range.to)
  if (range.fleetId) params.set('fleetId', range.fleetId)
  if (extra) params.set('scope', extra)
  const query = params.toString()
  return query ? `?${query}` : ''
}

export function createVehicleCostApi(baseUrl: string): VehicleCostApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async report(range) {
      return request<VehicleCostReport>(`${root}/vehicle-costs${costQuery(range)}`)
    },
    async exportCsv(range) {
      /* Text, not JSON, so this cannot go through `request()`; the token and
       * the error envelope are handled the same way it would be. */
      const headers = new Headers({ accept: 'text/csv' })
      const token = accessToken()
      if (token) headers.set('authorization', `Bearer ${token}`)
      let response: Response
      try {
        response = await fetch(`${root}/vehicle-costs/export${costQuery(range, range.scope)}`, {
          headers,
          credentials: 'include',
        })
      } catch {
        throw new RepositoryError('network', 'The server could not be reached.', { status: 0 })
      }
      const text = await response.text()
      if (!response.ok) {
        let message = `Export failed with status ${response.status}.`
        try {
          message = errorWording((JSON.parse(text) as ErrorBody).error, message)
        } catch {
          /* Not an envelope; keep the status line. */
        }
        throw new RepositoryError(response.status === 403 ? 'forbidden' : 'internal', message, {
          status: response.status,
        })
      }
      return text
    },
  }
}

export const vehicleCostApi: VehicleCostApi | null = API_URL ? /* @__PURE__ */ createVehicleCostApi(API_URL) : null
