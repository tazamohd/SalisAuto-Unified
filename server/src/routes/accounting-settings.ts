/** The organization's default accounts — Accounting → Configuration →
 *  Default accounts (finance F1-03).
 *
 *    GET   /accounting/settings   accounting:v
 *    PATCH /accounting/settings   accounting:e
 *
 *  One row per organization (`company_accounting_settings`), one account per
 *  posting role (`ACCOUNT_ROLES` in the contract). An organization that has
 *  no row yet gets the template's defaults first — the same on-demand seed
 *  `resolveAccounts` runs before the first posting, so what this screen shows
 *  is what the next posting will use. PATCH takes any subset of the
 *  `<role>AccountId` keys; `null` unmaps a role, and a posting that needs an
 *  unmapped role is then refused with the role's name. Every id must be a live
 *  account of the organization's chart (400 otherwise).
 */
import { and, eq, inArray, isNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import {
  ACCOUNT_ROLES,
  accountRoleSettingKey,
  companyAccountingSettingsUpdate,
} from '@salis/contract'
import { seedFinanceSetup } from '../accounting/templates/seed-finance-setup'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { chartOfAccounts, companyAccountingSettings } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { principalOf, metaOf } from '../http/context'
import { assertLiveAccounts } from '../journal-writers'
import { requirePermission } from '../security/permissions'

export interface AccountingSettingsDeps {
  db: Database
}

type SettingsRow = typeof companyAccountingSettings.$inferSelect

async function loadSettings(tx: Tx, principal: Principal): Promise<SettingsRow> {
  const read = async () =>
    (
      await tx
        .select()
        .from(companyAccountingSettings)
        .where(and(eq(companyAccountingSettings.orgId, principal.orgId), isNull(companyAccountingSettings.deletedAt)))
        .limit(1)
    )[0]
  let row = await read()
  if (!row) {
    await seedFinanceSetup(tx, { orgId: principal.orgId, userId: principal.userId })
    row = await read()
  }
  if (!row) throw new Error('company_accounting_settings: the row could not be created')
  return row
}

async function present(tx: Tx, row: SettingsRow) {
  const ids = ACCOUNT_ROLES.flatMap(({ role }) => {
    const id = row[accountRoleSettingKey(role)]
    return id ? [id] : []
  })
  const accounts = ids.length
    ? await tx
        .select({
          id: chartOfAccounts.id,
          code: chartOfAccounts.code,
          name: chartOfAccounts.name,
          nameAr: chartOfAccounts.nameAr,
        })
        .from(chartOfAccounts)
        .where(and(eq(chartOfAccounts.orgId, row.orgId), inArray(chartOfAccounts.id, ids)))
    : []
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

export function registerAccountingSettingsRoutes(app: FastifyInstance, deps: AccountingSettingsDeps): void {
  app.get('/accounting/settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'accounting', 'v')
    return withTenant(deps.db, principal, async (tx) => present(tx, await loadSettings(tx, principal)))
  })

  app.patch('/accounting/settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'accounting', 'e')
    const input = companyAccountingSettingsUpdate.parse(request.body ?? {})
    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadSettings(tx, principal)
      const changes = Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined)) as Record<
        string,
        string | null
      >
      await assertLiveAccounts(tx, principal.orgId, changes, Object.keys(changes))
      if (Object.keys(changes).length === 0) return present(tx, before)

      const [after] = await tx
        .update(companyAccountingSettings)
        .set({ ...changes, updatedBy: principal.userId })
        .where(eq(companyAccountingSettings.id, before.id))
        .returning()
      if (!after) throw new Error('company_accounting_settings: the row vanished under update')

      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'company_accounting_settings',
        entityId: after.id,
        before: Object.fromEntries(Object.keys(changes).map((k) => [k, before[k as keyof SettingsRow] ?? null])),
        after: changes,
        ...metaOf(request),
      })
      return present(tx, after)
    })
  })
}
