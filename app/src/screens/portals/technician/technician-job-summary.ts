import { useQuery } from '@tanstack/react-query'
import { portalApi } from '@/data/repository'
import { queryKeys } from '@/data/useCollection'

/** The technician's own job counts — the one "assigned" figure (4.3.1).
 *
 *  **One number, computed on the server.** The technician's boards used to
 *  count in the browser, over the rows the browser happened to be holding, and
 *  two of those counts disagreed with each other. The rule now lives in the
 *  server's SQL — the job cards assigned to this technician that are still
 *  open, finished and cancelled cards left out — and every
 *  technician board reads it from here, so the portal's figure and the
 *  dashboard's figure cannot drift apart.
 *
 *  `assigned` is `undefined` when the figure is not known: a build with no
 *  API has no server to ask, and a failed read has no answer. The screens say
 *  so (`—`) rather than showing a number they worked out for themselves.
 *
 *  The key sits under the job cards' own prefix, so everything that refreshes
 *  the job lists (rejecting an offer, a new assignment, a status change)
 *  refreshes this figure with them, and the two cannot disagree. */
export function useTechnicianJobSummary() {
  const read = useQuery({
    queryKey: [...queryKeys.all('jobs'), 'technician-summary'],
    queryFn: () => portalApi!.technicianJobSummary(),
    enabled: portalApi !== null,
    retry: false,
  })
  return {
    /** The one assigned count, or undefined while it is not known. */
    assigned: read.data?.assigned,
    loading: read.isLoading,
    error: read.isError,
  }
}

/** The assigned count as it is drawn: an ellipsis while the read runs, an em
 *  dash when there is no server to ask or the read failed, and the server's
 *  number when it has one. Never a number the browser made up. */
export function assignedFigure(summary: { assigned: number | undefined; loading: boolean }): string {
  if (summary.loading) return '…'
  if (summary.assigned === undefined) return '—'
  return String(summary.assigned)
}
