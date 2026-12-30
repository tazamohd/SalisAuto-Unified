import { describe, expect, it } from 'vitest'
import {
  DEFAULT_WORKSHOP_TIME_ZONE,
  storedDay,
  workshopDayOf,
  workshopTimeZone,
  workshopToday,
} from '../src/rules/calendar'

/** The organization's own calendar — the one reading of a day.
 *
 *  The app's date helpers and the rules that ask whether something is late
 *  both read a day, and they must read the same one: the organization's.
 *  The organization chooses its zone (`org_settings.timezone`); one that
 *  has chosen none dates by Asia/Riyadh, the server's default
 *  (`server/src/db/org-timezone.ts`).
 *
 *  The defect this pins: the rule module carried its own copy of this
 *  reading, hard-coded to Asia/Riyadh, and a copy is a second answer to the
 *  same question — an organization in another zone was counted in Riyadh's
 *  day by one half of the product and in its own by the other. */
describe("the organization's calendar", () => {
  it('reads an instant in the zone the organization chose', () => {
    /* 22:00 UTC is the next day in Riyadh and still this one in London and
       in Chicago. The organization's zone is the one that answers. */
    const instant = new Date('2026-12-17T22:00:00.000Z')
    expect(workshopDayOf(instant, 'Asia/Riyadh')).toBe('2026-12-18')
    expect(workshopDayOf(instant, 'Europe/London')).toBe('2026-12-17')
    expect(workshopDayOf(instant, 'America/Chicago')).toBe('2026-12-17')
  })

  it('reads today in the zone it is given', () => {
    expect(workshopToday('Asia/Riyadh', new Date('2026-12-17T22:00:00.000Z'))).toBe('2026-12-18')
    expect(workshopToday('Europe/London', new Date('2026-12-17T22:00:00.000Z'))).toBe('2026-12-17')
  })

  it('takes the default for an organization that chose no zone', () => {
    expect(workshopTimeZone(null)).toBe(DEFAULT_WORKSHOP_TIME_ZONE)
    expect(workshopTimeZone(undefined)).toBe(DEFAULT_WORKSHOP_TIME_ZONE)
    expect(workshopTimeZone('')).toBe(DEFAULT_WORKSHOP_TIME_ZONE)
    expect(workshopTimeZone('Europe/London')).toBe('Europe/London')
  })

  it('takes the default for a zone the platform does not know', () => {
    /* A typo in a free-text column would otherwise throw out of the date
       formatter and take the screen down over a setting. */
    expect(workshopTimeZone('Asia/Riyadhh')).toBe(DEFAULT_WORKSHOP_TIME_ZONE)
    expect(workshopDayOf(new Date('2026-12-17T22:00:00.000Z'), 'Asia/Riyadhh')).toBe('2026-12-18')
  })

  it('reads a stored date column at the day it was written for', () => {
    /* The server writes a date column at that day's own UTC midnight, so the
       day it carries is its own UTC day — in every zone, the reader's
       included. */
    expect(storedDay('2026-12-17')).toBe('2026-12-17')
    expect(storedDay('2026-12-17T00:00:00.000Z')).toBe('2026-12-17')
    expect(storedDay(new Date('2026-12-17T00:00:00.000Z'))).toBe('2026-12-17')
  })

  it('has no day for a value that is not a date', () => {
    expect(storedDay(null)).toBeNull()
    expect(storedDay(undefined)).toBeNull()
    expect(storedDay('')).toBeNull()
    expect(storedDay('not a date')).toBeNull()
  })
})
