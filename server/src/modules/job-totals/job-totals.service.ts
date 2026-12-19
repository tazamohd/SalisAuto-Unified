/** FIX-009 · a job card's authoritative total, as the contract defines it
 *  (`packages/contract/src/entities/job-total.ts`): its live invoices net of
 *  credit, else its latest approved estimate, else none.
 *
 *  The caller's grants decide which documents are consulted at all. A role
 *  that may not read invoices is never told what one says, even as a number
 *  on a job card, and the same for estimates. */
import type { JobTotal, JobTotalsResponse } from '@salis/contract'
import type { Tx } from '../../db/tenant'
import { latestApprovedEstimates, liveInvoiceSums } from './job-totals.repository'

export interface TotalsVisibility {
  invoicesVisible: boolean
  estimatesVisible: boolean
}

export async function readJobTotals(
  tx: Tx,
  jobCardIds: readonly string[],
  visibility: TotalsVisibility,
): Promise<JobTotalsResponse> {
  const totals = new Map<string, JobTotal>()

  if (visibility.invoicesVisible) {
    for (const row of await liveInvoiceSums(tx, jobCardIds)) {
      totals.set(row.jobCardId, {
        jobCardId: row.jobCardId,
        source: 'invoice',
        /* `invoices_credited_*` (0032) holds 0 ≤ credited ≤ total on every
         * row, so the sum is never negative; a row that broke it would fail
         * the contract's parse loudly rather than be floored here. */
        totalHalalas: row.netHalalas,
        documentCount: row.invoiceCount,
      })
    }
  }

  const unbilled = jobCardIds.filter((id) => !totals.has(id))
  if (visibility.estimatesVisible && unbilled.length > 0) {
    for (const row of await latestApprovedEstimates(tx, unbilled)) {
      totals.set(row.jobCardId, {
        jobCardId: row.jobCardId,
        source: 'estimate',
        totalHalalas: row.totalHalalas,
        documentCount: 1,
      })
    }
  }

  return {
    invoicesVisible: visibility.invoicesVisible,
    estimatesVisible: visibility.estimatesVisible,
    /* In the order asked, so a page's totals line up with its rows. */
    totals: jobCardIds.flatMap((id) => {
      const total = totals.get(id)
      return total ? [total] : []
    }),
  }
}
