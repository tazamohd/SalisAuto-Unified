/** Service templates: the tiles for the canned-job catalogue — how many
 *  templates there are, how many are active, how many have no lines, and how
 *  they split by category — counted over the whole catalogue, not a page.
 *
 *  The queries live in `service-templates.repository.ts`; the `estimates:v`
 *  grant is checked by the route, `routes/workshop-ops/service-templates.ts`.
 *  Read-only, so nothing here is audited.
 */
import type { Tx } from '../../db/tenant'
import * as repo from './service-templates.repository'

/** The driver returns bigint sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

/** GET /workshop/service-templates/summary: every figure, in one transaction. */
export async function serviceTemplateCounts(tx: Tx) {
  const totals = await repo.templateTotals(tx)
  const byCategory = await repo.templatesByCategory(tx)
  return {
    templates: num(totals?.total),
    active: num(totals?.active),
    inactive: num(totals?.total) - num(totals?.active),
    withoutLines: num(totals?.empty),
    /** Grouped from the rows: `category` is free text, not an enum. Null
     *  is a template filed under no category. */
    byCategory: byCategory.map((row) => ({ category: row.category, templates: num(row.templates) })),
    /** Nothing records a canned job being applied to an estimate — lines
     *  are copied verbatim, with no back-reference — so usage is absent. */
    usageTracked: false,
  }
}
