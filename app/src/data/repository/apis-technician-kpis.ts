/** PR K: technician KPIs. Imported directly by the lazy screens that need it,
 *  not through `repository.ts`, so it stays out of the entry chunk. Shapes
 *  mirror `entities/technician-kpis.ts` in the contract. Live only: invented
 *  hours are still invented. */
import type { TechnicianOverview } from '@contract'
import { request } from './http'
import { API_URL } from './active'

export interface KpiFigures {
  clockedMinutes: number
  billedMinutes: number
  scheduledMinutes: number | null
  availableMinutes: number | null
  utilisationBps: number | null
  billedToClockedBps: number | null
}

export interface KpiBucket extends KpiFigures {
  start: string
  end: string
}

export interface TechnicianKpiSeries {
  technicianId: string
  from: string
  to: string
  bucket: 'day' | 'week'
  timeZone: string
  dayMinutes: number | null
  buckets: KpiBucket[]
  totals: KpiFigures
}

export type KpiBucketSize = TechnicianKpiSeries['bucket']

export interface TechnicianKpiApi {
  series(technicianId: string, bucket: KpiBucketSize): Promise<TechnicianKpiSeries>
  /** What they are doing now, two weeks by day, and today's log. */
  board(technicianId: string): Promise<TechnicianOverview>
  /** The signed-in technician's own; `series` is null when unlinked. */
  own(bucket: KpiBucketSize): Promise<{ linked: boolean; series: TechnicianKpiSeries | null }>
  dayLengths(date: string): Promise<{ date: string; technicians: { technicianId: string; minutes: number | null }[] }>
}

export function createTechnicianKpiApi(baseUrl: string): TechnicianKpiApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    series: (id, bucket) => request(`${root}/reports/technician-kpis/${encodeURIComponent(id)}/series?bucket=${bucket}`),
    board: (id) => request(`${root}/reports/technician-kpis/${encodeURIComponent(id)}/board`),
    own: (bucket) => request(`${root}/technician-profile/me/kpis?bucket=${bucket}`),
    dayLengths: (date) => request(`${root}/reports/technician-kpis/day-lengths?date=${date}`),
  }
}

export const technicianKpiApi: TechnicianKpiApi | null = API_URL ? /* @__PURE__ */ createTechnicianKpiApi(API_URL) : null
