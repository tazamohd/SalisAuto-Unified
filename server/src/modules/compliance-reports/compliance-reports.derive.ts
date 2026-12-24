/** The derived facts of the compliance registers (BLK-013 wave 2, pack AF),
 *  in one place so the collection presenters, the report routes and the tests
 *  all compute them the same way.
 *
 *  Nothing here is stored. "Overdue", "next due", "expiring" and "lapsed" are
 *  each a function of recorded dates and today's date, so they are computed on
 *  read — a stored copy would be wrong by tomorrow.
 *
 *  "Today" is the UTC calendar date, as in the procurement routes. Invoices
 *  and their payments are dated by the organization's own day instead
 *  (`orgDay`, `db/org-timezone.ts`). Dates are compared as `YYYY-MM-DD`
 *  strings, which order correctly, so no time-of-day or timezone arithmetic is involved.
 */
import { DEFAULT_EXPIRY_LEAD_TIMES, daysUntilExpiry, type CalibrationState } from '@salis/contract'

const DAY_MS = 24 * 60 * 60 * 1000

/** Today as `YYYY-MM-DD` (UTC). */
export function todayIso(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10)
}

/** `YYYY-MM-DD` plus `days` (which may be negative). */
export function addDays(isoDate: string, days: number): string {
  const base = Date.parse(`${isoDate}T00:00:00Z`)
  return new Date(base + days * DAY_MS).toISOString().slice(0, 10)
}

/** A date column as `YYYY-MM-DD`, whatever shape the driver handed back. */
export function isoDateOf(value: unknown): string | null {
  if (value == null || value === '') return null
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  return String(value).slice(0, 10)
}

/** A timestamp column as an ISO string, or null. */
export function isoTimestamp(value: unknown): string | null {
  if (value == null) return null
  return new Date(value as string | Date).toISOString()
}

/** Due and not finished: the due date is strictly before today. A record due
 *  today is not yet overdue. No due date, never overdue. */
export function isOverdue(dueDate: string | null, finished: boolean, today = todayIso()): boolean {
  if (finished || !dueDate) return false
  return dueDate < today
}

export const OBLIGATION_FINISHED = new Set(['met', 'waived'])
/** A corrective action stops being "due" once it has been verified. */
export const NONCONFORMITY_FINISHED = new Set(['verified', 'closed'])

/** The contract's derived dates and flags. `noticeDeadline` is the last day
 *  notice can be given (`endDate − noticeDays`); it needs both recorded. A
 *  contract is `expiring` when it is active and today is on or after that
 *  deadline but not past the end date; `lapsed` when it is still marked active
 *  but its end date has passed — the term is over and nobody has recorded it.
 *  An open-ended contract (no end date) is neither. */
export function contractDerived(
  row: { status: string; endDate: string | null; noticeDays: number | null },
  today = todayIso(),
): { noticeDeadline: string | null; expiring: boolean; lapsed: boolean } {
  const noticeDeadline =
    row.endDate && row.noticeDays != null ? addDays(row.endDate, -row.noticeDays) : null
  const active = row.status === 'active'
  const lapsed = active && row.endDate != null && row.endDate < today
  const expiring =
    active && !lapsed && noticeDeadline != null && row.endDate != null && today >= noticeDeadline
  return { noticeDeadline, expiring, lapsed }
}

/** One tool's calibration state, from its own status and interval and its
 *  latest calibration.
 *
 *  - `out_of_service` / `retired` — not in use, so not due.
 *  - `never_calibrated` — no record at all.
 *  - `failed` — the latest calibration failed; the tool must not be used, and
 *    no next date follows from a failure.
 *  - `no_interval` — calibrated, but nobody recorded how often it must be, so
 *    the next due date cannot be derived and is not guessed.
 *  - `overdue` — the next due date is before today.
 *  - `due_soon` — within the organization's configured window (D-070), and
 *    only when one is configured: with no window there is no such state.
 *  - `valid` — otherwise. */
export function calibrationStateOf(
  args: {
    status: string
    intervalDays: number | null
    lastCalibratedOn: string | null
    lastResult: string | null
  },
  dueSoonDays: number | null,
  today = todayIso(),
): { state: CalibrationState; nextDueOn: string | null } {
  if (args.status === 'retired') return { state: 'retired', nextDueOn: null }
  if (args.status === 'out_of_service') return { state: 'out_of_service', nextDueOn: null }
  if (!args.lastCalibratedOn) return { state: 'never_calibrated', nextDueOn: null }
  if (args.lastResult === 'fail') return { state: 'failed', nextDueOn: null }
  if (args.intervalDays == null) return { state: 'no_interval', nextDueOn: null }
  const nextDueOn = addDays(args.lastCalibratedOn, args.intervalDays)
  if (nextDueOn < today) return { state: 'overdue', nextDueOn }
  if (dueSoonDays != null && nextDueOn <= addDays(today, dueSoonDays)) {
    return { state: 'due_soon', nextDueOn }
  }
  return { state: 'valid', nextDueOn }
}

/* --------------------------------------------------------------- driver papers */

/** How many days before it runs out a licence or an iqama counts as
 *  `expiring`.
 *
 *  The **outermost** of the expiry engine's default lead times, so the roster
 *  and the alert engine cannot disagree: whenever the engine would have raised
 *  an alert for this document, the roster already says `expiring`. The value
 *  is read from the contract's defaults rather than written out here, so the
 *  two cannot drift apart (`docs/gov-access/driver-licence-and-iqama.md`,
 *  "What reuses this": MM-02's window is the tenant's, MM-01's is this
 *  constant, and they must agree). */
export const DRIVER_EXPIRING_DAYS = DEFAULT_EXPIRY_LEAD_TIMES[0]

/** Where one of a driver's papers stands against today. */
export type DriverDocumentState = 'valid' | 'expiring' | 'expired'

export interface DriverDocumentDerived {
  state: DriverDocumentState
  daysRemaining: number
}

/** A driver's licence or iqama, measured against today.
 *
 *  **Arithmetic on a date the workshop typed in.** It says what the recorded
 *  date says; it says nothing about whether the document is genuine — that is
 *  a separate check with its own boundary (`docs/gov-access/REGISTER.md`,
 *  G-03), and nothing here may be read as a verification.
 *
 *  The day a document runs out is still **inside** its term: a licence that
 *  runs out today has not run out today, so it is `expiring` with zero days
 *  left, and only once the date has passed is it `expired` and the count
 *  negative. The same arithmetic as the expiry engine's `daysUntilExpiry`, so
 *  the two count the same days the same way.
 *
 *  A document nobody recorded has no state: the answer is null, not
 *  `valid`. */
export function driverDerived(
  expiresOn: string | null,
  today = todayIso(),
): DriverDocumentDerived | null {
  if (!expiresOn) return null
  const daysRemaining = daysUntilExpiry(expiresOn, today)
  const state: DriverDocumentState =
    daysRemaining < 0 ? 'expired' : daysRemaining <= DRIVER_EXPIRING_DAYS ? 'expiring' : 'valid'
  return { state, daysRemaining }
}
