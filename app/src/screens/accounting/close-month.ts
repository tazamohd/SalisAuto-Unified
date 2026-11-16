/** Calendar helpers for "Close the month" (finance F2-11).
 *
 *  Nothing here touches money. A close is a sequence of questions asked of the
 *  server about one calendar month, and the only thing the client contributes
 *  is turning `YYYY-MM` into the two dates the report endpoints take. The
 *  figures themselves are the server's and arrive computed (§A10).
 */
import type { FiscalPeriodRow } from '@/data/repository'

/** The first and last day of a `YYYY-MM` period as `YYYY-MM-DD`, or null when
 *  the text is not a real month.
 *
 *  The last day is day 0 of the *next* month, which is the last day of this
 *  one, so February, the 30-day months and leap years need no table and no
 *  branch. Built in UTC so the browser's zone cannot move a month boundary by
 *  a day — a close dated one day out would ask the aging report about the
 *  wrong month. */
export function monthBounds(period: string): { from: string; to: string } | null {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(period)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return { from: `${period}-01`, to: `${period}-${String(last).padStart(2, '0')}` }
}

/** The month to open the screen on.
 *
 *  `GET /accounting/periods` lists newest first, beginning with the current
 *  month, and a month is closed after it has ended — so the first open month
 *  *after* the current one is the month an accountant has come here to close.
 *  With no such month, the first open one, then the first row at all. Null
 *  only when the server sent no periods, which the screen reports rather than
 *  inventing a month. */
export function defaultPeriod(rows: readonly FiscalPeriodRow[]): string | null {
  const open = rows.filter((row) => row.status === 'open')
  return (open[1] ?? open[0] ?? rows[0])?.period ?? null
}
