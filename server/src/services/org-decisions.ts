/** Reading the organization's own configuration (`org_decisions`).
 *
 *  `routes/org-decisions.ts` serves and edits the keys; everything else — other
 *  routes, accounting periods, the gate pass — reads one through here, so a
 *  lower layer never has to import a route file to learn a setting. */
import { and, eq, isNull } from 'drizzle-orm'
import {
  ORG_DECISIONS,
  type OrgDecisionKey,
  type OrgDecisionValue,
  type PaymentTermLike,
  type PaymentTermLine,
} from '@salis/contract'
import { orgDecisions, paymentTerms } from '../db/schema'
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

/** The organization's own default payment term, with the lines an invoice's due
 *  date is computed from — the answer D-002 (`finance.defaultPaymentTermsDays`)
 *  gives.
 *
 *  Null when the organization has not set one, and null when the term it named
 *  is no longer one of the organization's active terms: a retired term must
 *  not date an invoice, so the setting reads as unset rather than as a pointer
 *  to nothing. */
export async function readDefaultPaymentTerm(tx: Tx, orgId: string): Promise<PaymentTermLike | null> {
  const termId = await readOrgDecision(tx, orgId, 'finance.defaultPaymentTermsDays')
  if (!termId) return null
  const [row] = await tx
    .select({ lines: paymentTerms.lines })
    .from(paymentTerms)
    .where(
      and(
        eq(paymentTerms.orgId, orgId),
        eq(paymentTerms.id, termId),
        eq(paymentTerms.active, true),
        isNull(paymentTerms.deletedAt),
      ),
    )
    .limit(1)
  if (!row) return null
  return { lines: row.lines as PaymentTermLine[] }
}
