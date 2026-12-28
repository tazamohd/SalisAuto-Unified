/** `GET /system/status` — what the System Status screen reads.
 *
 *  One read, four sources, none invented: a `select 1` for database readiness,
 *  the newest `system_health` sample (the table has no writer in this build, so
 *  it is usually null — and null is what the screen is told), the tenant's
 *  newest retention run and restore drill, and the Integration Center's own
 *  per-entry health. `/health` and `/ready` stay the unauthenticated probes; this
 *  is the administrator's view and needs `settings:v`.
 *
 *  The restore drill is reduced to when and pass/fail. Its target, label and
 *  notes belong to the owner-only `/backup/drills` read, and this route is
 *  open to every role that can view settings.
 *
 *  The rules live in `modules/system-status/system-status.service.ts` and the
 *  queries in `system-status.repository.ts`; this file is HTTP only.
 */
import type { FastifyInstance } from 'fastify'
import type { SystemStatus } from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant, type Principal } from '../db/tenant'
import { forbidden } from '../http/errors'
import { principalOf } from '../http/context'
import * as statusService from '../modules/system-status/system-status.service'
import { requirePermission } from '../security/permissions'

function requireStaff(principal: Principal): void {
  if (principal.scope === 'self' || principal.scope === 'external') {
    throw forbidden({
      en: 'System status is an administrator view.',
      ar: 'صفحة حالة النظام مخصصة لمسؤولي النظام.',
    })
  }
}

export function registerSystemStatusRoutes(app: FastifyInstance, deps: { db: Database }): void {
  app.get('/system/status', async (request): Promise<SystemStatus> => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'settings', 'v')

    let ready = true
    try {
      await statusService.probeDatabase(deps.db)
    } catch (error) {
      app.log.error({ err: error }, 'system status: database probe failed')
      ready = false
    }

    /* A failed probe answers without opening the tenant transaction; the why
     * is at `statusService.unreadStatus`. */
    if (!ready) return statusService.unreadStatus()

    return withTenant(deps.db, principal, (tx) => statusService.readStatus(tx, principal))
  })
}
