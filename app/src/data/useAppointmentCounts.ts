/** The status counts beside the bookings list (RD6). */
import { useQuery } from '@tanstack/react-query'
import { appointmentsApi, type AppointmentCounts, type Query } from './repository'
import { useCollection } from './useCollection'

/** `GET /appointments/counts` for the list's search and date filter.
 *  `undefined` until it is known, so no figure is shown that nobody counted.
 *
 *  A build with no server holds every booking it has, so it counts those.
 *  The key sits under `appointments`, so saving a booking reads the counts
 *  again with the list. */
export function useAppointmentCounts(query: Query): AppointmentCounts | undefined {
  const served = useQuery({
    queryKey: ['appointments', 'counts', query],
    queryFn: () => appointmentsApi!.counts(query),
    enabled: appointmentsApi !== null,
  })
  const held = useCollection('appointments', query.q ? { q: query.q } : undefined, { enabled: appointmentsApi === null })
  if (appointmentsApi !== null) return served.data
  if (!held.data) return undefined
  const byStatus: Record<string, number> = {}
  for (const row of held.data) byStatus[row.status] = (byStatus[row.status] ?? 0) + 1
  return { total: held.data.length, byStatus }
}
