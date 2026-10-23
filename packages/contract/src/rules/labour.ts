/** Labour economics (v5.0 WS1), as pure functions. No I/O and no clock.
 *
 *  Durations are integer minutes. Money is integer halalas. Ratios are integer
 *  basis points (10 000 = 100%). A value that is not a non-negative integer is
 *  refused, not rounded, because a rounded input is a silently different
 *  answer.
 *
 *  Rounding happens once per step, half away from zero:
 *    hourly rate  = round(monthly cost × 60 ÷ paid minutes)
 *    labour cost  = round(actual minutes × hourly rate ÷ 60)
 *    labour value = round(standard minutes × billing rate ÷ 60)
 *  The hourly rate is rounded to the halala before it is multiplied, so a
 *  reader can reproduce any job's cost by hand from the stored rate.
 */

const BPS = 10_000
const MINUTES_PER_HOUR = 60

function assertCount(name: string, value: number): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer, got ${value}`)
  }
}

/** `n ÷ d` rounded half away from zero, exact for safe integers. `d > 0`. */
function divRoundHalfUp(n: number, d: number): number {
  const q = Math.floor((2 * n + d) / (2 * d))
  return q
}

export interface HourlyCostInput {
  /** Fully loaded monthly cost of the technician, in halalas. */
  monthlyCostHalalas: number
  /** Paid minutes in the month: attendance less approved leave. */
  paidMinutesPerMonth: number
}

/** What one paid hour of a technician costs the garage, in halalas. */
export function hourlyCostHalalas(input: HourlyCostInput): number {
  assertCount('monthlyCostHalalas', input.monthlyCostHalalas)
  assertCount('paidMinutesPerMonth', input.paidMinutesPerMonth)
  if (input.paidMinutesPerMonth === 0) {
    throw new RangeError('paidMinutesPerMonth must be greater than zero')
  }
  return divRoundHalfUp(input.monthlyCostHalalas * MINUTES_PER_HOUR, input.paidMinutesPerMonth)
}

/** Labour cost of a job: actual hands-on time at the technician's hourly cost. */
export function labourCostHalalas(actualMinutes: number, hourlyCost: number): number {
  assertCount('actualMinutes', actualMinutes)
  assertCount('hourlyCost', hourlyCost)
  return divRoundHalfUp(actualMinutes * hourlyCost, MINUTES_PER_HOUR)
}

/** Labour revenue of a job: standard (book) time at the billing rate per hour. */
export function labourRevenueHalalas(standardMinutes: number, billingRateHalalasPerHour: number): number {
  assertCount('standardMinutes', standardMinutes)
  assertCount('billingRateHalalasPerHour', billingRateHalalasPerHour)
  return divRoundHalfUp(standardMinutes * billingRateHalalasPerHour, MINUTES_PER_HOUR)
}

/** Labour contribution: revenue left after labour cost. Negative means the
 *  job's labour lost money. */
export function labourContributionHalalas(revenueHalalas: number, costHalalas: number): number {
  return revenueHalalas - costHalalas
}

/** Efficiency in basis points: standard ÷ actual × 10 000. Null when no
 *  hands-on time was booked, because there is nothing to divide by.
 *
 *  Named `labourEfficiencyBps` rather than plain `efficiencyBps`: the
 *  technician KPI rules already export an `efficiencyBps` measuring the same
 *  ratio from the other side — expected minutes against net minutes, rounded
 *  half-up by `Math.round` rather than half away from zero — and two feature
 *  streams that each added it independently collide in the contract barrel.
 *  The shipped technician KPI keeps the bare name; the newer labour rule
 *  takes the prefix its sibling exports here already carry
 *  (`labourCostHalalas`, `labourRevenueHalalas`, `labourContributionHalalas`). */
export function labourEfficiencyBps(standardMinutes: number, actualMinutes: number): number | null {
  assertCount('standardMinutes', standardMinutes)
  assertCount('actualMinutes', actualMinutes)
  if (actualMinutes === 0) return null
  return divRoundHalfUp(standardMinutes * BPS, actualMinutes)
}

/** Overrun in minutes: positive means the job took longer than book time. */
export function overrunMinutes(standardMinutes: number, actualMinutes: number): number {
  assertCount('standardMinutes', standardMinutes)
  assertCount('actualMinutes', actualMinutes)
  return actualMinutes - standardMinutes
}

/** Planned slot to book for a technician: standard time ÷ target efficiency. */
export function plannedSlotMinutes(standardMinutes: number, targetEfficiencyBps: number): number {
  assertCount('standardMinutes', standardMinutes)
  assertCount('targetEfficiencyBps', targetEfficiencyBps)
  if (targetEfficiencyBps === 0) {
    throw new RangeError('targetEfficiencyBps must be greater than zero')
  }
  return divRoundHalfUp(standardMinutes * BPS, targetEfficiencyBps)
}

/** Idle time: attendance not spent on a job and not on indirect work. A
 *  negative result means the hours were booked twice, so it is refused. */
export function idleMinutes(attendanceMinutes: number, handsOnMinutes: number, indirectMinutes: number): number {
  assertCount('attendanceMinutes', attendanceMinutes)
  assertCount('handsOnMinutes', handsOnMinutes)
  assertCount('indirectMinutes', indirectMinutes)
  const idle = attendanceMinutes - handsOnMinutes - indirectMinutes
  if (idle < 0) {
    throw new RangeError('hands-on and indirect minutes exceed attendance: hours are booked twice')
  }
  return idle
}

/** Utilisation in basis points: hands-on time ÷ attendance. Null when there was
 *  no attendance. */
export function utilisationBps(handsOnMinutes: number, attendanceMinutes: number): number | null {
  assertCount('handsOnMinutes', handsOnMinutes)
  assertCount('attendanceMinutes', attendanceMinutes)
  if (attendanceMinutes === 0) return null
  return divRoundHalfUp(handsOnMinutes * BPS, attendanceMinutes)
}

/** Rework rate in basis points: rework time ÷ total hands-on time. Null when no
 *  hands-on time was booked. */
export function reworkRateBps(reworkMinutes: number, handsOnMinutes: number): number | null {
  assertCount('reworkMinutes', reworkMinutes)
  assertCount('handsOnMinutes', handsOnMinutes)
  if (handsOnMinutes === 0) return null
  return divRoundHalfUp(reworkMinutes * BPS, handsOnMinutes)
}
