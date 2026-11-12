/** Integration adapter status (MVP-16).
 *
 *  This is the ONLY server endpoint that reports adapter connection state, and
 *  it derives that state from the live integration config — never from seed
 *  data rows, which carry no server authority. The screen shows "connected"
 *  only when `state === 'live' | 'sandbox' | 'mock'`; `unconfigured` maps to
 *  "pending" and `off` maps to "available".
 *
 *  Registered inside the authenticated API prefix block, so every caller needs
 *  a valid access token, and gated on `jobcards:v` — reading the dependency
 *  surface is the same class of read as opening a job card, and the answer
 *  names the credentials each adapter still needs.
 */
import type { FastifyInstance } from 'fastify'
import { loadIntegrationConfig, buildAdapterRegistry } from '../integrations/config'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'

export function registerDiagnosticsRoutes(app: FastifyInstance): void {
  app.get('/diagnostics/integrations', async (request) => {
    requirePermission(principalOf(request), 'jobcards', 'v')

    /* The OTP transport the auth module already resolved, so the messaging rows
     * report the transport in force rather than a hardcoded `off`. */
    const adapters = buildAdapterRegistry(loadIntegrationConfig(), app.auth.transport)
    return {
      integrations: adapters.map((a) => ({
        id: a.id,
        name: a.name,
        ar: a.nameAr,
        cat: a.category,
        icon: a.icon,
        status:
          a.state === 'off'
            ? 'available'
            : a.state === 'unconfigured'
              ? 'pending'
              : 'connected',
        detail: a.detail,
        ar_detail: a.detailAr,
        state: a.state,
        requires: a.requires,
      })),
    }
  })
}
