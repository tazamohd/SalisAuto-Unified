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
 *
 *  The rules live in `modules/accounting-settings/accounting-settings.service.ts`
 *  and the queries in its repository; this file parses and checks the grant.
 */
import type { FastifyInstance } from 'fastify'
import { companyAccountingSettingsUpdate } from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant } from '../db/tenant'
import { principalOf, metaOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import * as accountingSettings from '../modules/accounting-settings/accounting-settings.service'

export interface AccountingSettingsDeps {
  db: Database
}

export function registerAccountingSettingsRoutes(app: FastifyInstance, deps: AccountingSettingsDeps): void {
  app.get('/accounting/settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'accounting', 'v')
    return withTenant(deps.db, principal, (tx) => accountingSettings.readAccountingDefaults(tx, principal))
  })

  app.patch('/accounting/settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'accounting', 'e')
    const input = companyAccountingSettingsUpdate.parse(request.body ?? {})
    return withTenant(deps.db, principal, (tx) =>
      accountingSettings.updateAccountingDefaults(tx, principal, input, metaOf(request)),
    )
  })
}
