/** Insurance claims: every query behind submitting, approving, rejecting and
 *  paying a claim, and the policy, incident and case-timeline rows those
 *  actions read or write.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so row
 *  level security already limits it to the caller's tenant) and returns rows,
 *  or `undefined` when nothing matched. A claim or policy reference (`ref`) is
 *  its id or its number.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import { nextDocumentCode } from '../../db/document-sequences'
import { insuranceCaseEvents, insuranceClaims, insuranceIncidents, insurancePolicies } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type ClaimRow = typeof insuranceClaims.$inferSelect
export type PolicyRow = typeof insurancePolicies.$inferSelect
export type ClaimInsert = typeof insuranceClaims.$inferInsert
export type CaseEventInsert = typeof insuranceCaseEvents.$inferInsert

/* ─────────────────────────────────────────────────────────────── claims */

/** A live claim by id or claim number. With `forUpdate` the row is locked for
 *  the transition that follows. */
export async function findClaim(
  tx: Tx,
  ref: string,
  options: { forUpdate?: boolean } = {},
): Promise<ClaimRow | undefined> {
  const base = tx
    .select()
    .from(insuranceClaims)
    .where(
      and(
        isNull(insuranceClaims.deletedAt),
        sql`(${insuranceClaims.id} = ${ref} or ${insuranceClaims.claimNumber} = ${ref})`,
      ),
    )
    .limit(1)
  const rows = options.forUpdate ? await base.for('update') : await base
  return rows[0]
}

/** The next `INS-CLM-NNNN` in the organization, from the org-wide
 *  `document_sequences` counter rather than a branch-narrowed `count(*)`. */
export async function nextClaimNumber(tx: Tx): Promise<string> {
  return nextDocumentCode(tx, 'INS-CLM', { yearly: false })
}

export async function insertClaim(tx: Tx, values: ClaimInsert): Promise<ClaimRow | undefined> {
  const [row] = await tx.insert(insuranceClaims).values(values).returning()
  return row
}

/** Version-checked: `undefined` when the claim changed since it was loaded. */
export async function markApproved(
  tx: Tx,
  claim: Pick<ClaimRow, 'id' | 'version'>,
  values: Pick<ClaimInsert, 'amountApprovedHalalas' | 'approvedBy' | 'coverageStatus' | 'nextAction' | 'updatedBy'>,
): Promise<ClaimRow | undefined> {
  const [row] = await tx
    .update(insuranceClaims)
    .set({
      status: 'approved',
      amountApprovedHalalas: values.amountApprovedHalalas,
      approvedBy: values.approvedBy,
      approvedAt: sql`now()`,
      ...(values.coverageStatus ? { coverageStatus: values.coverageStatus } : {}),
      ...(values.nextAction ? { nextAction: values.nextAction } : {}),
      updatedBy: values.updatedBy,
    })
    .where(and(eq(insuranceClaims.id, claim.id), eq(insuranceClaims.version, claim.version)))
    .returning()
  return row
}

/** Version-checked: `undefined` when the claim changed since it was loaded. */
export async function markRejected(
  tx: Tx,
  claim: Pick<ClaimRow, 'id' | 'version'>,
  updatedBy: string,
): Promise<ClaimRow | undefined> {
  const [row] = await tx
    .update(insuranceClaims)
    .set({ status: 'rejected', updatedBy })
    .where(and(eq(insuranceClaims.id, claim.id), eq(insuranceClaims.version, claim.version)))
    .returning()
  return row
}

/** Version-checked: `undefined` when the claim changed since it was loaded. */
export async function markPaid(
  tx: Tx,
  claim: Pick<ClaimRow, 'id' | 'version'>,
  updatedBy: string,
): Promise<ClaimRow | undefined> {
  const [row] = await tx
    .update(insuranceClaims)
    .set({ status: 'paid', paidAt: sql`now()`, updatedBy })
    .where(and(eq(insuranceClaims.id, claim.id), eq(insuranceClaims.version, claim.version)))
    .returning()
  return row
}

/* ───────────────────────────────────────────── policies, incidents, events */

/** A live policy by id or policy number. */
export async function findPolicy(tx: Tx, ref: string): Promise<PolicyRow | undefined> {
  const [row] = await tx
    .select()
    .from(insurancePolicies)
    .where(
      and(
        isNull(insurancePolicies.deletedAt),
        sql`(${insurancePolicies.id} = ${ref} or ${insurancePolicies.policyNumber} = ${ref})`,
      ),
    )
    .limit(1)
  return row
}

/** A live incident by id; only its id is read. */
export async function findIncident(tx: Tx, id: string): Promise<{ id: string } | undefined> {
  const rows = await tx
    .select({ id: insuranceIncidents.id })
    .from(insuranceIncidents)
    .where(and(isNull(insuranceIncidents.deletedAt), eq(insuranceIncidents.id, id)))
    .limit(1)
  return rows[0]
}

export async function insertCaseEvent(tx: Tx, values: CaseEventInsert): Promise<void> {
  await tx.insert(insuranceCaseEvents).values(values)
}
