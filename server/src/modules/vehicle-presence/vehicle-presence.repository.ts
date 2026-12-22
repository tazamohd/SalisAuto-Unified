/** The queries behind `GET /vehicle-presence`: how many vehicles have an open
 *  job card, and which ones (task 3.8.1).
 *
 *  **A vehicle in the workshop is a vehicle with an open job card.** The
 *  register's own `vehicles.status` is a directory flag somebody types —
 *  nothing in the job card's life maintains it — so a count taken from it
 *  says what the last person entered, not what the workshop is doing. The
 *  job cards are the record: a card that is `pending` or `in_progress` is
 *  work in hand, and the vehicle on it is in the yard.
 *
 *  Takes the caller's `tx` (opened by `withTenant()`), so every row is over
 *  the caller's own row-level-security scope: a technician sees the vehicles
 *  their scope covers, and another tenant's rows are not counted at all.
 */
import { sql, type SQL } from 'drizzle-orm'
import type { Tx } from '../../db/tenant'

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/** A job card whose vehicle is still in the workshop. `completed`, `delivered`
 *  and `cancelled` are past work; `pending` and `in_progress` are a vehicle
 *  the workshop cannot use right now — the same two statuses the fleet
 *  metrics count (`modules/fleets/fleets.service.ts`). */
const OPEN_JOB_STATUSES = ['pending', 'in_progress'] as const

export interface VehiclePresenceCounts {
  total_vehicles: number
  in_workshop: number
}

export interface VehiclePresenceRow {
  id: string
  plate: string
  make_model: string
  job_code: string
  job_status: string
  customer_name: string
}

/** The register's size and how much of it is in the workshop. Two figures
 *  from one statement, so they are the same moment. */
export function presenceCounts(tx: Tx) {
  return rows<VehiclePresenceCounts>(tx, sql`
    select
      (select count(*)::int from vehicles v where v.deleted_at is null) as total_vehicles,
      (select count(distinct v.id)::int
         from vehicles v
         join job_cards j on j.vehicle_id = v.id and j.org_id = v.org_id
        where v.deleted_at is null
          and j.deleted_at is null
          and j.status in ('pending', 'in_progress')) as in_workshop
  `)
}

/** The vehicles in the workshop, each with the open card it is on. A vehicle
 *  with two open cards is one vehicle, so the rows are distinct on the
 *  vehicle and the newest card is the one named. */
export function vehiclesInWorkshop(tx: Tx) {
  return rows<VehiclePresenceRow>(tx, sql`
    select distinct on (v.id)
           v.id, v.plate, v.make_model,
           j.code as job_code, j.status as job_status, j.customer_name
      from vehicles v
      join job_cards j on j.vehicle_id = v.id and j.org_id = v.org_id
     where v.deleted_at is null
       and j.deleted_at is null
       and j.status in ('pending', 'in_progress')
     order by v.id, j.created_at desc, j.id desc
  `)
}

/** The statuses a vehicle in the workshop counts as, for the callers that
 *  need the same rule (the tests, and any future reader). */
export const OPEN_JOB_STATUS_LIST: readonly string[] = OPEN_JOB_STATUSES