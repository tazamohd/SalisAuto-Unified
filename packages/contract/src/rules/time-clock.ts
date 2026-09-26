/** Time & attendance arithmetic (BLK-013, pack T). Pure: no I/O and no clock —
 *  every "now" is an argument, so the server passes the database's `now()` and
 *  a test passes a fixed instant.
 *
 *  All durations are integer minutes. A partial minute is floored: a shift of
 *  59 minutes 59 seconds is 59 worked minutes, never rounded up into time
 *  nobody worked. */

/** The policy an org gets before it configures one. Lateness and overtime are
 *  `null` here on purpose: neither is computed until the org says what a shift
 *  start or a standard day is. Asia/Riyadh with a Sunday week start is the KSA
 *  working week; both are org-configurable. */
export const TIME_CLOCK_POLICY_DEFAULTS = {
  timeZone: 'Asia/Riyadh',
  weekStartsOn: 0,
  shiftStartMinute: null as number | null,
  lateGraceMinutes: 0,
  standardDayMinutes: null as number | null,
  paidBreaks: false,
  maxShiftMinutes: 960,
} as const

export type TimeClockPolicyValues = {
  timeZone: string
  weekStartsOn: number
  shiftStartMinute: number | null
  lateGraceMinutes: number
  standardDayMinutes: number | null
  paidBreaks: boolean
  maxShiftMinutes: number
}

/** A sanity cap on a manager correction: a corrected shift longer than a day
 *  is a typing mistake (a wrong date), not a shift. */
export const MAX_CORRECTED_SHIFT_MINUTES = 1440

/** Worked minutes of one closed shift: whole minutes between the punches, less
 *  the break unless breaks are paid. Never negative. */
export function workedMinutes(
  inMs: number,
  outMs: number,
  breakMinutes: number,
  paidBreaks: boolean,
): number {
  const gross = Math.floor((outMs - inMs) / 60_000)
  return Math.max(0, gross - (paidBreaks ? 0 : breakMinutes))
}

/** Was the first clock-in of a day late? `null` when the org has not set a
 *  shift start — "not tracked", which a screen must not show as "on time". */
export function isLate(
  firstInLocalMinute: number,
  shiftStartMinute: number | null,
  graceMinutes: number,
): boolean | null {
  if (shiftStartMinute === null) return null
  return firstInLocalMinute > shiftStartMinute + graceMinutes
}

/** Minutes worked beyond the standard day, or `null` when no standard day is
 *  configured — never a `0` that reads as a measurement. */
export function overtimeMinutes(dayWorked: number, standardDayMinutes: number | null): number | null {
  if (standardDayMinutes === null) return null
  return Math.max(0, dayWorked - standardDayMinutes)
}

/** An open shift older than the policy's maximum needs a manager to correct
 *  it. It is flagged, never auto-closed: closing it would invent a clock-out
 *  time. */
export function needsCorrection(openSinceMs: number, nowMs: number, maxShiftMinutes: number): boolean {
  return nowMs - openSinceMs > maxShiftMinutes * 60_000
}

/** The first day of the week `isoDate` falls in, for a week starting on
 *  `weekStartsOn` (0 = Sunday … 6 = Saturday). Calendar arithmetic on the date
 *  alone, in UTC, so no time zone can move it. */
export function weekStartOf(isoDate: string, weekStartsOn: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) throw new Error(`not a date: ${isoDate}`)
  const back = (date.getUTCDay() - weekStartsOn + 7) % 7
  date.setUTCDate(date.getUTCDate() - back)
  return date.toISOString().slice(0, 10)
}

/** `isoDate` moved by `days` (may be negative). */
export function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/** Inclusive day count of `[from, to]`; 1 for a single day. */
export function daysInclusive(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`)
  const b = Date.parse(`${to}T00:00:00Z`)
  return Math.round((b - a) / 86_400_000) + 1
}
