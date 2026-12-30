/** Inspection (DVHC): every query behind recording findings and their media,
 *  the GL-06 review moves, pricing a released finding onto an estimate, the
 *  Vehicle Inspections tiles and the customer-facing health-check report.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. Locks and version
 *  guards are written here exactly as the route took them; deciding what a
 *  missing row means is the service's job.
 */
import { and, asc, eq, inArray, isNull, ne, sql } from 'drizzle-orm'
import { CUSTOMER_VISIBLE_REVIEW_STATUSES } from '@salis/contract'
import { estimateLines, estimates, inspectionFindings, inspectionMedia, jobCards } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type FindingRow = typeof inspectionFindings.$inferSelect
export type MediaRow = typeof inspectionMedia.$inferSelect
export type EstimateRow = typeof estimates.$inferSelect
export type EstimateLineRow = typeof estimateLines.$inferSelect

/* ------------------------------------------------------- findings, media */

export async function insertFinding(
  tx: Tx,
  values: typeof inspectionFindings.$inferInsert,
): Promise<FindingRow | undefined> {
  const [row] = await tx.insert(inspectionFindings).values(values).returning()
  return row
}

export async function insertMedia(tx: Tx, values: typeof inspectionMedia.$inferInsert): Promise<MediaRow | undefined> {
  const [row] = await tx.insert(inspectionMedia).values(values).returning()
  return row
}

/** Any one live photo attached to the finding. */
export async function findLivePhotoOf(tx: Tx, findingId: string): Promise<{ id: string } | undefined> {
  const [photo] = await tx
    .select({ id: inspectionMedia.id })
    .from(inspectionMedia)
    .where(
      and(
        eq(inspectionMedia.findingId, findingId),
        eq(inspectionMedia.kind, 'photo'),
        isNull(inspectionMedia.deletedAt),
      ),
    )
    .limit(1)
  return photo
}

/* ------------------------------------------------------ GL-06 review moves */

/** The live finding, `FOR UPDATE`, under the caller's own RLS. */
export async function lockFinding(tx: Tx, id: string): Promise<FindingRow | undefined> {
  const [row] = await tx
    .select()
    .from(inspectionFindings)
    .where(and(eq(inspectionFindings.id, id), isNull(inspectionFindings.deletedAt)))
    .limit(1)
    .for('update')
  return row
}

/** Writes the move, guarded on the status and version just read. `undefined`
 *  when the guard did not match. */
export async function updateFindingGuarded(
  tx: Tx,
  before: Pick<FindingRow, 'id' | 'version' | 'reviewStatus'>,
  values: Partial<typeof inspectionFindings.$inferInsert>,
): Promise<FindingRow | undefined> {
  const [after] = await tx
    .update(inspectionFindings)
    .set(values)
    .where(
      and(
        eq(inspectionFindings.id, before.id),
        eq(inspectionFindings.version, before.version),
        eq(inspectionFindings.reviewStatus, before.reviewStatus),
      ),
    )
    .returning()
  return after
}

/* ------------------------------------------------------------- estimates */

/** The live estimate, `FOR UPDATE`. */
export async function lockEstimate(tx: Tx, estimateId: string): Promise<EstimateRow | undefined> {
  const [estimate] = await tx
    .select()
    .from(estimates)
    .where(and(eq(estimates.id, estimateId), isNull(estimates.deletedAt)))
    .limit(1)
    .for('update')
  return estimate
}

export function liveEstimateLines(tx: Tx, estimateId: string): Promise<EstimateLineRow[]> {
  return tx
    .select()
    .from(estimateLines)
    .where(and(eq(estimateLines.estimateId, estimateId), isNull(estimateLines.deletedAt)))
}

export async function insertEstimateLine(tx: Tx, values: typeof estimateLines.$inferInsert): Promise<void> {
  await tx.insert(estimateLines).values(values)
}

/** Writes the header, guarded on the version just read. `undefined` when the
 *  guard did not match. */
export async function updateEstimateGuarded(
  tx: Tx,
  estimate: Pick<EstimateRow, 'id' | 'version'>,
  values: Partial<typeof estimates.$inferInsert>,
): Promise<EstimateRow | undefined> {
  const [estimateAfter] = await tx
    .update(estimates)
    .set(values)
    .where(and(eq(estimates.id, estimate.id), eq(estimates.version, estimate.version)))
    .returning()
  return estimateAfter
}

/* ------------------------------------------------------------- summary */

/** The Vehicle Inspections tiles as one aggregate row. A job card with no
 *  `vehicle_id` counts by its label. A point marked not applicable is not a
 *  finding, so it is in no tile. The `org_id` predicate is the
 *  planner-side echo of RLS, never the boundary. */
export async function findingsSummary(tx: Tx, orgId: string) {
  const [row] = await tx
    .select({
      vehicles: sql<number>`count(distinct coalesce(${jobCards.vehicleId}, ${jobCards.vehicleLabel}))::int`,
      total: sql<number>`count(*)::int`,
      failed: sql<number>`count(*) filter (where ${inspectionFindings.severity} <> 'ok')::int`,
      unsafe: sql<number>`count(*) filter (where ${inspectionFindings.severity} = 'unsafe')::int`,
      awaitingReview: sql<number>`count(*) filter (where ${inspectionFindings.reviewStatus} in ('check_requested','supervisor_approved'))::int`,
    })
    .from(inspectionFindings)
    .innerJoin(jobCards, eq(jobCards.id, inspectionFindings.jobCardId))
    .where(
      and(
        eq(inspectionFindings.orgId, orgId),
        ne(inspectionFindings.severity, 'na'),
        isNull(inspectionFindings.deletedAt),
        isNull(jobCards.deletedAt),
      ),
    )
  return row
}

/* ------------------------------------------------- health-check report */

/** The report's findings. The `select()` never names `internal_note` or
 *  `recorded_by`, so neither ever reaches this process for this read. */
export function reportFindings(tx: Tx, jobCardId: string, customerOnly: boolean) {
  return tx
    .select({
      id: inspectionFindings.id,
      category: inspectionFindings.category,
      categoryAr: inspectionFindings.categoryAr,
      item: inspectionFindings.item,
      itemAr: inspectionFindings.itemAr,
      severity: inspectionFindings.severity,
      customerNote: inspectionFindings.customerNote,
    })
    .from(inspectionFindings)
    .where(
      and(
        eq(inspectionFindings.jobCardId, jobCardId),
        isNull(inspectionFindings.deletedAt),
        /* The report says what was found; a point that does not apply to the
         * vehicle found nothing. */
        ne(inspectionFindings.severity, 'na'),
        /* GL-06: a customer reads only what an advisor released. RLS
         * (`r_self`, drizzle/0131) is the boundary; this predicate is the
         * planner-side echo of it. Staff keep the full live report — the
         * workshop reads every finding (`jobcard-evidence.test.ts`). */
        customerOnly ? inArray(inspectionFindings.reviewStatus, [...CUSTOMER_VISIBLE_REVIEW_STATUSES]) : undefined,
      ),
    )
    .orderBy(asc(inspectionFindings.createdAt))
}

export function reportMedia(tx: Tx, jobCardId: string) {
  return tx
    .select({
      id: inspectionMedia.id,
      findingId: inspectionMedia.findingId,
      kind: inspectionMedia.kind,
      stage: inspectionMedia.stage,
      annotations: inspectionMedia.annotations,
    })
    .from(inspectionMedia)
    .where(and(eq(inspectionMedia.jobCardId, jobCardId), isNull(inspectionMedia.deletedAt)))
    .orderBy(asc(inspectionMedia.createdAt))
}
