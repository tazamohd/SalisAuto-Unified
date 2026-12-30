/** The support queue, counted over every ticket (§A10).
 *
 *  `Support-Chat-Dashboard` showed an honest GAP state naming a collection
 *  called `supportChatDashboard` that does not exist. `support_tickets` does:
 *  it is tenant-owned, under the same FORCE'd RLS policy as every other tenant
 *  table (`drizzle/0001_rls.sql`), and carries a subject, a body, a priority, a
 *  status, an assignee and a `jsonb` thread. Nothing read it.
 *
 *  Why an endpoint rather than a client sum: how many tickets are open, and how
 *  they divide by status and priority, is a cross-record aggregate, and the
 *  list endpoint caps `pageSize` at 200. A dashboard that counted the page it
 *  holds would report a page's worth of backlog as the backlog — the §A10
 *  failure these report endpoints exist to prevent.
 *
 *  **What this deliberately does not report.** First-response time, resolution
 *  time and satisfaction are what a support dashboard is usually judged on, and
 *  none of the three is recorded: a ticket carries `createdAt` and `updatedAt`
 *  and nothing else with a clock in it, no row anywhere rates a ticket, and
 *  `thread`'s entries are `unknown[]` — nothing validates that a message has an
 *  author or a timestamp, so no reply can be dated and no wait can be measured
 *  from it. `firstResponseTracked`, `resolutionTimeTracked` and
 *  `satisfactionTracked` say so, rather than leaving a zero to read as a
 *  measurement.
 *
 *  Statuses and priorities are read from the rows, not assumed: the columns are
 *  `varchar` with a default, not an enum, so a hardcoded list here would go
 *  quietly wrong the first time a value outside it was written.
 *
 *  Gated on `callcenter:v` — the module the collection itself belongs to, so no
 *  cell in the RBAC matrix moves.
 *
 *  The rules live in `modules/support-reports/support-reports.service.ts` and
 *  the queries in its repository; this file checks the grant and answers.
 */
import type { FastifyInstance } from 'fastify'
import { withTenant } from '../db/tenant'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import * as supportReports from '../modules/support-reports/support-reports.service'

export function registerSupportReportRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/support/reports/queue-summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'callcenter', 'v')

    return withTenant(deps.db, principal, (tx) => supportReports.supportQueueSummaryFor(tx))
  })
}
