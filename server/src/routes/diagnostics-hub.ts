/** Diagnostics & OBD Hub (BLK-013) — `GET /diagnostics/hub-summary`.
 *
 *  The hub sits on the existing OBD bridge (`integrations/obd.ts`,
 *  `routes/obd.ts`) and adds no table: devices are `obd_devices`, readings are
 *  `obd_dtc_readings`, and the bridge's state is `GET /diagnostics/integrations`.
 *  What this adds is the one read those cannot give without counting a capped
 *  page (§A10): the device and reading totals, grouped.
 *
 *  **Mock vs live is kept apart on purpose.** A reading carries `mock: true`
 *  when the mock bridge produced it, and this endpoint reports live and mock
 *  readings as separate counts. Adding them would let a dev-environment mock
 *  scan read as a real one on the dashboard. `bridgeConfigured` echoes the
 *  bridge status so the screen can say, in the same breath as the numbers,
 *  that no live device is connected when none is.
 *
 *  A device's `status` is whatever the seed or the last command wrote
 *  (`live`, `idle`, `faults_found`, `clear`, …) — varchar, not an enum — so it
 *  is grouped from the rows rather than assumed. "Online" is not derived from
 *  it: with the bridge unconfigured nothing can observe a device being online,
 *  and the screen says so rather than counting a stale label.
 *
 *  Gated on `jobcards:v`, the module every diagnostics read already uses.
 */
import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { obdDevices, obdDtcReadings } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { principalOf } from '../http/context'
import type { IntegrationConfig } from '../integrations/config'
import { obdStatus, type ObdBridge } from '../integrations/obd'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'

export interface DiagnosticsHubDeps extends RouteDeps {
  bridge: ObdBridge
  config: IntegrationConfig
}

async function rows<T>(tx: Tx, query: ReturnType<typeof sql>): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

export function registerDiagnosticsHubRoutes(app: FastifyInstance, deps: DiagnosticsHubDeps): void {
  app.get('/diagnostics/hub-summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const bridge = obdStatus(deps.config, deps.bridge)

    return withTenant(deps.db, principal, async (tx) => {
      const [devices] = await rows<{ devices: number; with_codes: number }>(
        tx,
        sql`
          select count(*)::int as devices,
                 count(*) filter (where ${obdDevices.dtcCount} > 0)::int as with_codes
            from ${obdDevices}
           where ${obdDevices.deletedAt} is null
        `,
      )
      const byStatus = await rows<{ status: string; devices: number }>(
        tx,
        sql`
          select ${obdDevices.status} as status, count(*)::int as devices
            from ${obdDevices}
           where ${obdDevices.deletedAt} is null
           group by 1 order by 1
        `,
      )
      const [readings] = await rows<{
        readings: number
        open_codes: number
        live: number
        mock: number
        today: number
        last_read_at: string | Date | null
      }>(
        tx,
        sql`
          select count(*)::int as readings,
                 count(*) filter (where not ${obdDtcReadings.cleared})::int as open_codes,
                 count(*) filter (where not ${obdDtcReadings.mock})::int as live,
                 count(*) filter (where ${obdDtcReadings.mock})::int as mock,
                 count(*) filter (where (${obdDtcReadings.readAt} at time zone 'Asia/Riyadh')::date
                                      = (now() at time zone 'Asia/Riyadh')::date)::int as today,
                 max(${obdDtcReadings.readAt}) as last_read_at
            from ${obdDtcReadings}
           where ${obdDtcReadings.deletedAt} is null
        `,
      )
      const bySeverity = await rows<{ severity: string | null; readings: number }>(
        tx,
        sql`
          select ${obdDtcReadings.severity} as severity, count(*)::int as readings
            from ${obdDtcReadings}
           where ${obdDtcReadings.deletedAt} is null and not ${obdDtcReadings.cleared}
           group by 1 order by 1
        `,
      )

      return {
        bridge: {
          configured: bridge.configured,
          state: bridge.state,
          requires: bridge.requires,
          transport: deps.bridge.name,
        },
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
        onlineTracked: false,
      }
    })
  })
}
