/** The per-vehicle and per-fleet cost report (MM-05) — the client half of
 *  `server/src/routes/vehicle-cost-report.ts`.
 *
 *  Not a `Collection`: an aggregate has no row identity and no writes, and the
 *  server owns every sum (§A10). Money is integer halalas throughout. The
 *  response carries `roundingHalalas` beside the parts / labour / fees split so
 *  that `subtotal = parts + labour + fees + rounding` holds exactly and a screen
 *  never has to hide a one-halala difference.
 */
import { API_URL } from './active'
import { accessToken, request, type ErrorBody } from './http'
import { RepositoryError } from './types'

export interface VehicleCostTotals {
  invoiceCount: number
  partsHalalas: number
  labourHalalas: number
  feesHalalas: number
  roundingHalalas: number
  subtotalHalalas: number
  discountHalalas: number
  vatHalalas: number
  invoicedHalalas: number
  creditedHalalas: number
  jobsNetHalalas: number
  fuelCount: number
  fuelMilliLitres: number
  fuelHalalas: number
  totalCostHalalas: number
}

export interface VehicleCostVehicleRow extends VehicleCostTotals {
  vehicleId: string
  plate: string
  vehicleLabel: string
  fleetId: string | null
  fleetName: string | null
}

export interface VehicleCostFleetRow extends VehicleCostTotals {
  fleetId: string
  fleetName: string
  vehicleCount: number
}

export type VehicleCostGroupBy = 'vehicle' | 'fleet'

export interface VehicleCostQuery {
  from?: string
  to?: string
  vehicleId?: string
  fleetId?: string
  groupBy?: VehicleCostGroupBy
}

export interface VehicleCostReport {
  range: { from: string | null; to: string | null }
  groupBy: VehicleCostGroupBy
  rows: (VehicleCostVehicleRow | VehicleCostFleetRow)[]
  totals: VehicleCostTotals
  /** Invoices that name neither a vehicle nor a job; null when none, or when a
   *  vehicle or fleet filter is set. */
  unattributed: Omit<VehicleCostTotals, 'fuelCount' | 'fuelMilliLitres' | 'fuelHalalas' | 'totalCostHalalas' | 'jobsNetHalalas'> | null
}

export interface VehicleCostsApi {
  report(query?: VehicleCostQuery): Promise<VehicleCostReport>
  /** The same table as CSV text, for the browser to save. */
  exportCsv(query?: VehicleCostQuery): Promise<string>
}

export function createVehicleCostsApi(baseUrl: string): VehicleCostsApi {
  const root = baseUrl.replace(/\/$/, '')
  const urlFor = (query: VehicleCostQuery, format: 'json' | 'csv') => {
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries({ ...query, format })) {
      if (value !== undefined && value !== '') params.set(key, String(value))
    }
    return `${root}/reports/vehicle-costs?${params.toString()}`
  }
  return {
    async report(query = {}) {
      return request<VehicleCostReport>(urlFor(query, 'json'))
    },
    async exportCsv(query = {}) {
      /* Text, not JSON, so this cannot go through `request()`; the token and the
       * error envelope are handled the way it would. */
      const headers = new Headers({ accept: 'text/csv' })
      const token = accessToken()
      if (token) headers.set('authorization', `Bearer ${token}`)
      let response: Response
      try {
        response = await fetch(urlFor(query, 'csv'), { headers, credentials: 'include' })
      } catch {
        throw new RepositoryError('network', 'The server could not be reached.', { status: 0 })
      }
      const text = await response.text()
      if (!response.ok) {
        let message = `Export failed with status ${response.status}.`
        try {
          message = (JSON.parse(text) as ErrorBody).error?.message ?? message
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

export const vehicleCostsApi: VehicleCostsApi | null = API_URL ? createVehicleCostsApi(API_URL) : null
