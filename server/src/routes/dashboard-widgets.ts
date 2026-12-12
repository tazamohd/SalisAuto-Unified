/** Dashboard widget preferences (BLK-004) — the one write this domain needs.
 *
 *  Toggling or reordering a widget is a create-or-update: an org that has
 *  never touched a given widget has no row for it yet, and the generic
 *  collection router's `POST` needs `dashboard:c` — a grant deliberately
 *  withheld from every operating role but `test` so a notification
 *  (`entities/notification.ts`, same `dashboard` module) can only be filed by
 *  the system, never typed in by a user. Widening `c` to give every role a
 *  first write here would reopen that door. This route does the upsert
 *  itself instead, gated on `dashboard:e` — the grant every operating role
 *  already holds to edit their own dashboard — so no matrix change was
 *  needed.
 *
 *  `GET /dashboard-widgets` still comes from the generic router
 *  (`registry.ts`), under the same `v` gate as every other collection.
 *
 *  The rules live in `modules/dashboard-widgets/dashboard-widgets.service.ts`
 *  and the queries in its repository; this file is HTTP only.
 */
import type { FastifyInstance } from 'fastify'
import { dashboardWidgetPrefUpsert } from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import * as dashboardWidgets from '../modules/dashboard-widgets/dashboard-widgets.service'
import { presentRow, type RouteDeps } from './collections'

function def() {
  const found = collectionByKey('dashboardWidgets')
  if (!found) throw new Error('collection "dashboardWidgets" is not registered')
  return found
}

export function registerDashboardWidgetRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.put('/dashboard-widgets/:widgetKey', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'dashboard', 'e')
    const { widgetKey } = request.params as { widgetKey: string }
    const parsed = dashboardWidgetPrefUpsert.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid widget preference.', issue?.path.join('.'))
    }

    const result = await withTenant(deps.db, principal, (tx) =>
      dashboardWidgets.saveWidgetPreference(tx, principal, widgetKey, parsed.data, metaOf(request)),
    )

    reply.code(result.created ? 201 : 200)
    return presentRow(def(), principal, result.row as Record<string, unknown>)
  })
}
