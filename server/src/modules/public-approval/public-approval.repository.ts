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
import { approvalLinks, customers, declinedJobs, estimateLines, estimates, users, vehicles } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type EstimateRow = typeof estimates.$inferSelect
export type EstimateLineRow = typeof estimateLines.$inferSelect
export type EstimatePatch = Partial<typeof estimates.$inferInsert>
export type DeclinedJobInsert = typeof declinedJobs.$inferInsert

/* ------------------------------------------------------------ /quote */

export async function findEstimateDiscount(tx: Tx, estimateId: string) {
  const [row] = await tx
    .select({ id: estimates.id, discountHalalas: estimates.discountHalalas })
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

export async function findCustomer(tx: Tx, customerId: string) {
  const [row] = await tx
    .select({ name: customers.name, phone: customers.phone })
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
