/** Technicians and bays board rules (BOARD-049): each technician's state, the
 *  garage's figures for today and this week, and the jobs nobody is on.
 *
 *  **Who sees what.** The route has checked `technicians:v` (or `jobcards:v`
 *  for the waiting jobs). That roster grant is wider than the records behind
 *  the figures, so the rest follows its own module: attendance needs
 *  `timeclock:v`, leave and a person's efficiency need `hr:v`. A reader without
 *  them gets `null`, not a refusal and not a zero. A technician holds
 *  `timeclock:v` for their own punches only, so an own-scope reader gets no
 *  figure about the whole garage either.
 *
 *  **The figures.**
 *   - utilisation = job-timer minutes ÷ clocked minutes, today's shifts;
 *   - billed ÷ clocked = expected minutes of the jobs first invoiced this week
 *     ÷ clocked minutes this week. An invoice line holds no hours, so the hours
 *     sold are the job card's expected duration, as in the productivity KPI.
 */
import { rules, UNASSIGNED_JOBS_LIMIT, type TechnicianBoard, type UnassignedJobs } from '@salis/contract'
import type { Principal, Tx } from '../../db/tenant'
import { hasPermission } from '../../security/permissions'
import { loadTimeClockPolicy } from '../../writers/writers'
import * as clock from '../time-clock/time-clock.repository'
import * as repo from './technician-board.repository'

const iso = (value: string | Date | null) => (value === null ? null : new Date(value).toISOString())
const ms = (value: string | Date | null) => (value === null ? null : new Date(value).getTime())

/** A reader RLS narrows to their own records. */
const ownOnly = (principal: Principal) => !['all', 'branch', 'platform'].includes(principal.scope)

export async function technicianBoard(tx: Tx, principal: Principal): Promise<TechnicianBoard> {
  const { orgId } = principal
  const wholeGarage = !ownOnly(principal)
  const seesAttendance = wholeGarage && hasPermission(principal, 'timeclock', 'v')
  const seesHr = wholeGarage && hasPermission(principal, 'hr', 'v')

  const policy = await loadTimeClockPolicy(tx, orgId)
  const { timeZone: tz, maxShiftMinutes, paidBreaks } = policy
  const nowMs = await clock.dbNowMs(tx)
  const today = (await clock.localToday(tx, tz))!
  const weekStart = rules.weekStartOf(today, policy.weekStartsOn)

  const people = await repo.boardTechnicians(tx, orgId)
  const known = new Set(people.map((person) => person.id))
  const shifts = seesAttendance ? await repo.liveShifts(tx, orgId, maxShiftMinutes) : []
  const timers = seesAttendance ? await repo.liveTimers(tx, orgId, maxShiftMinutes) : []
  const leave = new Set(seesAttendance && seesHr ? await repo.onLeave(tx, orgId, today) : [])
  const shiftOf = new Map(shifts.map((shift) => [shift.technician_id, shift]))
  const timerOf = new Map(timers.map((timer) => [timer.technician_id, timer]))
  const efficiency = new Map(
    (seesHr ? await repo.efficiencyInputs(tx, orgId, tz, weekStart) : []).map((row) => [
      row.technician_id,
      rules.efficiencyBps(Number(row.expected), Number(row.net)),
    ]),
  )

  const rows = people.map((person) => {
    const shift = shiftOf.get(person.id)
    const timer = timerOf.get(person.id)
    return {
      id: person.id,
      name: person.name,
      specialty: person.specialty,
      /* Row-level security hides a colleague's cards from an own-scope reader,
       * so their count would be a false zero. */
      activeJobs: wholeGarage || person.user_id === principal.userId ? Number(person.active_jobs) : null,
      state: seesAttendance
        ? rules.technicianBoardState({
            shift: shift && !shift.stale ? shift.status : null,
            timer: timer?.status ?? null,
            onLeave: leave.has(person.id),
          })
        : null,
      currentJob: timer
        ? { id: timer.job_id, code: timer.job_code, vehicle: timer.vehicle, workedMinutes: Number(timer.net_minutes) }
        : null,
      bay: person.bay_code
        ? { code: person.bay_code, jobCode: person.bay_job_code!, vehicle: person.bay_vehicle }
        : null,
      efficiencyBps: efficiency.get(person.id) ?? null,
      needsCorrection: shift?.stale ?? false,
    }
  })

  let totals: TechnicianBoard['totals'] = null
  if (seesAttendance) {
    const span = { orgId, tz, maxShiftMinutes, paidBreaks, to: today }
    const day = await repo.shiftMinutes(tx, { ...span, from: today })
    const week = await repo.shiftMinutes(tx, { ...span, from: weekStart })
    const billed = await repo.billedMinutes(tx, orgId, tz, weekStart)
    const atWork = shifts.filter((shift) => !shift.stale && known.has(shift.technician_id))
    totals = {
      technicians: rows.length,
      onShift: atWork.length,
      onBreak: atWork.filter((shift) => shift.status === 'on_break').length,
      onLeave: seesHr ? rows.filter((row) => row.state === 'on_leave').length : null,
      needsCorrection: rows.filter((row) => row.needsCorrection).length,
      today: {
        jobMinutes: day.onJobs,
        clockedMinutes: day.clocked,
        utilisationBps: rules.utilisationBps(day.onJobs, day.clocked),
      },
      week: {
        billedMinutes: billed.minutes,
        clockedMinutes: week.clocked,
        billedJobs: billed.jobs,
        billedJobsWithoutDuration: billed.withoutDuration,
        /* Jobs were invoiced but none says how long it should take: the hours
         * sold are unknown, which is not the same as none. */
        billedToClockedBps:
          billed.jobs > 0 && billed.jobs === billed.withoutDuration
            ? null
            : rules.productivityBps(billed.minutes, week.clocked),
      },
    }
  }

  return { asOf: new Date(nowMs).toISOString(), timeZone: tz, weekStart, technicians: rows, totals }
}

export async function unassignedJobs(tx: Tx, principal: Principal): Promise<UnassignedJobs> {
  const nowMs = await clock.dbNowMs(tx)
  const found = await repo.unassignedJobs(tx, principal.orgId, UNASSIGNED_JOBS_LIMIT)
  return {
    total: Number(found[0]?.total ?? 0),
    late: Number(found[0]?.late ?? 0),
    jobs: found.map((row) => ({
      id: row.id,
      code: row.code,
      customer: row.customer_name,
      vehicle: row.vehicle_label,
      service: row.service,
      stage: row.stage,
      expectedMinutes: row.expected_minutes === null ? null : Number(row.expected_minutes),
      bookedStartAt: iso(row.booked_start_at),
      promisedAt: iso(row.promised_at),
      waitingSince: iso(row.created_at)!,
      lateMinutes: rules.lateMinutes(ms(row.booked_start_at), ms(row.promised_at), nowMs),
    })),
    complete: !ownOnly(principal),
  }
}
