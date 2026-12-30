/** The organization's own calendar: one reading of a day for the whole
 *  product.
 *
 *  A day in this product is the **organization's** day, not the reader's: the
 *  app runs in whatever browser it is opened in, and a day read in the
 *  reader's own zone is out of step with the workshop's for part of every
 *  day. The server counts its days the same way (`orgTimeZone` in
 *  `server/src/db/org-timezone.ts`), so the two halves of a question — "is
 *  this late?" — are asked about the same day.
 *
 *  The organization chooses its zone (`org_settings.timezone`, BLK-013 pack
 *  P). One that has not chosen one dates by `Asia/Riyadh`, the default the
 *  server uses, so a screen with no organization behind it still asks the
 *  question the server would answer for the default.
 *
 *  The reading lives here, in the contract, because the contract is the one
 *  place both halves can reach: the app imports it, and the rules that ask
 *  whether something is late use it too. Two copies of a day is one copy
 *  too many — the copy in `rules/overdue.ts` was a second answer to the same
 *  question, and it hard-coded the zone the organization had chosen.
 */

/** The time zone an organization dates by when it has not chosen one.
 *
 *  The server's default (`server/src/db/org-timezone.ts`), so a screen and
 *  the server never disagree about the day when the organization has not
 *  said. */
export const DEFAULT_WORKSHOP_TIME_ZONE = 'Asia/Riyadh'

/** `zone` when `Intl` can format in it, otherwise null.
 *
 *  `org_settings.timezone` is a free-text column, and a value the platform
 *  does not know would make `Intl.DateTimeFormat` throw — taking the screen
 *  down over a setting. */
function usableTimeZone(zone: string | null | undefined): string | null {
  const candidate = typeof zone === 'string' ? zone.trim() : ''
  if (!candidate) return null
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: candidate }).format(0)
    return candidate
  } catch {
    return null
  }
}

/** The organization's own time zone when it has set a usable one, and
 *  Asia/Riyadh only when it has not. */
export function workshopTimeZone(configured?: string | null): string {
  return usableTimeZone(configured) ?? DEFAULT_WORKSHOP_TIME_ZONE
}

/** The `YYYY-MM-DD` calendar day an instant falls on in the workshop's zone.
 *  The argument is an instant (today, a timestamp); a date column written at
 *  UTC midnight is a day, not an instant — read it with `storedDay`. */
export function workshopDayOf(date: Date, timeZone?: string | null): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: workshopTimeZone(timeZone),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

/** Today's `YYYY-MM-DD` calendar day in the workshop's zone. */
export function workshopToday(timeZone?: string | null, now: Date = new Date()): string {
  return workshopDayOf(now, timeZone)
}

/** The `YYYY-MM-DD` day a stored date column was written as.
 *
 *  A date column is stored at UTC midnight (the day it names), so it is read
 *  by its UTC day: reading it in a zone west of Greenwich would move it a
 *  day back. The server reads an expected delivery date the same way. */
export function storedDay(value: Date | string | null | undefined): string | null {
  if (value == null || value === '') return null
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toISOString().slice(0, 10)
}
