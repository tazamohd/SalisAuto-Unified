/** The release gate (job core; HANDOFF §4 rule 3, PLAN §7 9.8).
 *
 *  A card leaves QC for delivery only when every non-rework line of its live
 *  versions is decided by the payer, its latest QC round passed six out of six,
 *  and every part request is issued and matches what was asked for — plus the
 *  payer strategy's own checks. These checks are **not** the garage's
 *  `workshop.gate*` toggles: no org decision switches them off.
 *
 *  Owner ruling (retail QC, "keep retail as today"): a FLEET or INSURANCE
 *  card always needs a decided version with no pending line, its latest
 *  round at 6/6 and its parts issued. A RETAIL card's QC and approval stay
 *  the existing switchable stage gates, except that a retail card with a
 *  job-core round needs its latest round at 6/6, and one with job-core sent
 *  or decided versions needs no pending non-rework line. Parts are judged
 *  the same for all (vacuous when none were requested). */
import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm'
import type { GateCheck, JobReleaseGate, PayerDecision, PayerType } from '@salis/contract'
import { RELEASE_CHECK_KEYS, releaseGate } from '@salis/contract/rules'
import { estimateLines, estimates, estimateVersions, jobPartRequests, qcRounds } from '../../db/schema'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { payerStrategyFor, type JobRow } from './payer-strategy'
/* The retail strategy registers itself on import; the gate must never run
 * without it. */
import './retail'
/* The fleet and insurance payers (C5, C6) register the same way. */
import '../fleet/strategy'
import '../insurance/strategy'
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
  blockingReason: `No release rules are configured for the ${payerType} payer yet, so this job card can neither start work nor be released.`,
  blockingReasonAr: `لم تُضبط قواعد التسليم للجهة الدافعة (${payerType}) بعد، لذا لا يمكن بدء العمل على بطاقة العمل هذه ولا تسليمها.`,
})

export async function evaluateReleaseGate(
  tx: Tx,
  principal: Principal,
  job: JobRow,
  meta: Partial<RequestMeta> = {},
): Promise<JobReleaseGate> {
  const applies = await jobCoreApplies(tx, job)
  const retail = job.payerType === 'retail'
  const round = await latestRound(tx, job.id)
  const lines = retail ? await decidingLinesOfJob(tx, job.id) : await liveLinesOfJob(tx, job.id)
  const parts = await partFacts(tx, job.id)
  const strategy = payerStrategyFor(job.payerType)
  const payerChecks = strategy ? await strategy.releaseChecks({ tx, principal, job, meta }) : [NO_PAYER_RULES(job.payerType)]
  const result = releaseGate({
    lines: lines.map((l) => ({ decision: l.payerDecision as PayerDecision, rework: l.isRework })),
    /* Owner ruling (retail QC, kept as today): a retail card with no job-core
     * round is judged by the existing stage gates — the second person's
     * qc → delivery move is the pass unless the garage switched on its
     * recorded-QC gate. One with a round needs its latest round at 6/6. */
    latestQcRound: retail && round === null ? { passed: true, roundNo: 0 } : round,
    partsOutstanding: parts.outstanding,
    partsMismatched: parts.mismatched,
    payerChecks,
  })
  /* A fleet or insurance card always needs a decided version behind the
   * work. A retail card's approval stays the existing customer-approval
   * gate's; its job-core sent / decided versions are checked line by line
   * above. */
  if (!retail && !(await hasDecidedVersion(tx, job.id))) {
    const index = result.checks.findIndex((c) => c.key === RELEASE_CHECK_KEYS.linesDecided)
    result.checks[index] = NO_APPROVED_ESTIMATE
    result.canRelease = false
  }
  return { jobCardId: job.id, payerType: job.payerType as PayerType, applies, ...result }
}

/** A retail card's lines that bind release: those of its job-core versions
 *  (not the 0171 backfill) that were sent to, or decided by, the payer. */
async function decidingLinesOfJob(tx: Tx, jobCardId: string): Promise<Array<{ payerDecision: string; isRework: boolean }>> {
  return tx
    .select({ payerDecision: estimateLines.payerDecision, isRework: estimateLines.isRework })
    .from(estimateLines)
    .innerJoin(estimateVersions, eq(estimateVersions.id, estimateLines.versionId))
    .innerJoin(estimates, eq(estimates.id, estimateLines.estimateId))
    .where(
      and(
        eq(estimates.jobCardId, jobCardId),
        isNull(estimates.deletedAt),
        isNull(estimateLines.deletedAt),
        isNull(estimateVersions.deletedAt),
        eq(estimateVersions.backfilled, false),
        inArray(estimateVersions.status, ['sent', 'decided']),
      ),
    )
}

const NO_APPROVED_ESTIMATE: GateCheck = {
  key: RELEASE_CHECK_KEYS.linesDecided,
  ok: false,
  blockingReason: 'This job card has no estimate the payer approved, so its work is not decided by the payer.',
  blockingReasonAr: 'لا يوجد لبطاقة العمل هذه تقدير اعتمدته الجهة الدافعة، لذا لم تقرر الجهة الدافعة عملها.',
}

async function latestRound(tx: Tx, jobCardId: string): Promise<{ passed: boolean; roundNo: number } | null> {
  const [row] = await tx
    .select({ passed: qcRounds.passed, roundNo: qcRounds.roundNo })
    .from(qcRounds)
    .where(and(eq(qcRounds.jobCardId, jobCardId), isNull(qcRounds.deletedAt)))
    .orderBy(desc(qcRounds.roundNo))
    .limit(1)
  return row ?? null
}

async function hasDecidedVersion(tx: Tx, jobCardId: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: estimateVersions.id })
    .from(estimateVersions)
    .innerJoin(estimates, eq(estimates.id, estimateVersions.estimateId))
    .where(
      and(
        eq(estimates.jobCardId, jobCardId),
        isNull(estimates.deletedAt),
        isNull(estimateVersions.deletedAt),
        eq(estimateVersions.status, 'decided'),
      ),
    )
    .limit(1)
  return Boolean(row)
}

/** What the payer adds before repair may start (`PayerStrategy.canStartWork`).
 *  No garage toggle switches it off; a payer with no strategy registered
 *  cannot start work, for the same reason it cannot be released. */
export async function startWorkChecks(
  tx: Tx,
  principal: Principal,
  job: JobRow,
  meta: Partial<RequestMeta> = {},
): Promise<GateCheck[]> {
  const strategy = payerStrategyFor(job.payerType)
  return strategy ? strategy.canStartWork({ tx, principal, job, meta }) : [NO_PAYER_RULES(job.payerType)]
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
