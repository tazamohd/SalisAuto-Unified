/** Odoo account types for the fixture chart (finance F1-01).
 *
 *  `ACCOUNTS_COA` (the design bundle's generated fixture) carries only the five
 *  classes. The seed runs after the migrations, so `drizzle/0147`'s backfill
 *  never sees these rows; this is the same rule applied at insert time — the
 *  class's default type, refined for the codes the fixture chart and
 *  `src/accounting/posting.ts` give a meaning. Seed data, not application
 *  logic: no route or posting rule reads it. Keep it in step with 0147. */
import { DEFAULT_ACCOUNT_TYPE_FOR_CLASS, type AccountClass, type AccountType } from '@salis/contract'

const REFINED: Readonly<Record<string, { class: AccountClass; accountType: AccountType; reconcile: boolean }>> = {
  '1000': { class: 'Assets', accountType: 'asset_cash', reconcile: false },
  '1100': { class: 'Assets', accountType: 'asset_receivable', reconcile: true },
  '1150': { class: 'Assets', accountType: 'asset_receivable', reconcile: true },
  '1200': { class: 'Assets', accountType: 'asset_current', reconcile: false },
  '2000': { class: 'Liabilities', accountType: 'liability_payable', reconcile: true },
  /* Finance F1-07: a credit note's money owed back is matched against its refunds. */
  '2300': { class: 'Liabilities', accountType: 'liability_current', reconcile: true },
}

export function seedAccountType(code: string, cls: string): { accountType: AccountType; reconcile: boolean } {
  const refined = REFINED[code]
  if (refined && refined.class === cls) return { accountType: refined.accountType, reconcile: refined.reconcile }
  const fallback = DEFAULT_ACCOUNT_TYPE_FOR_CLASS[cls as AccountClass]
  if (!fallback) throw new Error(`seed: account ${code} has an unknown class "${cls}"`)
  return { accountType: fallback, reconcile: false }
}
