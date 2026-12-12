/** The compliance registers, counted over every record (§A10) — BLK-013 wave
 *  2, pack AF.
 *
 *  Five read-only endpoints, one per permission module, so a screen only ever
 *  asks for what its reader may see and the overview can compose the ones the
 *  signed-in role holds:
 *
 *    GET /compliance/summary           compliance:v  obligations + waste
 *    GET /quality/summary              quality:v     nonconformities + calibration counts
 *    GET /quality/calibration/status   quality:v     every tool's derived state
 *    GET /safety/summary               safety:v      the incident log
 *    GET /contracts/summary            accounting:v  the contract register
 *
 *  Why endpoints rather than client sums: every figure here is a cross-record
 *  aggregate and the list endpoints cap `pageSize` at 200, so a screen that
 *  counted the page it holds would report a page's worth of overdue items as
 *  all of them.
 *
 *  Every "overdue", "expiring" and "next due" is derived here from recorded
 *  dates and today (UTC) — `modules/compliance-reports/compliance-reports.derive.ts` holds the rules, and the SQL
 *  in the repository applies the same ones. RLS scopes every query: a branch manager's
 *  figures are their branch's, and another organization's rows are not there
 *  to count.
 *
 *  What is deliberately not reported, because nothing records it:
 *  - an ISO "compliance score" — no audit result is recorded to score;
 *  - an OSHA "recordable" count — recordability is a jurisdiction's rule, and
 *    this register records the injury flag, which is what it can know;
 *  - contract utilisation and SLA breaches — no contract records a cap or a
 *    service level, and fleet service contracts (which do carry a value) are
 *    reported on the fleet screens that own them.
 *  Each is `false` in a `*Tracked` flag rather than a zero that reads as a
 *  measurement.
 *
 *  The rules live in `modules/compliance-reports/compliance-reports.service.ts`
 *  and the queries in `compliance-reports.repository.ts`; this file is the HTTP
 *  layer.
 */
import type { FastifyInstance } from 'fastify'
import { todayIso } from '../modules/compliance-reports/compliance-reports.derive'
import { withTenant } from '../db/tenant'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import * as reports from '../modules/compliance-reports/compliance-reports.service'

export function registerComplianceReportRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/compliance/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'compliance', 'v')
    const today = todayIso()
    return withTenant(deps.db, principal, (tx) => reports.complianceSummary(tx, principal, today))
  })

  app.get('/quality/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'quality', 'v')
    const today = todayIso()
    return withTenant(deps.db, principal, (tx) => reports.qualitySummary(tx, principal, today))
  })

  app.get('/quality/calibration/status', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'quality', 'v')
    const today = todayIso()
    return withTenant(deps.db, principal, (tx) => reports.calibrationStatusReport(tx, principal, today))
  })

  app.get('/safety/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'safety', 'v')
    const today = todayIso()
    return withTenant(deps.db, principal, (tx) => reports.safetySummary(tx, today))
  })

  app.get('/contracts/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'accounting', 'v')
    const today = todayIso()
    return withTenant(deps.db, principal, (tx) => reports.contractsSummary(tx, today))
  })
}
