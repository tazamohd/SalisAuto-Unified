/** CC-03 — the technician accepts, rejects or asks for a change on an assigned
 *  job (checklist W9 · N20).
 *
 *    GET   /jobs/:id/assignment            jobcards:v  the live offer, or null
 *    POST  /jobs/:id/assignment/respond    jobcards:e  accept · reject · request_change
 *    POST  /jobs/:id/assignment/answer     jobcards:e  the assigner answers a change request
 *
 *  **Assigning is an offer.** `POST /jobs/:id/assign` (routes/workshop.ts) is
 *  unchanged in what it writes to the job card — `assigned_tech_id` still moves
 *  there, and the board, the `assigned` data scope and the technician's own job
 *  list still key off it — and it now also files the offer this module answers,
 *  through `offerAssignment` in the service. The two live apart because the answer is a
 *  different act by a different person: the assigner offers, the technician
 *  answers, and only the second one needs a reason.
 *
 *  **Only the technician the job was offered to may answer it.** The permission
 *  (`jobcards:e`) says the caller may change job cards; it does not say they
 *  are this job's technician. So the service resolves the caller's own
 *  `technicians` row through `technicians.user_id` and compares it with the
 *  offer — the same `user_id` link `routes/job-timer.ts` uses, and the same one
 *  `r_own` narrows the own/assigned scopes by (`drizzle/0116`, as replaced by
 *  `drizzle/0146`). A manager
 *  holding `jobcards:e` cannot answer on the technician's behalf: that is the
 *  signature the record is claiming to carry.
 *
 *  **A rejected job returns to the unassigned pool** in the same transaction as
 *  the rejection, by clearing `job_cards.assigned_tech_id`. Not a derived view:
 *  a pool computed from the offers could disagree with the card, and the card
 *  is what the board reads. That write is also why `drizzle/0146` adds a clause
 *  to both halves of `job_cards`' `r_own` — under a narrow scope the NEW row
 *  names no technician and matched no branch of the old policy, so RLS refused
 *  the one write this feature exists to make. A released card belongs to
 *  whoever last touched it, which is why the release write sets `updatedBy`:
 *  without it the clause does not admit the row and the refusal stands. The
 *  note in the migration has the reasoning, what `0116` got wrong, and the two
 *  limits on what the clause closes — including that the releasing technician
 *  can reach `POST /jobs/:id/assign` on the card they released, which is the
 *  answer-authority question MVP-10 §5.4 already has open for `/answer` below.
 *  Handing a released card to a *colleague* fails the policy and surfaces as
 *  the generic 403 rather than a business sentence; that is correct, not a bug.
 *
 *  **A change request leaves the technician assigned.** The job is not back in
 *  the pool — somebody owes an answer, not a reassignment — so the assigner
 *  either answers (`/answer`, which re-offers the same job to the same
 *  technician with the reply recorded) or assigns it to someone else, which
 *  supersedes this offer.
 *
 *  **The assigner is notified by name, not by role.** Whoever made the offer is
 *  the one who must decide what happens next, and they may be an advisor, a
 *  manager or the owner, so the event carries their user id (`assignmentEvents`
 *  in `notifications/events.ts`). Filed after the commit, like every other product
 *  event: a notification fault must never undo an answer.
 *
 *  **The offer itself is not notified.** The brief asks for the assigner to be
 *  told of the answer, and the technician meets a new offer on their own job
 *  list, which is the screen they are already on. Adding a push for the offer
 *  would need the assign route to emit after its own commit; that belongs with
 *  whoever next touches that route rather than in a drive-by edit of it.
 *
 *  The rules (and `offerAssignment`) live in
 *  `modules/workshop/job-assignment.service.ts` and the queries in
 *  `modules/workshop/job-assignment.repository.ts`; this file is the HTTP side.
 */
import type { FastifyInstance } from 'fastify'
import {
  jobAssignmentAnswerBody,
  jobAssignmentRespondBody,
  type JobAssignmentStatus,
} from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { assignmentEvents } from '../notifications/events'
import { requirePermission } from '../security/permissions'
import { type RouteDeps } from './collections'
import * as jobAssignment from '../modules/workshop/job-assignment.service'
import type { OfferRow } from '../modules/workshop/job-assignment.service'

function iso(value: Date | null | undefined): string | null {
  return value ? new Date(value).toISOString() : null
}

/** The offer as the job screens receive it — `jobAssignmentRow` in the
 *  contract. `offeredBy`, `userId` and `supersededAt` are not presented: who
 *  holds which login is not the job screen's business, and a presented offer is
 *  by definition the live one. */
function presentOffer(row: OfferRow) {
  return {
    _id: row.id,
    _version: Number(row.version),
    _createdAt: new Date(row.createdAt).toISOString(),
    _updatedAt: new Date(row.updatedAt).toISOString(),
    jobCardId: row.jobCardId,
    jobCode: row.jobCode,
    technicianId: row.technicianId,
    technicianName: row.technicianName,
    status: row.status as JobAssignmentStatus,
    reason: row.reason ?? null,
    respondedAt: iso(row.respondedAt),
    answer: row.answer ?? null,
    answeredAt: iso(row.answeredAt),
  }
}

export function registerJobAssignmentRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /** The live offer for this job, or `{ offer: null }` for a card that has
   *  never been assigned. Null is an answer, not an error: the job screen asks
   *  on every visit and most cards at the counter have no offer yet. */
  app.get('/jobs/:id/assignment', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const { id } = request.params as { id: string }

    const offer = await withTenant(deps.db, principal, (tx) => jobAssignment.currentOffer(tx, id))
    return { offer: offer ? presentOffer(offer) : null }
  })

  /** The technician's answer. `accept` · `reject` · `request_change`; the last
   *  two require a reason, which `checkAssignmentResponse` decides and the
   *  CHECK in 0116 enforces a second time. */
  app.post('/jobs/:id/assignment/respond', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'e')
    const parsed = jobAssignmentRespondBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Expected { action, reason }.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    const answered = await withTenant(deps.db, principal, (tx) =>
      jobAssignment.respond(tx, principal, id, parsed.data, metaOf(request)),
    )

    const event =
      answered.status === 'accepted'
        ? assignmentEvents.accepted(answered.jobCode, answered.offeredBy)
        : answered.status === 'rejected'
          ? assignmentEvents.rejected(answered.jobCode, answered.offeredBy)
          : assignmentEvents.changeRequested(answered.jobCode, answered.offeredBy)
    await deps.notifier?.emit(
      { orgId: principal.orgId, branchId: answered.branchId, actorUserId: principal.userId },
      event,
      metaOf(request),
    )

    return presentOffer(answered)
  })

  /** The assigner answers the change request: the reply is recorded and the
   *  job is offered to the same technician again, who may accept, reject or ask
   *  again. Reassigning instead is `POST /jobs/:id/assign`, which supersedes
   *  this offer. */
  app.post('/jobs/:id/assignment/answer', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'e')
    const parsed = jobAssignmentAnswerBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Expected { answer }.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    const replied = await withTenant(deps.db, principal, (tx) =>
      jobAssignment.answer(tx, principal, id, parsed.data, metaOf(request)),
    )

    /* To the technician who asked — by id, so a technician with no linked
     * login simply gets no push rather than the event going to a stranger. */
    if (replied.userId) {
      await deps.notifier?.emit(
        { orgId: principal.orgId, branchId: replied.branchId, actorUserId: principal.userId },
        assignmentEvents.answered(replied.jobCode, replied.userId),
        metaOf(request),
      )
    }

    return presentOffer(replied)
  })
}
