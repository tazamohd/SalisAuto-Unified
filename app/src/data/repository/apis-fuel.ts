import { request } from './http'
import { API_URL } from './active'

/* One slice of `../repository.ts`, the module every importer uses. Bespoke
 * live-only APIs for the fuel log (MM-04): the reconciliation report and the
 * CSV import, neither of which the generic collection seam can express. */

/** What the reconciliation view says about one fill.
 *
 *  `issues` is empty for a fill that nothing contradicts — and also for a fill
 *  that could not be judged, which is why `tankSizeRecorded` and
 *  `odometerRecorded` are reported beside it. A vehicle whose tank size was
 *  never recorded is **unmeasured**, not clean, and the screen counts those
 *  separately rather than letting an empty list read as a pass. */
export interface FuelReconciliationRow {
  id: string
  vehicleId: string
  vehicleLabel: string
  station: string
  driverName: string | null
  litres: number
  totalHalalas: number
  odometerKm: number | null
  filledAt: string
  issues: string[]
  /** How far the odometer dropped against the previous fill on this vehicle. */
  odometerDropKm: number | null
  /** How much more was put in than the tank holds. */
  overCapacityLitres: number | null
  tankSizeRecorded: boolean
  odometerRecorded: boolean
}

/** The reconciliation report over the caller's own fills. */
export interface FuelReconciliation {
  fills: number
  vehicles: number
  flagged: number
  odometerBackwards: number
  aboveTankCapacity: number
  /** Vehicles whose fills cannot be checked against a tank size, because no
   *  tank size is recorded for them. */
  vehiclesWithoutTankSize: number
  /** Fills with no odometer, which cannot be compared to a previous fill. */
  fillsWithoutOdometer: number
  /** Always false: litres per 100 km needs a full tank at both ends, and
   *  nothing records when a tank was last full. */
  consumptionTracked: boolean
  rows: FuelReconciliationRow[]
  truncated: boolean
}

/** One problem in a fuel file, against the line it is on. */
export interface FuelImportError {
  line: number
  column: string | null
  message: string
}

/** The result of a fuel import — the same shape for a dry run and for a
 *  committed one, so the screen renders one thing. `created` is 0 on a dry
 *  run, and the dry run is what the screen always does first. */
export interface FuelImportResult {
  entity: string
  dryRun: boolean
  rows: number
  valid: number
  created: number
  errors: FuelImportError[]
}

export interface FuelLogApi {
  /** `GET /fuel-logs/reconciliation` — what does not add up. */
  reconciliation(): Promise<FuelReconciliation>
  /** `POST /fuel-logs/import` — a fuel file. `dryRun` judges the file and
   *  writes nothing; without it the file is written, and only if every row
   *  passed. */
  importCsv(csv: string, dryRun: boolean): Promise<FuelImportResult>
}

export function createFuelLogApi(baseUrl: string): FuelLogApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async reconciliation() {
      return request<FuelReconciliation>(`${root}/fuel-logs/reconciliation`)
    },
    async importCsv(csv: string, dryRun: boolean) {
      return request<FuelImportResult>(`${root}/fuel-logs/import?dryRun=${dryRun ? 'true' : 'false'}`, {
        method: 'POST',
        body: JSON.stringify({ csv }),
      })
    },
  }
}

/** The live fuel API, or null when this build has no server — the same
 *  choice `vehicleHealthApi` makes, so a screen without a backend says which
 *  endpoint it needs rather than pretending to have read something. */
export const fuelLogApi: FuelLogApi | null = API_URL ? /* @__PURE__ */ createFuelLogApi(API_URL) : null
