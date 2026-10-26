/** `GET /diagnostics/observability` (MVP-26 · C050) — the honest posture read.
 *
 *  What a deployment can be monitored with, from the process itself: metrics
 *  code present vs enabled, the two probes, the redacted-log guarantee, the
 *  paging transport, and the alert catalogue with the responder *role* for
 *  each surface. Gated on `settings:v`, like the other operator reads: it is
 *  deployment-level fact with no tenant data, and the same staff who configure
 *  the workshop's settings are the ones who need to see that `METRICS_TOKEN`
 *  is the difference between a scrape and a 404.
 *
 *  This route is a read of process state, so it touches no table, writes no
 *  audit row, and works while the database is degraded — which is when an
 *  operator is most likely to open it. No `withTenant`: there is no tenant
 *  data to scope, and requiring a working tenant context would make the one
 *  route an incident needs depend on the thing that is broken.
 */
import type { FastifyInstance } from 'fastify'
import { principalOf } from '../http/context'
import { observabilityPosture, type PostureDeps } from '../ops/monitoring/posture'
import { requirePermission } from '../security/permissions'

export type ObservabilityDeps = PostureDeps

export function registerObservabilityRoutes(app: FastifyInstance, deps: ObservabilityDeps): void {
  app.get('/diagnostics/observability', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'settings', 'v')
    return observabilityPosture(deps)
  })
}
