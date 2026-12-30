/** Setting who pays for a job card (`PUT /jobs/:id/payer`). The payer is
 *  chosen before repair starts: once work is under way the approvals already
 *  recorded belong to the payer who gave them. */
import { and, eq, inArray, isNull, ne } from 'drizzle-orm'
import { JOB_PAYER_MESSAGES, type JobPayer, type JobPayerBody } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import { estimateApprovals, estimateVersions, estimates, jobCards, partners } from '../../db/schema'
import type { Principal, Tx } from '../../db/tenant'
import { conflict, notFound, ruleViolated } from '../../http/errors'
import type { RequestMeta } from '../../http/context'
import type { JobRow } from './payer-strategy'

const PAYER_STAGES = new Set(['checkin', 'inspection', 'estimate'])

export function presentPayer(job: JobRow): JobPayer {
  return {
    jobCardId: job.id,
    payerType: job.payerType as JobPayer['payerType'],
    payerPartnerId: job.payerPartnerId ?? null,
    awaitingFleetConfirmation: job.awaitingFleetConfirmation,
  }
}

/** Whether a fleet or an insurer has decided any line of a standing version of
 *  the card's estimates, in its portal or by its own auto-approval limit. That
 *  approval is theirs alone: it never becomes another payer's. */
async function payerHasDecided(tx: Tx, jobCardId: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: estimateApprovals.id })
    .from(estimateApprovals)
    .innerJoin(estimateVersions, eq(estimateVersions.id, estimateApprovals.versionId))
    .innerJoin(estimates, eq(estimates.id, estimateVersions.estimateId))
    .where(
      and(
        eq(estimates.jobCardId, jobCardId),
        isNull(estimates.deletedAt),
        ne(estimateVersions.status, 'superseded'),
        isNull(estimateVersions.deletedAt),
        inArray(estimateApprovals.channel, ['portal', 'auto']),
        isNull(estimateApprovals.deletedAt),
      ),
    )
    .limit(1)
  return row !== undefined
}

/** Asked by every write that names a different payer on a card: 409 once the
 *  present one has decided. The caller holds the job card's lock. */
export async function assertPayerMayChange(tx: Tx, jobCardId: string): Promise<void> {
  if (!(await payerHasDecided(tx, jobCardId))) return
  const m = JOB_PAYER_MESSAGES.payerAlreadyDecided
  throw conflict(m.en, m)
}

/** `job` is the row the caller locked: a decision being recorded at the same
 *  time takes the same lock (`decideLines`), so one of the two waits. */
export async function setJobPayer(
  tx: Tx,
  principal: Principal,
  job: JobRow,
  body: JobPayerBody,
  meta: Partial<RequestMeta>,
): Promise<JobPayer> {
  if (!PAYER_STAGES.has(job.stage)) {
    throw ruleViolated(`Job card ${job.code} is at ${job.stage}; the payer is set before repair starts.`, 'stage')
  }
  const changed = body.payerType !== job.payerType || (body.payerPartnerId ?? null) !== (job.payerPartnerId ?? null)
  if (changed) await assertPayerMayChange(tx, job.id)
  if (body.payerPartnerId) {
    const [partner] = await tx
      .select({ id: partners.id })
      .from(partners)
      .where(and(eq(partners.id, body.payerPartnerId), isNull(partners.deletedAt)))
      .limit(1)
    if (!partner) throw notFound('Payer partner')
  }
  const [after] = await tx
    .update(jobCards)
    .set({
      payerType: body.payerType,
      payerPartnerId: body.payerPartnerId,
      awaitingFleetConfirmation: false,
      updatedBy: principal.userId,
    })
    .where(and(eq(jobCards.id, job.id), eq(jobCards.version, job.version)))
    .returning()
  if (!after) throw conflict('This job changed since you loaded it.')
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'job_card',
    entityId: job.id,
    before: { payerType: job.payerType, payerPartnerId: job.payerPartnerId },
    after: { kind: 'payer_set', payerType: after.payerType, payerPartnerId: after.payerPartnerId },
    ...meta,
  })
  return presentPayer(after)
}
