/** The finance glossary (finance F1-09, H2).
 *
 *  One bilingual table of the Odoo accounting terms the finance screens use, so
 *  "journal", "journal item", "partner", "reconcile" and the rest read the same
 *  on every screen, in both languages. The Arabic is the standard accounting
 *  term, the one Odoo's own Arabic interface uses, and matches the wording the
 *  contract's label tables already carry (`ACCOUNT_ROLES`, `MOVE_TYPES`,
 *  `MOVE_STATES`, `PAYMENT_STATES`, `PARTNER_KINDS`): no transliteration.
 *
 *  Enum values (a move type, a tax use, a payment state) are not repeated here:
 *  they come from their own label table through `enumLabel`. */

export interface BilingualLabel {
  readonly en: string
  readonly ar: string
}

export const FINANCE_GLOSSARY = {
  /* The six Odoo Accounting tabs (H1). */
  tabCustomers: { en: 'Customers', ar: 'العملاء' },
  tabVendors: { en: 'Vendors', ar: 'الموردون' },
  tabAccounting: { en: 'Accounting', ar: 'المحاسبة' },
  tabReview: { en: 'Review', ar: 'المراجعة' },
  tabReporting: { en: 'Reporting', ar: 'التقارير' },
  tabConfiguration: { en: 'Configuration', ar: 'الإعدادات' },

  /* Ledger vocabulary. */
  account: { en: 'Account', ar: 'الحساب' },
  accounts: { en: 'Accounts', ar: 'الحسابات' },
  accountGroup: { en: 'Account group', ar: 'مجموعة الحسابات' },
  accountGroups: { en: 'Account groups', ar: 'مجموعات الحسابات' },
  chartOfAccounts: { en: 'Chart of accounts', ar: 'دليل الحسابات' },
  journal: { en: 'Journal', ar: 'دفتر اليومية' },
  journals: { en: 'Journals', ar: 'دفاتر اليومية' },
  journalEntry: { en: 'Journal entry', ar: 'قيد يومية' },
  journalEntries: { en: 'Journal entries', ar: 'قيود اليومية' },
  journalItem: { en: 'Journal item', ar: 'بند اليومية' },
  journalItems: { en: 'Journal items', ar: 'بنود اليومية' },
  partner: { en: 'Partner', ar: 'الشريك' },
  partners: { en: 'Partners', ar: 'الشركاء' },
  paymentTerm: { en: 'Payment term', ar: 'شرط الدفع' },
  paymentTerms: { en: 'Payment terms', ar: 'شروط الدفع' },
  tax: { en: 'Tax', ar: 'الضريبة' },
  taxes: { en: 'Taxes', ar: 'الضرائب' },
  defaultAccounts: { en: 'Default accounts', ar: 'الحسابات الافتراضية' },
  reconcile: { en: 'Reconcile', ar: 'تسوية' },
  matching: { en: 'Matching', ar: 'المطابقة' },
  outstandingReceipts: { en: 'Outstanding receipts', ar: 'المقبوضات المعلقة' },
  outstandingPayments: { en: 'Outstanding payments', ar: 'المدفوعات المعلقة' },
  onAccount: { en: 'On account', ar: 'على الحساب' },
  registerPayment: { en: 'Register payment', ar: 'تسجيل دفعة' },
  payNow: { en: 'Pay now', ar: 'ادفع الآن' },
  partialPayment: { en: 'Partial payment', ar: 'دفعة جزئية' },
  amountDue: { en: 'Amount due', ar: 'المبلغ المستحق' },
  debit: { en: 'Debit', ar: 'مدين' },
  credit: { en: 'Credit', ar: 'دائن' },
  balance: { en: 'Balance', ar: 'الرصيد' },
  initialBalance: { en: 'Initial balance', ar: 'الرصيد الافتتاحي' },
  endBalance: { en: 'End balance', ar: 'الرصيد الختامي' },
  trialBalance: { en: 'Trial balance', ar: 'ميزان المراجعة' },
  generalLedger: { en: 'General ledger', ar: 'دفتر الأستاذ العام' },
  reference: { en: 'Reference', ar: 'المرجع' },
  label: { en: 'Label', ar: 'البيان' },
  date: { en: 'Date', ar: 'التاريخ' },
  code: { en: 'Code', ar: 'الرمز' },
  name: { en: 'Name', ar: 'الاسم' },
  type: { en: 'Type', ar: 'النوع' },
  total: { en: 'Total', ar: 'الإجمالي' },
  from: { en: 'From', ar: 'من' },
  to: { en: 'To', ar: 'إلى' },
  groupLevel: { en: 'Group level', ar: 'مستوى التجميع' },
  importFromOdoo: { en: 'Import from Odoo', ar: 'الاستيراد من أودو' },
} as const satisfies Record<string, BilingualLabel>

export type FinanceTerm = keyof typeof FINANCE_GLOSSARY

/** The reading of a glossary term in one language. */
export function financeTerm(term: FinanceTerm, lang: 'en' | 'ar'): string {
  return FINANCE_GLOSSARY[term][lang]
}

/** The reading of one enum value from a contract label table
 *  (`[{ value, en, ar }]`); the raw value when the table does not name it. */
export function enumLabel<V extends string>(
  table: readonly { readonly value: V; readonly en: string; readonly ar: string }[],
  value: string,
  lang: 'en' | 'ar',
): string {
  return table.find((entry) => entry.value === value)?.[lang] ?? value
}
