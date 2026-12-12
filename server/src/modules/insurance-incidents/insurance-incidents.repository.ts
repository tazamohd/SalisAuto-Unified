/** Insurance cases: every query the case layer runs (NS7).
 *
 *  Each function takes the caller's `tx` — opened by `withTenant()`, so row
 *  level security already limits it to one tenant — and returns rows, or
 *  `undefined` when nothing matched. Deciding what a missing row means is
 *  the service's job (`insurance-incidents.service.ts`).
 *
 *  A reference (`ref`) is either the row id or its human document number
 *  (`INS-INC-…`, `INS-CLM-…`, a policy number); both are accepted wherever
 *  the old route accepted them.
 */
import { and, desc, eq, isNull, sql } from 'drizzle-orm'
import {
  insuranceCaseEvents,
  insuranceClaimSupplements,
  insuranceClaims,
  insuranceIncidentParties,
  insuranceIncidents,
  insurancePolicies,
  insuranceRepairAuthorizations,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type IncidentRecord = typeof insuranceIncidents.$inferSelect
export type IncidentPartyRecord = typeof insuranceIncidentParties.$inferSelect
export type ClaimRecord = typeof insuranceClaims.$inferSelect
export type PolicyRecord = typeof insurancePolicies.$inferSelect
export type CaseEventRecord = typeof insuranceCaseEvents.$inferSelect
export type RepairAuthorizationRecord = typeof insuranceRepairAuthorizations.$inferSelect
export type SupplementRecord = typeof insuranceClaimSupplements.$inferSelect

/* ──────────────────────────────────────────────────────────────── reads */

/** A live incident by id or incident number. */
export async function findIncident(tx: Tx, ref: string): Promise<IncidentRecord | undefined> {
  const [row] = await tx
    .select()
    .from(insuranceIncidents)
    .where(
      and(
        isNull(insuranceIncidents.deletedAt),
        sql`(${insuranceIncidents.id} = ${ref} or ${insuranceIncidents.incidentNumber} = ${ref})`,
      ),
    )
    .limit(1)
  return row
}

/** A live incident by id only (the link a claim carries). */
export async function findIncidentById(tx: Tx, id: string): Promise<IncidentRecord | undefined> {
  const [row] = await tx
    .select()
    .from(insuranceIncidents)
    .where(and(isNull(insuranceIncidents.deletedAt), eq(insuranceIncidents.id, id)))
    .limit(1)
  return row
}

/** A live claim by id or claim number; `forUpdate` locks the row. */
export async function findClaim(
  tx: Tx,
  ref: string,
  options: { forUpdate?: boolean } = {},
): Promise<ClaimRecord | undefined> {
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

/** A live policy by id or policy number. */
export async function findPolicy(tx: Tx, ref: string): Promise<PolicyRecord | undefined> {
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

/** The parties on an incident, ordered by role. */
export async function listIncidentParties(
  tx: Tx,
  incidentId: string,
): Promise<IncidentPartyRecord[]> {
  return tx
    .select()
    .from(insuranceIncidentParties)
    .where(
      and(
        isNull(insuranceIncidentParties.deletedAt),
        eq(insuranceIncidentParties.incidentId, incidentId),
      ),
    )
    .orderBy(insuranceIncidentParties.partyRole)
}

/** A claim's repair authorizations, newest first. */
export async function listClaimAuthorizations(
  tx: Tx,
  claimId: string,
): Promise<RepairAuthorizationRecord[]> {
  return tx
    .select()
    .from(insuranceRepairAuthorizations)
    .where(
      and(
        isNull(insuranceRepairAuthorizations.deletedAt),
        eq(insuranceRepairAuthorizations.claimId, claimId),
      ),
    )
    .orderBy(desc(insuranceRepairAuthorizations.authorizedAt))
}

/** A claim's supplements, oldest first. */
export async function listClaimSupplements(tx: Tx, claimId: string): Promise<SupplementRecord[]> {
  return tx
    .select()
    .from(insuranceClaimSupplements)
    .where(
      and(
        isNull(insuranceClaimSupplements.deletedAt),
        eq(insuranceClaimSupplements.claimId, claimId),
      ),
    )
    .orderBy(insuranceClaimSupplements.createdAt)
}

/** A claim's timeline, oldest first. */
export async function listClaimEvents(tx: Tx, claimId: string): Promise<CaseEventRecord[]> {
  return tx
    .select()
    .from(insuranceCaseEvents)
    .where(and(isNull(insuranceCaseEvents.deletedAt), eq(insuranceCaseEvents.claimId, claimId)))
    .orderBy(insuranceCaseEvents.createdAt)
}

/** Whether a live authorization with this id belongs to this claim. */
export async function authorizationBelongsToClaim(
  tx: Tx,
  authorizationId: string,
  claimId: string,
): Promise<boolean> {
  const [row] = await tx
    .select({ id: insuranceRepairAuthorizations.id })
    .from(insuranceRepairAuthorizations)
    .where(
      and(
        eq(insuranceRepairAuthorizations.id, authorizationId),
        eq(insuranceRepairAuthorizations.claimId, claimId),
        isNull(insuranceRepairAuthorizations.deletedAt),
      ),
    )
    .limit(1)
  return Boolean(row)
}

/** A live supplement by id. */
export async function findSupplement(tx: Tx, id: string): Promise<SupplementRecord | undefined> {
  const [row] = await tx
    .select()
    .from(insuranceClaimSupplements)
    .where(and(isNull(insuranceClaimSupplements.deletedAt), eq(insuranceClaimSupplements.id, id)))
    .limit(1)
  return row
}

/** Whether the claim still has a supplement waiting for the insurer. */
export async function hasPendingSupplement(tx: Tx, claimId: string): Promise<boolean> {
  const rows = await tx
    .select({ id: insuranceClaimSupplements.id })
    .from(insuranceClaimSupplements)
    .where(
      and(
        eq(insuranceClaimSupplements.claimId, claimId),
        eq(insuranceClaimSupplements.status, 'submitted'),
        isNull(insuranceClaimSupplements.deletedAt),
      ),
    )
    .limit(1)
  return rows.length > 0
}

/* ─────────────────────────────────────────────────────────────── writes */

export async function insertIncident(
  tx: Tx,
  values: typeof insuranceIncidents.$inferInsert,
): Promise<IncidentRecord | undefined> {
  const [row] = await tx.insert(insuranceIncidents).values(values).returning()
  return row
}

export async function insertIncidentParty(
  tx: Tx,
  values: typeof insuranceIncidentParties.$inferInsert,
): Promise<IncidentPartyRecord | undefined> {
  const [row] = await tx.insert(insuranceIncidentParties).values(values).returning()
  return row
}

export async function insertClaim(
  tx: Tx,
  values: typeof insuranceClaims.$inferInsert,
): Promise<ClaimRecord | undefined> {
  const [row] = await tx.insert(insuranceClaims).values(values).returning()
  return row
}

export async function insertCaseEvent(
  tx: Tx,
  values: typeof insuranceCaseEvents.$inferInsert,
): Promise<CaseEventRecord | undefined> {
  const [row] = await tx.insert(insuranceCaseEvents).values(values).returning()
  return row
}

/** A new authorization, stamped `authorizedAt = now()` by the database. */
export async function insertAuthorization(
  tx: Tx,
  values: Omit<typeof insuranceRepairAuthorizations.$inferInsert, 'authorizedAt'>,
): Promise<RepairAuthorizationRecord | undefined> {
  const [row] = await tx
    .insert(insuranceRepairAuthorizations)
    .values({ ...values, authorizedAt: sql`now()` })
    .returning()
  return row
}

/** Marks the claim's live authorization(s) superseded. */
export async function supersedeLiveAuthorizations(
  tx: Tx,
  claimId: string,
  userId: string,
): Promise<void> {
  await tx
    .update(insuranceRepairAuthorizations)
    .set({ status: 'superseded', updatedBy: userId })
    .where(
      and(
        eq(insuranceRepairAuthorizations.claimId, claimId),
        eq(insuranceRepairAuthorizations.status, 'authorized'),
      ),
    )
}

export async function insertSupplement(
  tx: Tx,
  values: typeof insuranceClaimSupplements.$inferInsert,
): Promise<SupplementRecord | undefined> {
  const [row] = await tx.insert(insuranceClaimSupplements).values(values).returning()
  return row
}

/** Records the insurer's response, stamped `respondedAt = now()`, only if
 *  the supplement is still at `version`. */
export async function recordSupplementResponse(
  tx: Tx,
  id: string,
  version: number,
  fields: {
    status: string
    insurerResponse: string
    respondedBy: string
    responseNotes: string | null
    amountHalalas: number
  },
): Promise<SupplementRecord | undefined> {
  const [row] = await tx
    .update(insuranceClaimSupplements)
    .set({ ...fields, respondedAt: sql`now()`, updatedBy: fields.respondedBy })
    .where(
      and(eq(insuranceClaimSupplements.id, id), eq(insuranceClaimSupplements.version, version)),
    )
    .returning()
  return row
}

/** Sets the "next action" line the case summary reads. */
export async function setClaimNextAction(
  tx: Tx,
  claimId: string,
  nextAction: string,
  userId: string,
): Promise<void> {
  await tx
    .update(insuranceClaims)
    .set({ nextAction, updatedBy: userId })
    .where(eq(insuranceClaims.id, claimId))
}
