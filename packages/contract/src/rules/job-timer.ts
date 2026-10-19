/** Job-timer arithmetic (CC-01, checklist W12). Pure: no I/O and no clock — every
 *  "now" is an argument, so the server passes the database's `now()` and a test
 *  passes a fixed instant.
 *
 *  All durations are integer minutes. A partial minute is floored, the same way
 *  `rules/time-clock.ts` never rounds a partial minute up into time nobody
 *  worked.
 */

/** Whole minutes between two epoch-millisecond instants. Never negative. */
export function elapsedWholeMinutes(startMs: number, endMs: number): number {
  return Math.max(0, Math.floor((endMs - startMs) / 60_000))
}

/** Net time on a job: clocked minutes less the approved (or automatic) pause
 *  minutes. A rejected pause is simply not in `approvedPauseMinutes`, so it
 *  counts as working time; a pending pause is not approved yet, so it does not
 *  reduce the total either. Never negative. */
export function jobNetMinutes(clockedMinutes: number, approvedPauseMinutes: number): number {
  return Math.max(0, clockedMinutes - approvedPauseMinutes)
}

/** The per-garage job-timer setting an org gets before it configures one.
 *  Requiring an open shift punch is the safe default: without a shift there is
 *  no attendance record behind the labour being logged. */
export const JOB_TIMER_SETTINGS_DEFAULTS = {
  requireOpenShift: true,
} as const

export type JobTimerSettingsValues = {
  requireOpenShift: boolean
}
