/** Technician KPI arithmetic (CC-02, checklist W3). Pure: no I/O, no clock and
 *  no database — every input is an argument, so the server passes figures it
 *  summed in SQL and a test passes fixed numbers.
 *
 *  ─── Why the formulas live here and not in the SQL ────────────────────────
 *
 *  `GET /reports/technician-leaderboard` sums the *inputs* in SQL (it must: a
 *  cross-record total is the server's, §5b) and then divides them here. The
 *  division is the part a reader will argue with, so it is in one module, with
 *  the definition beside it, and it is tested with fixed numbers rather than
 *  against a database. The leaderboard screen's help text states the same
 *  formulas, from `KPI_FORMULAS` below — so the comment, the API and the help
 *  text cannot drift apart into three different definitions of "efficiency".
 *
 *  ─── Integers only, basis points for ratios ──────────────────────────────
 *
 *  Every ratio is returned in basis points (10_000 = 100%), the convention
 *  `kpi.collectionRateTargetBps` and `pricing.targetMarginMinBps` already use.
 *  Rounded half-up once, at the end, from integer inputs — never accumulated
 *  in floating point. The rating is in tenths (4.6 reads as 46), the
 *  discipline `parts_network_members.rating_tenths` set.
 *
 *  ─── A ratio over nothing is null, never zero ────────────────────────────
 *
 *  Every function here returns `null` when its denominator is 0. A technician
 *  who has clocked no time has no productivity — not 0% productivity, which
 *  reads as "worked and produced nothing". The screens print "—" for null.
 *
 *  ─── What is deliberately not clamped ────────────────────────────────────
 *
 *  Efficiency above 10_000 bps is real and common: the work took less than the
 *  expected duration. Rework above 10_000 bps is real too — one job can be
 *  redone twice. Clamping either would hide the figure the reader needs most,
 *  so neither is clamped.
 */

import { addDays, weekStartOf } from './time-clock'

/** Minutes a garage will accept as an expected duration for one job card. The
 *  upper bound is a day of clock time; a longer job is recorded as the work it
 *  is, not as one expectation nobody can read. Mirrored by the
 *  `job_cards_expected_minutes_chk` CHECK in drizzle/0106. */
export const EXPECTED_MINUTES_MIN = 1
export const EXPECTED_MINUTES_MAX = 1440

/** How many completed jobs of the same service a garage needs before the
 *  median of their net times is offered as a suggestion. Three is the brief's
 *  number, and it is the smallest sample with a median that is not just one of
 *  two values. Below it no suggestion is produced — not a weaker one. */
export const SUGGESTION_MIN_SAMPLES = 3

/** Basis points of `numerator / denominator`, rounded half-up. Null when the
 *  denominator is not positive: the ratio is undefined, not zero. */
function bps(numerator: number, denominator: number): number | null {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator)) return null
  if (denominator <= 0) return null
  return Math.round((numerator * 10_000) / denominator)
}

/** **Productivity** — how much of the time the technician was at work turned
 *  into expected job time.
 *
 *      productivity = expected minutes of completed jobs / attended minutes
 *
 *  `attendedMinutes` is the clocked attendance from `time_clock_entries`
 *  (`worked_minutes`, which is already net of breaks), not the job timer. This
 *  is the classic "sold hours over attended hours": it falls when a technician
 *  is at the workshop without booked work against them. Null when they clocked
 *  no attendance in the window. */
export function productivityBps(expectedMinutes: number, attendedMinutes: number): number | null {
  return bps(expectedMinutes, attendedMinutes)
}

/** **Efficiency** — expected against net worked time, the brief's definition.
 *
 *      efficiency = expected minutes of completed jobs / net minutes on them
 *
 *  `netMinutes` is CC-01's net time, and its exact definition matters here
 *  because this is the figure that divides into it: floored whole clocked
 *  minutes less the summed minutes of the pauses whose status is `auto` or
 *  `approved`. A **pending** pause and a **rejected** pause are both working
 *  time and never enter that sum, so either pulls efficiency down — and
 *  approving a pause after the timer stopped lowers the already-stopped row's
 *  net minutes, which raises this ratio retrospectively. That is correct, not a
 *  drift: the supervisor's decision is what says whether the time was worked.
 *  `jobNetMinutes` in `rules/job-timer.ts` is the one place that sum is
 *  defined. Above 10_000 bps means the work beat its expectation. Null when no
 *  timer was ever stopped on those jobs — `net_minutes` is NULL until a stop,
 *  so there is nothing to divide by, which is exactly why this column could not
 *  exist before CC-01. */
export function efficiencyBps(expectedMinutes: number, netMinutes: number): number | null {
  return bps(expectedMinutes, netMinutes)
}

/** **Rework** — how often work came back.
 *
 *      rework = comeback jobs raised against their completed jobs
 *               / completed jobs
 *
 *  A comeback is a job card whose `redoes_job_card_id` points at an earlier
 *  job card: the second visit says, as a record, which first visit it redoes.
 *  The comeback counts against the technician of the *original* job, which is
 *  the only attribution that answers "did this work hold?". Can exceed
 *  10_000 bps when one job is redone more than once; not clamped. */
export function reworkBps(comebackJobs: number, completedJobs: number): number | null {
  return bps(comebackJobs, completedJobs)
}

/** **Quality** — first-time-right share.
 *
 *      quality = (completed jobs − completed jobs with a comeback)
 *               / completed jobs
 *
 *  Not one minus rework, and the difference is the point: rework counts
 *  *comebacks* (a job redone twice contributes two), quality counts *jobs*
 *  that came back at all (that job contributes one). A technician with few
 *  jobs each redone repeatedly scores far worse on rework than on quality, and
 *  a reader who sees both knows which it is. Always within 0…10_000 bps by
 *  construction, since `jobsWithComeback <= completedJobs`. */
export function qualityBps(completedJobs: number, jobsWithComeback: number): number | null {
  if (completedJobs <= 0) return null
  const clean = Math.max(0, completedJobs - jobsWithComeback)
  return bps(clean, completedJobs)
}

/** **Attendance** — clocked against rostered time.
 *
 *      attendance = attended minutes / scheduled minutes
 *
 *  The numerator is the same clocked attendance productivity uses; the
 *  denominator is the published roster (`staff_schedules`, draft shifts
 *  excluded — an unpublished shift is not a commitment). Null when the
 *  technician has no published shift in the window, or no `employees` row
 *  linking them to one: a garage that does not roster has no attendance
 *  percentage, and inventing a denominator would invent the number. */
export function attendanceBps(attendedMinutes: number, scheduledMinutes: number): number | null {
  return bps(attendedMinutes, scheduledMinutes)
}

/** **Rating** — the customer's rating of the visits, in tenths.
 *
 *      rating = sum of ratings / rated jobs
 *
 *  Customer feedback on the jobs assigned to them (1…5 stars), summed as
 *  integers and divided once. This rates the *visit*, attributed to the
 *  technician the job was assigned to; it is not an appraisal, and it is not
 *  `technicians.rating`, which is a stored number nothing computes. Null when
 *  none of their jobs has been rated — an average over no ratings is
 *  undefined, not 0.0. */
export function avgRatingTenths(ratingSum: number, ratedJobs: number): number | null {
  if (ratedJobs <= 0) return null
  return Math.round((ratingSum * 10) / ratedJobs)
}

/** The median of a list of whole minutes, rounded half-up on an even count.
 *
 *  A median, not a mean: one job that sat overnight because the part was late
 *  would drag a mean into a duration nobody should be held to, and the pause
 *  that made it late may well have been rejected (so it is in the net time by
 *  CC-01's rule). The median ignores it. Null for an empty list. */
export function medianMinutes(values: readonly number[]): number | null {
  const sorted = [...values].filter((v) => Number.isFinite(v)).sort((a, b) => a - b)
  if (sorted.length === 0) return null
  const mid = Math.floor(sorted.length / 2)
  if (sorted.length % 2 === 1) return sorted[mid]!
  return Math.round((sorted[mid - 1]! + sorted[mid]!) / 2)
}

/** The suggested expected duration for a service: the median net time of the
 *  garage's completed jobs of that service, once there are at least
 *  `SUGGESTION_MIN_SAMPLES` of them.
 *
 *  Returns null below that sample size — the garage keeps setting the duration
 *  by hand, and the screen says how many more jobs are needed rather than
 *  offering a median of one job as if it were history. The caller passes the
 *  net minutes it read; this function never decides which jobs count. */
export function suggestedExpectedMinutes(
  netMinutesOfCompletedJobs: readonly number[],
  minSamples: number = SUGGESTION_MIN_SAMPLES,
): number | null {
  if (netMinutesOfCompletedJobs.length < minSamples) return null
  return medianMinutes(netMinutesOfCompletedJobs)
}

/** The formulas as the API states them and the help text prints them — one
 *  source, so the screen cannot describe a different division from the one
 *  above. `expression` is deliberately not translated: it is arithmetic over
 *  named quantities, and the sentence beside it on the screen is what gets an
 *  Arabic translation. */
export const KPI_FORMULAS = [
  { metric: 'productivity', unit: 'bps', expression: 'expectedMinutes / attendedMinutes' },
  { metric: 'efficiency', unit: 'bps', expression: 'expectedMinutes / netMinutes' },
  { metric: 'rework', unit: 'bps', expression: 'comebackJobs / completedJobs' },
  {
    metric: 'quality',
    unit: 'bps',
    expression: '(completedJobs - jobsWithComeback) / completedJobs',
  },
  { metric: 'attendance', unit: 'bps', expression: 'attendedMinutes / scheduledMinutes' },
  { metric: 'rating', unit: 'tenths', expression: 'ratingSum / ratedJobs' },
] as const

export type KpiFormula = (typeof KPI_FORMULAS)[number]

/** The inputs one technician's KPIs are computed from — what the leaderboard
 *  route sums in SQL and hands to `technicianKpis` below. Every field is a
 *  whole number over the same window. */
export interface TechnicianKpiInputs {
  completedJobs: number
  /** Expected minutes summed over their completed jobs that carry one. */
  expectedMinutes: number
  /** How many of those completed jobs carry an expected duration at all — the
   *  honesty check on `expectedMinutes`, since a sum over half the jobs
   *  divided by the net time of all of them understates efficiency. */
  jobsWithExpected: number
  /** CC-01 net minutes on their completed jobs. */
  netMinutes: number
  /** Clocked attendance minutes (`time_clock_entries.worked_minutes`). */
  attendedMinutes: number
  /** Published rostered minutes (`staff_schedules`), 0 when not rostered. */
  scheduledMinutes: number
  comebackJobs: number
  jobsWithComeback: number
  ratingSum: number
  ratedJobs: number
}

/** The six KPIs of one technician. Null means "no denominator", never zero. */
export interface TechnicianKpis {
  productivityBps: number | null
  efficiencyBps: number | null
  reworkBps: number | null
  qualityBps: number | null
  attendanceBps: number | null
  avgRatingTenths: number | null
}

/** Applies all six formulas to one technician's summed inputs.
 *
 *  Productivity and efficiency are withheld (null) when none of the completed
 *  jobs carries an expected duration: `expectedMinutes` would be 0, and 0%
 *  productivity is a claim about the technician rather than about the missing
 *  expectation. A garage that has not started setting durations therefore sees
 *  "—" in those two columns and the reason in the help text, which is the
 *  behaviour the old screen had for efficiency — for the same reason, now
 *  stated per row instead of brand-wide. */
export function technicianKpis(input: TechnicianKpiInputs): TechnicianKpis {
  const hasExpected = input.jobsWithExpected > 0 && input.expectedMinutes > 0
  return {
    productivityBps: hasExpected
      ? productivityBps(input.expectedMinutes, input.attendedMinutes)
      : null,
    efficiencyBps: hasExpected ? efficiencyBps(input.expectedMinutes, input.netMinutes) : null,
    reworkBps: reworkBps(input.comebackJobs, input.completedJobs),
    qualityBps: qualityBps(input.completedJobs, input.jobsWithComeback),
    attendanceBps: attendanceBps(input.attendedMinutes, input.scheduledMinutes),
    avgRatingTenths: avgRatingTenths(input.ratingSum, input.ratedJobs),
  }
}

/* ── PR K: the per-technician KPI series ───────────────────────────────────
 *
 *  Days are the organization's own calendar days. A shift or a punch counts on
 *  the day it started, even when it ends past midnight (the `workDate`
 *  convention `staff_schedules` and `time_clock_entries` already use). Billed
 *  minutes count on the day the invoice was issued.
 *
 *    available   = a day's published shift minutes; on a day worked with no
 *                  published shift, the attendance policy's standard day;
 *                  unknown (null) when that is not configured either
 *    utilisation = billed / available
 *    billed to clocked = billed / clocked
 */

export interface KpiDayInput {
  /** `YYYY-MM-DD` in the organization's zone. */
  date: string
  clockedMinutes: number
  billedMinutes: number
  /** Published shift minutes; 0 when there is no published shift that day. */
  scheduledMinutes: number
}

export interface KpiFigures {
  clockedMinutes: number
  billedMinutes: number
  /** Null when the technician has no employee record to hold a roster. */
  scheduledMinutes: number | null
  availableMinutes: number | null
  utilisationBps: number | null
  billedToClockedBps: number | null
}

export interface KpiBucket extends KpiFigures {
  /** First and last day of the bucket, clipped to the requested range. */
  start: string
  end: string
}

export function kpiFigures(
  days: readonly KpiDayInput[],
  dayMinutes: number | null,
  rostered: boolean,
): KpiFigures {
  let clocked = 0
  let billed = 0
  let scheduled = 0
  let available = 0
  let unknown = false
  for (const day of days) {
    clocked += day.clockedMinutes
    billed += day.billedMinutes
    scheduled += day.scheduledMinutes
    if (day.scheduledMinutes > 0) available += day.scheduledMinutes
    else if (day.clockedMinutes > 0) {
      if (dayMinutes === null) unknown = true
      else available += dayMinutes
    }
  }
  /* One day of unknown length makes the whole total unknown: a partial
   * denominator would overstate utilisation. */
  const availableMinutes = unknown || available === 0 ? null : available
  return {
    clockedMinutes: clocked,
    billedMinutes: billed,
    scheduledMinutes: rostered ? scheduled : null,
    availableMinutes,
    utilisationBps: availableMinutes === null ? null : bps(billed, availableMinutes),
    billedToClockedBps: bps(billed, clocked),
  }
}

/** Every day of `from`..`to`, folded into day or week buckets. A day with no
 *  records is still in its bucket, as zeroes. `days` outside the range are
 *  ignored. */
export function kpiSeries(input: {
  from: string
  to: string
  bucket: 'day' | 'week'
  /** 0 = Sunday … 6 = Saturday. */
  weekStartsOn: number
  dayMinutes: number | null
  rostered: boolean
  days: readonly KpiDayInput[]
}): { buckets: KpiBucket[]; totals: KpiFigures } {
  const byDate = new Map(input.days.map((day) => [day.date, day]))
  const groups = new Map<string, KpiDayInput[]>()
  const all: KpiDayInput[] = []
  for (let date = input.from; date <= input.to; date = addDays(date, 1)) {
    const day = byDate.get(date) ?? { date, clockedMinutes: 0, billedMinutes: 0, scheduledMinutes: 0 }
    const key = input.bucket === 'day' ? date : weekStartOf(date, input.weekStartsOn)
    const group = groups.get(key)
    if (group) group.push(day)
    else groups.set(key, [day])
    all.push(day)
  }
  return {
    buckets: [...groups.values()].map((group) => ({
      start: group[0]!.date,
      end: group[group.length - 1]!.date,
      ...kpiFigures(group, input.dayMinutes, input.rostered),
    })),
    totals: kpiFigures(all, input.dayMinutes, input.rostered),
  }
}

/* ── The technician board's one suggestion (BOARD-050) ─────────────────── */

/** Completed jobs of one service before a technician's speed on it is worth a
 *  suggestion, and how far under the expected time it must be. */
export const FASTER_SERVICE_MIN_JOBS = 10
export const FASTER_SERVICE_MIN_BPS = 1_000

export interface ServiceTiming {
  service: string
  jobs: number
  expectedMinutes: number
  netMinutes: number
}

export interface FasterService {
  service: string
  jobs: number
  /** How far the net time is under the expected time. */
  fasterBps: number
}

/** The service a technician finishes furthest under its expected time, or null
 *  when none has enough jobs and a wide enough margin. */
export function fasterService(timings: readonly ServiceTiming[]): FasterService | null {
  let best: FasterService | null = null
  for (const row of timings) {
    if (row.jobs < FASTER_SERVICE_MIN_JOBS) continue
    const fasterBps = bps(row.expectedMinutes - row.netMinutes, row.expectedMinutes)
    if (fasterBps === null || fasterBps < FASTER_SERVICE_MIN_BPS) continue
    if (best === null || fasterBps > best.fasterBps) best = { service: row.service, jobs: row.jobs, fasterBps }
  }
  return best
}
