/** The workshop flow's stage gates and automatic moves (phase 2).
 *
 *  Two things share this module so they cannot disagree:
 *
 *  - `POST /jobs/:id/transition` asks `checkJobStageGates` before it moves a
 *    card, and moves it through `moveJobStage`;
 *  - the events that finish a stage — the estimate approved and signed, the
 *    invoice issued, the invoice paid, the delivery signed off — call
 *    `autoAdvanceJob`, which runs the same gate and the same move.
 *
 *  The gate rule itself is the contract's pure `checkStageGates`; this file
 *  only counts the facts it judges from the card's own records, and reads the
 *  garage's `workshop.gate*` decisions, which are **on** when unset (D-214..218).
 */
import { and, desc, eq, inArray, isNotNull, isNull, notInArray, sql } from 'drizzle-orm'
import type { JobStage } from '@salis/contract'
import {
  NO_STAGE_GATE_FACTS,
  STAGE_GATE_DECISIONS,
  checkStageGates,
  type RuleFailure,
  type StageGateFacts,
  type StageGatePolicy,
} from '@salis/contract/rules'
import { writeAudit } from '../audit/audit'
import { accrueDeliveredForJob } from '../commissions'
import {
  deliverySignoffs,
  qualityControl,
  estimates,
  inspectionFindings,
  invoices,
  jobCards,
  jobHolds,
  jobTimeEntries,
  vehicles,
} from '../db/schema'
import { applyTenantContext, systemPrincipal, type Principal, type Tx } from '../db/tenant'
import { conflict } from '../http/errors'
import type { RequestMeta } from '../http/context'
import { approvedWorkLines } from './job-work-lines'
import { readOrgDecision } from './org-decisions'
import { evaluateReleaseGate, latestQcRoundDecision, startWorkChecks } from '../services/jobcore/release-gate'

type JobRow = typeof jobCards.$inferSelect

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

/** Invoice statuses that do not count as an issued invoice for the card.
 *  Exported so anything that shows or counts "issued" invoices — the gates,
 *  the gate pass, the shared vehicle history — means the same thing by it. */
export const NOT_ISSUED = ['draft', 'cancelled', 'rejected', 'credited'] as const

/** The garage's gates. An unset key is **on** (the owner's decision); a stored
 *  `false` switches that gate off. */
export async function readStageGatePolicy(tx: Tx, orgId: string): Promise<StageGatePolicy> {
  const read = async (key: keyof StageGatePolicy) => (await readOrgDecision(tx, orgId, STAGE_GATE_DECISIONS[key])) ?? true
  const [findingsReviewed, customerApproval, workDone, invoiceIssued, paidAndSignedOff, qcRecorded] = await Promise.all([
    read('findingsReviewed'),
    read('customerApproval'),
    read('workDone'),
    read('invoiceIssued'),
    read('paidAndSignedOff'),
    read('qcRecorded'),
  ])
  return { findingsReviewed, customerApproval, workDone, invoiceIssued, paidAndSignedOff, qcRecorded }
}

/** The card's issued invoices, and how many of them are not paid in full.
 *  One count for the invoiced/closed gates and for the gate pass (D-221), so
 *  "paid" cannot mean one thing at the barrier and another at closing. */
export async function jobInvoiceSettlement(
  tx: Tx,
  jobCardId: string,
): Promise<{ issuedInvoices: number; unpaidInvoices: number }> {
  const [row] = await tx
    .select({
      issued: sql<string>`count(*)`,
      /* Finance F1-07: an invoice settled in Accounting (a payment matched
       * against it there) is paid by its move's payment state even though
       * its own status is the counter's. */
      unpaid: sql<string>`count(*) filter (where ${invoices.status} <> 'paid' and not exists (
        select 1 from journal_entries e
          join journal_entry_payment_state ps on ps.journal_entry_id = e.id
         where e.source = 'invoice' and e.source_id = ${invoices.id} and e.deleted_at is null
           and ps.payment_state in ('paid', 'in_payment')))`,
    })
    .from(invoices)
    .where(
      and(
        eq(invoices.jobCardId, jobCardId),
        isNotNull(invoices.issuedAt),
        notInArray(invoices.status, [...NOT_ISSUED]),
        isNull(invoices.deletedAt),
      ),
    )
  return { issuedInvoices: Number(row?.issued ?? 0), unpaidInvoices: Number(row?.unpaid ?? 0) }
}

/** The facts one edge needs, counted from the card's own records. Edges with
 *  no gate read nothing. */
export async function stageGateFacts(tx: Tx, jobCardId: string, from: JobStage, to: JobStage): Promise<StageGateFacts> {
  const facts: StageGateFacts = { ...NO_STAGE_GATE_FACTS }
  const count = sql<string>`count(*)`

  if (from === 'inspection' && to === 'estimate') {
    const [row] = await tx
      .select({ n: count })
      .from(inspectionFindings)
      .where(
        and(
          eq(inspectionFindings.jobCardId, jobCardId),
          eq(inspectionFindings.reviewStatus, 'check_requested'),
          isNull(inspectionFindings.deletedAt),
        ),
      )
    facts.findingsAwaitingCheck = Number(row?.n ?? 0)
  }

  if (from === 'estimate' && to === 'repair') {
    const [row] = await tx
      .select({ n: count })
      .from(estimates)
      .where(
        and(
          eq(estimates.jobCardId, jobCardId),
          eq(estimates.status, 'approved'),
          isNotNull(estimates.customerSignedAt),
          isNull(estimates.deletedAt),
        ),
      )
    facts.approvedAndSigned = Number(row?.n ?? 0) > 0
    const [open] = await tx
      .select({ n: count })
      .from(estimates)
      .where(
        and(eq(estimates.jobCardId, jobCardId), inArray(estimates.status, ['draft', 'sent']), isNull(estimates.deletedAt)),
      )
    facts.openEstimates = Number(open?.n ?? 0)
  }

  if (from === 'repair' && to === 'qc') {
    const [timers] = await tx
      .select({ n: count })
      .from(jobTimeEntries)
      .where(
        and(
          eq(jobTimeEntries.jobCardId, jobCardId),
          inArray(jobTimeEntries.status, ['running', 'paused']),
          isNull(jobTimeEntries.deletedAt),
        ),
      )
    const [holds] = await tx
      .select({ n: count })
      .from(jobHolds)
      .where(and(eq(jobHolds.jobCardId, jobCardId), isNull(jobHolds.releasedAt), isNull(jobHolds.deletedAt)))
    facts.liveTimers = Number(timers?.n ?? 0)
    facts.openHolds = Number(holds?.n ?? 0)
    facts.linesNotDone = (await approvedWorkLines(tx, jobCardId)).filter((line) => !line.done).length
  }

  if ((from === 'delivery' && to === 'invoiced') || (from === 'invoiced' && to === 'closed')) {
    const settlement = await jobInvoiceSettlement(tx, jobCardId)
    facts.issuedInvoices = settlement.issuedInvoices
    facts.unpaidInvoices = settlement.unpaidInvoices
  }

  if (from === 'qc' && (to === 'delivery' || to === 'repair')) {
    const [latest] = await tx
      .select({ result: qualityControl.result, passed: qualityControl.passed })
      .from(qualityControl)
      .where(and(eq(qualityControl.jobCardId, jobCardId), isNull(qualityControl.deletedAt)))
      .orderBy(desc(qualityControl.createdAt), desc(qualityControl.id))
      .limit(1)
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
    /* Job core (0171): a QC round is a QC attempt too. Whichever was recorded
     * last is the latest decision. */
    const round = await latestQcRoundDecision(tx, jobCardId)
    if (round) {
      const [legacyAt] = await tx
        .select({ at: qualityControl.createdAt })
        .from(qualityControl)
        .where(and(eq(qualityControl.jobCardId, jobCardId), isNull(qualityControl.deletedAt)))
        .orderBy(desc(qualityControl.createdAt), desc(qualityControl.id))
        .limit(1)
      if (!legacyAt || new Date(legacyAt.at) <= round.at) facts.latestQc = round.result
    }
  }

  if (from === 'invoiced' && to === 'closed') {
    const [row] = await tx
      .select({ n: count })
      .from(deliverySignoffs)
      .where(and(eq(deliverySignoffs.jobCardId, jobCardId), isNull(deliverySignoffs.deletedAt)))
    facts.signedOff = Number(row?.n ?? 0) > 0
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
): Promise<RuleFailure | null> {
  const policy = await readStageGatePolicy(tx, orgId)
  const failure = checkStageGates(from, to, policy, await stageGateFacts(tx, job.id, from, to))
  if (failure) return failure
  /* Job core (HANDOFF §4 rules 2–3). Neither reads a `workshop.gate*`
   * decision, so no garage policy switches them off:
   * - estimate → repair: the payer strategy's `canStartWork`;
   * - qc → delivery: the release gate — every line decided by the payer, QC
   *   passed in full, parts issued and matched, and the payer's own checks —
   *   for every card, a legacy one judged on its legacy records. */
  if ((from === 'estimate' && to === 'repair') || (from === 'qc' && to === 'delivery')) {
    const [card] = await tx.select().from(jobCards).where(eq(jobCards.id, job.id)).limit(1)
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

/** Writes one stage move: the stage, its board status, who passed QC, the
 *  delivered accrual, and the audit row. The caller has already decided the
 *  move is allowed (edge, permissions, gates). */
export async function moveJobStage(
  tx: Tx,
  principal: Principal,
  before: JobRow,
  to: JobStage,
  options: { reason?: string | null; meta: Partial<RequestMeta>; userId?: string | null },
): Promise<{ before: JobRow; after: JobRow }> {
  const actorId = options.userId === undefined ? principal.userId : options.userId
  const [after] = await tx
    .update(jobCards)
    .set({
      stage: to,
      status: STATUS_FOR_STAGE[to] ?? before.status,
      qcPassedBy: to === 'delivery' ? principal.userId : before.qcPassedBy,
      updatedBy: actorId,
    })
    .where(and(eq(jobCards.id, before.id), eq(jobCards.version, before.version)))
    .returning()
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

  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'job_card',
    entityId: after.id,
    before: { stage: before.stage, status: before.status },
    after: { stage: after.stage, status: after.status },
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
  meta: Partial<RequestMeta>,
): Promise<void> {
  if (!job.vehicleId) return
  const [vehicle] = await tx
    .select({ id: vehicles.id, lastServiceAt: vehicles.lastServiceAt })
    .from(vehicles)
    .where(and(eq(vehicles.id, job.vehicleId), isNull(vehicles.deletedAt)))
    .limit(1)
  if (!vehicle) return
  const [updated] = await tx
    .update(vehicles)
    .set({
      lastServiceAt: sql`greatest(coalesce(${vehicles.lastServiceAt}, now()), now())`,
      updatedBy: actorId,
    })
    .where(eq(vehicles.id, vehicle.id))
    .returning({ lastServiceAt: vehicles.lastServiceAt })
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
 *  one), with the trigger in the reason; the triggering event keeps its own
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
  meta: Partial<RequestMeta>,
): Promise<{ before: JobRow; after: JobRow } | null> {
  if (!jobCardId) return null
  const system: Principal = principal.branchId
    ? { ...systemPrincipal(principal.orgId, 'workshop-flow'), branchId: principal.branchId, scope: 'branch' }
    : systemPrincipal(principal.orgId, 'workshop-flow')
  await applyTenantContext(tx, system)
  try {
    const [job] = await tx
      .select()
      .from(jobCards)
      .where(and(eq(jobCards.id, jobCardId), isNull(jobCards.deletedAt)))
      .limit(1)
      .for('update')
    if (!job || job.stage !== from) return null
    if (await checkJobStageGates(tx, principal.orgId, job, from, to)) return null
    return await moveJobStage(tx, system, job, to, { reason: `automatic: ${reason}`, meta, userId: null })
  } finally {
    await applyTenantContext(tx, principal)
  }
}
