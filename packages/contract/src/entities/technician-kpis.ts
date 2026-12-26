/** PR K: the technician KPI series.
 *
 *    GET /reports/technician-kpis/:technicianId/series   hr:v
 *    GET /reports/technician-kpis/day-lengths            technicians:v
 *    GET /technician-profile/me/kpis                     portaltech:v (own)
 *
 *  Minutes and basis points only; no pay figure appears in any of them. */
import { z } from 'zod'
import { calendarDay } from '../primitives'
import type { KpiBucket, KpiFigures } from '../rules/technician-kpis'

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
