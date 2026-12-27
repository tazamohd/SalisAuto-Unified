/** The technician board (BOARD-050): one technician as a manager reads them.
 *  The week's hours are the KPI series' own (`technicianSeries`), so the board
 *  and the hours table under it cannot disagree. */
import type { TechnicianOverview, TechnicianOverviewWeek, TechnicianLogEntry, TechnicianPresence } from '@salis/contract'
import {
  addDays,
  elapsedWholeMinutes,
  fasterService,
  jobNetMinutes,
  kpiFigures,
  needsCorrection,
  reworkBps,
  weekStartOf,
  workedMinutes,
} from '@salis/contract/rules'
import { orgDay, orgTimeZone } from '../../db/org-timezone'
import type { Principal, Tx } from '../../db/tenant'
import { notFound } from '../../http/errors'
import { hasPermission } from '../../security/permissions'
import { loadTimeClockPolicy } from '../../writers/writers'
import { findTechnician } from '../technician-kpis/technician-kpis.repository'
import { technicianSeries } from '../technician-kpis/technician-kpis.service'
import { liveRow as orgSettingsRow } from '../org-settings/org-settings.repository'
import * as repo from './technician-overview.repository'

type Shift = Awaited<ReturnType<typeof repo.shiftsSince>>[number]
type Timer = Awaited<ReturnType<typeof repo.timersSince>>[number]
type Pause = Awaited<ReturnType<typeof repo.pausesOf>>[number]

const DAY_MS = 86_400_000

const isLive = (timer: Timer) => timer.status !== 'stopped'
const isOpen = (shift: Shift) => shift.clockOutAt === null

const billedToClocked = (days: TechnicianOverviewWeek['days']) =>
  kpiFigures(
    days.map(({ start, clockedMinutes, billedMinutes }) => ({ date: start, clockedMinutes, billedMinutes, scheduledMinutes: 0 })),
    null,
    false,
  ).billedToClockedBps

function presenceOf(timer: Timer | undefined, shift: Shift | undefined, stale: boolean): TechnicianPresence {
  if (stale) return 'needs_correction'
  if (timer) return timer.status === 'paused' ? 'paused' : 'working'
  if (shift) return shift.status === 'on_break' ? 'on_break' : 'on_shift'
  return 'off_shift'
}

/** A pause's length, counted up to now while it goes on. */
const pauseMinutes = (pause: Pause, nowMs: number) =>
  pause.minutes ?? elapsedWholeMinutes(pause.startedAt.getTime(), pause.endedAt?.getTime() ?? nowMs)

/** Whether a pause comes off the job's time: the job timer's own rule. */
const PAUSE_COUNTS = { auto: 'yes', approved: 'yes', pending: 'pending', rejected: 'no' } as const
const countsOf = (pause: Pause) => PAUSE_COUNTS[pause.status as keyof typeof PAUSE_COUNTS]

function shiftMinutes(shift: Shift, paidBreaks: boolean, nowMs: number): number | null {
  if (shift.clockOutAt) return shift.workedMinutes
  const onBreak = shift.breakStartedAt ? elapsedWholeMinutes(shift.breakStartedAt.getTime(), nowMs) : 0
  return workedMinutes(shift.clockInAt.getTime(), nowMs, shift.breakMinutes + onBreak, paidBreaks)
}

function logOf(input: {
  shifts: readonly Shift[]
  timers: readonly Timer[]
  pauses: readonly Pause[]
  showJobs: boolean
  sinceMs: number
  dayStartMs: number
  nowMs: number
}): TechnicianLogEntry[] {
  const { nowMs, sinceMs, dayStartMs } = input
  const log: TechnicianLogEntry[] = []
  /* `end` is when what began at `at` ended, null while it goes on. A line stays
   * when any part of it falls in the window, with its real start. */
  const add = (at: Date, end: Date | null, kind: TechnicianLogEntry['kind'], rest: Partial<TechnicianLogEntry> = {}) => {
    const reaches = (instantMs: number) => end === null || end.getTime() >= instantMs
    if (at.getTime() < sinceMs && !reaches(sinceMs)) return
    log.push({
      at: at.toISOString(),
      kind,
      endedAt: null,
      minutes: null,
      carriedOver: at.getTime() < dayStartMs && reaches(dayStartMs),
      paused: false,
      job: null,
      pause: null,
      ...rest,
    })
  }
  for (const shift of input.shifts) {
    add(shift.clockInAt, shift.clockOutAt, 'clock_in')
    if (shift.breakStartedAt) {
      add(shift.breakStartedAt, null, 'break', { minutes: elapsedWholeMinutes(shift.breakStartedAt.getTime(), nowMs) })
    }
    if (shift.clockOutAt) add(shift.clockOutAt, shift.clockOutAt, 'clock_out', { minutes: shift.workedMinutes })
  }
  for (const timer of input.timers) {
    const job = input.showJobs ? { code: timer.jobCode, vehicle: timer.vehicle ?? '' } : null
    const pauses = input.pauses.filter((pause) => pause.entryId === timer.id)
    const taken = pauses
      .filter((pause) => countsOf(pause) === 'yes')
      .reduce((sum, pause) => sum + pauseMinutes(pause, nowMs), 0)
    add(timer.startedAt, timer.endedAt, 'job_start', {
      job,
      paused: timer.status === 'paused',
      endedAt: timer.endedAt?.toISOString() ?? null,
      minutes: timer.netMinutes ?? jobNetMinutes(elapsedWholeMinutes(timer.startedAt.getTime(), nowMs), taken),
    })
    for (const pause of pauses) {
      add(pause.startedAt, pause.endedAt, 'job_pause', {
        job,
        endedAt: pause.endedAt?.toISOString() ?? null,
        minutes: pauseMinutes(pause, nowMs),
        pause: { reasonEn: pause.reasonEn, reasonAr: pause.reasonAr, counts: countsOf(pause) },
      })
      /* Stopping a paused timer ends its pause at the same instant: the work
       * did not resume. */
      const resumed = pause.endedAt && (!timer.endedAt || pause.endedAt < timer.endedAt)
      if (pause.endedAt && resumed) add(pause.endedAt, pause.endedAt, 'job_resume', { job })
    }
  }
  return log.sort((a, b) => a.at.localeCompare(b.at))
}

/** A technician the caller cannot see, another organization's included, is a
 *  404. */
export async function technicianOverview(tx: Tx, principal: Principal, technicianId: string): Promise<TechnicianOverview> {
  const { orgId } = principal
  const technician = await findTechnician(tx, orgId, { id: technicianId })
  if (!technician) throw notFound('Technician')

  const timeZone = await orgTimeZone(tx, orgId)
  const today = await orgDay(tx, orgId)
  const policy = await loadTimeClockPolicy(tx, orgId)

  /* Today's log, from midnight; from the clock-in when a shift that began
   * yesterday is still open. */
  const { nowMs, dayStartMs } = await repo.clock(tx, today, timeZone)
  const shifts = await repo.shiftsSince(tx, orgId, technicianId, new Date(dayStartMs))
  const openShift = shifts.find(isOpen)
  const openDay = openShift ? await orgDay(tx, orgId, openShift.clockInAt) : null
  const stale = openShift ? needsCorrection(openShift.clockInAt.getTime(), nowMs, policy.maxShiftMinutes) : false

  const weekFrom = async (start: string): Promise<TechnicianOverviewWeek> => {
    const end = addDays(start, 6)
    const series = await technicianSeries(tx, principal, technicianId, { from: start, to: end, bucket: 'day' })
    /* A later day is left out too: invoices issued on it can cover work done
     * in the shift that is still open. */
    const closed = openDay === null ? series.buckets : series.buckets.filter((day) => day.start < openDay || day.start > today)
    return {
      start,
      end,
      days: series.buckets,
      totals: series.totals,
      efficiencyBps: billedToClocked(closed),
      leftOutOpenShift: closed.length < series.buckets.length,
    }
  }
  const weekStart = weekStartOf(today, policy.weekStartsOn)
  const week = await weekFrom(weekStart)
  const lastWeek = await weekFrom(addDays(weekStart, -7))

  const openedMs = openShift?.clockInAt.getTime() ?? dayStartMs
  const sinceMs = openedMs >= dayStartMs - DAY_MS ? Math.min(openedMs, dayStartMs) : dayStartMs
  const timers = await repo.timersSince(tx, orgId, technicianId, new Date(sinceMs))
  const pauses = timers.length > 0 ? await repo.pausesOf(tx, orgId, timers.map((timer) => timer.id)) : []
  const liveTimer = timers.find(isLive)

  const employee = technician.user_id ? await repo.findEmployee(tx, orgId, technician.user_id) : undefined
  const rota = employee ? await repo.publishedShiftsOn(tx, orgId, employee.id, today) : []
  const rotaBay = rota.find((shift) => shift.bay)?.bay
  const jobBay = liveTimer?.bayName ? { name: liveTimer.bayName, nameAr: liveTimer.bayNameAr } : null

  const settings = await orgSettingsRow(tx, orgId, null)
  const comebacks = await repo.comebackCounts(tx, orgId, technicianId)

  return {
    technicianId,
    timeZone,
    today,
    presence: presenceOf(liveTimer, openShift, stale),
    openShift:
      openShift && openDay
        ? { day: openDay, minutes: stale ? null : shiftMinutes(openShift, policy.paidBreaks, nowMs) }
        : null,
    person: employee ? { nameAr: employee.nameAr, title: employee.title } : null,
    bay: jobBay ?? (rotaBay ? { name: rotaBay, nameAr: null } : null),
    shifts: rota.map(({ startMinute, endMinute }) => ({ startMinute, endMinute })),
    efficiencyTargetPct: settings?.technicianEfficiencyTargetPct ?? null,
    week,
    lastWeek,
    comebacks: { ...comebacks, reworkBps: reworkBps(comebacks.comebackJobs, comebacks.completedJobs) },
    log: logOf({
      shifts,
      timers,
      pauses,
      showJobs: hasPermission(principal, 'jobcards', 'v'),
      sinceMs,
      dayStartMs,
      nowMs,
    }),
    fasterService: fasterService(await repo.serviceTimings(tx, orgId, technicianId)),
  }
}
