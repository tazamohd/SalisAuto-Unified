/** `POST /jobs/:id/cancel`: withdrawing a job card opened by mistake.
 *
 *  Only a card nothing was done on may go (`checkJobCancellable`); one that
 *  carries money, parts, time or a signature is a record and stays. Whatever
 *  was still open on it closes in the same transaction, so a cancelled card
 *  leaves no quote a customer can still sign, no part to pick and no bay
 *  taken. The reason is kept on the audit entry, and read back from there.
 */
import { JOB_CANCEL_GRANT, JOB_CANCELLED_REFUSAL, checkJobCancellable } from '@salis/contract/rules'
import type { JobCancellation } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import { applyTenantContext, systemPrincipal, type Principal, type Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound, ruleViolated } from '../../http/errors'
import { requirePermission } from '../../security/permissions'
import { revokeLink } from '../../services/approval-link-service'
import { supersedeLiveOffers } from './job-assignment.repository'
import * as repo from './job-cancel.repository'
import { findJob, type JobRow } from './workshop.repository'

type AuditMeta = Partial<RequestMeta>

/** Refuses anything more on a cancelled card. */
export function assertNotCancelled(job: { status: string }): void {
  if (job.status === 'cancelled') throw ruleViolated(JOB_CANCELLED_REFUSAL.en, 'status', JOB_CANCELLED_REFUSAL)
}

/** The same refusal for a record that names its card by id. A card the caller
 *  cannot see is left for their own lookup to answer. */
export async function assertCardNotCancelled(tx: Tx, jobCardId: string): Promise<void> {
  const job = await findJob(tx, jobCardId, false)
  if (job) assertNotCancelled(job)
}

/** Cancels the card. A second call answers with the cancelled card and writes
 *  nothing, so a repeated request cannot add a second reason. */
export async function cancelJob(
  tx: Tx,
  principal: Principal,
  ref: string,
  reason: string,
  meta: AuditMeta = {},
): Promise<JobRow> {
  requirePermission(principal, JOB_CANCEL_GRANT.module, JOB_CANCEL_GRANT.action)
  /* Loaded and locked under the caller's own scope: this decides whether the
   * card is theirs to cancel at all. */
  const job = await findJob(tx, ref, true)
  if (!job) throw notFound('Job card')
  if (job.status === 'cancelled') return job

  /* The card's records are read and closed across the whole organization: an
   * invoice raised at another branch is invisible to a branch manager, and
   * must still stop them. The audit names the person throughout. */
  await applyTenantContext(tx, systemPrincipal(principal.orgId, 'job-cancel'))
  try {
    return await cancelLockedJob(tx, principal, job, reason, meta)
  } finally {
    await applyTenantContext(tx, principal)
  }
}

async function cancelLockedJob(
  tx: Tx,
  principal: Principal,
  job: JobRow,
  reason: string,
  meta: AuditMeta,
): Promise<JobRow> {
  /* Locked before counting, so a signature or a part handed over now is either
   * counted, or waits and then finds its estimate or request closed. */
  const estimates = await repo.lockEstimates(tx, job.id)
  await repo.lockPartRequests(tx, job.id)
  const failure = checkJobCancellable({
    stage: job.stage,
    status: job.status,
    ...(await repo.countCancelBlockers(tx, job)),
  })
  if (failure) throw ruleViolated(failure.message, failure.field, failure.messages)

  const closedEstimates: string[] = []
  const revokedLinks: string[] = []
  for (const estimate of estimates) {
    const link = await revokeLink(tx, principal, estimate.id, 'job_cancelled')
    if (link) revokedLinks.push(link.id)
    if (estimate.status === 'rejected') continue
    /* An approved one is unsigned here, and could still be signed; an expired
     * one could be reopened. Both close too. */
    /* Not `rejectEstimate`: the customer declined nothing, so no line may go
     * onto the declined-work follow-up list. */
    await repo.closeEstimate(tx, estimate.id, principal.userId)
    closedEstimates.push(estimate.id)
    await writeAudit(tx, {
      actor: principal,
      action: 'reject',
      entity: 'estimate',
      entityId: estimate.id,
      before: { status: estimate.status },
      after: { status: 'rejected' },
      reason: `job card ${job.code} cancelled`,
      ...meta,
    })
  }
  const note = `Job card ${job.code} cancelled`
  const holds = await repo.releaseHolds(tx, job.id, principal.userId, note)
  const partRequests = await repo.closePartRequests(tx, job.id, principal.userId, note)
  await supersedeLiveOffers(tx, job.id, principal.userId)

  const after = await repo.markCancelled(tx, job, principal.userId)
  if (!after) throw conflict('This job changed since you loaded it.')
  await writeAudit(tx, {
    actor: principal,
    action: 'cancel',
    entity: 'job_card',
    entityId: job.id,
    before: { stage: job.stage, status: job.status, bayId: job.bayId },
    after: {
      stage: after.stage,
      status: after.status,
      closedEstimates,
      revokedLinks,
      releasedHolds: holds.map((hold) => hold.id),
      declinedPartRequests: partRequests.declined,
      withdrawnPartRequests: partRequests.withdrawn,
    },
    reason,
    ...meta,
  })
  return after
}

/** Why the card was cancelled, or 404 when it was not. */
export async function readCancellation(tx: Tx, ref: string): Promise<JobCancellation> {
  const job = await findJob(tx, ref, false)
  if (!job) throw notFound('Job card')
  const found = job.status === 'cancelled' ? await repo.findCancellation(tx, job) : undefined
  if (!found) throw notFound('Cancellation')
  return {
    reason: found.reason,
    cancelledAt: new Date(found.at).toISOString(),
    cancelledByName: found.byName,
  }
}
