/** PR K: the technician KPI series. The arithmetic is `kpiSeries` in
 *  `@salis/contract/rules`; this resolves the range in the organization's own
 *  calendar, reads the three sources and hands them over. Days come from the
 *  organization's time zone, the standard day and week start from the
 *  attendance policy. */
import type { z } from 'zod'
import {
  KPI_DEFAULT_DAYS,
  KPI_MAX_DAYS,
  type OwnTechnicianKpis,
  type TechnicianDayLengths,
  type TechnicianKpiSeries,
  type technicianKpiSeriesQuery,
} from '@salis/contract'
import { addDays, daysInclusive, kpiSeries, type KpiDayInput } from '@salis/contract/rules'
import { orgDay, orgTimeZone } from '../../db/org-timezone'
import type { Principal, Tx } from '../../db/tenant'
import { badRequest, notFound } from '../../http/errors'
import { loadTimeClockPolicy } from '../../writers/writers'
import * as repo from './technician-kpis.repository'

type Query = z.infer<typeof technicianKpiSeriesQuery>

async function range(tx: Tx, orgId: string, query: Query) {
  const to =
    query.to ?? (query.from ? addDays(query.from, KPI_DEFAULT_DAYS - 1) : await orgDay(tx, orgId))
  const from = query.from ?? addDays(to, 1 - KPI_DEFAULT_DAYS)
  if (to < from) throw badRequest('The range ends before it starts.', 'to')
  const max = KPI_MAX_DAYS[query.bucket]
  if (daysInclusive(from, to) > max) {
    throw badRequest(`A ${query.bucket} series covers at most ${max} days.`, 'to')
  }
  return { from, to }
}

async function seriesFor(
  tx: Tx,
  principal: Principal,
  technician: { id: string; user_id: string | null },
  query: Query,
): Promise<TechnicianKpiSeries> {
  const { orgId } = principal
  const { from, to } = await range(tx, orgId, query)
  const timeZone = await orgTimeZone(tx, orgId)
  const policy = await loadTimeClockPolicy(tx, orgId)
  const window = { orgId, timeZone, from, to }
  const userId = technician.user_id
  const rostered = userId !== null && (await repo.hasEmployeeRecord(tx, orgId, userId))

  const clocked = await repo.clockedByDay(tx, window, technician.id)
  const billed = await repo.billedByDay(tx, window, technician.id)
  const scheduled = rostered ? await repo.scheduledByDay(tx, window, userId) : []

  const days = new Map<string, KpiDayInput>()
  const put = (found: repo.DayMinutes[], field: 'clockedMinutes' | 'billedMinutes' | 'scheduledMinutes') => {
    for (const row of found) {
      const day = days.get(row.day) ?? { date: row.day, clockedMinutes: 0, billedMinutes: 0, scheduledMinutes: 0 }
      day[field] = Number(row.minutes)
      days.set(row.day, day)
    }
  }
  put(clocked, 'clockedMinutes')
  put(billed, 'billedMinutes')
  put(scheduled, 'scheduledMinutes')

  return {
    technicianId: technician.id,
    from,
    to,
    bucket: query.bucket,
    timeZone,
    dayMinutes: policy.standardDayMinutes,
    ...kpiSeries({
      from,
      to,
      bucket: query.bucket,
      weekStartsOn: policy.weekStartsOn,
      dayMinutes: policy.standardDayMinutes,
      rostered,
      days: [...days.values()],
    }),
  }
}

/** A named technician's series. One the caller cannot see, another
 *  organization's included, is a 404. */
export async function technicianSeries(tx: Tx, principal: Principal, technicianId: string, query: Query) {
  const technician = await repo.findTechnician(tx, principal.orgId, { id: technicianId })
  if (!technician) throw notFound('Technician')
  return seriesFor(tx, principal, technician, query)
}

/** The caller's own series, resolved from their account and nothing they send. */
export async function ownSeries(tx: Tx, principal: Principal, query: Query): Promise<OwnTechnicianKpis> {
  const technician = await repo.findTechnician(tx, principal.orgId, { userId: principal.userId })
  if (!technician) return { linked: false, series: null }
  return { linked: true, series: await seriesFor(tx, principal, technician, query) }
}

/** How long each technician's day is on `date` (today when not asked). Under an
 *  own-records scope only the caller's entry is returned: a colleague's
 *  employee record is hidden from them, so any figure for one would be the
 *  policy day standing in for a shift that exists. */
export async function dayLengths(tx: Tx, principal: Principal, asked?: string): Promise<TechnicianDayLengths> {
  const date = asked ?? (await orgDay(tx, principal.orgId))
  const policy = await loadTimeClockPolicy(tx, principal.orgId)
  const own = principal.scope === 'own' || principal.scope === 'assigned'
  const found = await repo.shiftMinutesOn(tx, principal.orgId, date, own ? principal.userId : null)
  return {
    date,
    technicians: found.map((row) => ({
      technicianId: row.technician_id,
      minutes: row.minutes === null ? policy.standardDayMinutes : Number(row.minutes),
    })),
  }
}
