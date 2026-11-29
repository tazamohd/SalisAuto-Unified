/** The release gate (job core; HANDOFF §4 rule 3, PLAN §7 9.8).
 *
 *  A card leaves QC for delivery only when every non-rework line of its live
 *  versions is decided by the payer, its latest QC round passed six out of six,
 *  and every part request is issued and matches what was asked for — plus the
 *  payer strategy's own checks. These checks are **not** the garage's
 *  `workshop.gate*` toggles: no org decision switches them off.
 *
 *  They bind every card on qc → delivery. A card on job core (a fleet or
 *  insurance payer, a job-core estimate version or a QC round) is judged on
 *  its versions and rounds. A retail card still on the legacy flow only (no
 *  version but the 0171 backfill, no round) is judged on the legacy record
 *  that stands for a round: a full pass of its latest `quality_control`
 *  attempt for `qc_passed`. QC is never vacuous. `lines_decided` also needs a
 *  payer's yes behind the work: an approved estimate or a decided version; a
 *  retail card with no estimate at all has nothing to decide and passes it,
 *  a fleet or insurance card never does. Parts are judged the same for all. */
import { and, desc, eq, isNull, sql } from 'drizzle-orm'
import type { GateCheck, JobReleaseGate, PayerDecision, PayerType } from '@salis/contract'
import { RELEASE_CHECK_KEYS, releaseGate } from '@salis/contract/rules'
import { estimates, estimateVersions, jobPartRequests, qcRounds, qualityControl } from '../../db/schema'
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
  const lines = await liveLinesOfJob(tx, job.id)
  const latest = applies ? await latestRound(tx, job.id) : await legacyQcAsRound(tx, job.id)
  const parts = await partFacts(tx, job.id)
  const strategy = payerStrategyFor(job.payerType)
  const payerChecks = strategy ? await strategy.releaseChecks({ tx, principal, job, meta }) : [NO_PAYER_RULES(job.payerType)]
  const result = releaseGate({
    lines: lines.map((l) => ({ decision: l.payerDecision as PayerDecision, rework: l.isRework })),
    latestQcRound: latest,
    partsOutstanding: parts.outstanding,
    partsMismatched: parts.mismatched,
    payerChecks,
  })
  const decided = await decidedWork(tx, job.id)
  /* Something the payer said yes to must stand behind the work. A retail card
   * with no estimate at all has nothing to decide, so it passes vacuously; any
   * estimate on it must be approved (or a version of it decided). A fleet or
   * insurance card always needs a decided version. */
  const backed =
    job.payerType === 'retail'
      ? !decided.anyEstimate || decided.approvedEstimate || decided.decidedVersion
      : decided.decidedVersion
  if (!backed) {
    const index = result.checks.findIndex((c) => c.key === RELEASE_CHECK_KEYS.linesDecided)
    result.checks[index] = NO_APPROVED_ESTIMATE
    result.canRelease = false
  }
  return { jobCardId: job.id, payerType: job.payerType as PayerType, applies, ...result }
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

/** A legacy card's latest `quality_control` attempt, read as a round: it
 *  passes only as a full pass — the attempt's decision is a pass (a row from
 *  before 0144 carries only `passed`) and no item of its checklist failed. */
async function legacyQcAsRound(tx: Tx, jobCardId: string): Promise<{ passed: boolean; roundNo: number } | null> {
  const attempts = await tx
    .select({ result: qualityControl.result, passed: qualityControl.passed, checklist: qualityControl.checklist })
    .from(qualityControl)
    .where(and(eq(qualityControl.jobCardId, jobCardId), isNull(qualityControl.deletedAt)))
    .orderBy(desc(qualityControl.createdAt), desc(qualityControl.id))
  const latest = attempts[0]
  if (!latest) return null
  const decidedPass = latest.result === 'pass' || (latest.result === null && latest.passed)
  const items = Array.isArray(latest.checklist) ? (latest.checklist as Array<{ passed?: unknown }>) : []
  return { passed: decidedPass && items.every((item) => item?.passed !== false), roundNo: attempts.length }
}

async function decidedWork(
  tx: Tx,
  jobCardId: string,
): Promise<{ anyEstimate: boolean; approvedEstimate: boolean; decidedVersion: boolean }> {
  const [row] = await tx
    .select({
      any: sql<string>`count(*)`,
      approved: sql<string>`count(*) filter (where ${estimates.status} = 'approved')`,
      decidedVersion: sql<string>`count(*) filter (where exists (
        select 1 from estimate_versions v
         where v.estimate_id = "estimates"."id" and v.status = 'decided' and v.deleted_at is null))`,
    })
    .from(estimates)
    .where(and(eq(estimates.jobCardId, jobCardId), isNull(estimates.deletedAt)))
  return {
    anyEstimate: Number(row?.any ?? 0) > 0,
    approvedEstimate: Number(row?.approved ?? 0) > 0,
    decidedVersion: Number(row?.decidedVersion ?? 0) > 0,
  }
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
