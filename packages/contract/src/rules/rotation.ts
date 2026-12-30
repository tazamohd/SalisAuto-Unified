/** Staff rotation: which day of a repeating cycle a calendar date is.
 *
 *  Dates are `YYYY-MM-DD` calendar facts, compared as UTC midnights so no time
 *  zone or daylight change can move one. */

/** The longest range one generation may cover, both ends included. */
export const ROTATION_MAX_RANGE_DAYS = 62

/** The longest repeating cycle: eight weeks. */
export const ROTATION_MAX_CYCLE_DAYS = 56

const dayNumber = (isoDate: string): number => Date.parse(`${isoDate}T00:00:00Z`) / 86_400_000

/** Days in `[from, to]`, both ends included; below 1 when `to` is before `from`. */
export function inclusiveDays(from: string, to: string): number {
  return dayNumber(to) - dayNumber(from) + 1
}

/** Every date in `[from, to]`, in order. */
export function datesBetween(from: string, to: string): string[] {
  const first = dayNumber(from)
  return Array.from({ length: Math.max(0, inclusiveDays(from, to)) }, (_, i) =>
    new Date((first + i) * 86_400_000).toISOString().slice(0, 10),
  )
}

/** The 0-based day of the cycle `date` falls on. The cycle starts on
 *  `anchorDate` and repeats in both directions; `offsetDays` moves one person
 *  that many days further along it. */
export function rotationDayIndex(date: string, anchorDate: string, offsetDays: number, cycleDays: number): number {
  const raw = dayNumber(date) - dayNumber(anchorDate) + offsetDays
  return ((raw % cycleDays) + cycleDays) % cycleDays
}
