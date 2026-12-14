/** Diagnostics & OBD Hub rules: the device and reading totals, grouped, with
 *  live and mock readings kept apart.
 *
 *  The use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns the counts; the route adds the bridge status. Queries
 *  live in `diagnostics-hub.repository.ts`. The `jobcards:v` grant is checked
 *  in the route before this runs; the "why" — mock vs live, why "online" is
 *  not derived from a device's status — is written at the top of
 *  `routes/diagnostics-hub.ts`.
 */
import type { Tx } from '../../db/tenant'
import * as repo from './diagnostics-hub.repository'

export async function hubCounts(tx: Tx) {
  const devices = await repo.deviceTotals(tx)
  const byStatus = await repo.devicesByStatus(tx)
  const readings = await repo.readingTotals(tx)
  const bySeverity = await repo.openCodesBySeverity(tx)

  return {
    devices: devices?.devices ?? 0,
    devicesWithCodes: devices?.with_codes ?? 0,
    devicesByStatus: byStatus,
    readings: readings?.readings ?? 0,
    openCodes: readings?.open_codes ?? 0,
    liveReadings: readings?.live ?? 0,
    mockReadings: readings?.mock ?? 0,
    readingsToday: readings?.today ?? 0,
    lastReadAt: readings?.last_read_at ? new Date(readings.last_read_at).toISOString() : null,
    openCodesBySeverity: bySeverity.map((row) => ({ severity: row.severity ?? '', readings: row.readings })),
    /* Nothing observes a device's connection while the bridge is not
     * live; a status label left by the seed is not a heartbeat. */
    onlineTracked: false as const,
  }
}
