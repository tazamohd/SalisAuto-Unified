/** Server-computed workshop analytics — GET /reports/workshop (F-029).
 *
 *  The operational mirror of the §A10 discipline the finance reports hold: an
 *  operational metric is summed in SQL over the whole tenant scope, inside the
 *  RLS transaction, never handed to the client to compute from a page of rows.
 *  A QC pass rate a browser derives from the jobs it happens to hold is the
 *  pass rate of one page, which is worse than no figure because it looks like
 *  one.
 *
 *  What it computes:
 *   - job counts by status, by stage, and the service mix, over `job_cards`;
 *   - the cards at the estimate stage, split by who they wait for;
 *   - the QC pass rate, read from the audit trail — a `qc → delivery` transition
 *     is a pass, any other move out of `qc` (sent back to repair) is a rework;
 *   - bay time, from the booked appointment durations;
 *   - technician hours, from the appointments grouped by technician;
 *   - the diagnostic-report total.
 *
 *  The diagnostic-report total lives HERE, not on the estimate, and deliberately.
 *  §5b forbids a client-side VAT / grand-total, so it must be server-computed —
 *  but the `diag_*` tables carry no estimate or report foreign key (they are the
 *  flat fixtures of the one report the design depicts), so there is no estimate
 *  to hang it on. It is a diagnostics aggregate, and it belongs with the other
 *  diagnostics analytics. The subtotal is summed in SQL; VAT is applied at the
 *  configured rate (§A37) in integer halalas, the same rate the invoice totals
 *  charge at, so the figure names the rate it was computed under.
 *
 *  The rules live in `modules/workshop-reports/workshop-reports.service.ts`
 *  and the queries in its repository.
 */
import type { FastifyInstance } from 'fastify'
import { fieldHidden } from '@salis/contract'
import { withTenant } from '../db/tenant'
import { principalOf } from '../http/context'
import { hasPermission, requirePermission } from '../security/permissions'
import * as workshopReports from '../modules/workshop-reports/workshop-reports.service'
import type { Database } from '../db/client'
import type { Env } from '../env'

export interface WorkshopReportDeps {
  db: Database
  env: Env
}

export function registerWorkshopReportRoutes(app: FastifyInstance, deps: WorkshopReportDeps): void {
  /* Gated on `jobcards:v` — the module the workshop board and its analytics live
   * under. Every operating role that sees the board sees its totals. */
  app.get('/reports/workshop', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')

    const pricesVisible = !fieldHidden('Estimate prices', principal.role)
    return withTenant(deps.db, principal, (tx) =>
      workshopReports.buildWorkshopReport(tx, deps.env.VAT_RATE_BPS, {
        pricesVisible,
        estimatesVisible: hasPermission(principal, 'estimates', 'v'),
      }),
    )
  })
}
