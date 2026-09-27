/** Service templates — counted over the canned-job catalogue
 *  (BLK-013 wave 2 · pack AC).
 *
 *  `Service-Templates` was a zero-stat kit asking for a collection of reusable
 *  service templates. That collection already exists: a canned job (`canned_jobs`
 *  + `canned_job_lines`, 0020) IS a reusable, priced service package that an
 *  advisor applies to an estimate. A second `service_templates` table would be
 *  two answers to one question, and the two would drift the first time someone
 *  edited one of them. So the screen reads `cannedJobs`, and this endpoint
 *  counts the whole catalogue for its tiles (§A10 — the list caps at 200).
 *
 *  Gated on `estimates:v`, the module the `cannedJobs` collection and its write
 *  routes already belong to, so nothing in the matrix moves.
 */
import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { cannedJobs } from '../../db/schema'
import { withTenant } from '../../db/tenant'
import { principalOf } from '../../http/context'
import { requirePermission } from '../../security/permissions'
import type { RouteDeps } from '../collections'
import { num, rows } from './shared'

export function registerServiceTemplateRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/workshop/service-templates/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const [totals] = await rows<{ total: number; active: number; empty: number }>(
        tx,
        sql`select count(*)::int as total,
                   count(*) filter (where active)::int as active,
                   count(*) filter (where line_count = 0)::int as empty
              from ${cannedJobs} where deleted_at is null`,
      )
      const byCategory = await rows<{ category: string | null; templates: number }>(
        tx,
        sql`select category, count(*)::int as templates
              from ${cannedJobs} where deleted_at is null
             group by category order by count(*) desc, category nulls last`,
      )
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
    })
  })
}
