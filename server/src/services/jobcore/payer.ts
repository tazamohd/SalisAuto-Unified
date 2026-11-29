/** Setting who pays for a job card (`PUT /jobs/:id/payer`). The payer is
 *  chosen before repair starts: once work is under way the approvals already
 *  recorded belong to the payer who gave them. */
import { and, eq, isNull } from 'drizzle-orm'
import type { JobPayer, JobPayerBody } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import { jobCards, partners } from '../../db/schema'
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
