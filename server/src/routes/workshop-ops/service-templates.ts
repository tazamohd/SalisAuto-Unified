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
 *
 *  The rules live in `modules/workshop/service-templates.service.ts` and the
 *  queries in its repository; this file is HTTP only.
 */
import type { FastifyInstance } from 'fastify'
import { withTenant } from '../../db/tenant'
import { principalOf } from '../../http/context'
import { requirePermission } from '../../security/permissions'
import * as serviceTemplates from '../../modules/workshop/service-templates.service'
import type { RouteDeps } from '../collections'

export function registerServiceTemplateRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/workshop/service-templates/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'v')
    return withTenant(deps.db, principal, (tx) => serviceTemplates.serviceTemplateCounts(tx))
  })
}
