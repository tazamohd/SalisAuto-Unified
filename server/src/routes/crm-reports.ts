/** Customer-feedback aggregates (§A10).
 *
 *  `Customer-Reviews-Ratings` showed an honest GAP state under BLK-013 while
 *  nothing served it. `customerFeedback` is real and writable
 *  (`feedback`/`customer-feedback` in the collection registry), so the rows
 *  themselves need no new endpoint — the screen reads them through the generic
 *  collection router.
 *
 *  The counts and the average do need one. A review count and a mean rating are
 *  cross-record aggregates over every row in the tenant, and the list endpoint
 *  caps `pageSize` at 200 (`MAX_PAGE_SIZE`, a ceiling and not a promise): a
 *  client averaging the rows it happens to hold would report one page's mean as
 *  the workshop's, which is the §A10 failure the report endpoints exist to
 *  prevent. So the server computes them here, over all rows.
 *
 *  The rating mean is returned as integer tenths, never a float, matching
 *  `technician-leaderboard`'s `avgRatingTenths` — and `null` rather than `0`
 *  when nothing has been rated, because "no ratings" is not "rated zero".
 *
 *  `repliesTracked: false` is stated rather than left to inference: the spec's
 *  "Awaiting Reply" and "Response Rate" figures have nothing behind them —
 *  `customer_feedback` holds no reply, responder or replied-at column, and no
 *  other table records a response to a review. The screen says so instead of
 *  showing a rate it cannot compute.
 *
 *  Gated on `crm:v`, the module `feedback` already belongs to, so no cell in
 *  the RBAC matrix moves: every role that can list the reviews can read their
 *  totals.
 *
 *  The rules live in `modules/crm/crm-reports.service.ts` and the queries in
 *  its repository; this file is HTTP only.
 */
import type { FastifyInstance } from 'fastify'
import { withTenant } from '../db/tenant'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import * as crmReports from '../modules/crm/crm-reports.service'
import type { RouteDeps } from './collections'

export function registerCrmReportRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/crm/reports/feedback-summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')

    return withTenant(deps.db, principal, (tx) => crmReports.feedbackTotalsReport(tx))
  })
}
