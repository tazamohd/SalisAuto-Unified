/** Staff productivity from recorded time (§A10): the roster-first timesheet
 *  summary the Productivity-Tracker reads.
 *
 *  Every figure is an SQL aggregate from `hr-reports.repository.ts`, so the
 *  summary covers every recorded entry and never a page. Minutes are the
 *  stored figure and the only one returned; nothing here returns a float. Why
 *  the report is roster-first and what it deliberately does not report is
 *  written at the top of `routes/hr-reports.ts`. The `hr:v` grant is checked
 *  by the route.
 */
import type { Tx } from '../../db/tenant'
import * as repo from './hr-reports.repository'

/** The driver returns bigint sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

/** The status a timesheet carries once it has been signed off. The default on
 *  insert is `submitted`, so this is a recorded property and not an assumption:
 *  approved days are counted, never inferred from the entry existing. */
const APPROVED = 'approved'

export async function timesheetSummaryReport(tx: Tx) {
  const roster = await repo.activeRoster(tx)
  const recorded = await repo.recordedTimeByEmployee(tx, APPROVED)
  const recordedBy = new Map(recorded.map((r) => [r.employee_id, r]))

  const staff = roster.map((person) => {
    const own = recordedBy.get(person.id)
    return {
      employeeId: person.id,
      name: person.name,
      title: person.title,
      daysRecorded: num(own?.days),
      minutes: num(own?.minutes),
      approvedDays: num(own?.approved_days),
    }
  })

  /* Ordered by the one figure this view is about, then by name so the order
   * is total and stable. The rank is not in the payload — it *is* this
   * ordering, and the reader derives it. */
  staff.sort((a, b) => b.minutes - a.minutes || a.name.localeCompare(b.name))

  /* Totals from the same rows, so the tiles and the table cannot disagree.
   * `timesheetsWithoutEmployee` is counted rather than dropped silently: a
   * timesheet whose employee is inactive or deleted still holds minutes
   * that the per-employee rows above do not show. */
  const totals = await repo.recordedTimeTotals(tx)

  const shownMinutes = staff.reduce((sum, person) => sum + person.minutes, 0)

  return {
    rankedBy: 'minutes',
    approvedStatus: APPROVED,
    staff,
    counted: {
      activeEmployees: roster.length,
      employeesWithRecordedTime: num(totals?.employees_recorded),
      daysRecorded: num(totals?.days),
      minutes: num(totals?.minutes),
      /* The gap between every recorded minute and the minutes attributed to
       * an active employee above. Zero in a tidy tenant; non-zero says time
       * is recorded against staff who are no longer active, and the reader
       * is told rather than left to wonder why the column does not add up. */
      minutesNotShown: num(totals?.minutes) - shownMinutes,
    },
    /* Billable-vs-paid time, efficiency against an estimate and utilisation
     * need labour booked against a job with an expected duration. No
     * timesheet row references a job and no labour line carries an expected
     * figure, so none of it is computable here. */
    utilisationTracked: false,
  }
}
