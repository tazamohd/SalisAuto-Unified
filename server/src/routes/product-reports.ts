/** Financial-product aggregates — the source the Insurance and Loan reports read.
 *
 *  The same discipline as the accounting aggregates (`routes/finance-reports.ts`):
 *  every total is computed in SQL over the whole tenant scope inside the request's
 *  RLS transaction, never over a page the client holds, and money stays integer
 *  halalas — nothing here divides by 100.
 *
 *  Gated on `insurance:v` (F-034 — split from `accounting`, whose accountant/
 *  owner/manager/superadmin cells are exactly the Insurance/Loan report
 *  audience, copied onto their own column). These endpoints exist so the report
 *  screens (agent 13) have a real source; this slice does not build those screens.
 *
 *  The report rules live in `modules/product-reports/product-reports.service.ts`,
 *  the SQL aggregates in its repository.
 */
import type { FastifyInstance } from 'fastify'
import { withTenant } from '../db/tenant'
import { principalOf } from '../http/context'
import { requireInsuranceFile } from '../security/insurance-file'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import * as productReports from '../modules/product-reports/product-reports.service'

export function registerProductReportRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* ------------------------------------------- GET /insurance/claims/summary
   * Claim totals by status — count, amount claimed and amount approved — over
   * every claim in the tenant scope. What the Insurance report shows. */
  app.get('/insurance/claims/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'insurance', 'v')
    requireInsuranceFile(principal, 'v')

    return withTenant(deps.db, principal, (tx) => productReports.insuranceClaimsReport(tx))
  })

  /* --------------------------------------------------------- GET /loans/summary
   * Loan outstanding across the portfolio: financed principal, the amortised
   * instalment total, amount collected and amount still owed — the outstanding
   * being the sum of the unpaid portion of every scheduled repayment, computed in
   * SQL so the client never adds up a page. What the Loan report shows. */
  app.get('/loans/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'insurance', 'v')
    requireInsuranceFile(principal, 'v')

    return withTenant(deps.db, principal, (tx) => productReports.loanPortfolioReport(tx))
  })
}
