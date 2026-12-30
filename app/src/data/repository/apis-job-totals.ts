/** FIX-009 · job-card totals — the client half of `server/src/routes/
 *  job-totals.ts`.
 *
 *  The figure and its source (live invoices net of credit, else the latest
 *  approved estimate) are decided by the server; this module only asks for
 *  them. The shapes are the contract's (`entities/job-total.ts`).
 *
 *  No fixture fallback: a total is money on a real document, and a list that
 *  showed one from fixtures would show a figure no invoice carries. Without an
 *  API the job-card list leaves the column out. */
import type { JobTotal, JobTotalBreakdown, JobTotalBreakdownResponse, JobTotalSource, JobTotalsResponse } from '@contract'
import { API_URL } from './active'
import { request } from './http'

export type { JobTotal, JobTotalBreakdown, JobTotalBreakdownResponse, JobTotalSource, JobTotalsResponse }

export interface JobTotalsApi {
  /** Totals for these job-card row ids (at most 100). */
  totals(jobCardIds: readonly string[]): Promise<JobTotalsResponse>
  /** One job card's total with its parts, labour, discount, VAT and credit. */
  breakdown(jobCardId: string): Promise<JobTotalBreakdownResponse>
}

export function createJobTotalsApi(baseUrl: string): JobTotalsApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    totals: (jobCardIds) =>
      request(`${root}/job-totals?ids=${jobCardIds.map(encodeURIComponent).join(',')}`),
    breakdown: (jobCardId) => request(`${root}/job-totals/${encodeURIComponent(jobCardId)}`),
  }
}

export const jobTotalsApi: JobTotalsApi | null = API_URL ? /* @__PURE__ */ createJobTotalsApi(API_URL) : null
