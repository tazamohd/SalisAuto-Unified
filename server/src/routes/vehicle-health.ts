/** Vehicle Health Monitoring (BLK-013) — `GET /vehicle-health`.
 *
 *  One health band per vehicle, derived by `vehicleHealthBandOf` in
 *  `@salis/contract` from what this system actually recorded (the rule and its
 *  reasons are stated there):
 *
 *  - the findings on the vehicle's most recent **inspected** job card
 *    (`inspection_findings` via `job_cards.vehicle_id`), and
 *  - uncleared OBD trouble codes (`obd_dtc_readings`) on a device whose plate
 *    matches the vehicle's — `obd_devices` carries a plate and a VIN label but
 *    no vehicle id, and the seeded VIN labels are not valid VINs, so the plate
 *    (compared without spaces, case-insensitively) is the one join available.
 *
 *  The band counts are over **every** vehicle in the caller's scope (§A10);
 *  the rows are the worst-first first `ROW_LIMIT`, with `truncated` saying so.
 *  Every read runs under the caller's own RLS, so a technician's `own` scope,
 *  a manager's branch and another tenant's rows all narrow here exactly as they
 *  do on the collections.
 *
 *  **Not measured, and flagged as such:** service due-ness (no service interval
 *  or schedule exists anywhere in the schema — `daysSinceService` is a fact,
 *  not a verdict), continuous telemetry (OBD readings are point-in-time scans,
 *  and the bridge itself is unconfigured by default), and any percentage
 *  score.
 *
 *  Gated on `vehicles:v` **and** `jobcards:v`: the answer is read from both.
 *  Every role holding the first also holds the second, so no role loses a
 *  screen it could use, and nothing is widened.
 */
import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import {
  VEHICLE_HEALTH_BANDS,
  vehicleHealthBandOf,
  type VehicleHealthBand,
  type VehicleHealthSignals,
} from '@salis/contract'
import { withTenant, type Tx } from '../db/tenant'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'

export const ROW_LIMIT = 200

const SEVERITY_BY_RANK = ['ok', 'monitor', 'attention', 'urgent', 'unsafe'] as const

async function rows<T>(tx: Tx, query: ReturnType<typeof sql>): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

interface Aggregate {
  id: string
  plate: string
  make_model: string
  last_service_at: string | Date | null
  job_code: string | null
  findings: number | null
  worst_rank: number | null
  flagged: number | null
  open_dtcs: number | null
  high_dtcs: number | null
}

export function registerVehicleHealthRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/vehicle-health', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')
    requirePermission(principal, 'jobcards', 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const aggregates = await rows<Aggregate>(
        tx,
        sql`
          with latest_job as (
            select distinct on (j.vehicle_id) j.vehicle_id, j.id as job_id, j.code
              from job_cards j
             where j.deleted_at is null
               and j.vehicle_id is not null
               and exists (select 1 from inspection_findings f
                            where f.job_card_id = j.id and f.deleted_at is null)
             order by j.vehicle_id, j.created_at desc, j.id desc
          ),
          finding_stats as (
            select lj.vehicle_id,
                   count(*)::int as findings,
                   max(case f.severity when 'ok' then 0 when 'monitor' then 1 when 'attention' then 2
                                       when 'urgent' then 3 when 'unsafe' then 4 else 0 end)::int as worst_rank,
                   count(*) filter (where f.severity in ('attention','urgent','unsafe'))::int as flagged
              from latest_job lj
              join inspection_findings f on f.job_card_id = lj.job_id and f.deleted_at is null
             group by lj.vehicle_id
          ),
          dtc_stats as (
            select v.id as vehicle_id,
                   count(r.id)::int as open_dtcs,
                   count(r.id) filter (where r.severity = 'high')::int as high_dtcs
              from vehicles v
              join obd_devices d
                on d.deleted_at is null
               and d.plate is not null
               and upper(replace(d.plate, ' ', '')) = upper(replace(v.plate, ' ', ''))
              join obd_dtc_readings r
                on r.device_id = d.id and r.cleared = false and r.deleted_at is null
             where v.deleted_at is null
             group by v.id
          )
          select v.id, v.plate, v.make_model, v.last_service_at,
                 lj.code as job_code,
                 fs.findings, fs.worst_rank, fs.flagged,
                 ds.open_dtcs, ds.high_dtcs
            from vehicles v
            left join latest_job lj on lj.vehicle_id = v.id
            left join finding_stats fs on fs.vehicle_id = v.id
            left join dtc_stats ds on ds.vehicle_id = v.id
           where v.deleted_at is null
           order by v.plate, v.id
        `,
      )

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
        rows: ordered.slice(0, ROW_LIMIT),
        truncated: ordered.length > ROW_LIMIT,
        /* What a health monitor usually claims and this one cannot. */
        serviceDueTracked: false,
        continuousTelemetry: false,
        scoreTracked: false,
      }
    })
  })
}
