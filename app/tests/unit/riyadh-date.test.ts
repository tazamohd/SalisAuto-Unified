/** The workshop-calendar date helper (`@/lib/riyadhDate`).
 *
 *  Six screens pre-filled date fields with the UTC calendar date, which is
 *  still *yesterday* between midnight and 03:00 in Riyadh (UTC+3, no daylight
 *  saving) — the audit's accountant saw 22 Nov pre-filled while Riyadh was on
 *  23 Nov. These cases pin the helper on both sides of that midnight boundary,
 *  with the instant injected so no wall clock is involved.
 */
import { describe, expect, it } from 'vitest'
import { riyadhDateInDays, riyadhToday, riyadhYear } from '@/lib/riyadhDate'

describe('riyadhToday', () => {
  it('is tomorrow relative to UTC between 21:00Z and midnight Z — the audit window', () => {
    /* 22 Nov 21:30 UTC is 23 Nov 00:30 in Riyadh: the accountant's case. */
    expect(riyadhToday(new Date('2026-11-22T21:30:00Z'))).toBe('2026-11-23')
    /* The boundary itself: 21:00Z is exactly midnight in Riyadh. */
    expect(riyadhToday(new Date('2026-11-22T20:59:59Z'))).toBe('2026-11-22')
    expect(riyadhToday(new Date('2026-11-22T21:00:00Z'))).toBe('2026-11-23')
  })

  it('agrees with UTC during the other 21 hours', () => {
    expect(riyadhToday(new Date('2026-11-23T09:00:00Z'))).toBe('2026-11-23')
    expect(riyadhToday(new Date('2026-11-23T20:00:00Z'))).toBe('2026-11-23')
  })

  it('crosses the month and the year on the Riyadh clock, not UTC’s', () => {
    expect(riyadhToday(new Date('2026-11-30T22:00:00Z'))).toBe('2026-12-01')
    expect(riyadhToday(new Date('2026-12-31T21:30:00Z'))).toBe('2027-01-01')
  })
})

describe('riyadhYear', () => {
  it('turns the year at Riyadh midnight — three hours before UTC does', () => {
    expect(riyadhYear(new Date('2026-12-31T20:59:59Z'))).toBe(2026)
    expect(riyadhYear(new Date('2026-12-31T21:00:00Z'))).toBe(2027)
    expect(riyadhYear(new Date('2026-06-15T12:00:00Z'))).toBe(2026)
  })
})

describe('riyadhDateInDays', () => {
  it('counts whole Riyadh days from the Riyadh date, not the UTC one', () => {
    /* 22 Nov 21:30Z is already 23 Nov in Riyadh, so +30 lands on 23 Dec. */
    expect(riyadhDateInDays(30, new Date('2026-11-22T21:30:00Z'))).toBe('2026-12-23')
    expect(riyadhDateInDays(0, new Date('2026-11-22T21:30:00Z'))).toBe('2026-11-23')
    expect(riyadhDateInDays(15, new Date('2026-06-01T12:00:00Z'))).toBe('2026-06-16')
  })
})
