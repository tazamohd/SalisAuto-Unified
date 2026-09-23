/** Dashboard widget preferences (BLK-004) — which widgets an org has turned
 *  off and in what order. `app/src/screens/admin/DashboardWidgets.tsx`
 *  rendered a hardcoded `enabled`/`position` for nine widgets, identical for
 *  every org and with no interaction wired at all. The widget catalog itself
 *  (name, description, icon, size, category) stays static product content in
 *  the app; this is the one thing that genuinely needed a tenant-owned row:
 *  which of the catalog's widgets *this* org has customized.
 *
 *  Not writable through the generic collection router. Toggling a widget's
 *  visibility is a create-or-update — the first toggle of any widget an org
 *  has never touched has no row yet — and the generic router's `POST` needs
 *  `dashboard:c`, a grant deliberately withheld from every operating role but
 *  `test` so a notification can only be filed by the system
 *  (`notification.ts`). Widening it would reopen that door. Instead
 *  `PUT /dashboard-widgets/:widgetKey` (`routes/dashboard-widgets.ts`) does
 *  the upsert itself, gated on `dashboard:e` alone — the same grant every
 *  operating role already holds to edit their own dashboard.
 */
import { z } from 'zod'
import { nonEmpty } from '../primitives'
import { appRow } from './common'

export const dashboardWidgetPrefUpsert = z.object({
  enabled: z.boolean(),
  position: z.number().int().min(0).max(1000),
})
export type DashboardWidgetPrefUpsert = z.infer<typeof dashboardWidgetPrefUpsert>

export const dashboardWidgetPrefRow = appRow({
  widgetKey: nonEmpty.max(64),
  enabled: z.boolean(),
  position: z.number().int(),
})
export type DashboardWidgetPrefRow = z.infer<typeof dashboardWidgetPrefRow>
