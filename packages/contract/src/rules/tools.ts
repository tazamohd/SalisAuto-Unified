/** Tool-register rules, as pure functions (GL-10: requests, late returns,
 *  maintenance).
 *
 *  Three questions a tool crib asks every morning, and none of them needs a
 *  database or a clock:
 *
 *    - which checked-out tools are past the date they were promised back
 *    - when is a tool next due for service, given its interval
 *    - how urgent either of those is
 *
 *  No I/O and no `new Date()`: the as-of date is always an argument, because
 *  "late" is decided by the workshop's own calendar day (the server passes
 *  `now() at time zone <org tz>`), never by the browser's clock. The server
 *  enforces and persists; the Tools screen reuses the same functions for the
 *  column it prints, so the two cannot drift.
 *
 *  Dates are read as UTC midnights (the `rules/payables.ts` convention), so a
 *  daylight-saving shift in the reader's own zone can never make a day 23 or
 *  25 hours long.
 */
import { TOOL_CALIBRATION_WINDOW_DAYS } from '../entities/workshop-tool'

const DAY_MS = 86_400_000

/** Whole days from `from` to `to`, both `YYYY-MM-DD`. */
function daysBetween(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`)
  const b = Date.parse(`${to}T00:00:00Z`)
  return Math.round((b - a) / DAY_MS)
}

/** `date` moved by `days` (may be negative), as `YYYY-MM-DD`. */
export function addToolDays(date: string, days: number): string {
  const moved = new Date(`${date}T00:00:00Z`)
  moved.setUTCDate(moved.getUTCDate() + days)
  return moved.toISOString().slice(0, 10)
}

/** The service horizon is deliberately the calibration horizon: a tool has one
 *  "due soon" window, whether what is due is a calibration certificate or an
 *  oil change on a compressor. A second number would mean two answers to the
 *  same question on the same screen. */
export const TOOL_MAINTENANCE_WINDOW_DAYS = TOOL_CALIBRATION_WINDOW_DAYS

/** Beyond this many days past the promised return date, a loan is critical
 *  rather than a reminder. Three days is one working weekend: a tool still out
 *  on Monday that was due Friday is a chase, not a nudge. */
export const TOOL_LATE_CRITICAL_DAYS = 3

/** What the register knows about one tool's current loan. Shaped to the
 *  columns, so a row can be passed straight in. */
export interface ToolLoan {
  id: string
  code: string
  name: string
  status: string
  holderTechnicianId: string | null
  holderTechnicianName: string | null
  /** Null when the tool was issued with no promised return date. */
  expectedReturnOn: string | null
  /** When the current checkout was recorded, if known. */
  checkedOutAt?: string | null
}

export type ToolLoanStanding =
  /** Not checked out at all. */
  | 'not_on_loan'
  /** Out, with no date promised — nothing to be late against. */
  | 'open_ended'
  /** Out, due back after today. */
  | 'due_later'
  /** Out, due back today; not yet late. */
  | 'due_today'
  /** Out, and the promised date has passed. */
  | 'late'

export type ToolLateSeverity = 'warning' | 'critical'

export interface LateToolReturn extends ToolLoan {
  expectedReturnOn: string
  /** Whole days past the promised date; at least 1. */
  daysLate: number
  severity: ToolLateSeverity
}

/** Where one loan stands as of `asOf`. `daysLate` is 0 for everything that is
 *  not late, so a caller can print it without a branch. */
export function toolLoanStanding(loan: ToolLoan, asOf: string): { standing: ToolLoanStanding; daysLate: number } {
  if (loan.status !== 'checked_out') return { standing: 'not_on_loan', daysLate: 0 }
  if (!loan.expectedReturnOn) return { standing: 'open_ended', daysLate: 0 }
  const overdue = daysBetween(loan.expectedReturnOn, asOf)
  if (overdue > 0) return { standing: 'late', daysLate: overdue }
  if (overdue === 0) return { standing: 'due_today', daysLate: 0 }
  return { standing: 'due_later', daysLate: 0 }
}

/** How hard to chase a loan that is `daysLate` days overdue. */
export function toolLateSeverity(daysLate: number): ToolLateSeverity {
  return daysLate > TOOL_LATE_CRITICAL_DAYS ? 'critical' : 'warning'
}

/** The late-return list: every loan whose promised date has passed, longest
 *  overdue first, then by code so the order is stable between two tools that
 *  are equally late.
 *
 *  A tool that is out with **no** promised date is not late — it is
 *  open-ended, which is a different fact and is counted separately
 *  (`countToolLoans`). Putting it in this list would make the list unusable on
 *  the day a shop starts recording return dates, because every historical
 *  checkout would appear in it. */
export function lateToolReturns(loans: readonly ToolLoan[], asOf: string): LateToolReturn[] {
  const late: LateToolReturn[] = []
  for (const loan of loans) {
    const { standing, daysLate } = toolLoanStanding(loan, asOf)
    if (standing !== 'late' || !loan.expectedReturnOn) continue
    late.push({
      ...loan,
      expectedReturnOn: loan.expectedReturnOn,
      daysLate,
      severity: toolLateSeverity(daysLate),
    })
  }
  return late.sort((a, b) => (b.daysLate - a.daysLate) || a.code.localeCompare(b.code))
}

export interface ToolLoanCounts {
  onLoan: number
  late: number
  dueToday: number
  openEnded: number
}

/** Counts over the loans given — the same five standings, collapsed.
 *
 *  `GET /workshop-tools/summary` computes these as `count(*) filter (...)` in
 *  SQL over the whole register rather than over a list, which is the only way
 *  a total can be right. This is that arithmetic stated once in code, where a
 *  test can pin it against fixed dates — the arrangement `apAgingBucket` and
 *  the payables summary already use, and the reason the two cannot drift into
 *  disagreeing about what "late" means. */
export function countToolLoans(loans: readonly ToolLoan[], asOf: string): ToolLoanCounts {
  const counts: ToolLoanCounts = { onLoan: 0, late: 0, dueToday: 0, openEnded: 0 }
  for (const loan of loans) {
    const { standing } = toolLoanStanding(loan, asOf)
    if (standing === 'not_on_loan') continue
    counts.onLoan += 1
    if (standing === 'late') counts.late += 1
    else if (standing === 'due_today') counts.dueToday += 1
    else if (standing === 'open_ended') counts.openEnded += 1
  }
  return counts
}

/** When a tool serviced on `lastServicedOn` is next due, given its interval.
 *  Null when either is missing: a tool with no interval is not on a service
 *  schedule, and one that has never been serviced has no date to count from —
 *  `toolMaintenanceStanding` reports that as `never_serviced` rather than
 *  inventing a due date from today. */
export function toolMaintenanceDueOn(lastServicedOn: string | null, intervalDays: number | null): string | null {
  if (!lastServicedOn || !intervalDays || intervalDays <= 0) return null
  return addToolDays(lastServicedOn, intervalDays)
}

export type ToolMaintenanceStanding =
  /** No interval set — this tool is not on a service schedule. */
  | 'not_tracked'
  /** On a schedule, but no service has ever been recorded. */
  | 'never_serviced'
  | 'overdue'
  | 'due_soon'
  | 'scheduled'

export interface ToolMaintenanceState {
  maintenanceIntervalDays: number | null
  lastServicedOn: string | null
  maintenanceDue: string | null
}

/** Where a tool stands against its service schedule as of `asOf`.
 *
 *  `maintenanceDue` is the stored column — the date written when the service
 *  was recorded — and is trusted over a recomputation, so a crib that moved a
 *  due date by hand keeps the date it chose. When it is absent it is derived
 *  from the last service and the interval. */
export function toolMaintenanceStanding(
  tool: ToolMaintenanceState,
  asOf: string,
  windowDays: number = TOOL_MAINTENANCE_WINDOW_DAYS,
): { standing: ToolMaintenanceStanding; dueOn: string | null; daysLeft: number | null } {
  if (!tool.maintenanceIntervalDays || tool.maintenanceIntervalDays <= 0) {
    return { standing: 'not_tracked', dueOn: null, daysLeft: null }
  }
  const dueOn = tool.maintenanceDue ?? toolMaintenanceDueOn(tool.lastServicedOn, tool.maintenanceIntervalDays)
  if (!dueOn) return { standing: 'never_serviced', dueOn: null, daysLeft: null }
  const daysLeft = daysBetween(asOf, dueOn)
  if (daysLeft < 0) return { standing: 'overdue', dueOn, daysLeft }
  if (daysLeft <= windowDays) return { standing: 'due_soon', dueOn, daysLeft }
  return { standing: 'scheduled', dueOn, daysLeft }
}

/** The reminder a tool earns today, or null for one that needs none. A
 *  reminder is a fact about a date, not a message: who is told, and how, is
 *  the notification layer's business. */
export interface ToolMaintenanceReminder {
  toolId: string
  toolCode: string
  toolName: string
  dueOn: string | null
  daysLeft: number | null
  standing: Extract<ToolMaintenanceStanding, 'overdue' | 'due_soon' | 'never_serviced'>
  severity: ToolLateSeverity
}

/** The service reminders due as of `asOf`: overdue first (most overdue at the
 *  top), then never-serviced tools, then the ones falling due inside the
 *  window. A retired tool earns no reminder — it is not in service. */
export function toolMaintenanceReminders(
  tools: readonly (ToolMaintenanceState & { id: string; code: string; name: string; status: string })[],
  asOf: string,
  windowDays: number = TOOL_MAINTENANCE_WINDOW_DAYS,
): ToolMaintenanceReminder[] {
  const due: ToolMaintenanceReminder[] = []
  for (const tool of tools) {
    if (tool.status === 'retired') continue
    const { standing, dueOn, daysLeft } = toolMaintenanceStanding(tool, asOf, windowDays)
    if (standing !== 'overdue' && standing !== 'due_soon' && standing !== 'never_serviced') continue
    due.push({
      toolId: tool.id,
      toolCode: tool.code,
      toolName: tool.name,
      dueOn,
      daysLeft,
      standing,
      severity: standing === 'due_soon' ? 'warning' : 'critical',
    })
  }
  const rank = (r: ToolMaintenanceReminder) => (r.standing === 'overdue' ? 0 : r.standing === 'never_serviced' ? 1 : 2)
  return due.sort(
    (a, b) => rank(a) - rank(b) || (a.daysLeft ?? 0) - (b.daysLeft ?? 0) || a.toolCode.localeCompare(b.toolCode),
  )
}
