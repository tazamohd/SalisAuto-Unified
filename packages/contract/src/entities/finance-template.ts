/** The shapes of a finance template — the data a new organization's books are
 *  opened from (finance F1-02, DECISIONS D2).
 *
 *  A template is *data*, not tables: `server/src/accounting/templates/sa-garage.ts`
 *  holds the Saudi garage one and `seedFinanceSetup` writes its groups and
 *  accounts. Its journals, taxes, payment terms and default-account mapping are
 *  typed here too so the packages that give them tables (F1-03 journals and
 *  settings, F1-05 taxes, F1-06 payment terms) only wire them.
 *
 *  Words are Odoo's: `account.group`, `account.account`, `account.journal`,
 *  `account.tax`, `account.payment.term`. Every named thing carries an English
 *  `name` and an Arabic `nameAr`.
 */
import { z } from 'zod'
import { ACCOUNT_CLASSES, ACCOUNT_TYPE_VALUES } from './account'
import { TAX_GRID_APPLIES_TO, TAX_GRID_KIND_VALUES, TAX_TREATMENT_VALUES, type TaxTreatmentValue } from './tax'

const code = z.string().trim().min(1).max(24)
const label = z.string().trim().min(1).max(200)

/** A prefix-range group. `key` names the group inside the template so a child
 *  can point at its parent (`parentKey`) before either has a database id. */
export const financeTemplateGroup = z.object({
  key: code,
  codePrefixStart: code,
  codePrefixEnd: code,
  name: label,
  nameAr: label,
  /** The five-class view every account in this group must share. */
  accountClass: z.enum(ACCOUNT_CLASSES),
  parentKey: code.nullable(),
})
export type FinanceTemplateGroup = z.infer<typeof financeTemplateGroup>

export const financeTemplateAccount = z.object({
  code,
  name: label,
  nameAr: label,
  accountType: z.enum(ACCOUNT_TYPE_VALUES),
  reconcile: z.boolean(),
})
export type FinanceTemplateAccount = z.infer<typeof financeTemplateAccount>

/** Odoo's journal types that a garage opens with. */
export const JOURNAL_TYPES = ['sale', 'purchase', 'bank', 'cash', 'general'] as const
export type JournalType = (typeof JOURNAL_TYPES)[number]
/** Journal types in both languages (finance F1-09, H2). The wording is the
 *  contract's own where it already names the thing (`TAX_TYPE_USES` for sales
 *  and purchases, `ACCOUNT_ROLES` for bank and cash) and the template's MISC
 *  journal for the general type, as Odoo names it. */
export const JOURNAL_TYPE_LABELS: readonly { value: JournalType; en: string; ar: string }[] = [
  { value: 'sale', en: 'Sales', ar: 'المبيعات' },
  { value: 'purchase', en: 'Purchases', ar: 'المشتريات' },
  { value: 'bank', en: 'Bank', ar: 'البنك' },
  { value: 'cash', en: 'Cash', ar: 'النقدية' },
  { value: 'general', en: 'Miscellaneous Operations', ar: 'العمليات المتنوعة' },
]

export const financeTemplateJournal = z.object({
  code: z.string().trim().min(1).max(8),
  name: label,
  nameAr: label,
  type: z.enum(JOURNAL_TYPES),
  /** The account the journal posts to by default (Odoo's `default_account_id`);
   *  null for a general journal, which has none. */
  defaultAccountCode: code.nullable(),
  /** One journal per branch (the cash box); the rest are one per organization. */
  perBranch: z.boolean(),
})
export type FinanceTemplateJournal = z.infer<typeof financeTemplateJournal>

/** What a tax applies to, as Odoo's `type_tax_use`. */
export const TAX_USES = ['sale', 'purchase'] as const
/** How the tax is treated in the return (the labelled list is `TAX_TREATMENTS`
 *  in `tax.ts`). */
export type TaxTreatment = TaxTreatmentValue

export const financeTemplateTax = z.object({
  code,
  name: label,
  nameAr: label,
  use: z.enum(TAX_USES),
  treatment: z.enum(TAX_TREATMENT_VALUES),
  /** The rate in basis points (1500 = 15%): an integer, never a float. */
  rateBasisPoints: z.number().int().min(0).max(10_000),
  /** The account the tax posts to; null for a tax that never posts. */
  accountCode: code.nullable(),
  /** The VAT-return grids this tax reports into (finance F1-06). */
  grids: z
    .array(
      z.object({
        gridCode: z.string().trim().min(1).max(32),
        appliesTo: z.enum(TAX_GRID_APPLIES_TO),
        kind: z.enum(TAX_GRID_KIND_VALUES),
      }),
    )
    .default([]),
})
export type FinanceTemplateTax = z.infer<typeof financeTemplateTax>

/** A box of the VAT return the template opens an organization with. */
export const financeTemplateTaxGrid = z.object({
  code: z.string().trim().min(1).max(32),
  name: label,
  nameAr: label,
  kind: z.enum(TAX_GRID_KIND_VALUES),
  sign: z.union([z.literal(-1), z.literal(1)]),
})
export type FinanceTemplateTaxGrid = z.infer<typeof financeTemplateTaxGrid>

export const financeTemplatePaymentTerm = z.object({
  code,
  name: label,
  nameAr: label,
  /** Days after the invoice date the balance is due. */
  netDays: z.number().int().min(0).max(3650),
  /** Due at the end of the invoice month (Odoo's "end of month"), after `netDays`. */
  endOfMonth: z.boolean(),
})
export type FinanceTemplatePaymentTerm = z.infer<typeof financeTemplatePaymentTerm>

/** A payment method line the template opens on one of its journals (finance
 *  F1-07, Odoo `account.payment.method.line`). `immediate`: the money lands on
 *  the journal's own account (cash); otherwise it waits on the outstanding
 *  account of its direction until the bank statement. A line on a per-branch
 *  journal (the cash box) is opened on every branch's journal of that type. */
export const financeTemplatePaymentMethodLine = z.object({
  journalCode: z.string().trim().min(1).max(8),
  methodCode: z.string().trim().min(1).max(32),
  paymentType: z.enum(['inbound', 'outbound']),
  name: label,
  nameAr: label,
  immediate: z.boolean(),
})
export type FinanceTemplatePaymentMethodLine = z.infer<typeof financeTemplatePaymentMethodLine>

/** The roles an organization's default accounts play — what Odoo keeps as
 *  company-level defaults (receivable and payable properties, the income and
 *  expense category accounts, the transfer, cash-difference and exchange
 *  accounts). */
export const DEFAULT_ACCOUNT_KEYS = [
  'receivable_individual',
  'receivable_corporate',
  'payable',
  'income_labour',
  'income_parts',
  'expense',
  'discount_allowed',
  'outstanding_receipts',
  'outstanding_payments',
  'cash_difference',
  'exchange_difference',
  'suspense',
] as const
export type DefaultAccountKey = (typeof DEFAULT_ACCOUNT_KEYS)[number]

export type FinanceTemplateDefaultAccounts = Readonly<Record<DefaultAccountKey, string>>

/** What `seedFinanceSetup` reports. */
export const financeSeedResult = z.object({
  groupsCreated: z.number().int().min(0),
  accountsCreated: z.number().int().min(0),
  /** Journals created (finance F1-03). */
  journalsCreated: z.number().int().min(0),
  /** Default-account roles written into the settings row: all the template
   *  maps for a new row, only the NULL ones for an existing row. */
  rolesMapped: z.number().int().min(0),
  /** Payment terms created (finance F1-05), skipped by name when present. */
  paymentTermsCreated: z.number().int().min(0),
  /** Taxes created (finance F1-06), skipped by code when present. */
  taxesCreated: z.number().int().min(0),
  /** Template taxes whose account is archived or missing in this organization
   *  and were created with no account (reported, not silently dropped). */
  taxesWithoutAccount: z.number().int().min(0),
  /** Payment method lines created (finance F1-07), skipped by journal +
   *  method + direction when present. */
  methodLinesCreated: z.number().int().min(0),
})
export type FinanceSeedResult = z.infer<typeof financeSeedResult>
