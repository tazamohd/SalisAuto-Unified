/** The workshop flow's stage gates and automatic moves (phase 2): the gate a
 *  move must pass, the one writer of a stage move, and the automatic move the
 *  events that finish a stage call.
 *
 *  Two callers share this so they cannot disagree:
 *
 *  - `POST /jobs/:id/transition` (`routes/workshop.ts`) asks
 *    `checkJobStageGates` before it moves a card, and moves it through
 *    `moveJobStage`;
 *  - the events that finish a stage — the estimate approved and signed, the
 *    invoice issued, the invoice paid, the delivery signed off — call
 *    `autoAdvanceJob`, which runs the same gate and the same move.
 *
 *  The gate rule itself is the contract's pure `checkStageGates`; this file
 *  only counts the facts it judges from the card's own records, and reads the
 *  garage's `workshop.gate*` decisions, which are **on** when unset (D-214..218).
 *  Queries live in `stage-gates.repository.ts`.
 */
import { REVIEWABLE_JOB_STATUSES, type JobStage, type JobWorkLine } from '@salis/contract'
import {
  NO_STAGE_GATE_FACTS,
  STAGE_GATE_DECISIONS,
  checkStageGates,
  missingCheckInItems,
  missingInspectionPoints,
  type StageGateFacts,
  type StageGatePolicy,
} from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import { accrueDeliveredForJob } from '../commissions/commissions.service'
import { askForRating } from '../reviews/reviews.service'
import { applyTenantContext, systemPrincipal, type Principal, type Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict } from '../../http/errors'
import { readOrgDecision } from '../../services/org-decisions'
import { jobInvoiceSettlement } from '../../services/invoice-settlement'
import * as repo from './stage-gates.repository'
import type { CheckInIntakeColumns, JobRow } from './stage-gates.repository'
import { evaluateReleaseGate, latestQcRoundDecision, startWorkChecks } from '../../services/jobcore/release-gate'
import { returnedPartLineIds } from '../../services/jobcore/returned-parts'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** Stages that also move the board status the design shows. Exported so the
 *  transition test can prove every stage edge projects onto a legal edge of
 *  `JOB_STATUS_TRANSITIONS` — the board status has no mover of its own. */
export const STATUS_FOR_STAGE: Partial<Record<JobStage, string>> = {
  checkin: 'pending',
  inspection: 'in_progress',
  estimate: 'in_progress',
  repair: 'in_progress',
  qc: 'in_progress',
  delivery: 'completed',
  invoiced: 'completed',
  closed: 'delivered',
}

/* ─────────────────────────────────────────────────────── approved work */

/** The live lines of the card's approved estimates, each with its live
 *  progress row if any. This is both the technician's checklist
 *  (`routes/job-work-lines.ts`) and what the repair → qc gate counts (D-216),
 *  so the checklist and the gate agree. */
export async function approvedWorkLines(tx: Tx, jobCardId: string): Promise<JobWorkLine[]> {
  const approved = await repo.listApprovedWorkLines(tx, jobCardId)
  /* A part that was returned was never fitted: nobody is asked to tick it. */
  const returned = await returnedPartLineIds(tx, approved.map((row) => row.lineId))
  const rows = approved.filter((row) => !returned.has(row.lineId))
  return rows.map((row) => ({
    lineId: row.lineId,
    estimateId: row.estimateId,
    estimateCode: row.estimateCode,
    description: row.description,
    descriptionAr: row.descriptionAr ?? null,
    kind: row.kind === 'labour' ? 'labour' : 'part',
    qty: Number(row.qty),
    done: row.doneAt !== null,
    doneAt: row.doneAt ? new Date(row.doneAt).toISOString() : null,
    doneBy: row.doneBy ?? null,
    doneByName: row.doneByName ?? null,
    note: row.note ?? null,
  }))
}

/* ────────────────────────────────────────────────────────────── gates */

/** The garage's gates. An unset key is **on** (the owner's decision); a stored
 *  `false` switches that gate off. */
export async function readStageGatePolicy(tx: Tx, orgId: string): Promise<StageGatePolicy> {
  const read = async (key: keyof StageGatePolicy) => (await readOrgDecision(tx, orgId, STAGE_GATE_DECISIONS[key])) ?? true
  const [
    checkInComplete,
    inspectionComplete,
    findingsReviewed,
    customerApproval,
    workDone,
    invoiceIssued,
    paidAndSignedOff,
    qcRecorded,
  ] = await Promise.all([
    read('checkInComplete'),
    read('inspectionComplete'),
    read('findingsReviewed'),
    read('customerApproval'),
    read('workDone'),
    read('invoiceIssued'),
    read('paidAndSignedOff'),
    read('qcRecorded'),
  ])
  return {
    checkInComplete,
    inspectionComplete,
    findingsReviewed,
    customerApproval,
    workDone,
    invoiceIssued,
    paidAndSignedOff,
    qcRecorded,
  }
}

/** The facts one edge needs, counted from the card's own records. Edges with
 *  no gate read nothing. `intake` is what the same request is about to write on
 *  the card at check-in, so it counts as recorded. */
export async function stageGateFacts(
  tx: Tx,
  jobCardId: string,
  from: JobStage,
  to: JobStage,
  intake: CheckInIntakeColumns = {},
): Promise<StageGateFacts> {
  const facts: StageGateFacts = { ...NO_STAGE_GATE_FACTS }

  if (from === 'checkin' && to === 'inspection') {
    facts.checkInMissing = missingCheckInItems({ ...(await repo.findIntake(tx, jobCardId)), ...intake })
  }

  if (from === 'inspection' && to === 'estimate') {
    facts.inspectionMissing = missingInspectionPoints(await repo.listRecordedPoints(tx, jobCardId))
    facts.findingsAwaitingCheck = await repo.countFindingsAwaitingCheck(tx, jobCardId)
  }

  if (from === 'estimate' && to === 'repair') {
    /* A fleet or insurer approves in its own portal, not with a signature at
     * the counter; the decided base version is both. */
    const decided = await repo.listPayerDecidedEstimates(tx, jobCardId)
    facts.approvedAndSigned = decided.length > 0 || (await repo.countApprovedSignedEstimates(tx, jobCardId)) > 0
    facts.openEstimates = await repo.countOpenEstimates(tx, jobCardId, decided)
  }

  if (from === 'repair' && to === 'qc') {
    const timers = await repo.countLiveTimers(tx, jobCardId)
    const holds = await repo.countOpenHolds(tx, jobCardId)
    facts.liveTimers = timers
    facts.openHolds = holds
    facts.linesNotDone = (await approvedWorkLines(tx, jobCardId)).filter((line) => !line.done).length
  }

  if ((from === 'delivery' && to === 'invoiced') || (from === 'invoiced' && to === 'closed')) {
    const settlement = await jobInvoiceSettlement(tx, jobCardId)
    facts.issuedInvoices = settlement.issuedInvoices
    facts.unpaidInvoices = settlement.unpaidInvoices
  }

  if (from === 'qc' && (to === 'delivery' || to === 'repair')) {
    const latest = await repo.findLatestQc(tx, jobCardId)
    /* A row from before 0144 carries no `result`; its `passed` flag is the
     * only decision it records, so it can stand for a pass and never for a
     * return (a failed old row says nothing about why). */
    facts.latestQc = latest
      ? latest.result === 'pass' || latest.result === 'return'
        ? latest.result
        : latest.passed
          ? 'pass'
          : null
      : null
    /* Job core (0228): a QC round is a QC attempt too. Whichever was recorded
     * last is the latest decision. */
    const round = await latestQcRoundDecision(tx, jobCardId)
    if (round && (!latest || new Date(latest.at) <= round.at)) facts.latestQc = round.result
  }

  if (from === 'invoiced' && to === 'closed') {
    facts.signedOff = (await repo.countSignoffs(tx, jobCardId)) > 0
  }

  return facts
}

/** The gate on one edge for one card, or null when it may move. */
export async function checkJobStageGates(
  tx: Tx,
  orgId: string,
  job: Pick<JobRow, 'id'>,
  from: JobStage,
  to: JobStage,
  intake?: CheckInIntakeColumns,
): Promise<ReturnType<typeof checkStageGates>> {
  const policy = await readStageGatePolicy(tx, orgId)
  const failure = checkStageGates(from, to, policy, await stageGateFacts(tx, job.id, from, to, intake))
  if (failure) return failure
  /* Job core (HANDOFF §4 rules 2–3). Neither reads a `workshop.gate*`
   * decision, so no garage policy switches them off:
   * - estimate → repair: the payer strategy's `canStartWork`;
   * - qc → delivery: the release gate — every line decided by the payer, QC
   *   passed in full, parts issued and matched, and the payer's own checks —
   *   for every card, a legacy one judged on its legacy records. */
  if ((from === 'estimate' && to === 'repair') || (from === 'qc' && to === 'delivery')) {
    const card = await repo.findJobCard(tx, job.id)
    if (card) {
      const system = systemPrincipal(orgId, from === 'qc' ? 'release-gate' : 'start-work-gate')
      const checks =
        from === 'qc' ? (await evaluateReleaseGate(tx, system, card)).checks : await startWorkChecks(tx, system, card)
      const blocked = checks.find((c) => !c.ok)
      if (blocked) {
        const prefix = from === 'qc' ? 'releaseGate' : 'startWork'
        const fallback = from === 'qc' ? 'Release is blocked.' : 'Work cannot start yet.'
        return { code: 'rule_violated', message: blocked.blockingReason ?? fallback, field: `${prefix}.${blocked.key}` }
      }
    }
  }
  return null
}

/** The intake columns a check-in writes on the card, already resolved from the
 *  request: fuel in eighths, belongings by key, add-ons by name, the reported
 *  issues, and the odometer. Every member is optional so a partial intake
 *  leaves the untouched columns as they were. Declared beside the row type in
 *  the repository. */
export type { CheckInIntakeColumns } from './stage-gates.repository'

/* ──────────────────────────────────────────────────────────── the move */

const isReviewable = (status: string): boolean => (REVIEWABLE_JOB_STATUSES as readonly string[]).includes(status)

/** Writes one stage move: the stage, its board status, who passed QC, the
 *  delivered accrual, and the audit row. The caller has already decided the
 *  move is allowed (edge, permissions, gates).
 *
 *  `intake` is the check-in's structured fields. They go into the *same*
 *  UPDATE as the stage, under the same version check, so a card can never
 *  hold a half-written intake with its stage unmoved, or move with no intake
 *  when one was sent; and they are repeated on the audit row's `after`, beside
 *  the stage, as the record of what the counter saw. */
export async function moveJobStage(
  tx: Tx,
  principal: Principal,
  before: JobRow,
  to: JobStage,
  options: {
    reason?: string | null
    meta: AuditMeta
    userId?: string | null
    intake?: CheckInIntakeColumns
  },
): Promise<{ before: JobRow; after: JobRow }> {
  const actorId = options.userId === undefined ? principal.userId : options.userId
  const after = await repo.updateJobAtVersion(tx, before, {
    stage: to,
    status: STATUS_FOR_STAGE[to] ?? before.status,
    qcPassedBy: to === 'delivery' ? principal.userId : before.qcPassedBy,
    ...repo.freshStageClock(),
    updatedBy: actorId,
    ...(options.intake ?? {}),
  })
  if (!after) throw conflict('This job changed since you loaded it.')

  /* CC-07: reaching `delivered` (stage `closed`) is the `delivered` trigger
   * for every issued invoice of this job. */
  if (after.status === 'delivered') {
    await accrueDeliveredForJob(tx, principal, after)
  }

  /* Phase 6: a closed card is a finished service, so the vehicle's last
   * service moves to now. Here, in the one writer, so the automatic close and
   * the manager's close cannot differ. */
  if (to === 'closed' && before.stage !== 'closed') {
    await recordVehicleService(tx, principal, after, actorId, options.meta)
  }

  /* A visit paid for before the work was finished: this move is what makes it
   * one the customer can rate. */
  if (isReviewable(after.status) && !isReviewable(before.status)) await askForRating(tx, principal, after.id)

  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'job_card',
    entityId: after.id,
    before: { stage: before.stage, status: before.status },
    after: {
      stage: after.stage,
      status: after.status,
      /* What the counter recorded, when this move was a check-in. */
      ...(options.intake ? { intake: options.intake } : {}),
    },
    reason: options.reason ?? null,
    ...options.meta,
  })
  return { before, after }
}

/** Writes `vehicles.last_service_at` for the card's vehicle at close.
 *
 *  `greatest(...)` so a later service already on the record (imported history,
 *  a second card closed first) is never moved backwards. A card with no linked
 *  vehicle — opened from a label only — has nothing to write, and that is not
 *  a reason to refuse the close. The vehicle is read under the same principal
 *  as the move: a vehicle that principal cannot see is left alone rather than
 *  written past its RLS. */
async function recordVehicleService(
  tx: Tx,
  principal: Principal,
  job: JobRow,
  actorId: string | null,
  meta: AuditMeta,
): Promise<void> {
  if (!job.vehicleId) return
  const vehicle = await repo.findVehicle(tx, job.vehicleId)
  if (!vehicle) return
  const updated = await repo.touchVehicleLastService(tx, vehicle.id, actorId)
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'vehicle',
    entityId: vehicle.id,
    before: { lastServiceAt: vehicle.lastServiceAt },
    after: { lastServiceAt: updated?.lastServiceAt ?? null, jobCardId: job.id },
    reason: `job card ${job.code} closed`,
    ...meta,
  })
}

/** Moves a card one stage on by itself when the event that finishes its
 *  stage happens, and only then: the card must be at `from`, and the same gate
 *  the manual move runs must pass. Anything else returns null and leaves the
 *  card where it is — an automatic move is a convenience, never a reason to
 *  refuse the event that triggered it.
 *
 *  The move is the system's, not the person's whose action triggered it: the
 *  advisor who approved an estimate did not perform the repair the card moves
 *  into, and recording it under their name would make segregation of duties
 *  refuse them the quality check later. So the move runs, and is audited,
 *  under a system principal for the caller's org (and branch, when they have
 *  one; a customer's own action takes the card's branch, which need not be the
 *  one in their login), with the trigger in the reason; the triggering event keeps its own
 *  audit row under the person. The caller's tenant context is restored straight
 *  after — the hand-off `public-approval.ts` already uses for findings, which
 *  is also what lets a customer's own action (the link, the portal) move a
 *  card their principal could not write. */
export async function autoAdvanceJob(
  tx: Tx,
  principal: Principal,
  jobCardId: string | null | undefined,
  from: JobStage,
  to: JobStage,
  reason: string,
  meta: AuditMeta,
): Promise<{ before: JobRow; after: JobRow } | null> {
  if (!jobCardId) return null
  const branchId = principal.scope === 'self' ? await repo.findJobBranch(tx, jobCardId) : principal.branchId
  if (branchId === undefined) return null
  const system: Principal = branchId
    ? { ...systemPrincipal(principal.orgId, 'workshop-flow'), branchId, scope: 'branch' }
    : systemPrincipal(principal.orgId, 'workshop-flow')
  await applyTenantContext(tx, system)
  try {
    const job = await repo.findJobForUpdate(tx, jobCardId)
    if (!job || job.stage !== from || job.status === 'cancelled') return null
    if (await checkJobStageGates(tx, principal.orgId, job, from, to)) return null
    return await moveJobStage(tx, system, job, to, { reason: `automatic: ${reason}`, meta, userId: null })
  } finally {
    await applyTenantContext(tx, principal)
  }
}
