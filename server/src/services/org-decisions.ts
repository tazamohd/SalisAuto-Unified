/** Reading the organization's own configuration (`org_decisions`).
 *
 *  `routes/org-decisions.ts` serves and edits the keys; everything else — other
 *  routes, accounting periods, the gate pass — reads one through here, so a
 *  lower layer never has to import a route file to learn a setting. */
import { and, eq } from 'drizzle-orm'
import { ORG_DECISIONS, type OrgDecisionKey, type OrgDecisionValue } from '@salis/contract'
import { orgDecisions } from '../db/schema'
import type { Tx } from '../db/tenant'

/** The organization's value for `key`, or `null` when it has not set one.
 *  Runs inside the caller's tenant transaction, so RLS scopes it. A stored
 *  value that no longer satisfies the key's schema (the catalog tightened
 *  after it was written) also reads as `null` rather than as a value the
 *  current code would refuse to accept. */
export async function readOrgDecision<K extends OrgDecisionKey>(
  tx: Tx,
  orgId: string,
  key: K,
): Promise<OrgDecisionValue<K> | null> {
  const [row] = await tx
    .select({ value: orgDecisions.value })
    .from(orgDecisions)
    .where(and(eq(orgDecisions.orgId, orgId), eq(orgDecisions.key, key)))
    .limit(1)
  if (!row) return null
  const parsed = ORG_DECISIONS[key].schema.safeParse(row.value)
  return parsed.success ? (parsed.data as OrgDecisionValue<K>) : null
}
