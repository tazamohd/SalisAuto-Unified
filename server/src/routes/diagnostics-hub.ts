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
 *
 *  The rules live in `modules/obd/diagnostics-hub.service.ts` and the queries
 *  in `diagnostics-hub.repository.ts`; this file is HTTP only.
 */
import type { FastifyInstance } from 'fastify'
import { withTenant } from '../db/tenant'
import { principalOf } from '../http/context'
import type { IntegrationConfig } from '../integrations/config'
import { obdStatus, type ObdBridge } from '../integrations/obd'
import * as diagnosticsHub from '../modules/obd/diagnostics-hub.service'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'

export interface DiagnosticsHubDeps extends RouteDeps {
  bridge: ObdBridge
  config: IntegrationConfig
}

export function registerDiagnosticsHubRoutes(app: FastifyInstance, deps: DiagnosticsHubDeps): void {
  app.get('/diagnostics/hub-summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const bridge = obdStatus(deps.config, deps.bridge)

    const counts = await withTenant(deps.db, principal, (tx) => diagnosticsHub.hubCounts(tx))
    return {
      bridge: {
        configured: bridge.configured,
        state: bridge.state,
        requires: bridge.requires,
        transport: deps.bridge.name,
      },
      ...counts,
    }
  })
}
