/** The release gate (job core; HANDOFF §4 rule 3, PLAN §7 9.8).
 *
 *  A card leaves QC for delivery only when every non-rework line of its live
 *  versions is decided by the payer, its latest QC round passed six out of six,
 *  and every part request is issued and matches what was asked for — plus the
 *  payer strategy's own checks. These checks are **not** the garage's
 *  `workshop.gate*` toggles: no org decision switches them off.
 *
 *  They apply to every card on job core: a fleet or insurance payer, or a
 *  card with a job-core estimate version or a QC round. A retail card still on
 *  the legacy flow only (no version but the 0171 backfill, no round) keeps the
 *  legacy gates it had. */
import { and, desc, eq, isNull, sql } from 'drizzle-orm'
import type { GateCheck, JobReleaseGate, PayerDecision, PayerType } from '@salis/contract'
import { releaseGate } from '@salis/contract/rules'
import { estimates, estimateVersions, jobPartRequests, qcRounds } from '../../db/schema'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { payerStrategyFor, type JobRow } from './payer-strategy'
/* The retail strategy registers itself on import; the gate must never run
 * without it. */
import './retail'
import { liveLinesOfJob } from './versions'

/** Whether the card is on job core, so the release gate binds it. */
export async function jobCoreApplies(tx: Tx, job: Pick<JobRow, 'id' | 'payerType'>): Promise<boolean> {
  if (job.payerType !== 'retail') return true
  const [round] = await tx
    .select({ id: qcRounds.id })
    .from(qcRounds)
    .where(and(eq(qcRounds.jobCardId, job.id), isNull(qcRounds.deletedAt)))
    .limit(1)
  if (round) return true
  const [version] = await tx
    .select({ id: estimateVersions.id })
    .from(estimateVersions)
    .innerJoin(estimates, eq(estimates.id, estimateVersions.estimateId))
    .where(
      and(
        eq(estimates.jobCardId, job.id),
        isNull(estimates.deletedAt),
        isNull(estimateVersions.deletedAt),
        eq(estimateVersions.backfilled, false),
      ),
    )
    .limit(1)
  return Boolean(version)
}

async function partFacts(tx: Tx, jobCardId: string): Promise<{ outstanding: number; mismatched: number }> {
  const [row] = await tx
    .select({
      outstanding: sql<string>`count(*) filter (where ${jobPartRequests.status} in ('requested','approved'))`,
      mismatched: sql<string>`count(*) filter (where ${jobPartRequests.status} = 'issued'
        and ${jobPartRequests.partSku} is not null and ${jobPartRequests.issuedPartSku} is not null
        and ${jobPartRequests.partSku} <> ${jobPartRequests.issuedPartSku})`,
    })
    .from(jobPartRequests)
    .where(and(eq(jobPartRequests.jobCardId, jobCardId), isNull(jobPartRequests.deletedAt)))
  return { outstanding: Number(row?.outstanding ?? 0), mismatched: Number(row?.mismatched ?? 0) }
}

const NO_PAYER_RULES = (payerType: string): GateCheck => ({
  key: 'payer_rules',
  ok: false,
  blockingReason: `No release rules are configured for the ${payerType} payer yet, so this job card cannot be released.`,
  blockingReasonAr: `لم تُضبط قواعد التسليم للجهة الدافعة (${payerType}) بعد، لذا لا يمكن تسليم بطاقة العمل هذه.`,
})

export async function evaluateReleaseGate(
  tx: Tx,
  principal: Principal,
  job: JobRow,
  meta: Partial<RequestMeta> = {},
): Promise<JobReleaseGate> {
  const lines = await liveLinesOfJob(tx, job.id)
  const [latest] = await tx
    .select({ passed: qcRounds.passed, roundNo: qcRounds.roundNo })
    .from(qcRounds)
    .where(and(eq(qcRounds.jobCardId, job.id), isNull(qcRounds.deletedAt)))
    .orderBy(desc(qcRounds.roundNo))
    .limit(1)
  const parts = await partFacts(tx, job.id)
  const strategy = payerStrategyFor(job.payerType)
  const payerChecks = strategy ? await strategy.releaseChecks({ tx, principal, job, meta }) : [NO_PAYER_RULES(job.payerType)]
  const result = releaseGate({
    lines: lines.map((l) => ({ decision: l.payerDecision as PayerDecision, rework: l.isRework })),
    latestQcRound: latest ?? null,
    partsOutstanding: parts.outstanding,
    partsMismatched: parts.mismatched,
    payerChecks,
  })
  return {
    jobCardId: job.id,
    payerType: job.payerType as PayerType,
    applies: await jobCoreApplies(tx, job),
    ...result,
  }
}

/** The latest QC decision across the legacy `quality_control` attempts and job
 *  core's rounds, for the switchable `qcRecorded` gate. Null when neither has
 *  one. `at` lets the caller compare it with the legacy attempt. */
export async function latestQcRoundDecision(tx: Tx, jobCardId: string): Promise<{ result: 'pass' | 'return'; at: Date } | null> {
  const [row] = await tx
    .select({ passed: qcRounds.passed, at: qcRounds.recordedAt })
    .from(qcRounds)
    .where(and(eq(qcRounds.jobCardId, jobCardId), isNull(qcRounds.deletedAt)))
    .orderBy(desc(qcRounds.roundNo))
    .limit(1)
  return row ? { result: row.passed ? 'pass' : 'return', at: new Date(row.at) } : null
}
