import { localeFor } from '@/lib/formatDate'
import { useWorkshopTimeZone } from '@/lib/workshopTimeZone'
import { usePreferences } from '@/providers/PreferencesProvider'

/** A customer's last visit as the screens print it, or null when there is none.
 *
 *  The API sends the instant their latest job card was opened. It is printed as
 *  a date in the reader's language, on the workshop's calendar: a card opened at
 *  01:00 in Riyadh is that day's visit wherever the page is read. The fixture
 *  build has no instant, only the design's words, so those are printed there. */
export function useLastVisit() {
  const { t, language } = usePreferences()
  const timeZone = useWorkshopTimeZone()
  return (customer: { lastVisitAt?: string | null; last?: string }): string | null => {
    if (customer.lastVisitAt === undefined) return customer.last ? t(customer.last) : null
    if (customer.lastVisitAt === null) return null
    return new Intl.DateTimeFormat(localeFor(language), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone,
    }).format(new Date(customer.lastVisitAt))
  }
}
