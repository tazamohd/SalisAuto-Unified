/** Journals, default accounts and journal entry numbering (finance F1-03).
 *
 *  Odoo's words: `account.journal` is a journal (sale, purchase, bank, cash,
 *  general), and the company's default accounts — receivable, payable, income,
 *  VAT, the cash and bank accounts — are what every automatic posting resolves
 *  its accounts from. Here those defaults live in one row per organization
 *  (`company_accounting_settings`), one nullable account per *role*. A posting
 *  rule names a role, never an account code; an unmapped role refuses the
 *  posting with a message naming it.
 *
 *  Entries are numbered per journal and year, gaplessly: `INV/2026/00001`.
 */
import { z } from 'zod'
import { nonEmpty } from '../primitives'
import { JOURNAL_TYPES } from './finance-template'

const id = z.string().min(1).max(26)

/** A journal code: what prefixes its entries' numbers. Upper-case letters and
 *  digits, as Odoo's short codes are. */
export const journalCode = z
  .string()
  .trim()
  .min(1)
  .max(8)
  .regex(/^[A-Z0-9]+$/, 'A journal code is upper-case letters and digits, at most 8.')

const accountJournalShape = z.object({
  code: journalCode,
  name: nonEmpty.max(200),
  nameAr: z.string().trim().max(200).optional().nullable(),
  type: z.enum(JOURNAL_TYPES),
  defaultAccountId: id.optional().nullable(),
  suspenseAccountId: id.optional().nullable(),
  profitAccountId: id.optional().nullable(),
  lossAccountId: id.optional().nullable(),
  /** The branch whose cash box a cash journal is (stored as `branch_id`).
   *  Named apart from `branchId`, which the generic router reserves for the
   *  server; only a cash journal may carry one. */
  cashBranchId: id.optional().nullable(),
  active: z.boolean().optional(),
})

const cashOnlyBranch = <T extends { type?: string; cashBranchId?: string | null }>(j: T) =>
  !j.cashBranchId || j.type === 'cash'
const cashOnlyBranchMessage = {
  message: 'Only a cash journal belongs to a branch; sale, purchase, bank and general journals are the organization’s.',
  path: ['cashBranchId'],
}

export const accountJournalCreate = accountJournalShape.refine(cashOnlyBranch, cashOnlyBranchMessage)
/** On update, the writer re-checks the branch rule against the merged row. */
export const accountJournalUpdate = accountJournalShape.partial()

export type AccountJournalCreate = z.infer<typeof accountJournalCreate>
export type AccountJournalUpdate = z.infer<typeof accountJournalUpdate>

/** The roles a default account plays in the posting rules, with the settings
 *  column that maps each and its English and Arabic labels. */
export const ACCOUNT_ROLES = [
  { role: 'receivableIndividual', column: 'receivable_individual_account_id', en: 'Receivable (individuals)', ar: 'الذمم المدينة (الأفراد)' },
  { role: 'receivableCorporate', column: 'receivable_corporate_account_id', en: 'Receivable (corporate)', ar: 'الذمم المدينة (الشركات)' },
  { role: 'payable', column: 'payable_account_id', en: 'Payable', ar: 'الذمم الدائنة' },
  { role: 'incomeLabour', column: 'income_labour_account_id', en: 'Labour income', ar: 'إيرادات العمالة' },
  { role: 'incomeParts', column: 'income_parts_account_id', en: 'Parts income', ar: 'إيرادات قطع الغيار' },
  { role: 'expense', column: 'expense_account_id', en: 'Expense', ar: 'المصروفات' },
  { role: 'discountAllowed', column: 'discount_allowed_account_id', en: 'Discount allowed', ar: 'الخصم المسموح به' },
  { role: 'suspense', column: 'suspense_account_id', en: 'Suspense', ar: 'الحساب المعلق' },
  { role: 'outstandingReceipts', column: 'outstanding_receipts_account_id', en: 'Outstanding receipts', ar: 'المقبوضات المعلقة' },
  { role: 'outstandingPayments', column: 'outstanding_payments_account_id', en: 'Outstanding payments', ar: 'المدفوعات المعلقة' },
  { role: 'cashDifference', column: 'cash_difference_account_id', en: 'Cash difference', ar: 'فروقات النقدية' },
  { role: 'exchangeDifference', column: 'exchange_difference_account_id', en: 'Exchange difference', ar: 'فروقات العملة' },
  { role: 'outputVat', column: 'output_vat_account_id', en: 'Output VAT', ar: 'ضريبة المخرجات' },
  { role: 'inputVat', column: 'input_vat_account_id', en: 'Input VAT', ar: 'ضريبة المدخلات' },
  { role: 'customerRefunds', column: 'customer_refunds_account_id', en: 'Customer refunds payable', ar: 'مبالغ مستردة للعملاء' },
  { role: 'goodsReceivedNotBilled', column: 'goods_received_not_billed_account_id', en: 'Goods received not billed', ar: 'بضائع مستلمة غير مفوترة' },
  { role: 'inventory', column: 'inventory_account_id', en: 'Inventory', ar: 'المخزون' },
  { role: 'insuranceClaimsReceivable', column: 'insurance_claims_receivable_account_id', en: 'Insurance claims receivable', ar: 'مطالبات التأمين المستحقة' },
  { role: 'insuranceSettlementsHeld', column: 'insurance_settlements_held_account_id', en: 'Insurance settlements held', ar: 'تسويات التأمين المحتجزة' },
  { role: 'salariesPayable', column: 'salaries_payable_account_id', en: 'Salaries payable', ar: 'الرواتب المستحقة' },
  { role: 'payrollDeductions', column: 'payroll_deductions_account_id', en: 'Payroll deductions payable', ar: 'استقطاعات الرواتب المستحقة' },
  { role: 'salariesExpense', column: 'salaries_expense_account_id', en: 'Salaries expense', ar: 'مصروف الرواتب' },
  { role: 'cash', column: 'cash_account_id', en: 'Cash', ar: 'النقدية' },
  { role: 'bank', column: 'bank_account_id', en: 'Bank', ar: 'البنك' },
  { role: 'madaClearing', column: 'mada_clearing_account_id', en: 'Mada and cards clearing', ar: 'مقاصة مدى والبطاقات' },
] as const

export type AccountRole = (typeof ACCOUNT_ROLES)[number]['role']
export const ACCOUNT_ROLE_VALUES = ACCOUNT_ROLES.map((r) => r.role) as [AccountRole, ...AccountRole[]]

/** The settings key for a role: `incomeLabour` → `incomeLabourAccountId`. */
export type AccountRoleSettingKey = `${AccountRole}AccountId`
export function accountRoleSettingKey(role: AccountRole): AccountRoleSettingKey {
  return `${role}AccountId`
}

/** Every role's account, each optional; `null` unmaps it. */
export const companyAccountingSettingsUpdate = z
  .object(
    Object.fromEntries(ACCOUNT_ROLE_VALUES.map((role) => [accountRoleSettingKey(role), id.nullable().optional()])) as Record<
      AccountRoleSettingKey,
      z.ZodOptional<z.ZodNullable<typeof id>>
    >,
  )
  .strict()
export type CompanyAccountingSettingsUpdate = z.infer<typeof companyAccountingSettingsUpdate>

/** An entry's number in its journal: `INV/2026/00001`. Five digits, widening
 *  past 99999 rather than wrapping. */
export function journalSequenceCode(journalCode: string, year: number, n: number): string {
  if (!Number.isInteger(n) || n < 1) throw new RangeError(`journal sequence number must be a positive integer, got ${n}`)
  return `${journalCode}/${year}/${String(n).padStart(5, '0')}`
}

/** What the journal-entries list shows for an entry posted before journals
 *  existed (its `journal_id` is NULL and its code is `JE-YYYY-NNNN`). */
export const LEGACY_JOURNAL_LABEL = { en: 'Legacy JE', ar: 'قيد قديم' } as const
