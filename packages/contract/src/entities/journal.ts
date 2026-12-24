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
import { halalas, isoDate, nonEmpty, ulid } from '../primitives'
import { appRow } from './common'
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
  { role: 'customerCredit', column: 'customer_credit_account_id', en: 'Customer store credit', ar: 'رصيد العملاء لدى الورشة' },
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

/* The general ledger: journal entries, their lines, and the documents that
 *  post to them.
 *
 *  A journal entry is a header — a date, a reference, a narration, a debit and a
 *  credit total — and the lines that make it double-entry. Until `journal_lines`
 *  existed, an entry could not name the accounts it moved, so a finance user
 *  reading an invoice or a supplier bill could see that *something* had been
 *  posted and never what. These are the schemas for the read that answers it:
 *  the Odoo "Journal Items" tab, in effect.
 *
 *  **The link back to the document is two facts, not one.** Every posting
 *  records the business event that caused it in `journal_entries.source` and
 *  `journal_entries.source_id` — `invoice` + the invoice's id, `supplier_bill`
 *  + the bill's id — and every posting of a document also carries that
 *  document's own code in `journal_entries.ref`. The first is exact and
 *  machine-readable; the second is what a bookkeeper reads and what ties the
 *  *other* postings of a document to it (a payment against an invoice carries
 *  the invoice's code as its reference, because its `source_id` is the payment's
 *  own id). A document's journal items are therefore the entries that match
 *  either — and both are recorded by the server, never by a client.
 *
 *  Money is integer halalas everywhere, as in every other entity: the `debit`
 *  and `credit` strings are the formatted figures a screen renders, and the
 *  halalas beside them are what a calculation reads. */
/** The business events that post to the ledger.
 *
 *  A closed set, because each one names the posting rule that produced it:
 *  `invoice` and `payment` are the customer side (routes/invoices.ts),
 *  `supplier_bill`, `supplier_bill_payment` and `supplier_bill_void` are the
 *  supplier side (routes/payables.ts), `goods_receipt` is a receipt against a
 *  purchase order (routes/procurement.ts), `credit_note` is a credit note and
 *  its reversal (accounting/credit-effects.ts) and `opening_balance` is the one
 *  manual entry a tenant opens its books with (routes/opening-balances.ts).
 *
 *  A posting whose source is not named here is still readable — the column is
 *  free text in the database — but it is not one this contract claims to know
 *  how to read, so `journalSource` is used where a source is *asserted* and a
 *  plain string where one is merely carried. */
export const journalSource = z.enum([
  'invoice',
  'payment',
  'goods_receipt',
  'supplier_bill',
  'supplier_bill_payment',
  'supplier_bill_void',
  'credit_note',
  'opening_balance',
])
export type JournalSource = z.infer<typeof journalSource>

/** The kinds of document the journal-items read serves.
 *
 *  Each one resolves to a table, a code column and the posting source that
 *  document uses — so the read is one rule ("the entry this document posted, or
 *  the entry that carries its code") rather than one per screen.
 *
 *  The five kinds are the documents that reach the ledger on their own
 *  account: what the workshop sells (`invoice`), what it buys
 *  (`supplier-bill`), what it orders (`purchase-order`), and the two notes
 *  that reduce one of those (`credit-note`, `debit-note`). */
export const journalDocumentKind = z.enum([
  'invoice',
  'supplier-bill',
  'purchase-order',
  'credit-note',
  'debit-note',
])
export type JournalDocumentKind = z.infer<typeof journalDocumentKind>

/** One journal entry, as the ledger read presents it.
 *
 *  `id` is the ledger's own code (`JE-2026-0089`) — the identifier a
 *  bookkeeper reads on a trial balance — and the ULID sits beside it in `_id`,
 *  as it does on every row in this contract. */
export const journalEntryRow = appRow({
  /** `JE-2026-0089` — the ledger's own code. */
  id: z.string(),
  /** The same code, named for the field the trial balance prints it under. */
  code: z.string(),
  /** `"Jul 21, 2026"` — formatted at the boundary. */
  date: z.string(),
  /** `YYYY-MM-DD` — the same day, machine-readable. */
  entryDate: isoDate,
  /** The document this entry was posted for — the invoice's or the bill's own
   *  code. Empty for an entry with no document behind it (an opening balance). */
  ref: z.string(),
  narration: z.string(),
  /** `"SAR 1,840"`. */
  debit: z.string(),
  /** `"SAR 1,840"`. */
  credit: z.string(),
  debitHalalas: halalas,
  creditHalalas: halalas,
  status: z.string(),
  /** The business event that caused this posting. Null for a manual entry. */
  source: z.string().nullable(),
  /** The id of that document. Null for a manual entry. */
  sourceId: z.string().nullable(),
})
export type JournalEntryRow = z.infer<typeof journalEntryRow>

/** One line of a journal entry — one account, one side, one amount.
 *
 *  A line carries either a debit or a credit, never both and never neither:
 *  the database enforces that the entry balances (`journal_lines_balanced`),
 *  and this schema says the same thing about the shape a screen reads. */
export const journalLineRow = appRow({
  /** The entry this line belongs to. */
  journalEntryId: ulid,
  /** The account's ULID. */
  accountId: ulid,
  /** `6000` — the code the posting rules are written against. */
  accountCode: z.string(),
  /** `Operating Expenses` — the account's name in the tenant's chart. */
  accountName: z.string(),
  debitHalalas: halalas,
  creditHalalas: halalas,
  /** `"SAR 1,840"` — the debit column as a bookkeeper reads it. */
  debit: z.string(),
  /** `"SAR 0"` — the credit column, zero when the line is a debit. */
  credit: z.string(),
  /** The line's own note, when the posting gave it one. */
  narration: z.string().nullable(),
  /** The line's order within its entry. */
  sort: z.number().int().min(0),
})
export type JournalLineRow = z.infer<typeof journalLineRow>

/** One supplier-bill line, as the bill's "Invoice Lines" tab presents it.
 *
 *  A bill records the supplier's tax invoice as three figures — net, VAT and
 *  gross — because the supplier's document is the authority on what was
 *  bought; this system prices its own sales, not a supplier's invoice. What
 *  the *order* behind the bill does carry is its lines, and Odoo shows exactly
 *  that on a bill raised from a purchase order: the order's lines, each
 *  labelled with the order's code.
 *
 *  So this row is the order's line as the bill presents it, and `label` says
 *  so — `"PO-0001: Brake pads"` — rather than pretending the supplier wrote
 *  it. `origin` says where the line came from, so a screen can say so too. */
export const supplierBillLineRow = z.object({
  /** The order's code and the line's description, as Odoo labels a bill line
   *  raised from an order. */
  label: z.string(),
  /** The part's SKU, when the line names one. */
  product: z.string().nullable(),
  description: z.string(),
  descriptionAr: z.string().nullable(),
  qty: z.number().min(0),
  /** How much of the line has arrived. */
  receivedQty: z.number().int().min(0),
  unitPriceHalalas: halalas,
  lineTotalHalalas: halalas,
  /** The order's code — empty for a line with no order behind it. */
  purchaseOrderCode: z.string(),
})
export type SupplierBillLineRow = z.infer<typeof supplierBillLineRow>

/** The bill's lines, and the order they came from.
 *
 *  `lines.origin` is `purchase_order` when the bill is linked to an order and
 *  the order's lines are shown, and `none` when the bill records no order —
 *  in which case `lines` is empty and the screen says the bill carries no line
 *  detail rather than showing an empty table as if the supplier had sent
 *  nothing. */
export const supplierBillLinesView = z.object({
  /** The order behind the bill, when there is one. */
  purchaseOrder: z
    .object({
      id: ulid,
      code: z.string(),
      status: z.string(),
      supplierName: z.string(),
      expectedAt: z.string().nullable(),
      subtotalHalalas: halalas,
      taxHalalas: halalas,
      totalHalalas: halalas,
    })
    .nullable(),
  lines: z.array(supplierBillLineRow),
  /** `purchase_order` — where the lines came from; `none` — the bill records
   *  no order, so it has no line detail. */
  origin: z.enum(['purchase_order', 'none']),
})
export type SupplierBillLinesView = z.infer<typeof supplierBillLinesView>

/** The read a document's "Journal Items" tab makes.
 *
 *  Every entry the document posted, plus the entries that carry its code (its
 *  payments, its reversal), each with the lines that make it up. The document
 *  itself is named in the answer so a screen can label the tab with the code
 *  it is looking at. */
export const journalItemsView = z.object({
  /** Which document was asked for. */
  kind: journalDocumentKind,
  /** The document's own code. */
  code: z.string(),
  /** The document's ULID. */
  id: ulid,
  entries: z.array(
    journalEntryRow.extend({
      lines: z.array(journalLineRow),
    }),
  ),
})
export type JournalItemsView = z.infer<typeof journalItemsView>

/** The identity of a document for the journal-items read.
 *
 *  The kind names the table; the id may be the ULID or the document's own
 *  code, so a link from a list row works whichever the screen holds. */
export const journalItemsRequest = z.object({
  kind: journalDocumentKind,
  id: nonEmpty.max(64),
})
export type JournalItemsRequest = z.infer<typeof journalItemsRequest>
