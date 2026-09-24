import { useQuery } from '@tanstack/react-query'
import { supportReports, type SupportQueueSummary } from '@/data/repository'

/** The server-computed support-queue aggregate (§A10), read through TanStack
 *  Query.
 *
 *  There is deliberately no fixture fallback. `supportReports` is null on a
 *  build with no API, so the hook stays disabled there and the caller renders
 *  the honest gap notice instead of a substitute figure. How many tickets are
 *  open, and how they divide by status and priority, is a cross-record count the
 *  server owns: the list endpoint caps `pageSize` at 200, so a dashboard adding
 *  up the page it holds would report a page's worth of backlog as the backlog. */
export function useSupportQueueSummary() {
  return useQuery<SupportQueueSummary>({
    queryKey: ['support-report', 'queue-summary'],
    queryFn: () => supportReports!.queueSummary(),
    enabled: supportReports !== null,
  })
}
