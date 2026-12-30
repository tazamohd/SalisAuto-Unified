/** Stage gates: every query behind the workshop flow's gate facts, the stage
 *  move itself, the vehicle's last-service write at close, and the approved
 *  work lines the repair → qc gate counts.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, counts, or `undefined` when nothing matched. Reads run under
 *  whatever principal the caller has applied to `tx`, so RLS decides what is
 *  visible exactly as it did when the queries sat in the route file.
 */
import { and, asc, desc, eq, exists, inArray, isNotNull, isNull, ne, notExists, notInArray, or, sql } from 'drizzle-orm'
import {
  deliverySignoffs,
  estimateApprovals,
  estimateLines,
  estimateVersions,
  estimates,
  inspectionFindings,
  jobCards,
  jobHolds,
  jobLineProgress,
  jobTimeEntries,
  qualityControl,
  users,
  vehicles,
} from '../../db/schema'
import type { PgUpdateSetSource } from 'drizzle-orm/pg-core'
import type { Tx } from '../../db/tenant'

export type JobRow = typeof jobCards.$inferSelect

const count = sql<string>`count(*)`

/* ─────────────────────────────────────────────────────────── gate facts */

/** Findings on the card still waiting for the manager's check. */
export async function countFindingsAwaitingCheck(tx: Tx, jobCardId: string): Promise<number> {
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
  return Number(row?.n ?? 0)
}

/** The category and item of every live finding on the card, each once. */
export function listRecordedPoints(tx: Tx, jobCardId: string) {
  return tx
    .selectDistinct({ category: inspectionFindings.category, item: inspectionFindings.item })
    .from(inspectionFindings)
    .where(and(eq(inspectionFindings.jobCardId, jobCardId), isNull(inspectionFindings.deletedAt)))
}

/** Estimates on the card that are approved and carry the customer's signature. */
export async function countApprovedSignedEstimates(tx: Tx, jobCardId: string): Promise<number> {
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
  return Number(row?.n ?? 0)
}

/** Estimates a fleet or an insurer has decided for this card, by its own act.
 *
 *  Such a payer signs nothing at the counter: their approval is the decision
 *  recorded on the estimate's base version, made in their portal or by the
 *  limit they set (`auto`). It counts when at least one line was approved,
 *  whole or adjusted. A backfilled version records no payer's act, a version
 *  with any decision recorded by staff (`app`) is not the payer's own, and a
 *  retail card never qualifies: there the shop records the customer's answer,
 *  so the signature is still asked for. */
export async function listPayerDecidedEstimates(tx: Tx, jobCardId: string): Promise<string[]> {
  const approvals = (own: boolean) =>
    tx
      .select({ one: sql`1` })
      .from(estimateApprovals)
      .where(
        and(
          eq(estimateApprovals.versionId, estimateVersions.id),
          own ? inArray(estimateApprovals.channel, ['portal', 'auto']) : notInArray(estimateApprovals.channel, ['portal', 'auto']),
          isNull(estimateApprovals.deletedAt),
        ),
      )
  const rows = await tx
    .selectDistinct({ id: estimates.id })
    .from(estimates)
    .innerJoin(jobCards, eq(jobCards.id, estimates.jobCardId))
    .innerJoin(estimateVersions, eq(estimateVersions.estimateId, estimates.id))
    .where(
      and(
        eq(estimates.jobCardId, jobCardId),
        inArray(jobCards.payerType, ['fleet', 'insurance']),
        inArray(estimates.status, ['draft', 'sent', 'approved']),
        isNull(estimates.deletedAt),
        eq(estimateVersions.supplementary, false),
        eq(estimateVersions.backfilled, false),
        eq(estimateVersions.status, 'decided'),
        isNull(estimateVersions.deletedAt),
        exists(approvals(true)),
        notExists(approvals(false)),
        exists(
          tx
            .select({ one: sql`1` })
            .from(estimateLines)
            .where(
              and(
                eq(estimateLines.versionId, estimateVersions.id),
                inArray(estimateLines.payerDecision, ['approved', 'adjusted']),
                eq(estimateLines.isRework, false),
                isNull(estimateLines.deletedAt),
              ),
            ),
        ),
      ),
    )
  return rows.map((r) => r.id)
}

/** Estimates on the card still in draft or sent, leaving out `decided` ones. */
export async function countOpenEstimates(tx: Tx, jobCardId: string, decided: readonly string[] = []): Promise<number> {
  const [open] = await tx
    .select({ n: count })
    .from(estimates)
    .where(
      and(
        eq(estimates.jobCardId, jobCardId),
        inArray(estimates.status, ['draft', 'sent']),
        isNull(estimates.deletedAt),
        decided.length > 0 ? notInArray(estimates.id, [...decided]) : undefined,
      ),
    )
  return Number(open?.n ?? 0)
}

/** Time entries on the card that are running or paused. */
export async function countLiveTimers(tx: Tx, jobCardId: string): Promise<number> {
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
  return Number(timers?.n ?? 0)
}

/** What the card already says of its check-in. */
export async function findIntake(tx: Tx, jobCardId: string) {
  const [job] = await tx
    .select({
      odometerKm: jobCards.odometerKm,
      fuelEighths: jobCards.fuelEighths,
      complaint: jobCards.complaint,
      reportedIssues: jobCards.reportedIssues,
    })
    .from(jobCards)
    .where(eq(jobCards.id, jobCardId))
    .limit(1)
  return job
}

/** Holds on the card not yet released. */
export async function countOpenHolds(tx: Tx, jobCardId: string): Promise<number> {
  const [holds] = await tx
    .select({ n: count })
    .from(jobHolds)
    .where(and(eq(jobHolds.jobCardId, jobCardId), isNull(jobHolds.releasedAt), isNull(jobHolds.deletedAt)))
  return Number(holds?.n ?? 0)
}

/** The card's most recent quality-control record, newest first. */
export async function findLatestQc(tx: Tx, jobCardId: string) {
  const [latest] = await tx
    .select({ result: qualityControl.result, passed: qualityControl.passed, at: qualityControl.createdAt })
    .from(qualityControl)
    .where(and(eq(qualityControl.jobCardId, jobCardId), isNull(qualityControl.deletedAt)))
    .orderBy(desc(qualityControl.createdAt), desc(qualityControl.id))
    .limit(1)
  return latest
}

/** The card itself, for the job-core checks on an edge. */
export async function findJobCard(tx: Tx, jobCardId: string): Promise<JobRow | undefined> {
  const [card] = await tx.select().from(jobCards).where(eq(jobCards.id, jobCardId)).limit(1)
  return card
}

/** Delivery sign-offs recorded on the card. */
export async function countSignoffs(tx: Tx, jobCardId: string): Promise<number> {
  const [row] = await tx
    .select({ n: count })
    .from(deliverySignoffs)
    .where(and(eq(deliverySignoffs.jobCardId, jobCardId), isNull(deliverySignoffs.deletedAt)))
  return Number(row?.n ?? 0)
}

/* ─────────────────────────────────────────────────────── approved work */

/** The card's live approved lines, each joined to its live progress row if any.
 *
 *  A line with no version (an estimate that predates job core) is approved with
 *  its estimate. A versioned line is approved by the payer's own decision on
 *  it, whole or adjusted, on a version that still stands; a rework line is the
 *  workshop's own to do and waits for no payer. */
export function listApprovedWorkLines(tx: Tx, jobCardId: string) {
  return tx
    .select({
      lineId: estimateLines.id,
      estimateId: estimates.id,
      estimateCode: estimates.code,
      description: estimateLines.description,
      descriptionAr: estimateLines.descriptionAr,
      kind: estimateLines.kind,
      qty: estimateLines.qty,
      doneAt: jobLineProgress.doneAt,
      doneBy: jobLineProgress.doneBy,
      doneByName: users.name,
      note: jobLineProgress.note,
    })
    .from(estimateLines)
    .innerJoin(estimates, eq(estimates.id, estimateLines.estimateId))
    .leftJoin(
      jobLineProgress,
      and(eq(jobLineProgress.estimateLineId, estimateLines.id), isNull(jobLineProgress.deletedAt)),
    )
    .leftJoin(users, and(eq(users.orgId, jobLineProgress.orgId), eq(users.id, jobLineProgress.doneBy)))
    .where(
      and(
        eq(estimates.jobCardId, jobCardId),
        or(
          and(isNull(estimateLines.versionId), eq(estimates.status, 'approved')),
          and(
            isNotNull(estimateLines.versionId),
            or(inArray(estimateLines.payerDecision, ['approved', 'adjusted']), eq(estimateLines.isRework, true)),
            exists(
              tx
                .select({ one: sql`1` })
                .from(estimateVersions)
                .where(
                  and(
                    eq(estimateVersions.id, estimateLines.versionId),
                    ne(estimateVersions.status, 'superseded'),
                    isNull(estimateVersions.deletedAt),
                  ),
                ),
            ),
          ),
        ),
        isNull(estimates.deletedAt),
        isNull(estimateLines.deletedAt),
      ),
    )
    .orderBy(asc(estimates.createdAt), asc(estimateLines.sort))
}

/* ──────────────────────────────────────────────────────────── the move */

/** The branch a card is at, read under the caller's own scope: undefined when
 *  they cannot see the card, null when it has no branch. */
export async function findJobBranch(tx: Tx, jobCardId: string): Promise<string | null | undefined> {
  const [job] = await tx.select({ branchId: jobCards.branchId }).from(jobCards).where(eq(jobCards.id, jobCardId)).limit(1)
  return job?.branchId
}

/** The live card, locked for the move. */
export async function findJobForUpdate(tx: Tx, jobCardId: string): Promise<JobRow | undefined> {
  const [job] = await tx
    .select()
    .from(jobCards)
    .where(and(eq(jobCards.id, jobCardId), isNull(jobCards.deletedAt)))
    .limit(1)
    .for('update')
  return job
}

/** Writes the move, only if the card is still at the version that was read. */
/** The check-in intake columns a stage move may write alongside the stage. */
export type CheckInIntakeColumns = Partial<
  Pick<
    typeof jobCards.$inferInsert,
    'fuelEighths' | 'belongings' | 'addOnsAccepted' | 'reportedIssues' | 'odometerKm' | 'promisedAt'
  >
>

/** The stage clock (0186): a new stay at a stage starts now, by the database's
 *  clock, and has not been escalated yet. */
export function freshStageClock() {
  return { stageEnteredAt: sql`now()`, stageEscalatedAt: null }
}

export async function updateJobAtVersion(
  tx: Tx,
  before: Pick<JobRow, 'id' | 'version'>,
  /* `PgUpdateSetSource` so a column can take SQL (the stage clock's `now()`). */
  values: PgUpdateSetSource<typeof jobCards>,
): Promise<JobRow | undefined> {
  const [after] = await tx
    .update(jobCards)
    .set(values)
    .where(and(eq(jobCards.id, before.id), eq(jobCards.version, before.version)))
    .returning()
  return after
}

/* ────────────────────────────────────────────────────── vehicle service */

export async function findVehicle(tx: Tx, vehicleId: string) {
  const [vehicle] = await tx
    .select({ id: vehicles.id, lastServiceAt: vehicles.lastServiceAt })
    .from(vehicles)
    .where(and(eq(vehicles.id, vehicleId), isNull(vehicles.deletedAt)))
    .limit(1)
  return vehicle
}

/** Moves `last_service_at` to now. `greatest(...)` so a later service already
 *  on the record is never moved backwards. */
export async function touchVehicleLastService(tx: Tx, vehicleId: string, actorId: string | null) {
  const [updated] = await tx
    .update(vehicles)
    .set({
      lastServiceAt: sql`greatest(coalesce(${vehicles.lastServiceAt}, now()), now())`,
      updatedBy: actorId,
    })
    .where(eq(vehicles.id, vehicleId))
    .returning({ lastServiceAt: vehicles.lastServiceAt })
  return updated
}
