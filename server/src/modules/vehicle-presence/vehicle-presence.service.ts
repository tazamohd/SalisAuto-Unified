/** How many vehicles are in the workshop now (task 3.8.1).
 *
 *  The count is the server's: it reads the job cards, so it cannot drift from
 *  the work the workshop actually has in hand. A vehicle is in the workshop
 *  while one of its job cards is open — `pending` or `in_progress`.
 *
 *  The query lives in `vehicle-presence.repository.ts`; the `vehicles:v` and
 *  `jobcards:v` grants are checked by the route, and the "why" is written at
 *  the top of `routes/vehicle-presence.ts`. Read-only, so nothing here is
 *  audited.
 */
import type { Tx } from '../../db/tenant'
import * as repo from './vehicle-presence.repository'

export interface VehiclePresenceVehicle {
  vehicleId: string
  plate: string
  makeModel: string
  /** The open job card the vehicle is on. */
  jobCode: string
  jobStatus: string
  customerName: string
}

export interface VehiclePresence {
  /** The moment the figures were taken. */
  asOf: string
  /** Every vehicle in the caller's scope. */
  totalVehicles: number
  /** The vehicles with an open job card. */
  inWorkshop: number
  /** Which vehicles, each with the open card it is on. */
  vehicles: VehiclePresenceVehicle[]
}

/** GET /vehicle-presence: the register's size and the part of it in the
 *  workshop, in one transaction. */
export async function presence(tx: Tx): Promise<VehiclePresence> {
  const [counts] = await repo.presenceCounts(tx)
  const rows = await repo.vehiclesInWorkshop(tx)
  return {
    asOf: new Date().toISOString(),
    totalVehicles: Number(counts?.total_vehicles ?? 0),
    inWorkshop: Number(counts?.in_workshop ?? 0),
    vehicles: rows.map((row) => ({
      vehicleId: row.id,
      plate: row.plate,
      makeModel: row.make_model,
      jobCode: row.job_code,
      jobStatus: row.job_status,
      customerName: row.customer_name,
    })),
  }
}