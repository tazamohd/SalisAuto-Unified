/** Vehicle Health Monitoring (BLK-013): the one aggregate query behind
 *  `GET /vehicle-health` — per vehicle, its latest inspected job card's
 *  findings and the uncleared OBD trouble codes on a device whose plate
 *  matches.
 *
 *  Takes the caller's `tx` (opened by `withTenant()`), so every row is over
 *  the caller's RLS scope, and returns the driver's rows.
 */
import { sql, type SQL } from 'drizzle-orm'
import { vehicles } from '../../db/schema'
import type { Principal, Tx } from '../../db/tenant'
import { assignedVehicles } from '../collections/own-scope.repository'

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

export interface VehicleHealthAggregate {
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

/** Every vehicle in scope, by plate. `obd_devices` carries a plate and a VIN
 *  label but no vehicle id, and the seeded VIN labels are not valid VINs, so
 *  the plate (compared without spaces, case-insensitively) is the one join
 *  available. */
export function vehicleAggregates(tx: Tx, principal: Principal) {
  const mine = assignedVehicles(tx, principal)
  return rows<VehicleHealthAggregate>(
    tx,
    sql`
      with latest_job as (
        select distinct on (j.vehicle_id) j.vehicle_id, j.id as job_id, j.code
          from job_cards j
         where j.deleted_at is null
           and j.vehicle_id is not null
           and exists (select 1 from inspection_findings f
                        where f.job_card_id = j.id and f.deleted_at is null and f.severity <> 'na')
         order by j.vehicle_id, j.created_at desc, j.id desc
      ),
      finding_stats as (
        select lj.vehicle_id,
               count(*)::int as findings,
               max(case f.severity when 'ok' then 0 when 'monitor' then 1 when 'attention' then 2
                                   when 'urgent' then 3 when 'unsafe' then 4 else 0 end)::int as worst_rank,
               count(*) filter (where f.severity in ('attention','urgent','unsafe'))::int as flagged
          from latest_job lj
          join inspection_findings f on f.job_card_id = lj.job_id and f.deleted_at is null and f.severity <> 'na'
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
         ${mine ? sql`and v.id in (select ${vehicles.id} from ${vehicles} where ${mine})` : sql``}
       order by v.plate, v.id
    `,
  )
}
