/** Staff productivity from recorded time (§A10).
 *
 *  `Productivity-Tracker` showed an honest GAP state under BLK-013 while
 *  nothing served it. `timesheets` is real and records exactly what a
 *  productivity view of recorded time needs: an employee, a work date, a clock
 *  in and out, the minutes, and whether the entry was approved.
 *
 *  Why this is an endpoint rather than a client sum: hours per employee across
 *  every entry is a cross-record aggregate, and the list endpoint caps
 *  `pageSize` at 200. One row per employee per working day reaches that in a
 *  fortnight, so a screen adding up the page it holds would report a fortnight
 *  as the year — the §A10 failure the report endpoints exist to prevent.
 *
 *  Minutes are the stored figure and the only one returned; hours are derived
 *  at the boundary, the same rule `seed.ts` and `timesheets`' own `present()`
 *  follow. Nothing here returns a float.
 *
 *  Built roster-first, like `technician-leaderboard`: every active employee
 *  appears, and one with no recorded time reads zero days rather than being
 *  absent. An employee missing from a productivity list reads as "not staff",
 *  which is a different claim from "recorded no time".
 *
 *  **What this deliberately does not report.** Productivity in the sense of
 *  billable-vs-paid time, efficiency against estimates, or utilisation needs
 *  labour lines booked against jobs with an expected duration. `diagLabour`
 *  carries no expected figure and no timesheet row references a job, so there
 *  is no join that would make an efficiency percentage anything but invented.
 *  `utilisationTracked: false` says so rather than leaving a reader to assume
 *  the hours below are billable.
 *
 *  Distinct from `GET /reports/technician-leaderboard`, which ranks
 *  *technicians* by jobs completed and invoiced value. This counts recorded
 *  time for *all* staff, technicians or not, and never money.
 *
 *  Gated on `hr:v` — the module `timesheets` and `employees` already belong to,
 *  so no cell in the RBAC matrix moves.
 *
 *  The report rules live in `modules/hr-reports/hr-reports.service.ts`, the
 *  SQL aggregates in its repository.
 */
import type { FastifyInstance } from 'fastify'
import { withTenant } from '../db/tenant'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import * as hrReports from '../modules/hr-reports/hr-reports.service'

export function registerHrReportRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/hr/reports/timesheet-summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'hr', 'v')

    return withTenant(deps.db, principal, (tx) => hrReports.timesheetSummaryReport(tx))
  })
}
