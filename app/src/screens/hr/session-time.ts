/** A session's start and end are instants; they are typed and shown as wall
 *  time in the workshop's zone, whatever zone the device is in. */
import type { Language } from '@/data/types'
import { localeFor } from '@/lib/formatDate'

export function sessionTime(iso: string, language: Language, timeZone: string): string {
  return new Intl.DateTimeFormat(localeFor(language), {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  }).format(new Date(iso))
}

/** `YYYY-MM-DDTHH:mm` read as wall time in `timeZone`, as an instant. */
export function zonedToIso(local: string, timeZone: string): string {
  const asUtc = Date.parse(`${local}:00Z`)
  const offsetAt = (instant: number) => {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-US', {
        timeZone,
        hourCycle: 'h23',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })
        .formatToParts(new Date(instant))
        .map((part) => [part.type, part.value]),
    )
    return Date.parse(`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:00Z`) - instant
  }
  /* Twice, so a time next to a clock change takes the offset in force then. */
  const first = asUtc - offsetAt(asUtc)
  return new Date(asUtc - offsetAt(first)).toISOString()
}
