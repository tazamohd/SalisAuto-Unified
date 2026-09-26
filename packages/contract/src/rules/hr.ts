/** HR / payroll arithmetic, shared client↔server so one definition is the
 *  authority.
 *
 *  Money is an integer count of halalas throughout — a payroll line's net is
 *  `gross + allowances − deductions`, and a run's totals are the column sums of
 *  its lines. Both are computed on the server (the line net on write, the run
 *  totals when the run is posted and frozen), never sent by the client. Kept
 *  here as pure functions so the posting route and its test agree by
 *  construction, the way the loan amortisation does.
 */

/** A payroll line's net pay: earnings plus allowances, less deductions. Every
 *  input is integer halalas, so the result is too — no rounding, no float. */
export function payrollLineNetHalalas(
  grossHalalas: number,
  allowancesHalalas: number,
  deductionsHalalas: number,
): number {
  return grossHalalas + allowancesHalalas - deductionsHalalas
}

/** The four column totals a payroll run freezes when it is posted: the sums of
 *  its lines' gross, allowances, deductions and net. The net total equals
 *  `gross + allowances − deductions` across the run, so a run's own invariant is
 *  the line invariant summed. */
export interface PayrollTotals {
  grossHalalas: number
  allowancesHalalas: number
  deductionsHalalas: number
  netHalalas: number
}

export function sumPayrollLines(
  lines: readonly {
    grossHalalas: number
    allowancesHalalas: number
    deductionsHalalas: number
    netHalalas: number
  }[],
): PayrollTotals {
  const totals: PayrollTotals = {
    grossHalalas: 0,
    allowancesHalalas: 0,
    deductionsHalalas: 0,
    netHalalas: 0,
  }
  for (const line of lines) {
    totals.grossHalalas += line.grossHalalas
    totals.allowancesHalalas += line.allowancesHalalas
    totals.deductionsHalalas += line.deductionsHalalas
    totals.netHalalas += line.netHalalas
  }
  return totals
}

/* ── BLK-013 pack U: staff scheduling & reviews ── */

import type { RuleFailure } from './money'

/** A shift as the overlap rule sees it: a day and two minute offsets from that
 *  day's midnight (`endMinute` may run past 1440 for an overnight shift). */
export interface ShiftWindow {
  workDate: string
  startMinute: number
  endMinute: number
}

/** Days since 1970-01-01 for a `YYYY-MM-DD`, in UTC so no zone moves a day. */
function epochDay(isoDate: string): number {
  return Math.floor(Date.parse(`${isoDate}T00:00:00Z`) / 86_400_000)
}

function hhmm(minute: number): string {
  const m = ((minute % 1440) + 1440) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

/** Is the candidate shift clear of the employee's other shifts?
 *
 *  Every shift becomes an absolute minute range from its day, so an overnight
 *  shift on the 1st that runs to 06:00 collides with a 05:00 start on the 2nd
 *  exactly as it should. Ranges are half-open — `[start, end)` — so a shift
 *  ending at 16:00 and one starting at 16:00 *touch* and are allowed, the same
 *  bounds the database's `tsrange` exclusion constraint uses, so the rule and
 *  the constraint cannot disagree.
 *
 *  Pure: the caller passes the employee's name for the sentence and the shifts
 *  it could read, and gets the first clash back as the 422 shape. */
export function checkShiftFree(
  candidate: ShiftWindow,
  existing: readonly ShiftWindow[],
  employeeName = 'This employee',
): RuleFailure | null {
  const start = epochDay(candidate.workDate) * 1440 + candidate.startMinute
  const end = epochDay(candidate.workDate) * 1440 + candidate.endMinute
  for (const other of existing) {
    const otherStart = epochDay(other.workDate) * 1440 + other.startMinute
    const otherEnd = epochDay(other.workDate) * 1440 + other.endMinute
    if (start < otherEnd && otherStart < end) {
      return {
        code: 'rule_violated',
        field: 'startMinute',
        message: `${employeeName} already has a shift from ${hhmm(other.startMinute)} to ${hhmm(other.endMinute)} on ${other.workDate}.`,
      }
    }
  }
  return null
}

/* ── end pack U ── */
