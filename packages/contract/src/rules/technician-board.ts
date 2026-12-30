/** What a technician is doing right now, as the technicians and bays board
 *  (BOARD-049) states it. Pure: the server reads the facts and passes them in.
 *
 *  - `working`   — a job timer is running.
 *  - `paused`    — the job timer is paused: on the job, not working on it.
 *  - `on_break`  — the shift is on a break. It outranks the job timer, because
 *    a person on a break is not at the car whatever the timer says.
 *  - `available` — clocked in, with no live job timer.
 *  - `on_leave`  — approved leave covers today and nobody clocked in. Someone
 *    who came in anyway is described by what they are doing.
 *  - `off`       — none of the above.
 */
export const TECHNICIAN_BOARD_STATES = [
  'working',
  'paused',
  'on_break',
  'available',
  'on_leave',
  'off',
] as const
export type TechnicianBoardState = (typeof TECHNICIAN_BOARD_STATES)[number]

export function technicianBoardState(facts: {
  /** The live shift's status, or null when there is none. A shift older than
   *  the garage's longest allowed shift is a forgotten clock-out, not a person
   *  at work: the caller passes null for it. */
  shift: 'open' | 'on_break' | null
  /** The live job timer's status, under the same rule. */
  timer: 'running' | 'paused' | null
  onLeave: boolean
}): TechnicianBoardState {
  if (facts.shift === 'on_break') return 'on_break'
  if (facts.timer === 'running') return 'working'
  if (facts.timer === 'paused') return 'paused'
  if (facts.shift === 'open') return 'available'
  return facts.onLeave ? 'on_leave' : 'off'
}

/** Minutes a job waiting for a technician is past due, or null when it is not.
 *  It is due at the earlier of its booked start and the time promised to the
 *  customer; a car with neither has no due time and is never called late. */
export function lateMinutes(
  bookedStartMs: number | null,
  promisedMs: number | null,
  nowMs: number,
): number | null {
  const due = [bookedStartMs, promisedMs].filter((ms): ms is number => ms !== null)
  if (due.length === 0) return null
  const late = Math.floor((nowMs - Math.min(...due)) / 60_000)
  return late > 0 ? late : null
}
