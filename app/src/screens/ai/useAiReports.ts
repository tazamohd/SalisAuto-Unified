import { useQuery } from '@tanstack/react-query'
import { aiReports, type AiUsageSummary } from '@/data/repository'

/** The server-computed AI usage aggregate (§A10), read through TanStack Query.
 *
 *  There is deliberately no fixture fallback. `aiReports` is null on a build
 *  with no API, so the hook stays disabled there and the caller renders the
 *  honest gap notice instead of a substitute figure. Conversation and message
 *  totals are cross-record sums the server owns; the list endpoint caps
 *  `pageSize` at 200, so a client adding up the page it holds would report part
 *  of the history as the whole of it. */

/** `GET /ai/reports/usage-summary` — conversations, the messages they hold, the
 *  monthly split and the agent roster by status. The response's
 *  `responseTimeTracked`, `satisfactionTracked` and `tokensAggregated` flags
 *  carry the reason the other figures the screen's design wanted are absent, so
 *  it states the gap rather than rendering a zero that reads as a measurement. */
export function useAiUsageSummary() {
  return useQuery<AiUsageSummary>({
    queryKey: ['ai-report', 'usage-summary'],
    queryFn: () => aiReports!.usageSummary(),
    enabled: aiReports !== null,
  })
}
