/** FIX-009 · a job card's authoritative total, as the contract defines it
 *  (`packages/contract/src/entities/job-total.ts`): its live invoices net of
 *  credit, else its latest approved estimate, else none.
 *
 *  The caller's grants decide which documents are consulted at all. A role
 *  that may not read invoices is never told what one says, even as a number
 *  on a job card, and the same for estimates. */
import type { JobTotal, JobTotalBreakdown, JobTotalBreakdownResponse, JobTotalSource, JobTotalSplit, JobTotalsResponse } from '@salis/contract'
import type { Tx } from '../../db/tenant'
import { notFound } from '../../http/errors'
import {
  jobReadable,
  latestApprovedEstimateFigures,
  latestApprovedEstimates,
  liveInvoiceFigures,
  liveInvoiceSums,
  type DocumentFigures,
} from './job-totals.repository'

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

/** Half-up from thousandths of a halala. Line values are never negative. */
const fromMilli = (milli: bigint): number => Number((milli + 500n) / 1000n)

/** One document's subtotal by kind. The parts and labour are two running
 *  roundings (as `allocateLineAmounts` does) and the rest is what is left of
 *  the stored subtotal, so the three always add up to it. Null when the lines
 *  cannot account for the subtotal. */
function splitOf(document: DocumentFigures): JobTotalSplit | null {
  if (document.lineCount === 0 && document.subtotalHalalas > 0) return null
  const partsHalalas = fromMilli(document.partsMilli)
  const labourHalalas = fromMilli(document.partsMilli + document.labourMilli) - partsHalalas
  const otherHalalas = document.subtotalHalalas - partsHalalas - labourHalalas
  return otherHalalas < 0 ? null : { partsHalalas, labourHalalas, otherHalalas }
}

function breakdownOf(
  jobCardId: string,
  source: JobTotalSource,
  documents: readonly DocumentFigures[],
): JobTotalBreakdown {
  const sum = (pick: (row: DocumentFigures) => number) => documents.reduce((total, row) => total + pick(row), 0)
  const splits = documents.map(splitOf)
  const known = splits.filter((split): split is JobTotalSplit => split !== null)
  return {
    jobCardId,
    source,
    documentCount: documents.length,
    split:
      known.length === splits.length
        ? {
            partsHalalas: known.reduce((total, split) => total + split.partsHalalas, 0),
            labourHalalas: known.reduce((total, split) => total + split.labourHalalas, 0),
            otherHalalas: known.reduce((total, split) => total + split.otherHalalas, 0),
          }
        : null,
    subtotalHalalas: sum((row) => row.subtotalHalalas),
    discountHalalas: sum((row) => row.discountHalalas),
    taxHalalas: sum((row) => row.taxHalalas),
    creditedHalalas: sum((row) => row.creditedHalalas),
    totalHalalas: sum((row) => row.totalHalalas - row.creditedHalalas),
  }
}

/** One job card's total with what it is made of (`GET /job-totals/:id`). A
 *  card the caller cannot read — another tenant's, or one an own-scoped user
 *  is not assigned to — is the same 404 as one that does not exist. */
export async function readJobTotalBreakdown(
  tx: Tx,
  jobCardId: string,
  visibility: TotalsVisibility,
): Promise<JobTotalBreakdownResponse> {
  if (!(await jobReadable(tx, jobCardId))) throw notFound('Job card')
  const flags = { invoicesVisible: visibility.invoicesVisible, estimatesVisible: visibility.estimatesVisible }

  if (visibility.invoicesVisible) {
    const invoiced = await liveInvoiceFigures(tx, jobCardId)
    if (invoiced.length > 0) return { ...flags, total: breakdownOf(jobCardId, 'invoice', invoiced) }
  }
  if (visibility.estimatesVisible) {
    const quoted = await latestApprovedEstimateFigures(tx, jobCardId)
    if (quoted.length > 0) return { ...flags, total: breakdownOf(jobCardId, 'estimate', quoted) }
  }
  return { ...flags, total: null }
}
