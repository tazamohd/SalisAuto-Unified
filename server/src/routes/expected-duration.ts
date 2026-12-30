/** Expected duration on a job card, and the comeback link behind the rework
 *  and quality KPIs (CC-02, checklist W3).
 *
 *  Three things live here:
 *
 *   - `assertMayAssign` — the per-garage role gate (D-094) the assign route in
 *     `workshop.ts` calls. It lives in this domain's service rather than in
 *     the workshop module so CC-02 adds two lines there instead of a block.
 *   - `GET /jobs/:id/expected-duration` — what the assigning screen prefills
 *     with: the canned job's standard time, the garage's own median net time,
 *     and which of the two (if either) auto-fills.
 *   - `PUT /jobs/:id/comeback` — links a second visit to the job it redoes.
 *
 *  ─── The suggestion is the garage's own history, not a benchmark ──────────
 *
 *  After at least three completed jobs of the same service, the median of
 *  their CC-01 net times is offered. A median, not a mean: one job that waited
 *  overnight for a part would drag a mean into a duration nobody should be
 *  held to — and if that pause was rejected it is *inside* the net time by
 *  CC-01's rule, so the outlier is real and the median is what ignores it.
 *  Below three samples no number is produced, and the response says how many
 *  more jobs are needed rather than offering the median of one job as history.
 *
 *  The arithmetic is `suggestedExpectedMinutes`/`medianMinutes` in
 *  `@salis/contract/rules` — the same module the leaderboard divides with, and
 *  the only place either formula is written.
 *
 *  The rules live in `modules/expected-duration/expected-duration.service.ts`
 *  and the queries in `expected-duration.repository.ts`; this file is the HTTP
 *  layer.
 */
import type { FastifyInstance } from 'fastify'
import { jobComebackBody } from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { collectionByKey } from '../registry'
import { presentRow, type RouteDeps } from './collections'
import { assertMayEditJobFields } from '../modules/workshop/own-work'
import * as expectedDuration from '../modules/expected-duration/expected-duration.service'

function def() {
  const found = collectionByKey('jobs')
  if (!found) throw new Error('collection "jobs" is not registered')
  return found
}

export function registerExpectedDurationRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /** `GET /jobs/:id/expected-duration` — the prefill and the two sources
   *  behind it. A read of the job card, so `jobcards:v`; `mayAssign` tells the
   *  screen whether to offer the field at all, and the route that writes it is
   *  still the boundary. */
  app.get('/jobs/:id/expected-duration', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, (tx) => expectedDuration.adviceForJob(tx, principal, id))
  })

  /** `PUT /jobs/:id/comeback` — this job card redoes that one.
   *
   *  An edit of the job card (`jobcards:e`), not an approval: recording that a
   *  car came back is a clerical fact, and gating it on an approval would make
   *  the rework figure depend on somebody being available to approve bad news.
   *
   *  The target is resolved under the caller's own RLS context, so a job card
   *  in another organization reads as absent — 404, never 403, because a 403
   *  would confirm the record exists, which is the fact isolation protects.
   *  `null` unlinks a link made in error; the audit row keeps both ends. */
  app.put('/jobs/:id/comeback', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'e')
    const parsed = jobComebackBody.safeParse(request.body)
    if (!parsed.success) {
      throw badRequest('Expected { redoesJobCardId } — a job card id, or null to unlink.', 'redoesJobCardId')
    }
    /* The link counts towards a technician's own rework figure, so a
     * technician neither makes nor removes one. */
    assertMayEditJobFields(principal, { redoesJobCardId: parsed.data.redoesJobCardId })
    const { id } = request.params as { id: string }
    const target = parsed.data.redoesJobCardId

    const after = await withTenant(deps.db, principal, (tx) =>
      expectedDuration.linkComeback(tx, principal, id, target, metaOf(request)),
    )
    return presentRow(def(), principal, after as Record<string, unknown>)
  })
}
