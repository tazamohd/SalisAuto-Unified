/** The approved work on a job card, line by line (workshop flow phase 4).
 *
 *    GET   /jobs/:id/work-lines                  jobcards:v  the approved lines and which are done,
 *                                                          what was declined, time logged
 *    POST  /jobs/:id/work-lines/:lineId/done     jobcards:e  mark a line done (at repair)
 *    POST  /jobs/:id/work-lines/:lineId/undone   jobcards:e  take it back (at repair)
 *
 *  "Approved work" is read, never copied: the live lines of every estimate on
 *  the card the shop approved. A line the customer declined was soft-deleted by
 *  their signature and is not asked for. `approvedWorkLines` (in
 *  `modules/stage-gates/stage-gates.service.ts`, beside the gate) is also what
 *  the repair → qc gate counts (D-216), so the checklist and the gate agree.
 *
 *  Prices are not returned: the technician needs the work, not the bill, and
 *  the technician role does not hold `invoices:v`. Under a technician's scope,
 *  RLS (`job_cards.r_own`, and 0143's `r_own`) limits all of it to their own
 *  cards; another card reads as not found.
 *
 *  The rules live in `modules/job-work-lines/job-work-lines.service.ts` and the
 *  writes in its repository; the job card is read through the workshop
 *  module's `loadJob`. This file parses and checks the grant.
 */
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { jobWorkLineDone } from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import * as jobWorkLines from '../modules/job-work-lines/job-work-lines.service'

export function registerJobWorkLineRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/jobs/:id/work-lines', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) => jobWorkLines.workLinesOnCard(tx, id))
  })

  /** Marks or unmarks one line (the rule is the service's `setWorkLineDone`). */
  async function setDone(request: FastifyRequest, done: boolean) {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'e')
    const { id, lineId } = request.params as { id: string; lineId: string }
    const body = jobWorkLineDone.safeParse(request.body ?? {})
    if (!body.success) throw badRequest(body.error.issues[0]?.message ?? 'Invalid note.', 'note')

    return withTenant(deps.db, principal, (tx) =>
      jobWorkLines.setWorkLineDone(tx, principal, id, lineId, done, body.data.note, metaOf(request)),
    )
  }

  app.post('/jobs/:id/work-lines/:lineId/done', (request) => setDone(request, true))
  app.post('/jobs/:id/work-lines/:lineId/undone', (request) => setDone(request, false))
}
