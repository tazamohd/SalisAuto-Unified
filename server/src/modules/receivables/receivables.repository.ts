/** Receivables reports: the lookups behind the partner ledger — the partner
 *  it is asked for and the account it is narrowed to. The aging and ledger
 *  arithmetic itself lives in `accounting/aging.ts`.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. RLS confines every one
 *  to the caller's organization.
 */
import { and, eq, isNull } from 'drizzle-orm'
import { chartOfAccounts, partners } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export async function findLivePartner(tx: Tx, id: string): Promise<{ id: string; name: string } | undefined> {
  const [partner] = await tx
    .select({ id: partners.id, name: partners.name })
    .from(partners)
    .where(and(eq(partners.id, id), isNull(partners.deletedAt)))
    .limit(1)
  return partner
}

export async function findLiveAccountReconcile(
  tx: Tx,
  id: string,
): Promise<{ id: string; reconcile: boolean } | undefined> {
  const [account] = await tx
    .select({ id: chartOfAccounts.id, reconcile: chartOfAccounts.reconcile })
    .from(chartOfAccounts)
    .where(and(eq(chartOfAccounts.id, id), isNull(chartOfAccounts.deletedAt)))
    .limit(1)
  return account
}
