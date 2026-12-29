/** The public approval link: every query behind the customer's approval page
 *  (`GET`, `/quote`, `/request-otp`, `/verify-otp`, `/sign`).
 *
 *  Each function takes the caller's `tx`, already moved to the link's own
 *  tenant context by the service, and returns rows, or `undefined` when
 *  nothing matched. The token lookup itself (`approval_links` by hash) is not
 *  here: it lives in `services/approval-link-service.ts`, which the staff side
 *  shares.
 */
import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import { CUSTOMER_VISIBLE_REVIEW_STATUSES } from '@salis/contract'
import {
  approvalEvidence,
  approvalLinks,
  customers,
  declinedJobs,
  estimateLines,
  estimates,
  inspectionFindings,
  inspectionMedia,
  jobCards,
  organizations,
  users,
  vehicles,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type EstimateRow = typeof estimates.$inferSelect
export type EstimateLineRow = typeof estimateLines.$inferSelect
export type EstimatePatch = Partial<typeof estimates.$inferInsert>
export type DeclinedJobInsert = typeof declinedJobs.$inferInsert

/* ------------------------------------------------------------ /quote */

export async function findEstimateDiscount(tx: Tx, estimateId: string) {
  const [row] = await tx
    .select({ id: estimates.id, discountHalalas: estimates.discountHalalas, totalHalalas: estimates.totalHalalas })
    .from(estimates)
    .where(eq(estimates.id, estimateId))
    .limit(1)
  return row
}

export function listLivePricedLines(tx: Tx, estimateId: string) {
  return tx
    .select({ id: estimateLines.id, qty: estimateLines.qty, unitPriceHalalas: estimateLines.unitPriceHalalas })
    .from(estimateLines)
    .where(and(eq(estimateLines.estimateId, estimateId), isNull(estimateLines.deletedAt)))
}

/* ---------------------------------------------------------- GET estimate */

export async function findEstimateForPage(tx: Tx, estimateId: string) {
  const [row] = await tx
    .select({
      id: estimates.id,
      code: estimates.code,
      version: estimates.version,
      status: estimates.status,
      subtotalHalalas: estimates.subtotalHalalas,
      taxHalalas: estimates.taxHalalas,
      discountHalalas: estimates.discountHalalas,
      totalHalalas: estimates.totalHalalas,
      notes: estimates.notes,
      validUntil: estimates.validUntil,
      customerId: estimates.customerId,
      customerName: estimates.customerName,
      vehicleLabel: estimates.vehicleLabel,
      vehicleId: estimates.vehicleId,
      jobCardId: estimates.jobCardId,
    })
    .from(estimates)
    .where(sql`estimates.id = ${estimateId}`)
    .limit(1)
  return row
}

export function listPageLines(tx: Tx, estimateId: string) {
  return tx
    .select({
      id: estimateLines.id,
      description: estimateLines.description,
      descriptionAr: estimateLines.descriptionAr,
      kind: estimateLines.kind,
      qty: estimateLines.qty,
      unitPriceHalalas: estimateLines.unitPriceHalalas,
      sort: estimateLines.sort,
    })
    .from(estimateLines)
    .where(sql`${estimateLines.estimateId} = ${estimateId} and ${estimateLines.deletedAt} is null`)
    .orderBy(estimateLines.sort)
}

/** The inspection findings behind these estimate lines that the advisor has
 *  released to the customer. The columns are named one by one: the internal
 *  note, the supervisor's note and who recorded it never leave this query. */
export function listReleasedFindings(tx: Tx, lineIds: string[]) {
  return tx
    .select({
      id: inspectionFindings.id,
      estimateLineId: inspectionFindings.estimateLineId,
      item: inspectionFindings.item,
      itemAr: inspectionFindings.itemAr,
      severity: inspectionFindings.severity,
      customerNote: inspectionFindings.customerNote,
      measurements: inspectionFindings.measurements,
    })
    .from(inspectionFindings)
    .where(
      and(
        inArray(inspectionFindings.estimateLineId, lineIds),
        inArray(inspectionFindings.reviewStatus, [...CUSTOMER_VISIBLE_REVIEW_STATUSES]),
        isNull(inspectionFindings.deletedAt),
      ),
    )
    .orderBy(inspectionFindings.createdAt, inspectionFindings.id)
}

/** The photos taken when these findings were found. Photos of the finished
 *  repair (`after`) are not what the customer is deciding on. */
export function listFindingPhotos(tx: Tx, findingIds: string[]) {
  return tx
    .select({ id: inspectionMedia.id, findingId: inspectionMedia.findingId })
    .from(inspectionMedia)
    .where(
      and(
        inArray(inspectionMedia.findingId, findingIds),
        eq(inspectionMedia.kind, 'photo'),
        eq(inspectionMedia.stage, 'before'),
        isNull(inspectionMedia.deletedAt),
      ),
    )
    .orderBy(inspectionMedia.createdAt, inspectionMedia.id)
}

/** One photo's stored file, only when the photo belongs to a released finding
 *  on a live line of this estimate. */
export async function findPhotoFile(tx: Tx, estimateId: string, photoId: string) {
  const [row] = await tx
    .select({ storageKey: inspectionMedia.storageKey, mimeType: inspectionMedia.mimeType })
    .from(inspectionMedia)
    .innerJoin(inspectionFindings, eq(inspectionFindings.id, inspectionMedia.findingId))
    .innerJoin(estimateLines, eq(estimateLines.id, inspectionFindings.estimateLineId))
    .where(
      and(
        eq(inspectionMedia.id, photoId),
        eq(inspectionMedia.kind, 'photo'),
        eq(inspectionMedia.stage, 'before'),
        isNull(inspectionMedia.deletedAt),
        inArray(inspectionFindings.reviewStatus, [...CUSTOMER_VISIBLE_REVIEW_STATUSES]),
        isNull(inspectionFindings.deletedAt),
        eq(estimateLines.estimateId, estimateId),
        isNull(estimateLines.deletedAt),
      ),
    )
    .limit(1)
  return row
}

export async function findJobCode(tx: Tx, jobCardId: string): Promise<string | null> {
  const [row] = await tx
    .select({ code: jobCards.code })
    .from(jobCards)
    .where(and(eq(jobCards.id, jobCardId), isNull(jobCards.deletedAt)))
    .limit(1)
  return row?.code ?? null
}

export async function findCustomer(tx: Tx, customerId: string) {
  const [row] = await tx
    .select({ name: customers.name })
    .from(customers)
    .where(sql`${customers.id} = ${customerId} and ${customers.deletedAt} is null`)
    .limit(1)
  return row
}

export async function findVehicle(tx: Tx, vehicleId: string) {
  const [row] = await tx
    .select({ makeModel: vehicles.makeModel, plate: vehicles.plate })
    .from(vehicles)
    .where(sql`${vehicles.id} = ${vehicleId} and ${vehicles.deletedAt} is null`)
    .limit(1)
  return row
}

export async function findUserName(tx: Tx, userId: string) {
  const [row] = await tx
    .select({ name: users.name })
    .from(users)
    .where(sql`${users.id} = ${userId} and ${users.deletedAt} is null`)
    .limit(1)
  return row
}

/* ---------------------------------------------------------------- OTP */

/** The phone of the estimate's customer, when the customer is live. */
export async function findCustomerPhone(tx: Tx, estimateId: string) {
  const [row] = await tx
    .select({ phone: customers.phone })
    .from(customers)
    .innerJoin(estimates, sql`${estimates.customerId} = ${customers.id}`)
    .where(sql`${estimates.id} = ${estimateId} and ${customers.deletedAt} is null`)
    .limit(1)
  return row
}

/** The name a workshop trades under. */
export async function findWorkshopName(tx: Tx, orgId: string): Promise<string | undefined> {
  const [row] = await tx.select({ name: organizations.name }).from(organizations).where(eq(organizations.id, orgId)).limit(1)
  return row?.name
}

export async function setSignatureChallenge(tx: Tx, linkId: string, challengeId: string): Promise<void> {
  await tx
    .update(approvalLinks)
    .set({ signatureChallengeId: challengeId, updatedBy: null })
    .where(eq(approvalLinks.id, linkId))
}

/* --------------------------------------------------------------- /sign */

export async function lockEstimate(tx: Tx, estimateId: string): Promise<EstimateRow | undefined> {
  const [row] = await tx
    .select()
    .from(estimates)
    .where(eq(estimates.id, estimateId))
    .limit(1)
    .for('update')
  return row
}

/** When and how a link was spent, read afresh. */
export async function findLinkUse(tx: Tx, linkId: string) {
  const [row] = await tx
    .select({ usedAt: approvalLinks.usedAt, action: approvalLinks.consumedByAction })
    .from(approvalLinks)
    .where(eq(approvalLinks.id, linkId))
    .limit(1)
  return row
}

/** The answer a spent link recorded: what the customer sent, and nothing about
 *  the estimate, which may have moved on since. */
export async function findRecordedAnswer(tx: Tx, linkId: string) {
  const [row] = await tx
    .select({
      evidenceId: approvalEvidence.id,
      action: approvalEvidence.action,
      acceptedLineIds: approvalEvidence.acceptedLineIds,
      reason: approvalEvidence.reason,
      signatureShape: approvalEvidence.signatureShape,
      signatureSvgPath: approvalEvidence.signatureSvgPath,
      fullName: approvalEvidence.fullName,
    })
    .from(approvalEvidence)
    .where(eq(approvalEvidence.approvalLinkId, linkId))
    .limit(1)
  return row
}

/** The reason codes a decline was filed under. The evidence row does not keep
 *  the code; the declined lines written with it do, and one transaction gives
 *  them all the same `created_at`. */
export async function listDeclineCodes(tx: Tx, evidenceId: string): Promise<string[]> {
  const rows = await tx
    .selectDistinct({ code: declinedJobs.reasonCategory })
    .from(declinedJobs)
    .innerJoin(
      approvalEvidence,
      and(
        eq(approvalEvidence.estimateId, declinedJobs.estimateId),
        eq(approvalEvidence.createdAt, declinedJobs.createdAt),
      ),
    )
    .where(eq(approvalEvidence.id, evidenceId))
  return rows.map((row) => row.code)
}

export function listLiveLines(tx: Tx, estimateId: string): Promise<EstimateLineRow[]> {
  return tx
    .select()
    .from(estimateLines)
    .where(and(eq(estimateLines.estimateId, estimateId), isNull(estimateLines.deletedAt)))
    .orderBy(estimateLines.sort)
}

/** Which of these lines already have a live `declined` row. */
export function listTrackedDeclines(tx: Tx, lineIds: string[]) {
  return tx
    .select({ estimateLineId: declinedJobs.estimateLineId })
    .from(declinedJobs)
    .where(
      and(
        eq(declinedJobs.status, 'declined'),
        isNull(declinedJobs.deletedAt),
        inArray(declinedJobs.estimateLineId, lineIds),
      ),
    )
}

export async function insertDeclinedJob(tx: Tx, row: DeclinedJobInsert): Promise<void> {
  await tx.insert(declinedJobs).values(row)
}

/** Soft-deletes the given lines of one estimate. */
export async function retireLines(
  tx: Tx,
  estimateId: string,
  lineIds: string[],
  updatedBy: string | null,
): Promise<void> {
  await tx
    .update(estimateLines)
    .set({ deletedAt: new Date(), updatedBy })
    .where(and(eq(estimateLines.estimateId, estimateId), inArray(estimateLines.id, lineIds)))
}

export async function updateEstimate(tx: Tx, estimateId: string, patch: EstimatePatch) {
  const [row] = await tx
    .update(estimates)
    .set(patch)
    .where(eq(estimates.id, estimateId))
    .returning({ status: estimates.status, totalHalalas: estimates.totalHalalas })
  return row
}

export async function markEstimateRejected(tx: Tx, estimateId: string, updatedBy: string | null) {
  const [row] = await tx
    .update(estimates)
    .set({ status: 'rejected', updatedBy })
    .where(eq(estimates.id, estimateId))
    .returning({ status: estimates.status })
  return row
}
