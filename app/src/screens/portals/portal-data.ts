/** Shared row shapes and small derivations for the portal screens.
 *
 *  These used to widen the fixture-inferred `RowOf<…>` by hand with the
 *  columns only the API serves (`scheduledDate`, `balanceHalalas`, entity
 *  metadata) — that widening is typed on `Repository` itself now (F-020), so
 *  each of these is a plain alias, kept because the screens below already
 *  import it by this name. */
import type { RowOf } from '@/data/useCollection'
import type { JobRow } from '@/screens/workshop/stages'

export type AppointmentRow = RowOf<'appointments'>
export type VehicleRow = RowOf<'vehicles'>
export type CustomerRow = RowOf<'customers'>
export type InvoiceRow = RowOf<'invoices'>
export type EstimateRow = RowOf<'estimates'>

/** Job states the board treats as finished. `st` is the design's status
 *  vocabulary; `stage` (API only) is the machine's. Either saying "done" wins. */
export function isDone(job: JobRow): boolean {
  if (job.stage === 'invoiced' || job.stage === 'closed' || job.stage === 'delivery') return true
  return job.st === 'completed' || job.st === 'delivered'
}

/** A card with work still ahead of it: neither finished nor cancelled. */
export function isStillOpen(job: JobRow): boolean {
  return !isDone(job) && job.st !== 'cancelled'
}

export function isInProgress(job: JobRow): boolean {
  return !isDone(job) && job.st === 'in_progress'
}

/** A job card the technician may still work on: not finished, and not
 *  cancelled.
 *
 *  One rule, in one place, for every technician screen that lists the cards
 *  they can act on. These screens used to decide in the browser and the rules
 *  were not the same: the job timer tested a status word the API never uses
 *  ('done', where the API says 'completed'), so a finished card was still
 *  offered for a timer, while the parts request took only 'pending' and
 *  'in_progress'.
 *
 *  This is the server's own assigned rule (4.3.1: assigned = every card not
 *  in completed, delivered or cancelled) read through `isDone`, which treats
 *  a card finished by its status or by its stage (delivery and past) the same
 *  way, and leaves the cancelled cards out. */
export function isOpen(job: JobRow): boolean {
  return !isDone(job) && job.st !== 'cancelled'
}

/** Local calendar date as the API's `scheduledDate` stores it (YYYY-MM-DD). */
export function todayIso(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

/** The technician job-detail route for a job code. */
export function detailRoute(code: string): string {
  return `/technician-portal/job-detail?id=${encodeURIComponent(code)}`
}
