/** Job assignment rules (CC-03): filing the offer an assignment is, and the
 *  technician's answer to it — accept, reject or ask for a change — plus the
 *  assigner's reply to a change request.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns rows; the route presents them and files the
 *  notifications after the commit. Queries live in
 *  `job-assignment.repository.ts`. The route has already checked the caller's
 *  `jobcards` grant; whether the caller is the technician the job was offered
 *  to is decided here.
 */
import { ulid } from 'ulid'
import type { JobAssignmentAnswerBody, JobAssignmentRespondBody } from '@salis/contract'
import { JOB_ASSIGNMENT_STATUS_FOR_ACTION, checkAssignmentResponse } from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, forbidden, notFound, ruleViolated } from '../../http/errors'
import { assertTransition } from '../../writers/writers'
import * as repo from './job-assignment.repository'
import type { JobRow, OfferRow, TechnicianRow } from './job-assignment.repository'
import { loadJob } from './workshop.service'

export type { OfferRow } from './job-assignment.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

const ENTITY = 'job_assignment_offer'

/** The live offer for a job — the one row with no `superseded_at`. Read under
 *  the caller's own RLS context, so a technician only ever sees their own. */
async function liveOffer(
  tx: Tx,
  jobCardId: string,
  options: { forUpdate?: boolean } = {},
): Promise<OfferRow | null> {
  return (await repo.findLiveOffer(tx, jobCardId, options.forUpdate ?? false)) ?? null
}

/** Files the offer an assignment is. Called by `POST /jobs/:id/assign` inside
 *  its own transaction, after the job card has been written, so an offer can
 *  never exist for an assignment that did not commit.
 *
 *  The outgoing offer is superseded rather than deleted: who was asked before,
 *  and what they said, is the history a supervisor needs. The partial unique
 *  index on `(org_id, job_card_id)` where `superseded_at IS NULL` is what makes
 *  "one live offer per job" true even if two counters assign at once — the
 *  second one loses to the index instead of creating a rival offer. */
export async function offerAssignment(
  tx: Tx,
  principal: Principal,
  job: JobRow,
  tech: TechnicianRow,
  meta: AuditMeta = {},
): Promise<OfferRow> {
  await repo.supersedeLiveOffers(tx, job.id, principal.userId)

  const offer = await repo.insertOffer(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: job.branchId ?? principal.branchId,
    jobCardId: job.id,
    jobCode: job.code,
    technicianId: tech.id,
    technicianName: tech.name,
    userId: tech.userId ?? null,
    status: 'offered',
    offeredBy: principal.userId,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!offer) throw new Error('the assignment offer was not written')

  await writeAudit(tx, {
    actor: principal,
    action: 'assign',
    entity: ENTITY,
    entityId: offer.id,
    after: offer as Record<string, unknown>,
    ...meta,
  })
  return offer
}

/** The technician row this principal *is*. A caller with `jobcards:e` who is
 *  not a technician has no answer to give — same refusal `job-timer.ts` gives
 *  an unlinked account, in the same words. */
async function requireOwnTechnician(tx: Tx, principal: Principal): Promise<TechnicianRow> {
  const row = await repo.findTechnicianByUser(tx, principal.userId)
  if (!row) throw ruleViolated('This account is not linked to a technician record.', 'technician')
  return row
}

/** The live offer for this job, or null for a card that has never been
 *  assigned. */
export async function currentOffer(tx: Tx, jobRef: string): Promise<OfferRow | null> {
  const job = await loadJob(tx, jobRef)
  return liveOffer(tx, job.id)
}

/** The technician's answer. `accept` · `reject` · `request_change`; the last
 *  two require a reason, which `checkAssignmentResponse` decides and the
 *  CHECK in 0116 enforces a second time. */
export async function respond(
  tx: Tx,
  principal: Principal,
  jobRef: string,
  input: JobAssignmentRespondBody,
  meta: AuditMeta = {},
): Promise<OfferRow> {
  const job = await loadJob(tx, jobRef, { forUpdate: true })
  const offer = await liveOffer(tx, job.id, { forUpdate: true })
  if (!offer) throw notFound('Assignment')

  const tech = await requireOwnTechnician(tx, principal)
  if (offer.technicianId !== tech.id) {
    throw forbidden({
      en: 'This job was offered to another technician, so only they can answer it.',
      ar: 'عُرض هذا العمل على فني آخر، ولا يمكن لأحد سواه الرد عليه.',
    })
  }

  const failure = checkAssignmentResponse(input)
  if (failure) throw ruleViolated(failure.message, failure.field)

  const to = JOB_ASSIGNMENT_STATUS_FOR_ACTION[input.action]
  assertTransition('jobAssignment', offer.status, to)

  const reason = input.reason?.trim() ?? null
  const after = await repo.recordResponse(tx, offer, {
    status: to,
    /* An acceptance carries no reason, and must not keep the one from a
     * change request it is now settling. */
    reason: to === 'accepted' ? null : reason,
    userId: principal.userId,
  })
  if (!after) throw conflict('This assignment changed since you loaded it.')

  /* Rejected: back to the unassigned pool, in this transaction. */
  if (to === 'rejected') {
    const card = await repo.releaseJobCard(tx, job, principal.userId)
    if (!card) throw conflict('This job changed since you loaded it.')
  }

  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: ENTITY,
    entityId: after.id,
    before: { status: offer.status },
    after: after as Record<string, unknown>,
    reason,
    ...meta,
  })
  return after
}

/** The assigner answers the change request: the reply is recorded and the
 *  job is offered to the same technician again, who may accept, reject or ask
 *  again. */
export async function answer(
  tx: Tx,
  principal: Principal,
  jobRef: string,
  input: JobAssignmentAnswerBody,
  meta: AuditMeta = {},
): Promise<OfferRow> {
  const job = await loadJob(tx, jobRef)
  const offer = await liveOffer(tx, job.id, { forUpdate: true })
  if (!offer) throw notFound('Assignment')
  if (offer.status !== 'change_requested') {
    throw conflict('This assignment has no open change request.')
  }
  assertTransition('jobAssignment', offer.status, 'offered')

  const after = await repo.recordAnswer(tx, offer, { answer: input.answer, userId: principal.userId })
  if (!after) throw conflict('This assignment changed since you loaded it.')

  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: ENTITY,
    entityId: after.id,
    before: { status: offer.status },
    after: after as Record<string, unknown>,
    reason: input.answer,
    ...meta,
  })
  return after
}
