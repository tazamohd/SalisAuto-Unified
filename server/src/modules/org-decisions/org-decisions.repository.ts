/** Org decisions: every query behind the organization's own configuration
 *  (`org_decisions`, `drizzle/0066_org_decisions.sql`).
 *
 *  Each function takes the caller's `tx` — opened by `withTenant()`, so row
 *  level security already limits it to the caller's organization — and returns
 *  rows, or `undefined` when nothing matched. Other code reads one key through
 *  `readOrgDecision` (`services/org-decisions.ts`), not through here.
 */
import { and, eq, isNull } from 'drizzle-orm'
import { orgDecisions, paymentTerms } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type StoredDecisionRow = typeof orgDecisions.$inferSelect

export function listForOrg(tx: Tx, orgId: string): Promise<StoredDecisionRow[]> {
  return tx.select().from(orgDecisions).where(eq(orgDecisions.orgId, orgId))
}

export async function findByKey(tx: Tx, orgId: string, key: string): Promise<StoredDecisionRow | undefined> {
  const [row] = await tx
    .select()
    .from(orgDecisions)
    .where(and(eq(orgDecisions.orgId, orgId), eq(orgDecisions.key, key)))
    .limit(1)
  return row
}

export async function updateValue(
  tx: Tx,
  id: string,
  values: { value: unknown; updatedAt: Date; updatedBy: string },
): Promise<StoredDecisionRow | undefined> {
  const [row] = await tx.update(orgDecisions).set(values).where(eq(orgDecisions.id, id)).returning()
  return row
}

export async function insertDecision(
  tx: Tx,
  values: typeof orgDecisions.$inferInsert,
): Promise<StoredDecisionRow | undefined> {
  const [row] = await tx.insert(orgDecisions).values(values).returning()
  return row
}

/** Whether `id` names an active payment term this organization keeps
 *  (`payment_terms`, finance F1-05). Used to check D-002
 *  (`finance.defaultPaymentTermsDays`) before storing it: the setting names
 *  one of the organization's existing terms, not an arbitrary id. */
export async function paymentTermExists(tx: Tx, orgId: string, id: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: paymentTerms.id })
    .from(paymentTerms)
    .where(
      and(
        eq(paymentTerms.orgId, orgId),
        eq(paymentTerms.id, id),
        eq(paymentTerms.active, true),
        isNull(paymentTerms.deletedAt),
      ),
    )
    .limit(1)
  return row !== undefined
}

/** Deletes the key's row and returns what it held. */
export async function deleteByKey(tx: Tx, orgId: string, key: string): Promise<StoredDecisionRow | undefined> {
  const [row] = await tx
    .delete(orgDecisions)
    .where(and(eq(orgDecisions.orgId, orgId), eq(orgDecisions.key, key)))
    .returning()
  return row
}
