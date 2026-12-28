/** The technician's own job summary (4.3.1) — the one server answer for
 *  "how many jobs are assigned to me".
 *
 *  **One count, computed on the server.** The technician's boards used to
 *  count in the browser, over the rows the browser happened to be holding, and
 *  two of those counts disagreed with each other (one included cancelled
 *  cards, one did not). The rule now lives here, in SQL, over every row the
 *  caller may see:
 *
 *  - **assigned** — the job cards assigned to this technician that are still
 *    open: work they have not started and work they are doing. Finished work
 *    (*completed* or *delivered*) and a *cancelled* card are left out.
 *  - **total** — every card the technician is named on, finished and
 *    cancelled ones included, so a reader can see what the number above leaves out.
 *
 *  The rule is stated in the answer (`excludedStatuses`) rather than implied
 *  by it, and the per-status counts are beside it, so nobody has to guess what
 *  the figure covers.
 *
 *  The technician is the caller's own: resolved from the caller's user
 *  account through `technicians.user_id`. Nobody can ask for another
 *  technician's count, and the query runs inside the caller's own
 *  transaction, so the row-level security under the technician's `own` scope
 *  leaves exactly these rows to see.
 */
import type { Principal, Tx } from '../../db/tenant'
import { forbidden } from '../../http/errors'
import { NOT_LINKED_TO_TECHNICIAN } from '../../http/refusals'
import { NOT_OPEN_STATUSES, countAssignedJobs, findTechnicianByUser } from './technician-jobs.repository'

/** The technician's job summary: the one assigned count, and what it covers. */
export interface TechnicianJobSummary {
  technicianId: string
  /** The job cards assigned to this technician that are still open. */
  assigned: number
  /** Every job card the technician is named on, finished and cancelled ones
   *  included. */
  total: number
  /** The count per status, so the figure above can be checked. */
  byStatus: Record<string, number>
  /** The statuses the assigned count leaves out. */
  excludedStatuses: string[]
}

/** The caller's own job summary.
 *
 *  A caller with no technician record has no assignments to count, and is
 *  told so rather than shown somebody else's. */
export async function jobSummary(tx: Tx, principal: Principal): Promise<TechnicianJobSummary> {
  const technician = await findTechnicianByUser(tx, principal.userId)
  if (!technician) {
    throw forbidden(NOT_LINKED_TO_TECHNICIAN)
  }
  const counts = await countAssignedJobs(tx, technician.id)
  return {
    technicianId: technician.id,
    assigned: counts.assigned,
    total: counts.total,
    byStatus: counts.byStatus,
    excludedStatuses: [...NOT_OPEN_STATUSES],
  }
}
