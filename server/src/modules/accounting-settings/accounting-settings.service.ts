/** Accounting settings rules: the on-demand seed of an organization's
 *  default accounts, the view of each posting role and the account it maps
 *  to, and the update — every id a live account of the chart — with its
 *  audit row.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route). Queries live in `accounting-settings.repository.ts`. The route has
 *  already checked the `accounting` grant and parsed the body before any of
 *  this runs; the "why" is written at the top of `routes/accounting-settings.ts`.
 */
import type { z } from 'zod'
import { ACCOUNT_ROLES, accountRoleSettingKey, type companyAccountingSettingsUpdate } from '@salis/contract'
import { assertCanHoldCredit, assertNotCreditAccount } from '../../accounting/customer-credit'
import { seedFinanceSetup } from '../../accounting/templates/seed-finance-setup'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { assertLiveAccounts } from '../../writers/journal-writers'
import { assertCreditAccountMovable } from '../customer-wallet/customer-wallet.service'
import * as repo from './accounting-settings.repository'
import type { AccountingSettingsRow } from './accounting-settings.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** The organization's settings row, seeded from the template first when it
 *  has none — the same on-demand seed `resolveAccounts` runs before the first
 *  posting. */
async function loadSettingsRow(tx: Tx, principal: Principal): Promise<AccountingSettingsRow> {
  let row = await repo.findLiveSettings(tx, principal.orgId)
  if (!row) {
    await seedFinanceSetup(tx, { orgId: principal.orgId, userId: principal.userId })
    row = await repo.findLiveSettings(tx, principal.orgId)
  }
  if (!row) throw new Error('company_accounting_settings: the row could not be created')
  return row
}

/** Each posting role with the account it maps to, plus the flat
 *  `<role>AccountId` keys a PATCH takes. */
async function settingsView(tx: Tx, row: AccountingSettingsRow) {
  const ids = ACCOUNT_ROLES.flatMap(({ role }) => {
    const id = row[accountRoleSettingKey(role)]
    return id ? [id] : []
  })
  const accounts = ids.length ? await repo.listAccountLabels(tx, row.orgId, ids) : []
  const byId = new Map(accounts.map((a) => [a.id, a]))
  const flat: Record<string, string | null> = {}
  const roles = ACCOUNT_ROLES.map(({ role, en, ar }) => {
    const id = row[accountRoleSettingKey(role)]
    flat[accountRoleSettingKey(role)] = id ?? null
    const account = id ? byId.get(id) : undefined
    return {
      role,
      label: en,
      labelAr: ar,
      accountId: id ?? null,
      accountCode: account?.code ?? null,
      accountName: account?.name ?? null,
      accountNameAr: account?.nameAr ?? null,
    }
  })
  return {
    _id: row.id,
    _version: row.version,
    ...flat,
    fiscalLockDate: row.fiscalLockDate ?? null,
    roles,
  }
}

export async function readAccountingDefaults(tx: Tx, principal: Principal) {
  return settingsView(tx, await loadSettingsRow(tx, principal))
}

/** Maps any subset of roles; `null` unmaps one. An empty change writes
 *  nothing and audits nothing. */
export async function updateAccountingDefaults(
  tx: Tx,
  principal: Principal,
  input: z.infer<typeof companyAccountingSettingsUpdate>,
  meta: AuditMeta = {},
) {
  await loadSettingsRow(tx, principal)
  /* Locked, so a refund being kept as credit cannot post to the old account
   * while the role moves to another. */
  const before = await repo.findLiveSettings(tx, principal.orgId, true)
  if (!before) throw new Error('company_accounting_settings: the row vanished before update')
  const changes = Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined)) as Record<
    string,
    string | null
  >
  await assertLiveAccounts(tx, principal.orgId, changes, Object.keys(changes))
  if (Object.keys(changes).length === 0) return settingsView(tx, before)
  const creditMoves =
    'customerCreditAccountId' in changes && changes.customerCreditAccountId !== before.customerCreditAccountId
  if (creditMoves && before.customerCreditAccountId) await assertCreditAccountMovable(tx, principal.orgId)

  const after = await repo.updateSettings(tx, before.id, changes, principal.userId)
  if (!after) throw new Error('company_accounting_settings: the row vanished under update')
  /* Judged on the row as it now stands, so mapping two roles to one account in
   * a single request is caught as well. */
  if (creditMoves && after.customerCreditAccountId) await assertCanHoldCredit(tx, principal.orgId, after.customerCreditAccountId)
  await assertNotCreditAccount(tx, principal.orgId, changes, Object.keys(changes).filter((key) => key !== 'customerCreditAccountId'))

  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'company_accounting_settings',
    entityId: after.id,
    before: Object.fromEntries(Object.keys(changes).map((k) => [k, before[k as keyof AccountingSettingsRow] ?? null])),
    after: changes,
    ...meta,
  })
  return settingsView(tx, after)
}
