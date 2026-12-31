/** Vehicle Health Monitoring (BLK-013): turns each vehicle's aggregate into a
 *  health band through `vehicleHealthBandOf` in `@salis/contract`, counts the
 *  bands over every vehicle in scope, and returns the worst-first rows.
 *
 *  The query lives in `vehicle-health.repository.ts`; the `vehicles:v` and
 *  `jobcards:v` grants are checked by the route, and the "why" is written at
 *  the top of `routes/vehicle-health.ts`. Read-only, so nothing here is
 *  audited.
 */
import {
  VEHICLE_HEALTH_BANDS,
  vehicleHealthBandOf,
  type VehicleHealthBand,
  type VehicleHealthSignals,
} from '@salis/contract'
import type { Principal, Tx } from '../../db/tenant'
import * as repo from './vehicle-health.repository'

/** How many rows one read returns; the band counts cover every vehicle. */
export const VEHICLE_HEALTH_ROW_LIMIT = 200

const SEVERITY_BY_RANK = ['ok', 'monitor', 'attention', 'urgent', 'unsafe'] as const

/** GET /vehicle-health: every vehicle in scope assessed, in one transaction. */
export async function assessFleetHealth(tx: Tx, principal: Principal) {
  const aggregates = await repo.vehicleAggregates(tx, principal)

  const now = Date.now()
  const assessed = aggregates.map((row) => {
    const signals: VehicleHealthSignals = {
      findings: row.findings ?? 0,
      worstFinding: row.worst_rank == null ? null : SEVERITY_BY_RANK[row.worst_rank] ?? null,
      openDtcs: row.open_dtcs ?? 0,
      highDtcs: row.high_dtcs ?? 0,
    }
    const lastService = row.last_service_at ? new Date(row.last_service_at) : null
    return {
      vehicleId: row.id,
      plate: row.plate,
      makeModel: row.make_model,
      band: vehicleHealthBandOf(signals) as VehicleHealthBand,
      inspectedJobCode: row.job_code,
      findings: signals.findings,
      flaggedFindings: row.flagged ?? 0,
      worstFinding: signals.worstFinding,
      openDtcs: signals.openDtcs,
      highDtcs: signals.highDtcs,
      lastServiceAt: lastService ? lastService.toISOString() : null,
      /* Floored at zero, like the other elapsed-time calculations in this
       * codebase. `last_service_at` is the database's clock and `now` is
       * this process's, so the service can be recorded a fraction of a
       * millisecond ahead of the caller; `Math.floor` of a negative
       * fraction is -1, and "−1 days since the service" is not a number
       * any report should print. */
      daysSinceService: lastService
        ? Math.max(0, Math.floor((now - lastService.getTime()) / 86_400_000))
        : null,
    }
  })

  const byBand = Object.fromEntries(VEHICLE_HEALTH_BANDS.map((band) => [band, 0])) as Record<VehicleHealthBand, number>
  for (const row of assessed) byBand[row.band] += 1

  const rank = (band: VehicleHealthBand) => VEHICLE_HEALTH_BANDS.indexOf(band)
  const ordered = [...assessed].sort((a, b) => rank(a.band) - rank(b.band) || (a.plate < b.plate ? -1 : a.plate > b.plate ? 1 : 0))

  return {
    vehicles: assessed.length,
    byBand,
    rows: ordered.slice(0, VEHICLE_HEALTH_ROW_LIMIT),
    truncated: ordered.length > VEHICLE_HEALTH_ROW_LIMIT,
    /* What a health monitor usually claims and this one cannot. */
    serviceDueTracked: false,
    continuousTelemetry: false,
    scoreTracked: false,
  }
}
