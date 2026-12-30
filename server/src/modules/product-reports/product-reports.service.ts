/** Financial-product reports: the claim and loan summaries the Insurance and
 *  Loan report screens read.
 *
 *  Every total is an SQL aggregate from `product-reports.repository.ts`, run
 *  over the whole tenant scope inside the request's RLS transaction; this file
 *  only turns the driver's numbers into integer halalas and shapes the answer.
 *  Nothing here divides by 100. The `insurance:v` grant is checked by the route.
 */
import type { Tx } from '../../db/tenant'
import * as repo from './product-reports.repository'

/** The driver returns bigint sums as strings and counts as numbers; both come
 *  back here as a plain number of halalas. A null (no rows) reads as zero. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

/** Claim totals by status — count, amount claimed and amount approved — over
 *  every claim in the tenant scope. */
export async function insuranceClaimsReport(tx: Tx) {
  const totals = await repo.claimTotals(tx)
  const byStatus = await repo.claimsByStatus(tx)

  return {
    count: num(totals?.count),
    claimedHalalas: num(totals?.claimed),
    approvedHalalas: num(totals?.approved),
    paidHalalas: num(totals?.paid),
    byStatus: byStatus.map((r) => ({
      status: r.status,
      count: num(r.count),
      claimedHalalas: num(r.claimed),
      approvedHalalas: num(r.approved),
    })),
  }
}

/** Loan outstanding across the portfolio: financed principal, the amortised
 *  instalment total, amount collected and amount still owed. */
export async function loanPortfolioReport(tx: Tx) {
  const contracts = await repo.loanContractTotals(tx)
  const repayments = await repo.loanRepaymentTotals(tx)
  const byStatus = await repo.loanContractsByStatus(tx)

  return {
    contractCount: num(contracts?.count),
    principalHalalas: num(contracts?.principal),
    monthlyInstalmentHalalas: num(contracts?.instalment),
    scheduledHalalas: num(repayments?.due),
    collectedHalalas: num(repayments?.paid),
    outstandingHalalas: num(repayments?.outstanding),
    overdueHalalas: num(repayments?.overdue),
    byStatus: byStatus.map((r) => ({
      status: r.status,
      count: num(r.count),
      principalHalalas: num(r.principal),
    })),
  }
}
