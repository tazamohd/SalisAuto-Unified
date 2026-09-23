import { useQuery } from '@tanstack/react-query'
import { crmReports, type FeedbackSummary } from '@/data/repository'

/** The server-computed customer-review totals (§A10), read through TanStack
 *  Query — the same shape `useFinanceReports` uses.
 *
 *  There is deliberately no fixture fallback. `crmReports` is null on a build
 *  with no API, so the hook stays disabled there: nothing is fetched and the
 *  caller shows the honest note instead. A review count and a mean rating are
 *  cross-record aggregates the server owns; the client displays what this
 *  returns and never averages the page of rows it happens to hold, which is the
 *  whole reason the endpoint exists. */
export function useFeedbackSummary() {
  return useQuery<FeedbackSummary>({
    queryKey: ['crm-report', 'feedback-summary'],
    queryFn: () => crmReports!.feedbackSummary(),
    enabled: crmReports !== null,
  })
}
