/** Forecasting, recommendation and optimization rules (BLK-013 wave 2, pack AJ).
 *
 *  **There is no trained model anywhere in this system, and nothing here
 *  pretends to be one.** Every function below is a transparent, deterministic
 *  method over recorded figures — a moving average, simple exponential
 *  smoothing, co-occurrence counts, an average of recorded intervals, a sort
 *  with stated keys — so a screen can name the method beside each figure and a
 *  person can check it by hand. Every tunable parameter (the window, the
 *  smoothing factor, the minimum support, the margin band…) is passed in by
 *  the caller from an organization setting with no default
 *  (`entities/org-decisions.ts`, `[D]` rows D-200..D-213); none is chosen here.
 *
 *  Pure functions only: no clock, no I/O. The server aggregates recorded rows
 *  and hands the series to these. Quantities are units, money is integer
 *  halalas, shares are integer basis points (10 000 = 100 %). */
import { overlaps, type BaySlot } from './workshop'

/* ═══════════════════════════════════════════════════════════ demand forecast */

export type ForecastMethod = 'moving_average' | 'exponential_smoothing'

/** The arithmetic mean of the series, or `null` for an empty one. A week with
 *  nothing issued is a recorded zero and counts as one. */
export function movingAverage(series: readonly number[]): number | null {
  if (series.length === 0) return null
  return series.reduce((sum, value) => sum + value, 0) / series.length
}

/** Simple exponential smoothing, oldest value first. The level starts at the
 *  first observation and each later one moves it by `alpha` of the error:
 *  `level = alpha·x + (1 − alpha)·level`. The final level is the one-step
 *  forecast. `alpha` is a fraction in (0, 1). */
export function exponentialSmoothing(series: readonly number[], alpha: number): number | null {
  if (series.length === 0) return null
  if (!(alpha > 0 && alpha < 1)) throw new RangeError('alpha must be strictly between 0 and 1')
  let level = series[0] as number
  for (let i = 1; i < series.length; i++) level = alpha * (series[i] as number) + (1 - alpha) * level
  return level
}

/** Next week's demand from a weekly series (oldest first) by the configured
 *  method. `alphaPct` is only read for exponential smoothing and must then be
 *  set; the caller reports "not configured" instead of calling this without it. */
export function forecastWeeklyDemand(
  series: readonly number[],
  args: { method: ForecastMethod; alphaPct?: number | null },
): number | null {
  if (args.method === 'moving_average') return movingAverage(series)
  if (args.alphaPct == null) return null
  return exponentialSmoothing(series, args.alphaPct / 100)
}

/** Whole days the available stock lasts at the given daily demand, rounded
 *  down. `null` when there is no demand to run it down — "never runs out" is
 *  not a number of days. Zero or negative available stock is zero days. */
export function daysOfCover(available: number, dailyDemand: number): number | null {
  if (!(dailyDemand > 0)) return null
  if (available <= 0) return 0
  return Math.floor(available / dailyDemand)
}

/** Units needed over a horizon at a daily rate, rounded up (a part is not
 *  consumed in fractions). */
export function projectedNeed(dailyDemand: number, horizonDays: number): number {
  if (!(dailyDemand > 0) || horizonDays <= 0) return 0
  return Math.ceil(dailyDemand * horizonDays - 1e-9)
}

/** The stock level at which to reorder so the lead time is covered at the
 *  forecast rate: demand over the lead time, rounded up. No safety stock is
 *  added — how much buffer to hold is a business decision nobody has recorded,
 *  so the suggestion does not invent one. */
export function suggestedReorderPoint(dailyDemand: number, leadTimeDays: number): number {
  return projectedNeed(dailyDemand, leadTimeDays)
}

/** Weekly totals, oldest first, from `(bucket, qty)` pairs, bucket 0 being the most
 *  recent 7 days, 1 the 7 before that. Buckets with nothing recorded are zeros. */
export function weeklySeries(
  entries: readonly { bucket: number; qty: number }[],
  windowWeeks: number,
): number[] {
  const series = new Array<number>(windowWeeks).fill(0)
  for (const { bucket, qty } of entries) {
    if (bucket >= 0 && bucket < windowWeeks) series[windowWeeks - 1 - bucket] += qty
  }
  return series
}

/* ═══════════════════════════════════════════════════════ association rules */

export interface AssociationRule {
  /** Having this part on a document… */
  antecedent: string
  /** …this one was on it too. */
  consequent: string
  /** Documents carrying both. */
  support: number
  /** Documents carrying the antecedent. */
  antecedentCount: number
  /** support / antecedentCount, in basis points, rounded down. */
  confidenceBps: number
}

/** Integer basis points of `part / whole`, rounded down; 0 for an empty whole. */
export function shareBps(part: number, whole: number): number {
  if (whole <= 0) return 0
  return Math.floor((part * 10_000) / whole)
}

/** Pairwise association rules over baskets (one basket per recorded document,
 *  duplicates within a basket counted once). A rule `A → B` is kept when at
 *  least `minSupport` baskets hold both and at least `minConfidenceBps` of the
 *  baskets holding A also hold B. Sorted by support, then confidence, then
 *  the two item keys, so the order is reproducible. */
export function associationRules(
  baskets: readonly (readonly string[])[],
  args: { minSupport: number; minConfidenceBps: number },
): AssociationRule[] {
  const itemCount = new Map<string, number>()
  const pairCount = new Map<string, number>()
  for (const raw of baskets) {
    const items = [...new Set(raw)].sort()
    for (const item of items) itemCount.set(item, (itemCount.get(item) ?? 0) + 1)
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const key = `${items[i]}\u0000${items[j]}`
        pairCount.set(key, (pairCount.get(key) ?? 0) + 1)
      }
    }
  }
  const rules: AssociationRule[] = []
  for (const [key, support] of pairCount) {
    if (support < args.minSupport) continue
    const [a, b] = key.split('\u0000') as [string, string]
    for (const [antecedent, consequent] of [
      [a, b],
      [b, a],
    ] as const) {
      const antecedentCount = itemCount.get(antecedent) ?? 0
      const confidenceBps = shareBps(support, antecedentCount)
      if (confidenceBps < args.minConfidenceBps) continue
      rules.push({ antecedent, consequent, support, antecedentCount, confidenceBps })
    }
  }
  return rules.sort(
    (x, y) =>
      y.support - x.support ||
      y.confidenceBps - x.confidenceBps ||
      x.antecedent.localeCompare(y.antecedent) ||
      x.consequent.localeCompare(y.consequent),
  )
}

export interface SegmentItem {
  segment: string
  item: string
  /** Baskets in the segment carrying the item. */
  support: number
  /** Baskets in the segment. */
  segmentBaskets: number
  /** support / segmentBaskets, basis points, rounded down. */
  confidenceBps: number
}

/** How often each item appears on the baskets of a segment (a make and model,
 *  or a service type), under the same two thresholds as `associationRules`. */
export function segmentItemFrequency(
  baskets: readonly { segment: string; items: readonly string[] }[],
  args: { minSupport: number; minConfidenceBps: number },
): SegmentItem[] {
  const segmentCount = new Map<string, number>()
  const itemCount = new Map<string, number>()
  for (const basket of baskets) {
    segmentCount.set(basket.segment, (segmentCount.get(basket.segment) ?? 0) + 1)
    for (const item of new Set(basket.items)) {
      const key = `${basket.segment}\u0000${item}`
      itemCount.set(key, (itemCount.get(key) ?? 0) + 1)
    }
  }
  const out: SegmentItem[] = []
  for (const [key, support] of itemCount) {
    if (support < args.minSupport) continue
    const [segment, item] = key.split('\u0000') as [string, string]
    const segmentBaskets = segmentCount.get(segment) ?? 0
    const confidenceBps = shareBps(support, segmentBaskets)
    if (confidenceBps < args.minConfidenceBps) continue
    out.push({ segment, item, support, segmentBaskets, confidenceBps })
  }
  return out.sort(
    (x, y) =>
      x.segment.localeCompare(y.segment) ||
      y.support - x.support ||
      y.confidenceBps - x.confidenceBps ||
      x.item.localeCompare(y.item),
  )
}

/* ═════════════════════════════════════════════════════ next service due */

const DAY_MS = 86_400_000

function dayNumber(isoDate: string): number {
  return Math.floor(Date.parse(`${isoDate.slice(0, 10)}T00:00:00Z`) / DAY_MS)
}

function isoOfDay(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10)
}

/** The recorded service dates (`YYYY-MM-DD`, any order, duplicates allowed)
 *  as sorted distinct days, the intervals between consecutive ones, and their
 *  mean rounded to whole days. */
export function serviceIntervals(dates: readonly string[]): {
  dates: string[]
  intervals: number[]
  averageDays: number | null
} {
  const days = [...new Set(dates.map(dayNumber))].sort((a, b) => a - b)
  const intervals = days.slice(1).map((day, i) => day - (days[i] as number))
  const averageDays =
    intervals.length === 0 ? null : Math.round(intervals.reduce((s, d) => s + d, 0) / intervals.length)
  return { dates: days.map(isoOfDay), intervals, averageDays }
}

export type ServiceProjectionMethod = 'own_average' | 'configured_interval'

/** When the next service is due. A vehicle with at least `minIntervals`
 *  recorded intervals is projected on its own average interval; otherwise the
 *  organization's configured interval (`portal.serviceIntervalDays`, D-050) is
 *  used. With neither — or no recorded service at all — there is no
 *  projection, and the reason is returned instead of a date. */
export function projectNextService(args: {
  serviceDates: readonly string[]
  minIntervals: number | null
  configuredIntervalDays: number | null
}):
  | { method: ServiceProjectionMethod; intervalDays: number; lastServiceOn: string; dueOn: string; recordedIntervals: number }
  | { method: null; reason: 'no_service_recorded' | 'not_configured'; lastServiceOn: string | null; recordedIntervals: number } {
  const history = serviceIntervals(args.serviceDates)
  const last = history.dates[history.dates.length - 1] ?? null
  if (last === null) return { method: null, reason: 'no_service_recorded', lastServiceOn: null, recordedIntervals: 0 }
  const recordedIntervals = history.intervals.length
  let method: ServiceProjectionMethod | null = null
  let intervalDays: number | null = null
  if (
    args.minIntervals != null &&
    history.averageDays != null &&
    history.averageDays > 0 &&
    recordedIntervals >= args.minIntervals
  ) {
    method = 'own_average'
    intervalDays = history.averageDays
  } else if (args.configuredIntervalDays != null) {
    method = 'configured_interval'
    intervalDays = args.configuredIntervalDays
  }
  if (method === null || intervalDays === null) {
    return { method: null, reason: 'not_configured', lastServiceOn: last, recordedIntervals }
  }
  return {
    method,
    intervalDays,
    lastServiceOn: last,
    dueOn: isoOfDay(dayNumber(last) + intervalDays),
    recordedIntervals,
  }
}

/** Days from `today` to `dueOn` (negative when past). */
export function daysUntil(dueOn: string, today: string): number {
  return dayNumber(dueOn) - dayNumber(today)
}

/* ═════════════════════════════════════════════════ technician ranking */

export interface TechnicianCandidate {
  id: string
  name: string
  specialty: string | null
  /** Job cards assigned to them that are still pending or in progress. */
  openJobs: number
  /** Job cards of the same service they have completed or delivered. */
  sameServiceCompleted: number
}

export interface RankedTechnician extends TechnicianCandidate {
  rank: number
  /** null when no specialty mapping is configured for the service. */
  skillMatch: boolean | null
}

/** A deterministic ranking with its keys stated, in order:
 *  1. specialty qualifies for the job's service (only when the organization
 *     has recorded which specialties qualify — D-208; otherwise not used),
 *  2. fewest open jobs,
 *  3. most completed jobs of the same service,
 *  4. name, so ties are stable.
 *  No weights and no score: each key only breaks the ties of the one before. */
export function rankTechnicians(
  candidates: readonly TechnicianCandidate[],
  args: { qualifyingSpecialties: readonly string[] | null },
): RankedTechnician[] {
  const qualifying = args.qualifyingSpecialties
    ? new Set(args.qualifyingSpecialties.map((s) => s.trim().toLowerCase()))
    : null
  const withMatch = candidates.map((c) => ({
    ...c,
    skillMatch: qualifying ? qualifying.has((c.specialty ?? '').trim().toLowerCase()) : null,
  }))
  withMatch.sort(
    (a, b) =>
      Number(b.skillMatch === true) - Number(a.skillMatch === true) ||
      a.openJobs - b.openJobs ||
      b.sameServiceCompleted - a.sameServiceCompleted ||
      a.name.localeCompare(b.name) ||
      a.id.localeCompare(b.id),
  )
  return withMatch.map((c, i) => ({ ...c, rank: i + 1 }))
}

/* ═══════════════════════════════════════════════════════ bay free slots */

export interface FreeSlot {
  bay: string
  /** Earliest start in the gap, minutes past midnight. */
  startMinute: number
  /** Where the gap ends (the next booking or the end of the working day). */
  gapEndMinute: number
}

/** Every gap of at least `durationMins` in each bay's day, within working
 *  hours, earliest-fit: the suggestion is the start of the gap. A candidate
 *  is re-checked with `overlaps` — the same predicate `checkBayFree` uses to
 *  refuse a double booking — so a suggestion can never be one the booking
 *  route would refuse. */
export function freeBaySlots(args: {
  bays: readonly string[]
  scheduledDate: string
  startMinute: number
  endMinute: number
  durationMins: number
  booked: readonly BaySlot[]
}): FreeSlot[] {
  const out: FreeSlot[] = []
  if (args.durationMins <= 0 || args.endMinute <= args.startMinute) return out
  for (const bay of args.bays) {
    const busy = args.booked
      .filter((slot) => slot.bay === bay && slot.scheduledDate === args.scheduledDate)
      .map((slot) => [slot.startMinute, slot.startMinute + slot.durationMins] as const)
      .sort((a, b) => a[0] - b[0])
    let cursor = args.startMinute
    const gaps: [number, number][] = []
    for (const [start, end] of busy) {
      if (start > cursor) gaps.push([cursor, Math.min(start, args.endMinute)])
      cursor = Math.max(cursor, end)
      if (cursor >= args.endMinute) break
    }
    if (cursor < args.endMinute) gaps.push([cursor, args.endMinute])
    for (const [gapStart, gapEnd] of gaps) {
      if (gapEnd - gapStart < args.durationMins) continue
      const candidate: BaySlot = {
        bay,
        scheduledDate: args.scheduledDate,
        startMinute: gapStart,
        durationMins: args.durationMins,
      }
      if (args.booked.some((slot) => overlaps(candidate, slot))) continue
      out.push({ bay, startMinute: gapStart, gapEndMinute: gapEnd })
    }
  }
  return out.sort((a, b) => a.startMinute - b.startMinute || a.bay.localeCompare(b.bay))
}

/** Booked minutes that fall inside working hours, summed over the given
 *  bays — the numerator of a utilisation figure whose denominator is
 *  `bays × (end − start)`. */
export function bookedMinutesWithin(args: {
  bays: readonly string[]
  scheduledDate: string
  startMinute: number
  endMinute: number
  booked: readonly BaySlot[]
}): number {
  const bays = new Set(args.bays)
  let total = 0
  for (const slot of args.booked) {
    if (!bays.has(slot.bay) || slot.scheduledDate !== args.scheduledDate) continue
    const start = Math.max(slot.startMinute, args.startMinute)
    const end = Math.min(slot.startMinute + slot.durationMins, args.endMinute)
    if (end > start) total += end - start
  }
  return total
}

/* ═══════════════════════════════════════════════════════════════ margins */

/** Gross margin on the sell price, `(price − cost) / price`, in basis points
 *  rounded toward zero. `null` when either figure is missing or the price is
 *  not positive — a margin on a zero price is not a number. */
export function marginBps(priceHalalas: number | null, costHalalas: number | null): number | null {
  if (priceHalalas == null || costHalalas == null || priceHalalas <= 0) return null
  return Math.trunc(((priceHalalas - costHalalas) * 10_000) / priceHalalas)
}

/** The lowest whole-halala sell price that earns at least `targetBps` gross
 *  margin on `costHalalas`. `null` for a target of 100 % or more, which no
 *  finite price reaches. */
export function priceForMarginBps(costHalalas: number, targetBps: number): number | null {
  if (targetBps >= 10_000) return null
  return Math.ceil((costHalalas * 10_000) / (10_000 - targetBps) - 1e-9)
}

export type MarginPosition = 'below' | 'within' | 'above'

/** Where a part's margin sits against the organization's target band, and the
 *  price that would bring it to the nearest edge. A suggestion only — nothing
 *  here changes a price. `null` when the margin cannot be computed or the band
 *  is inverted. */
export function marginSuggestion(args: {
  priceHalalas: number
  costHalalas: number | null
  minBps: number
  maxBps: number
}): { position: MarginPosition; marginBps: number; suggestedPriceHalalas: number | null } | null {
  if (args.minBps > args.maxBps) return null
  const margin = marginBps(args.priceHalalas, args.costHalalas)
  if (margin === null || args.costHalalas == null) return null
  if (margin < args.minBps) {
    return { position: 'below', marginBps: margin, suggestedPriceHalalas: priceForMarginBps(args.costHalalas, args.minBps) }
  }
  if (margin > args.maxBps) {
    /* The highest price still inside the band is the lowest price that earns
     * more than `max`, less one halala; the rounding in `priceForMarginBps`
     * goes up, so step back while it overshoots. */
    let price = priceForMarginBps(args.costHalalas, args.maxBps)
    if (price !== null) {
      while (price > 0 && (marginBps(price, args.costHalalas) ?? 0) > args.maxBps) price -= 1
    }
    return { position: 'above', marginBps: margin, suggestedPriceHalalas: price }
  }
  return { position: 'within', marginBps: margin, suggestedPriceHalalas: null }
}
