/** Accounting settings: the queries behind the organization's default
 *  accounts — its one `company_accounting_settings` row, the update to it, and
 *  the chart-of-accounts rows the mapped roles point at.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. RLS confines every one
 *  to the caller's organization.
 */
import { and, eq, inArray, isNull } from 'drizzle-orm'
import { chartOfAccounts, companyAccountingSettings } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type AccountingSettingsRow = typeof companyAccountingSettings.$inferSelect

/** The organization's row; `lock` takes it FOR UPDATE. */
export async function findLiveSettings(tx: Tx, orgId: string, lock = false): Promise<AccountingSettingsRow | undefined> {
  const query = tx
    .select()
    .from(companyAccountingSettings)
    .where(and(eq(companyAccountingSettings.orgId, orgId), isNull(companyAccountingSettings.deletedAt)))
    .limit(1)
  const [row] = lock ? await query.for('update') : await query
  return row
}

export async function updateSettings(
  tx: Tx,
  id: string,
  changes: Record<string, string | null>,
  userId: string,
): Promise<AccountingSettingsRow | undefined> {
  const [after] = await tx
    .update(companyAccountingSettings)
    .set({ ...changes, updatedBy: userId })
    .where(eq(companyAccountingSettings.id, id))
    .returning()
  return after
}

/** The code and names of the given accounts of the organization's chart. */
export function listAccountLabels(tx: Tx, orgId: string, ids: readonly string[]) {
  return tx
    .select({
      id: chartOfAccounts.id,
      code: chartOfAccounts.code,
      name: chartOfAccounts.name,
      nameAr: chartOfAccounts.nameAr,
    })
    .from(chartOfAccounts)
    .where(and(eq(chartOfAccounts.orgId, orgId), inArray(chartOfAccounts.id, [...ids])))
}
