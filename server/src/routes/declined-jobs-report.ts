/** Server-computed declined-job analytics — GET /reports/declined-jobs.
 *
 *  Same §A10 discipline the workshop and finance reports hold: lost revenue,
 *  recovered revenue, decline-reason mix and advisor conversion are summed in
 *  SQL over the whole tenant scope, inside the RLS transaction — never handed
 *  to a client to total from a page of rows.
 *
 *  "Lost" is every job still in an active decline state (`declined`,
 *  `follow_up_scheduled`, `contacted`, `reconsidering`) — money the shop has
 *  not collected and has not given up on either. "Recovered" is
 *  `approved_later`: a customer who said no and then said yes. The two are
 *  never summed together; a shop wants to know both, not their difference.
 *
 *  The rules live in `modules/declined-jobs-report/declined-jobs-report.service.ts`
 *  and the queries in its repository; this file is HTTP only.
 */
import { fieldHidden } from '@salis/contract'
import type { FastifyInstance } from 'fastify'
import { withTenant } from '../db/tenant'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { Database } from '../db/client'
import type { Env } from '../env'
import * as declinedJobAnalytics from '../modules/declined-jobs-report/declined-jobs-report.service'

export interface DeclinedJobsReportDeps {
  db: Database
  env: Env
}

export function registerDeclinedJobsReportRoutes(app: FastifyInstance, deps: DeclinedJobsReportDeps): void {
  /* Gated on `estimates:v` — the module declined jobs are tracked under
   * (`registry.ts`). Every role that reads estimates reads their conversion
   * outcome. */
  app.get('/reports/declined-jobs', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'v')

    const hidePrices = fieldHidden('Estimate prices', principal.role)
    return withTenant(deps.db, principal, (tx) => declinedJobAnalytics.declinedJobsAnalytics(tx, { hidePrices }))
  })
}
