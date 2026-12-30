import { describe, expect, it } from 'vitest'
import { todayIso, workshopDay } from '@/lib/formatDate'

/** The calendar day the app reads every date against.
 *
 *  A day in this app is a **Riyadh** day. The app runs in whatever browser
 *  it is opened in, and the workshop is in Riyadh; a day read in the
 *  reader's own zone is out of step with the workshop's for part of every
 *  day, and the screens that ask "is this late?" would then answer about
 *  a day the workshop is not having.
 *
 *  Riyadh is three hours ahead of UTC and keeps no daylight saving, so an
 *  instant in the small hours of the evening belongs to the next day in
 *  Riyadh and still to this one in UTC. The two readings differ for three
 *  hours every evening — which is exactly when the difference was wrong.
 */
describe("the workshop's calendar day", () => {
  it('reads an evening instant as the next day, where UTC would still be on this one', () => {
    /* 22:00 UTC is 01:00 the next day in Riyadh. */
    const instant = new Date('2026-12-17T22:00:00.000Z')
    expect(todayIso(instant)).toBe('2026-12-18')
  })

  it('reads an instant before the Riyadh midnight as the day before', () => {
    /* 21:00 UTC is 00:00 in Riyadh — the first minute of the day. */
    expect(todayIso(new Date('2026-12-17T21:00:00.000Z'))).toBe('2026-12-18')
    /* An hour earlier is still the evening of the day before. */
    expect(todayIso(new Date('2026-12-17T20:00:00.000Z'))).toBe('2026-12-17')
  })

  it('reads a date column at UTC midnight as the day it was written for', () => {
    /* The server stores a date column at UTC midnight. A workshop east of
     * Greenwich reads that as the same day it was written for — which is
     * Riyadh's day, whatever the reader's own zone says. */
    expect(workshopDay('2026-12-17T00:00:00.000Z')).toBe('2026-12-17')
    expect(workshopDay('2026-12-17')).toBe('2026-12-17')
  })

  it('has no day for a value that is not a date', () => {
    expect(workshopDay(null)).toBeNull()
    expect(workshopDay(undefined)).toBeNull()
    expect(workshopDay('')).toBeNull()
    expect(workshopDay('not a date')).toBeNull()
  })
})
