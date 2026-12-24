/** The Saudi garage template: a bilingual chart of accounts in Odoo's Saudi
 *  localisation layout, plus the journals, taxes, payment terms and default
 *  accounts a garage opens with (finance F1-02, DECISIONS D2).
 *
 *  Pure data — nothing here touches the database. `seedFinanceSetup` writes the
 *  groups and accounts; the journals, taxes, terms and default accounts are
 *  exposed now, typed in the contract, so F1-03 / F1-05 / F1-06 only wire them.
 *
 *  Every account a posting role resolves to (`SA_GARAGE_ROLE_ACCOUNTS`, read
 *  into `company_accounting_settings` by `seedFinanceSetup`, finance F1-03) is
 *  here, so the first invoice or payment on a fresh organization finds its
 *  accounts. This file is the one place in `server/src/accounting/` that may
 *  name an account code (`tests/no-hardcoded-account-codes.test.ts`).
 */
import type {
  AccountRole,
  DefaultAccountKey,
  FinanceTemplateAccount,
  FinanceTemplateDefaultAccounts,
  FinanceTemplateGroup,
  FinanceTemplateJournal,
  FinanceTemplatePaymentMethodLine,
  FinanceTemplatePaymentTerm,
  FinanceTemplateTax,
  FinanceTemplateTaxGrid,
} from '@salis/contract'

const group = (
  codePrefix: string,
  name: string,
  nameAr: string,
  accountClass: FinanceTemplateGroup['accountClass'],
  parentKey: string | null = null,
): FinanceTemplateGroup => ({
  key: codePrefix,
  codePrefixStart: codePrefix,
  codePrefixEnd: codePrefix,
  name,
  nameAr,
  accountClass,
  parentKey,
})

/** Prefix-range groups, parents before children. */
export const SA_GARAGE_GROUPS: readonly FinanceTemplateGroup[] = [
  group('1', 'Assets', 'الأصول', 'Assets'),
  group('10', 'Cash and Bank', 'النقد والبنوك', 'Assets', '1'),
  group('11', 'Receivables', 'الذمم المدينة', 'Assets', '1'),
  group('12', 'Inventory', 'المخزون', 'Assets', '1'),
  group('13', 'Fixed Assets', 'الأصول الثابتة', 'Assets', '1'),
  group('14', 'Tax Assets', 'أصول ضريبية', 'Assets', '1'),
  group('15', 'Prepayments', 'مدفوعات مقدمة', 'Assets', '1'),
  group('19', 'Outstanding Receipts', 'مقبوضات معلقة', 'Assets', '1'),
  group('2', 'Liabilities', 'الخصوم', 'Liabilities'),
  group('20', 'Payables', 'الذمم الدائنة', 'Liabilities', '2'),
  group('21', 'Tax Liabilities', 'التزامات ضريبية', 'Liabilities', '2'),
  group('22', 'Payroll Liabilities', 'التزامات الرواتب', 'Liabilities', '2'),
  group('23', 'Customer Credits', 'أرصدة العملاء', 'Liabilities', '2'),
  group('24', 'Goods Received Not Billed', 'بضائع مستلمة غير مفوترة', 'Liabilities', '2'),
  group('29', 'Outstanding Payments', 'مدفوعات معلقة', 'Liabilities', '2'),
  group('3', 'Equity', 'حقوق الملكية', 'Equity'),
  group('4', 'Income', 'الإيرادات', 'Revenue'),
  group('5', 'Cost of Revenue', 'تكلفة الإيرادات', 'Expense'),
  group('6', 'Expenses', 'المصروفات', 'Expense'),
]

const account = (
  code: string,
  name: string,
  nameAr: string,
  accountType: FinanceTemplateAccount['accountType'],
  reconcile = false,
): FinanceTemplateAccount => ({ code, name, nameAr, accountType, reconcile })

export const SA_GARAGE_ACCOUNTS: readonly FinanceTemplateAccount[] = [
  account('1000', 'Cash Box', 'صندوق النقد', 'asset_cash'),
  account('1010', 'Bank', 'البنك', 'asset_cash'),
  account('1020', 'Mada and Cards Clearing', 'تسوية مدى والبطاقات', 'asset_cash'),
  account('1030', 'Tamara Clearing', 'تسوية تمارا', 'asset_cash'),
  account('1040', 'Tabby Clearing', 'تسوية تابي', 'asset_cash'),
  account('1100', 'Receivables – Individuals', 'ذمم العملاء – أفراد', 'asset_receivable', true),
  account('1110', 'Receivables – Corporate and Fleet', 'ذمم العملاء – شركات وأساطيل', 'asset_receivable', true),
  account('1150', 'Insurance Claims Receivable', 'مطالبات التأمين المستحقة', 'asset_receivable', true),
  account('1200', 'Inventory – Parts', 'مخزون قطع الغيار', 'asset_current'),
  account('1210', 'Inventory – Consumables', 'مخزون المستهلكات', 'asset_current'),
  account('1300', 'Fixed Assets', 'الأصول الثابتة', 'asset_fixed'),
  account('1310', 'Workshop Equipment', 'معدات الورشة', 'asset_fixed'),
  account('1400', 'Input VAT Recoverable', 'ضريبة القيمة المضافة المدخلات', 'asset_current'),
  account('1500', 'Prepaid Expenses', 'مصروفات مدفوعة مقدماً', 'asset_prepayments'),
  account('1900', 'Outstanding Receipts', 'مقبوضات معلقة', 'asset_current', true),
  account('1990', 'Suspense', 'حساب معلق', 'asset_current'),
  account('2000', 'Accounts Payable', 'الذمم الدائنة', 'liability_payable', true),
  account('2100', 'Output VAT Payable', 'ضريبة القيمة المضافة المخرجات', 'liability_current'),
  account('2150', 'Insurance Settlements Held', 'تسويات التأمين المحتجزة', 'liability_current'),
  account('2200', 'Salaries Payable', 'رواتب مستحقة', 'liability_current'),
  account('2210', 'Payroll Deductions Payable (GOSI)', 'استقطاعات الرواتب المستحقة', 'liability_current'),
  account('2300', 'Customer Refunds Payable', 'مبالغ مستردة للعملاء', 'liability_current', true),
  account('2310', 'Customer Store Credit', 'رصيد العملاء لدى الورشة', 'liability_current'),
  account('2400', 'Goods Received Not Billed', 'بضائع مستلمة غير مفوترة', 'liability_current'),
  account('2900', 'Outstanding Payments', 'مدفوعات معلقة', 'liability_current', true),
  account('3000', "Owner's Equity", 'حقوق المالك', 'equity'),
  account('3100', 'Retained Earnings', 'الأرباح المحتجزة', 'equity_unaffected'),
  account('4000', 'Labour Revenue', 'إيرادات الأجور', 'income'),
  account('4100', 'Parts Revenue', 'إيرادات قطع الغيار', 'income'),
  account('4200', 'Other Income', 'إيرادات أخرى', 'income_other'),
  account('4900', 'Discounts Allowed', 'الخصومات الممنوحة', 'income'),
  account('5000', 'Cost of Parts Sold', 'تكلفة قطع الغيار المباعة', 'expense_direct_cost'),
  account('5100', 'Subcontracted Work', 'أعمال مقاولة من الباطن', 'expense_direct_cost'),
  account('6000', 'Operating Expenses', 'مصروفات تشغيلية', 'expense'),
  account('6100', 'Salaries and Wages', 'الرواتب والأجور', 'expense'),
  account('6200', 'Rent', 'الإيجار', 'expense'),
  account('6300', 'Utilities', 'المرافق', 'expense'),
  account('6400', 'Marketing', 'التسويق', 'expense'),
  account('6500', 'Bank and Gateway Fees', 'رسوم البنك وبوابات الدفع', 'expense'),
  account('6600', 'Cash Difference', 'فرق النقدية', 'expense'),
  account('6700', 'Exchange Difference', 'فرق العملة', 'expense'),
  account('6900', 'Depreciation', 'الإهلاك', 'expense_depreciation'),
]

export const SA_GARAGE_JOURNALS: readonly FinanceTemplateJournal[] = [
  { code: 'INV', name: 'Customer Invoices', nameAr: 'فواتير العملاء', type: 'sale', defaultAccountCode: '4000', perBranch: false },
  { code: 'BILL', name: 'Vendor Bills', nameAr: 'فواتير الموردين', type: 'purchase', defaultAccountCode: '2000', perBranch: false },
  { code: 'BNK1', name: 'Bank', nameAr: 'البنك', type: 'bank', defaultAccountCode: '1010', perBranch: false },
  { code: 'CSH1', name: 'Cash', nameAr: 'النقدية', type: 'cash', defaultAccountCode: '1000', perBranch: true },
  { code: 'MADA', name: 'Mada and Cards', nameAr: 'مدى والبطاقات', type: 'bank', defaultAccountCode: '1020', perBranch: false },
  { code: 'MISC', name: 'Miscellaneous Operations', nameAr: 'العمليات المتنوعة', type: 'general', defaultAccountCode: null, perBranch: false },
]

/** The payment method lines each template journal opens with (finance F1-07,
 *  Odoo `account.payment.method.line`). Cash is immediate: its lines land on
 *  the cash journal's own account. Cards and bank transfers wait on the
 *  outstanding account of their direction until the bank statement says the
 *  money arrived (F2-06). The cash lines open on every branch's cash journal. */
const methodLine = (
  journalCode: string,
  methodCode: string,
  paymentType: 'inbound' | 'outbound',
  name: string,
  nameAr: string,
  immediate = false,
): FinanceTemplatePaymentMethodLine => ({ journalCode, methodCode, paymentType, name, nameAr, immediate })

export const SA_GARAGE_PAYMENT_METHOD_LINES: readonly FinanceTemplatePaymentMethodLine[] = [
  methodLine('CSH1', 'Cash', 'inbound', 'Cash', 'نقدًا', true),
  methodLine('CSH1', 'Cash', 'outbound', 'Cash', 'نقدًا', true),
  methodLine('MADA', 'Mada', 'inbound', 'Mada', 'مدى'),
  methodLine('MADA', 'Visa', 'inbound', 'Visa', 'فيزا'),
  methodLine('MADA', 'Mastercard', 'inbound', 'Mastercard', 'ماستركارد'),
  methodLine('MADA', 'Credit', 'inbound', 'Credit card', 'بطاقة ائتمان'),
  methodLine('BNK1', 'Bank transfer', 'inbound', 'Bank transfer', 'تحويل بنكي'),
  methodLine('BNK1', 'Bank Transfer', 'inbound', 'Bank transfer', 'تحويل بنكي'),
  methodLine('BNK1', 'Cheque', 'inbound', 'Cheque', 'شيك'),
  methodLine('BNK1', 'Bank transfer', 'outbound', 'Bank transfer', 'تحويل بنكي'),
  methodLine('BNK1', 'Bank Transfer', 'outbound', 'Bank transfer', 'تحويل بنكي'),
  methodLine('BNK1', 'Cheque', 'outbound', 'Cheque', 'شيك'),
]

/** The boxes of the Saudi VAT return the template names. Named, not numbered:
 *  the return form's own numbering belongs to the authority's current form,
 *  which this template does not claim to mirror. */
export const SA_GARAGE_TAX_GRIDS: readonly FinanceTemplateTaxGrid[] = [
  { code: 'SA-VAT-S-STD-BASE', name: 'Standard-rated sales: base', nameAr: 'المبيعات الخاضعة للنسبة الأساسية: الوعاء', kind: 'base', sign: 1 },
  { code: 'SA-VAT-S-STD-TAX', name: 'Standard-rated sales: VAT', nameAr: 'المبيعات الخاضعة للنسبة الأساسية: الضريبة', kind: 'tax', sign: 1 },
  { code: 'SA-VAT-S-ZERO-BASE', name: 'Zero-rated sales: base', nameAr: 'المبيعات الخاضعة لنسبة الصفر: الوعاء', kind: 'base', sign: 1 },
  { code: 'SA-VAT-S-EXEMPT-BASE', name: 'Exempt sales: base', nameAr: 'المبيعات المعفاة: الوعاء', kind: 'base', sign: 1 },
  { code: 'SA-VAT-P-STD-BASE', name: 'Standard-rated purchases: base', nameAr: 'المشتريات الخاضعة للنسبة الأساسية: الوعاء', kind: 'base', sign: 1 },
  { code: 'SA-VAT-P-STD-TAX', name: 'Standard-rated purchases: VAT', nameAr: 'المشتريات الخاضعة للنسبة الأساسية: الضريبة', kind: 'tax', sign: 1 },
]

export const SA_GARAGE_TAXES: readonly FinanceTemplateTax[] = [
  {
    code: 'VAT15S', name: 'VAT 15% (Sales)', nameAr: 'ضريبة القيمة المضافة 15% (المبيعات)', use: 'sale', treatment: 'standard', rateBasisPoints: 1500, accountCode: '2100',
    grids: [
      { gridCode: 'SA-VAT-S-STD-BASE', appliesTo: 'invoice', kind: 'base' },
      { gridCode: 'SA-VAT-S-STD-TAX', appliesTo: 'invoice', kind: 'tax' },
      { gridCode: 'SA-VAT-S-STD-BASE', appliesTo: 'refund', kind: 'base' },
      { gridCode: 'SA-VAT-S-STD-TAX', appliesTo: 'refund', kind: 'tax' },
    ],
  },
  {
    code: 'VAT15P', name: 'VAT 15% (Purchases)', nameAr: 'ضريبة القيمة المضافة 15% (المشتريات)', use: 'purchase', treatment: 'standard', rateBasisPoints: 1500, accountCode: '1400',
    grids: [
      { gridCode: 'SA-VAT-P-STD-BASE', appliesTo: 'invoice', kind: 'base' },
      { gridCode: 'SA-VAT-P-STD-TAX', appliesTo: 'invoice', kind: 'tax' },
      { gridCode: 'SA-VAT-P-STD-BASE', appliesTo: 'refund', kind: 'base' },
      { gridCode: 'SA-VAT-P-STD-TAX', appliesTo: 'refund', kind: 'tax' },
    ],
  },
  {
    code: 'VAT0', name: 'Zero-rated', nameAr: 'خاضع لنسبة الصفر', use: 'sale', treatment: 'zero_rated', rateBasisPoints: 0, accountCode: '2100',
    grids: [
      { gridCode: 'SA-VAT-S-ZERO-BASE', appliesTo: 'invoice', kind: 'base' },
      { gridCode: 'SA-VAT-S-ZERO-BASE', appliesTo: 'refund', kind: 'base' },
    ],
  },
  {
    code: 'VATEX', name: 'Exempt', nameAr: 'معفى', use: 'sale', treatment: 'exempt', rateBasisPoints: 0, accountCode: '2100',
    grids: [
      { gridCode: 'SA-VAT-S-EXEMPT-BASE', appliesTo: 'invoice', kind: 'base' },
      { gridCode: 'SA-VAT-S-EXEMPT-BASE', appliesTo: 'refund', kind: 'base' },
    ],
  },
  { code: 'VATOOS', name: 'Out of Scope', nameAr: 'خارج النطاق', use: 'sale', treatment: 'out_of_scope', rateBasisPoints: 0, accountCode: null, grids: [] },
]

export const SA_GARAGE_PAYMENT_TERMS: readonly FinanceTemplatePaymentTerm[] = [
  { code: 'IMMEDIATE', name: 'Immediate Payment', nameAr: 'الدفع الفوري', netDays: 0, endOfMonth: false },
  { code: 'NET15', name: '15 Days', nameAr: '15 يوماً', netDays: 15, endOfMonth: false },
  { code: 'NET30', name: '30 Days', nameAr: '30 يوماً', netDays: 30, endOfMonth: false },
  { code: 'NET60', name: '60 Days', nameAr: '60 يوماً', netDays: 60, endOfMonth: false },
  { code: 'NET90', name: '90 Days', nameAr: '90 يوماً', netDays: 90, endOfMonth: false },
  { code: 'EOM', name: 'End of Month', nameAr: 'نهاية الشهر', netDays: 0, endOfMonth: true },
]

export const SA_GARAGE_DEFAULT_ACCOUNTS: FinanceTemplateDefaultAccounts = {
  receivable_individual: '1100',
  receivable_corporate: '1110',
  payable: '2000',
  income_labour: '4000',
  income_parts: '4100',
  expense: '6000',
  discount_allowed: '4900',
  outstanding_receipts: '1900',
  outstanding_payments: '2900',
  cash_difference: '6600',
  exchange_difference: '6700',
  suspense: '1990',
} satisfies Record<DefaultAccountKey, string>

/** Every posting role's account in this template — what `seedFinanceSetup`
 *  writes into `company_accounting_settings` (finance F1-03). The first twelve
 *  are `SA_GARAGE_DEFAULT_ACCOUNTS` under their role names. */
export const SA_GARAGE_ROLE_ACCOUNTS: Readonly<Record<AccountRole, string>> = {
  receivableIndividual: SA_GARAGE_DEFAULT_ACCOUNTS.receivable_individual,
  receivableCorporate: SA_GARAGE_DEFAULT_ACCOUNTS.receivable_corporate,
  payable: SA_GARAGE_DEFAULT_ACCOUNTS.payable,
  incomeLabour: SA_GARAGE_DEFAULT_ACCOUNTS.income_labour,
  incomeParts: SA_GARAGE_DEFAULT_ACCOUNTS.income_parts,
  expense: SA_GARAGE_DEFAULT_ACCOUNTS.expense,
  discountAllowed: SA_GARAGE_DEFAULT_ACCOUNTS.discount_allowed,
  suspense: SA_GARAGE_DEFAULT_ACCOUNTS.suspense,
  outstandingReceipts: SA_GARAGE_DEFAULT_ACCOUNTS.outstanding_receipts,
  outstandingPayments: SA_GARAGE_DEFAULT_ACCOUNTS.outstanding_payments,
  cashDifference: SA_GARAGE_DEFAULT_ACCOUNTS.cash_difference,
  exchangeDifference: SA_GARAGE_DEFAULT_ACCOUNTS.exchange_difference,
  outputVat: '2100',
  inputVat: '1400',
  customerRefunds: '2300',
  customerCredit: '2310',
  goodsReceivedNotBilled: '2400',
  inventory: '1200',
  insuranceClaimsReceivable: '1150',
  insuranceSettlementsHeld: '2150',
  salariesPayable: '2200',
  payrollDeductions: '2210',
  salariesExpense: '6100',
  cash: '1000',
  bank: '1010',
  madaClearing: '1020',
}
