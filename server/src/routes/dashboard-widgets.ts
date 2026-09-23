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
 */
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { dashboardWidgetPrefUpsert } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { dashboardWidgetPrefs } from '../db/schema'
import { withTenant } from '../db/tenant'
import { and, eq, isNull } from 'drizzle-orm'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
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

    const result = await withTenant(deps.db, principal, async (tx) => {
      const [existing] = await tx
        .select()
        .from(dashboardWidgetPrefs)
        .where(and(eq(dashboardWidgetPrefs.widgetKey, widgetKey), isNull(dashboardWidgetPrefs.deletedAt)))
        .limit(1)

      if (existing) {
        const [updated] = await tx
          .update(dashboardWidgetPrefs)
          .set({
            enabled: parsed.data.enabled,
            position: parsed.data.position,
            updatedBy: principal.userId,
          })
          .where(eq(dashboardWidgetPrefs.id, existing.id))
          .returning()
        if (!updated) throw badRequest('Could not update the widget preference.')

        await writeAudit(tx, {
          actor: principal,
          action: 'update',
          entity: 'dashboard_widget_pref',
          entityId: updated.id,
          before: existing as Record<string, unknown>,
          after: updated as Record<string, unknown>,
          ...metaOf(request),
        })

        return { row: updated, created: false }
      }

      const id = ulid()
      const [created] = await tx
        .insert(dashboardWidgetPrefs)
        .values({
          id,
          orgId: principal.orgId,
          branchId: principal.branchId,
          widgetKey,
          enabled: parsed.data.enabled,
          position: parsed.data.position,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        } as never)
        .returning()
      if (!created) throw badRequest('Could not create the widget preference.')

      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'dashboard_widget_pref',
        entityId: created.id,
        after: created as Record<string, unknown>,
        ...metaOf(request),
      })

      return { row: created, created: true }
    })

    reply.code(result.created ? 201 : 200)
    return presentRow(def(), principal, result.row as Record<string, unknown>)
  })
}
