/** The chart of accounts and its groups — Odoo's `account.account` and
 *  `account.group`, in Odoo's own words (finance F1-01, `drizzle/0147`).
 *
 *  `accountType` holds Odoo's technical account type (`asset_receivable`,
 *  `asset_cash`, … `off_balance`). The five-class `type` column the ledger and
 *  the reports already read (`Assets`, `Liabilities`, `Equity`, `Revenue`,
 *  `Expense`) is *derived* from it — by `accountClassOf` here and by the
 *  `chart_of_accounts_sync_class()` trigger in the database, which applies the
 *  same mapping on every insert and update — so a client never sends `type`
 *  (DECISIONS D11).
 *
 *  `off_balance` maps to `Assets`. Odoo keeps off-balance accounts out of the
 *  balance sheet; giving them a sixth class here would make every consumer of
 *  the five classes (the posting sign rule, the statements) meet a value it
 *  does not know. Excluding them from the reports is a later package's work;
 *  until then they behave as debit-natured accounts, which is how Odoo signs
 *  them too.
 *
 *  An account group covers a range of codes by prefix
 *  (`codePrefixStart`..`codePrefixEnd`), as Odoo's do, and nests by
 *  `parentId`. Groups are a separate table, so an amount is never posted to a
 *  group (`postJournalEntry` refuses a code that only a group covers).
 */
import { z } from 'zod'
import { nonEmpty } from '../primitives'

/** Odoo's 18 technical account types, with Odoo's English and Arabic labels. */
export const ACCOUNT_TYPES = [
  { value: 'asset_receivable', en: 'Receivable', ar: 'مستحق القبض' },
  { value: 'asset_cash', en: 'Bank and Cash', ar: 'البنك والنقد' },
  { value: 'asset_current', en: 'Current Assets', ar: 'الأصول المتداولة' },
  { value: 'asset_non_current', en: 'Non-current Assets', ar: 'الأصول غير المتداولة' },
  { value: 'asset_prepayments', en: 'Prepayments', ar: 'المدفوعات المسبقة' },
  { value: 'asset_fixed', en: 'Fixed Assets', ar: 'الأصول الثابتة' },
  { value: 'liability_payable', en: 'Payable', ar: 'مستحق الدفع' },
  { value: 'liability_credit_card', en: 'Credit Card', ar: 'بطاقة ائتمان' },
  { value: 'liability_current', en: 'Current Liabilities', ar: 'الخصوم المتداولة' },
  { value: 'liability_non_current', en: 'Non-current Liabilities', ar: 'الخصوم غير المتداولة' },
  { value: 'equity', en: 'Equity', ar: 'حقوق الملكية' },
  { value: 'equity_unaffected', en: 'Current Year Earnings', ar: 'أرباح السنة الحالية' },
  { value: 'income', en: 'Income', ar: 'الإيرادات' },
  { value: 'income_other', en: 'Other Income', ar: 'إيرادات أخرى' },
  { value: 'expense', en: 'Expenses', ar: 'المصروفات' },
  { value: 'expense_depreciation', en: 'Depreciation', ar: 'الإهلاك' },
  { value: 'expense_direct_cost', en: 'Cost of Revenue', ar: 'تكلفة الإيرادات' },
  { value: 'off_balance', en: 'Off-Balance Sheet', ar: 'خارج الميزانية' },
] as const

export type AccountType = (typeof ACCOUNT_TYPES)[number]['value']

export const ACCOUNT_TYPE_VALUES = ACCOUNT_TYPES.map((t) => t.value) as [AccountType, ...AccountType[]]

/** The five classes `chart_of_accounts.type` holds. */
export const ACCOUNT_CLASSES = ['Assets', 'Liabilities', 'Equity', 'Revenue', 'Expense'] as const
export type AccountClass = (typeof ACCOUNT_CLASSES)[number]

/** The five-class view of an Odoo account type. Mirrors
 *  `chart_of_accounts_sync_class()` in `drizzle/0147`. */
export function accountClassOf(accountType: AccountType): AccountClass {
  if (accountType.startsWith('asset_')) return 'Assets'
  if (accountType.startsWith('liability_')) return 'Liabilities'
  if (accountType.startsWith('equity')) return 'Equity'
  if (accountType.startsWith('income')) return 'Revenue'
  if (accountType.startsWith('expense')) return 'Expense'
  /* off_balance — see the module note. */
  return 'Assets'
}

/** The account type a row of a given class gets when nothing more specific is
 *  known — the backfill rule of `drizzle/0147`. */
export const DEFAULT_ACCOUNT_TYPE_FOR_CLASS: Readonly<Record<AccountClass, AccountType>> = {
  Assets: 'asset_current',
  Liabilities: 'liability_current',
  Equity: 'equity',
  Revenue: 'income',
  Expense: 'expense',
}

export const accountCode = nonEmpty.max(24).regex(/^[0-9A-Za-z.\-_]+$/, 'An account code is letters, digits, dots, dashes or underscores.')
const id = z.string().min(1).max(26)

export const accountType = z.enum(ACCOUNT_TYPE_VALUES)

export const accountCreate = z.object({
  code: accountCode,
  name: nonEmpty.max(200),
  nameAr: z.string().trim().max(200).optional().nullable(),
  accountType,
  reconcile: z.boolean().optional(),
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/, 'A currency is a three-letter ISO code, e.g. SAR.')
    .optional()
    .nullable(),
  deprecated: z.boolean().optional(),
  note: z.string().max(4000).optional().nullable(),
  groupId: id.optional().nullable(),
  parentId: id.optional().nullable(),
})

export const accountUpdate = accountCreate.partial()

export type AccountCreate = z.infer<typeof accountCreate>
export type AccountUpdate = z.infer<typeof accountUpdate>

const prefix = nonEmpty.max(24).regex(/^[0-9A-Za-z.\-_]+$/, 'A code prefix is letters, digits, dots, dashes or underscores.')

const accountGroupShape = z.object({
  codePrefixStart: prefix,
  codePrefixEnd: prefix,
  name: nonEmpty.max(200),
  nameAr: z.string().trim().max(200).optional().nullable(),
  parentId: id.optional().nullable(),
})

export const accountGroupCreate = accountGroupShape.refine((g) => g.codePrefixStart <= g.codePrefixEnd, {
  message: 'The range must start at or before where it ends.',
  path: ['codePrefixEnd'],
})

export const accountGroupUpdate = accountGroupShape.partial()

export type AccountGroupCreate = z.infer<typeof accountGroupCreate>
export type AccountGroupUpdate = z.infer<typeof accountGroupUpdate>

/** Whether `code` falls inside a group's prefix range, the way Odoo assigns an
 *  account to a group: the code's first `n` characters, `n` being the length
 *  of the prefixes, compared against the range. */
export function codeInGroupRange(code: string, start: string, end: string): boolean {
  const head = code.slice(0, Math.max(start.length, end.length))
  return head >= start && head <= end
}

/** The narrowest group whose range covers `code` — how Odoo places an
 *  account in a group when nobody chose one: the longest prefix first, then
 *  the range that closes soonest, then the one that opens latest. */
export function narrowestCoveringGroup<G extends { codePrefixStart: string; codePrefixEnd: string }>(
  groups: readonly G[],
  code: string,
): G | undefined {
  return groups
    .filter((g) => codeInGroupRange(code, g.codePrefixStart, g.codePrefixEnd))
    .sort(
      (a, b) =>
        b.codePrefixStart.length - a.codePrefixStart.length ||
        a.codePrefixEnd.localeCompare(b.codePrefixEnd) ||
        b.codePrefixStart.localeCompare(a.codePrefixStart),
    )[0]
}
