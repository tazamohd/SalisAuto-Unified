/** PR K: the technician KPI series.
 *
 *    GET /reports/technician-kpis/:technicianId/series   hr:v
 *    GET /reports/technician-kpis/day-lengths            technicians:v
 *    GET /technician-profile/me/kpis                     portaltech:v (own)
 *
 *  Minutes and basis points only; no pay figure appears in any of them. */
import { z } from 'zod'
import { calendarDay } from '../primitives'
import type { FasterService, KpiBucket, KpiFigures } from '../rules/technician-kpis'

/** The widest range per bucket size, in days. */
export const KPI_MAX_DAYS = { day: 62, week: 371 } as const
export const KPI_DEFAULT_DAYS = 28

export const technicianKpiSeriesQuery = z
  .object({
    from: calendarDay.optional(),
    to: calendarDay.optional(),
    bucket: z.enum(['day', 'week']).default('day'),
  })
  .strict()

export const technicianDayLengthsQuery = z.object({ date: calendarDay.optional() }).strict()

export interface TechnicianKpiSeries {
  technicianId: string
  from: string
  to: string
  bucket: 'day' | 'week'
  timeZone: string
  /** The attendance policy's standard day; null when not configured. */
  dayMinutes: number | null
  buckets: KpiBucket[]
  totals: KpiFigures
}

/** `linked: false` when the account maps to no technician record. */
export interface OwnTechnicianKpis {
  linked: boolean
  series: TechnicianKpiSeries | null
}

/** How long each technician's day is: the published shift, else the policy's
 *  standard day, else null. An own-scope caller gets only their own entry. */
export interface TechnicianDayLengths {
  date: string
  technicians: { technicianId: string; minutes: number | null }[]
}

/* ── The technician board (BOARD-050) ──────────────────────────────────────
 *
 *    GET /reports/technician-kpis/:technicianId/board    hr:v
 *
 *  One technician as a manager reads them: what they are doing now, this week
 *  and last week by day, comebacks, and today's time log. Every figure is read
 *  from the punch ledger, the job timer, the published rota and issued
 *  invoices; nothing is stored for it. */

/** What a technician is doing now. A shift open longer than the time clock
 *  allows is a forgotten clock-out, so it says nothing about now:
 *  `needs_correction`. Otherwise the job timer speaks first, then the shift;
 *  `off_shift` is neither. */
export const technicianPresence = z.enum(['working', 'paused', 'on_break', 'on_shift', 'off_shift', 'needs_correction'])
export type TechnicianPresence = z.infer<typeof technicianPresence>

export interface TechnicianLogEntry {
  at: string
  kind: 'clock_in' | 'break' | 'clock_out' | 'job_start' | 'job_pause' | 'job_resume'
  /** When what began at `at` ended; null while it goes on, and for a moment. */
  endedAt: string | null
  /** Net minutes on a job, the length of a pause, or the shift's worked
   *  minutes. Counted up to now while it goes on; null for a moment. */
  minutes: number | null
  /** Began before today and reaches into it. `at` stays the real start. */
  carriedOver: boolean
  /** On a job's own line: its timer is paused now. */
  paused: boolean
  /** Null on a shift line, and for a reader with no job-card access. */
  job: { code: string; vehicle: string } | null
  /** Why a job was paused. `counts` is whether the pause is taken off the
   *  job's time: `pending` waits for a supervisor's decision. */
  pause: { reasonEn: string; reasonAr: string; counts: 'yes' | 'no' | 'pending' } | null
}

export interface TechnicianOverviewWeek {
  start: string
  end: string
  /** Seven days, the days still to come included as zeroes. */
  days: KpiBucket[]
  totals: KpiFigures
  /** Billed over clocked for the days no open shift reaches. An open shift has
   *  no clocked time until its clock-out while invoices already count, so its
   *  days are left out of both sides. Null when nothing was clocked. */
  efficiencyBps: number | null
  /** Whether a day was left out for that reason. */
  leftOutOpenShift: boolean
}

export interface TechnicianOverview {
  technicianId: string
  timeZone: string
  /** Today in the organization's own time zone. */
  today: string
  presence: TechnicianPresence
  /** The shift still open, by the day it began. `minutes` join that day's
   *  hours at clock-out; null when the clock-out needs correction. */
  openShift: { day: string; minutes: number | null } | null
  /** The employee record behind the login; null when there is none. */
  person: { nameAr: string | null; title: string | null } | null
  /** The bay of the car they are timing, else the one on today's shift. */
  bay: { name: string; nameAr: string | null } | null
  /** Today's published shifts, in minutes past midnight. */
  shifts: { startMinute: number; endMinute: number }[]
  /** The workshop's efficiency target in whole percent; null when none is set. */
  efficiencyTargetPct: number | null
  week: TechnicianOverviewWeek
  lastWeek: TechnicianOverviewWeek
  /** Over every completed job, as on the leaderboard. */
  comebacks: { completedJobs: number; comebackJobs: number; reworkBps: number | null }
  log: TechnicianLogEntry[]
  /** The service they finish fastest against its expected time, if any. */
  fasterService: FasterService | null
}
