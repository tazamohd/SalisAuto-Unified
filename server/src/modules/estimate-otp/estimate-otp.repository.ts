/** Estimate-approval OTP: every query behind a customer's SMS signature on an
 *  estimate — loading the estimate, the customer's phone on record, keeping
 *  the signature artefact, stamping the signature, and the live lines it
 *  accepts.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. The OTP challenge itself
 *  is auth-plane material and is not read or written here (`auth/otp.ts`).
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import { approvalEvidence, customers, estimateLines, estimates, organizations } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type EstimateRow = typeof estimates.$inferSelect

/** One live estimate by id or code. */
export async function findEstimate(tx: Tx, ref: string): Promise<EstimateRow | undefined> {
  const [row] = await tx
    .select()
    .from(estimates)
    .where(and(isNull(estimates.deletedAt), sql`(${estimates.id} = ${ref} or ${estimates.code} = ${ref})`))
    .limit(1)
  return row
}

/** The phone of a live customer, under RLS. */
export async function findCustomerPhone(tx: Tx, customerId: string): Promise<{ phone: string | null } | undefined> {
  const [row] = await tx
    .select({ phone: customers.phone })
    .from(customers)
    .where(and(eq(customers.id, customerId), isNull(customers.deletedAt)))
    .limit(1)
  return row
}

/** The name a workshop trades under. */
export async function findWorkshopName(tx: Tx, orgId: string): Promise<string | undefined> {
  const [row] = await tx.select({ name: organizations.name }).from(organizations).where(eq(organizations.id, orgId)).limit(1)
  return row?.name
}

/** One live estimate by id, locked for the rest of the transaction, so two
 *  Approve presses on the same screen cannot both write. */
export async function lockLiveEstimate(tx: Tx, estimateId: string): Promise<EstimateRow | undefined> {
  const [row] = await tx
    .select()
    .from(estimates)
    .where(and(eq(estimates.id, estimateId), isNull(estimates.deletedAt)))
    .limit(1)
    .for('update')
  return row
}

export type ApprovalEvidenceInsert = typeof approvalEvidence.$inferInsert

/** The signature artefact itself, on the append-only evidence table (0011). */
export async function insertApprovalEvidence(tx: Tx, row: ApprovalEvidenceInsert): Promise<void> {
  await tx.insert(approvalEvidence).values(row)
}

/** Writes the signature columns, and only those, back to the estimate. */
export async function stampSignature(
  tx: Tx,
  estimateId: string,
  challengeId: string,
  userId: string,
): Promise<{ signedAt: Date | null } | undefined> {
  const [stamp] = await tx
    .update(estimates)
    .set({
      customerSignedAt: sql`now()`,
      customerSignatureChannel: 'sms',
      customerSignatureChallengeId: challengeId,
      /* A restamp by the customer's own code replaces a signature staff
       * recorded on their behalf, so the who/why of that one goes too
       * (0187's CHECK pairs them with `staff_on_behalf` only). */
      customerSignedByUserId: null,
      customerSignatureNote: null,
      customerSignatureMethod: null,
      customerSignedByName: null,
      updatedBy: userId,
    })
    .where(eq(estimates.id, estimateId))
    .returning({ signedAt: estimates.customerSignedAt })
  return stamp
}

/** The ids of an estimate's live lines. */
export function listLiveLineIds(tx: Tx, estimateId: string) {
  return tx
    .select({ id: estimateLines.id })
    .from(estimateLines)
    .where(and(eq(estimateLines.estimateId, estimateId), isNull(estimateLines.deletedAt)))
}
