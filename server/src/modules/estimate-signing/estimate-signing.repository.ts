/** Estimate signing beside the texted code: the queries that only these paths
 *  need — the on-behalf signer's name and the signature stamp. Loading and
 *  locking the estimate and listing its live lines are the OTP path's own
 *  queries (`modules/estimate-otp/estimate-otp.repository.ts`).
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`).
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import { estimates, users } from '../../db/schema'
import type { Tx } from '../../db/tenant'

/** The display name of an account of this organization. */
export async function findUserName(tx: Tx, orgId: string, userId: string): Promise<string | null> {
  const [row] = await tx
    .select({ name: users.name })
    .from(users)
    .where(and(eq(users.id, userId), eq(users.orgId, orgId)))
    .limit(1)
  return row?.name ?? null
}

export interface SignatureStamp {
  channel: string
  challengeId: string | null
  /** Who signed for the customer, why, and how the customer said yes — all
   *  null unless the channel is `staff_on_behalf` (0183's CHECK). */
  signedByUserId: string | null
  signedByName: string | null
  note: string | null
  method: string | null
  updatedBy: string
}

/** Writes the signature columns on an estimate nobody has signed yet. Returns
 *  nothing when a signature already stands: an alternative never overwrites
 *  one. */
export async function stampUnsigned(
  tx: Tx,
  estimateId: string,
  stamp: SignatureStamp,
): Promise<{ signedAt: Date | null } | undefined> {
  const [row] = await tx
    .update(estimates)
    .set({
      customerSignedAt: sql`now()`,
      customerSignatureChannel: stamp.channel,
      customerSignatureChallengeId: stamp.challengeId,
      customerSignedByUserId: stamp.signedByUserId,
      customerSignedByName: stamp.signedByName,
      customerSignatureNote: stamp.note,
      customerSignatureMethod: stamp.method,
      updatedBy: stamp.updatedBy,
    })
    .where(and(eq(estimates.id, estimateId), isNull(estimates.customerSignedAt)))
    .returning({ signedAt: estimates.customerSignedAt })
  return row
}
