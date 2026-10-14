/** The pure time & attendance rules (BLK-013, pack T), without a database. */
import { describe, expect, it } from 'vitest'
import {
  MAX_CORRECTED_SHIFT_MINUTES,
  TIME_CLOCK_POLICY_DEFAULTS,
  addDays,
  daysInclusive,
  isLate,
  needsCorrection,
  overtimeMinutes,
  weekStartOf,
  workedMinutes,
} from '@salis/contract/rules'

const H = 3_600_000
const M = 60_000

describe('workedMinutes', () => {
  it('floors partial minutes and subtracts an unpaid break', () => {
    expect(workedMinutes(0, 8 * H + 59_999, 30, false)).toBe(450)
  })
  it('keeps a paid break in the worked time', () => {
    expect(workedMinutes(0, 8 * H, 30, true)).toBe(480)
  })
  it('never goes negative', () => {
    expect(workedMinutes(0, 10 * M, 30, false)).toBe(0)
  })
})

describe('isLate', () => {
  it('is null when no shift start is configured', () => {
    expect(isLate(600, null, 0)).toBeNull()
  })
  it('allows the grace period, inclusive', () => {
    expect(isLate(495, 480, 15)).toBe(false)
    expect(isLate(496, 480, 15)).toBe(true)
  })
})

describe('overtimeMinutes', () => {
  it('is null when no standard day is configured, never 0', () => {
    expect(overtimeMinutes(600, null)).toBeNull()
  })
  it('counts only the minutes beyond the standard day', () => {
    expect(overtimeMinutes(540, 480)).toBe(60)
    expect(overtimeMinutes(300, 480)).toBe(0)
  })
})

describe('needsCorrection', () => {
  it('flags an open shift only once it is older than the maximum', () => {
    expect(needsCorrection(0, 960 * M, 960)).toBe(false)
    expect(needsCorrection(0, 960 * M + 1, 960)).toBe(true)
  })
})

describe('calendar helpers', () => {
  it('finds the week start for a Sunday week and a Monday week', () => {
    /* 2026-03-11 is a Wednesday. */
    expect(weekStartOf('2026-03-11', 0)).toBe('2026-03-08')
    expect(weekStartOf('2026-03-11', 1)).toBe('2026-03-09')
    expect(weekStartOf('2026-03-08', 0)).toBe('2026-03-08')
    expect(weekStartOf('2026-03-07', 0)).toBe('2026-03-01')
  })
  it('moves and counts days across a month end', () => {
    expect(addDays('2026-02-27', 3)).toBe('2026-03-02')
    expect(addDays('2026-03-02', -3)).toBe('2026-02-27')
    expect(daysInclusive('2026-03-01', '2026-03-01')).toBe(1)
    expect(daysInclusive('2026-03-01', '2026-03-31')).toBe(31)
  })
  it('rejects a non-date', () => {
    expect(() => weekStartOf('not-a-date', 0)).toThrow()
  })
})

describe('defaults', () => {
  it('tracks neither lateness nor overtime until configured, and breaks are unpaid', () => {
    expect(TIME_CLOCK_POLICY_DEFAULTS).toMatchObject({
      timeZone: 'Asia/Riyadh',
      weekStartsOn: 0,
      shiftStartMinute: null,
      standardDayMinutes: null,
      paidBreaks: false,
      maxShiftMinutes: 960,
    })
    expect(MAX_CORRECTED_SHIFT_MINUTES).toBe(1440)
  })
})
