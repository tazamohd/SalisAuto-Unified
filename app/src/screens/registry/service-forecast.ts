/** When a car is likely to reach its next service, from how fast its own
 *  odometer has been moving. A suggestion for the advisor to read: nothing is
 *  saved or sent from it, and it says nothing when the record is too thin. */

/** Under two months of readings, one long trip looks like a habit. */
const MIN_SPAN_DAYS = 60
/** A date further out than this says more about the sum than about the car. */
const MAX_AHEAD_DAYS = 731
const DAYS_IN_MONTH = 365.25 / 12
const DAY_MS = 86_400_000

export interface OdometerPoint {
  km: number
  /** ISO instant. */
  at: string
  /** A supervisor accepted a lower figure here, so the count starts over. */
  flagged: boolean
}

export interface ServiceForecast {
  /** Rounded to 50, because it is an estimate and is shown as one. */
  kmPerMonth: number
  dueKm: number
  at: Date
}

export function serviceForecast(
  points: readonly OdometerPoint[],
  dueKms: readonly (number | null)[],
  now: Date = new Date(),
): ServiceForecast | null {
  const sorted = points.filter((p) => !Number.isNaN(Date.parse(p.at))).sort((a, b) => a.at.localeCompare(b.at))
  const since = sorted.slice(Math.max(0, sorted.map((p) => p.flagged).lastIndexOf(true)))
  const [first, last] = [since[0], since.at(-1)]
  if (!first || !last) return null
  const days = (Date.parse(last.at) - Date.parse(first.at)) / DAY_MS
  const driven = last.km - first.km
  if (days < MIN_SPAN_DAYS || driven <= 0) return null
  const kmPerMonth = Math.round(((driven / days) * DAYS_IN_MONTH) / 50) * 50
  if (kmPerMonth === 0) return null

  const ahead = dueKms.filter((km): km is number => km !== null && km > last.km)
  if (ahead.length === 0) return null
  const dueKm = Math.min(...ahead)
  const at = new Date(Date.parse(last.at) + ((dueKm - last.km) / (driven / days)) * DAY_MS)
  /* A date already behind us means the car is driven less than it was, or is
   * overdue; either way the forecast has nothing to add. */
  const wait = (at.getTime() - now.getTime()) / DAY_MS
  return wait > 0 && wait <= MAX_AHEAD_DAYS ? { kmPerMonth, dueKm, at } : null
}
