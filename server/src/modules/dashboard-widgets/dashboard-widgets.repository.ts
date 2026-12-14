/** Dashboard widget preferences: the queries behind the create-or-update of
 *  one widget's preference, PUT /dashboard-widgets/:widgetKey.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so RLS
 *  already narrows the caller to their organization's rows) and returns rows,
 *  or `undefined` when nothing matched.
 */
import { and, eq, isNull } from 'drizzle-orm'
import { dashboardWidgetPrefs } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type WidgetPrefRow = typeof dashboardWidgetPrefs.$inferSelect

/** The live preference row for a widget, if one was ever written. */
export async function findLiveWidgetPref(tx: Tx, widgetKey: string): Promise<WidgetPrefRow | undefined> {
  const [row] = await tx
    .select()
    .from(dashboardWidgetPrefs)
    .where(and(eq(dashboardWidgetPrefs.widgetKey, widgetKey), isNull(dashboardWidgetPrefs.deletedAt)))
    .limit(1)
  return row
}

export async function updateWidgetPref(
  tx: Tx,
  id: string,
  values: Partial<typeof dashboardWidgetPrefs.$inferInsert>,
): Promise<WidgetPrefRow | undefined> {
  const [row] = await tx.update(dashboardWidgetPrefs).set(values).where(eq(dashboardWidgetPrefs.id, id)).returning()
  return row
}

export async function insertWidgetPref(
  tx: Tx,
  values: typeof dashboardWidgetPrefs.$inferInsert,
): Promise<WidgetPrefRow | undefined> {
  const [row] = await tx
    .insert(dashboardWidgetPrefs)
    .values(values as never)
    .returning()
  return row
}
