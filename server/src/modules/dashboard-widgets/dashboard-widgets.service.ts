/** Dashboard widget preferences (BLK-004): toggling or reordering one widget,
 *  as a create-or-update — an org that has never touched a widget has no row
 *  for it yet. Each write is audited.
 *
 *  The queries live in `dashboard-widgets.repository.ts`; the `dashboard:e`
 *  grant is checked and the body parsed by the route.
 */
import { ulid } from 'ulid'
import type { z } from 'zod'
import type { dashboardWidgetPrefUpsert } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest } from '../../http/errors'
import * as repo from './dashboard-widgets.repository'
import type { WidgetPrefRow } from './dashboard-widgets.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** The parsed body; the route validates it. */
type WidgetPrefInput = z.infer<typeof dashboardWidgetPrefUpsert>

/** Writes one widget's preference. `created` is true when no live row existed
 *  and one was inserted, false when the existing row was updated. */
export async function saveWidgetPreference(
  tx: Tx,
  principal: Principal,
  widgetKey: string,
  input: WidgetPrefInput,
  meta: AuditMeta = {},
): Promise<{ row: WidgetPrefRow; created: boolean }> {
  const existing = await repo.findLiveWidgetPref(tx, widgetKey)

  if (existing) {
    const updated = await repo.updateWidgetPref(tx, existing.id, {
      enabled: input.enabled,
      position: input.position,
      updatedBy: principal.userId,
    })
    if (!updated) throw badRequest('Could not update the widget preference.')

    await writeAudit(tx, {
      actor: principal,
      action: 'update',
      entity: 'dashboard_widget_pref',
      entityId: updated.id,
      before: existing as Record<string, unknown>,
      after: updated as Record<string, unknown>,
      ...meta,
    })

    return { row: updated, created: false }
  }

  const id = ulid()
  const created = await repo.insertWidgetPref(tx, {
    id,
    orgId: principal.orgId,
    branchId: principal.branchId,
    widgetKey,
    enabled: input.enabled,
    position: input.position,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  } as never)
  if (!created) throw badRequest('Could not create the widget preference.')

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'dashboard_widget_pref',
    entityId: created.id,
    after: created as Record<string, unknown>,
    ...meta,
  })

  return { row: created, created: true }
}
