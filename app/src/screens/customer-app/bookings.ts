import { localIsoDate } from '@/screens/call-center/call-log'

/** The booking the home card calls "next": still live (not completed,
 *  cancelled or a no-show), not in the past, and the earliest by date then start
 *  time. The collection's default order is start time of day, so a sort is
 *  needed before the first row means anything. A fixture row without a
 *  `scheduledDate` cannot be placed in time, so it follows every dated one. */
export function nextAppointment<T extends { status: string; scheduledDate?: string | null; startMinute?: number }>(
  rows: readonly T[],
  today: string = localIsoDate()
): T | undefined {
  const live = rows.filter(
    (row) => !TERMINAL_APPOINTMENT.has(row.status) && (row.scheduledDate == null || row.scheduledDate >= today)
  )
  return [...live].sort((a, b) => {
    if (a.scheduledDate == null || b.scheduledDate == null) {
      return a.scheduledDate == null ? (b.scheduledDate == null ? 0 : 1) : -1
    }
    return a.scheduledDate.localeCompare(b.scheduledDate) || (a.startMinute ?? 0) - (b.startMinute ?? 0)
  })[0]
}

/** A booking in one of these is over. */
export const TERMINAL_APPOINTMENT: ReadonlySet<string> = new Set(['completed', 'cancelled', 'no-show'])
