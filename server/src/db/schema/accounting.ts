/** Accounting: chart of accounts, journals, entries and lines, fiscal
 *  periods, reconciliation, partners and payment terms, taxes, account
 *  payments, year-end closes and Odoo external ids. */
import { sql } from 'drizzle-orm'
import {
  bigint,
  boolean,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core'
import { money, ULID_LENGTH } from './_columns'
import { tenant } from './_tenant'
import { organizations } from './organizations'
import { customers } from './customers-vehicles'
import { suppliers } from './procurement'

export const chartOfAccounts = pgTable(
  'chart_of_accounts',
  {
    ...tenant,
    code: varchar('code', { length: 24 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    /** The five-class view (`Assets` … `Expense`), derived from `accountType`
     *  by the `chart_of_accounts_sync_class()` trigger (`drizzle/0147`) on
     *  every write — what the posting sign rule and the statements read. */
    type: varchar('type', { length: 40 }).notNull(),
    balanceHalalas: money('balance_halalas').notNull().default(0),
    childrenCount: integer('children_count').notNull().default(0),
    parentId: varchar('parent_id', { length: ULID_LENGTH }),
    /* ── finance F1-01: Odoo `account.account` fields (`drizzle/0147`) ── */
    nameAr: varchar('name_ar', { length: 200 }),
    /** Odoo's technical account type, one of `ACCOUNT_TYPES` in the contract
     *  (CHECKed). A raw insert that names only `type` gets its class's default
     *  from the trigger. */
    accountType: varchar('account_type', { length: 32 }).notNull(),
    reconcile: boolean('reconcile').notNull().default(false),
    currency: varchar('currency', { length: 3 }),
    /** Archived: kept for its history, refused by `postJournalEntry`. */
    deprecated: boolean('deprecated').notNull().default(false),
    note: text('note'),
    odooExternalId: varchar('odoo_external_id', { length: 128 }),
    /** Same-org reference to `account_groups.id`; no foreign key, like `parentId`. */
    groupId: varchar('group_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('coa_org_code_idx').on(t.orgId, t.code),
    byGroup: index('coa_org_group_idx').on(t.orgId, t.groupId),
    /* ADR-009 (`drizzle/0137`): legal composite FK target for
     *  `journal_lines.account_id`. */
    orgScopedId: uniqueIndex('chart_of_accounts_org_id_key').on(t.orgId, t.id),
  }),
)

/** Odoo's `account.group` (finance F1-01, `drizzle/0147`): a named range of
 *  account codes by prefix, nested by `parentId`. Org-level like the chart
 *  (`account_groups_org_level` CHECKs `branch_id IS NULL`). Nothing is ever
 *  posted to a group; the chart screen rolls account balances up into it. */
export const accountGroups = pgTable(
  'account_groups',
  {
    ...tenant,
    codePrefixStart: varchar('code_prefix_start', { length: 24 }).notNull(),
    codePrefixEnd: varchar('code_prefix_end', { length: 24 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    nameAr: varchar('name_ar', { length: 200 }),
    parentId: varchar('parent_id', { length: ULID_LENGTH }),
    odooExternalId: varchar('odoo_external_id', { length: 128 }),
  },
  (t) => ({
    rangePerOrg: uniqueIndex('account_groups_org_range_idx')
      .on(t.orgId, t.codePrefixStart, t.codePrefixEnd)
      .where(sql`${t.deletedAt} is null`),
    byParent: index('account_groups_org_parent_idx').on(t.orgId, t.parentId),
  }),
)

/* ── finance F1-03: journals, default accounts, sequences (`drizzle/0149`) ── */

/** Odoo's `account.journal`. Every posting is made in one, and its entries are
 *  numbered from the journal's own gapless sequence per year
 *  (`journalSequences`). A cash journal is a branch's cash box and may carry
 *  `branchId`; every other type is the organization's
 *  (`account_journals_branch_only_cash` CHECK, SQL only). The account columns
 *  are same-org references to the chart. */
export const accountJournals = pgTable(
  'account_journals',
  {
    ...tenant,
    code: varchar('code', { length: 8 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    nameAr: varchar('name_ar', { length: 200 }),
    /** `sale` · `purchase` · `bank` · `cash` · `general` (CHECKed). */
    type: varchar('type', { length: 16 }).notNull(),
    defaultAccountId: varchar('default_account_id', { length: ULID_LENGTH }),
    suspenseAccountId: varchar('suspense_account_id', { length: ULID_LENGTH }),
    profitAccountId: varchar('profit_account_id', { length: ULID_LENGTH }),
    lossAccountId: varchar('loss_account_id', { length: ULID_LENGTH }),
    active: boolean('active').notNull().default(true),
    odooExternalId: varchar('odoo_external_id', { length: 128 }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('account_journals_org_code_idx')
      .on(t.orgId, t.code)
      .where(sql`${t.deletedAt} is null`),
    orgScopedId: uniqueIndex('account_journals_org_id_key').on(t.orgId, t.id),
    byType: index('account_journals_org_type_branch_idx').on(t.orgId, t.type, t.branchId),
    defaultAccount: foreignKey({
      name: 'account_journals_default_account_fk',
      columns: [t.orgId, t.defaultAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    suspenseAccount: foreignKey({
      name: 'account_journals_suspense_account_fk',
      columns: [t.orgId, t.suspenseAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    profitAccount: foreignKey({
      name: 'account_journals_profit_account_fk',
      columns: [t.orgId, t.profitAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    lossAccount: foreignKey({
      name: 'account_journals_loss_account_fk',
      columns: [t.orgId, t.lossAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
  }),
)

/** The organization's default accounts, by the role the posting rules give
 *  them (`ACCOUNT_ROLES` in the contract; `resolveAccounts` reads it). One row
 *  per organization, org-level (`company_accounting_settings_org_level`
 *  CHECK). A NULL role is unmapped and a posting that needs it is refused —
 *  never posted to a literal code. `fiscalLockDate` is read from F2-07. */
export const companyAccountingSettings = pgTable(
  'company_accounting_settings',
  {
    ...tenant,
    receivableIndividualAccountId: varchar('receivable_individual_account_id', { length: ULID_LENGTH }),
    receivableCorporateAccountId: varchar('receivable_corporate_account_id', { length: ULID_LENGTH }),
    payableAccountId: varchar('payable_account_id', { length: ULID_LENGTH }),
    incomeLabourAccountId: varchar('income_labour_account_id', { length: ULID_LENGTH }),
    incomePartsAccountId: varchar('income_parts_account_id', { length: ULID_LENGTH }),
    expenseAccountId: varchar('expense_account_id', { length: ULID_LENGTH }),
    discountAllowedAccountId: varchar('discount_allowed_account_id', { length: ULID_LENGTH }),
    suspenseAccountId: varchar('suspense_account_id', { length: ULID_LENGTH }),
    outstandingReceiptsAccountId: varchar('outstanding_receipts_account_id', { length: ULID_LENGTH }),
    outstandingPaymentsAccountId: varchar('outstanding_payments_account_id', { length: ULID_LENGTH }),
    cashDifferenceAccountId: varchar('cash_difference_account_id', { length: ULID_LENGTH }),
    exchangeDifferenceAccountId: varchar('exchange_difference_account_id', { length: ULID_LENGTH }),
    outputVatAccountId: varchar('output_vat_account_id', { length: ULID_LENGTH }),
    inputVatAccountId: varchar('input_vat_account_id', { length: ULID_LENGTH }),
    customerRefundsAccountId: varchar('customer_refunds_account_id', { length: ULID_LENGTH }),
    /** Store credit (`drizzle/0192`): NULL until the workshop first uses it. */
    customerCreditAccountId: varchar('customer_credit_account_id', { length: ULID_LENGTH }),
    goodsReceivedNotBilledAccountId: varchar('goods_received_not_billed_account_id', { length: ULID_LENGTH }),
    inventoryAccountId: varchar('inventory_account_id', { length: ULID_LENGTH }),
    insuranceClaimsReceivableAccountId: varchar('insurance_claims_receivable_account_id', { length: ULID_LENGTH }),
    insuranceSettlementsHeldAccountId: varchar('insurance_settlements_held_account_id', { length: ULID_LENGTH }),
    salariesPayableAccountId: varchar('salaries_payable_account_id', { length: ULID_LENGTH }),
    payrollDeductionsAccountId: varchar('payroll_deductions_account_id', { length: ULID_LENGTH }),
    salariesExpenseAccountId: varchar('salaries_expense_account_id', { length: ULID_LENGTH }),
    cashAccountId: varchar('cash_account_id', { length: ULID_LENGTH }),
    bankAccountId: varchar('bank_account_id', { length: ULID_LENGTH }),
    madaClearingAccountId: varchar('mada_clearing_account_id', { length: ULID_LENGTH }),
    fiscalLockDate: date('fiscal_lock_date'),
  },
  (t) => ({
    onePerOrg: uniqueIndex('company_accounting_settings_org_idx').on(t.orgId),
    receivableIndividualAccount: foreignKey({
      name: 'cas_receivable_individual_account_fk',
      columns: [t.orgId, t.receivableIndividualAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    receivableCorporateAccount: foreignKey({
      name: 'cas_receivable_corporate_account_fk',
      columns: [t.orgId, t.receivableCorporateAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    payableAccount: foreignKey({
      name: 'cas_payable_account_fk',
      columns: [t.orgId, t.payableAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    incomeLabourAccount: foreignKey({
      name: 'cas_income_labour_account_fk',
      columns: [t.orgId, t.incomeLabourAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    incomePartsAccount: foreignKey({
      name: 'cas_income_parts_account_fk',
      columns: [t.orgId, t.incomePartsAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    expenseAccount: foreignKey({
      name: 'cas_expense_account_fk',
      columns: [t.orgId, t.expenseAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    discountAllowedAccount: foreignKey({
      name: 'cas_discount_allowed_account_fk',
      columns: [t.orgId, t.discountAllowedAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    suspenseAccount: foreignKey({
      name: 'cas_suspense_account_fk',
      columns: [t.orgId, t.suspenseAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    outstandingReceiptsAccount: foreignKey({
      name: 'cas_outstanding_receipts_account_fk',
      columns: [t.orgId, t.outstandingReceiptsAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    outstandingPaymentsAccount: foreignKey({
      name: 'cas_outstanding_payments_account_fk',
      columns: [t.orgId, t.outstandingPaymentsAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    cashDifferenceAccount: foreignKey({
      name: 'cas_cash_difference_account_fk',
      columns: [t.orgId, t.cashDifferenceAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    exchangeDifferenceAccount: foreignKey({
      name: 'cas_exchange_difference_account_fk',
      columns: [t.orgId, t.exchangeDifferenceAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    outputVatAccount: foreignKey({
      name: 'cas_output_vat_account_fk',
      columns: [t.orgId, t.outputVatAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    inputVatAccount: foreignKey({
      name: 'cas_input_vat_account_fk',
      columns: [t.orgId, t.inputVatAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    customerRefundsAccount: foreignKey({
      name: 'cas_customer_refunds_account_fk',
      columns: [t.orgId, t.customerRefundsAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    customerCreditAccount: foreignKey({
      name: 'cas_customer_credit_account_fk',
      columns: [t.orgId, t.customerCreditAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    goodsReceivedNotBilledAccount: foreignKey({
      name: 'cas_goods_received_not_billed_account_fk',
      columns: [t.orgId, t.goodsReceivedNotBilledAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    inventoryAccount: foreignKey({
      name: 'cas_inventory_account_fk',
      columns: [t.orgId, t.inventoryAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    insuranceClaimsReceivableAccount: foreignKey({
      name: 'cas_insurance_claims_receivable_account_fk',
      columns: [t.orgId, t.insuranceClaimsReceivableAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    insuranceSettlementsHeldAccount: foreignKey({
      name: 'cas_insurance_settlements_held_account_fk',
      columns: [t.orgId, t.insuranceSettlementsHeldAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    salariesPayableAccount: foreignKey({
      name: 'cas_salaries_payable_account_fk',
      columns: [t.orgId, t.salariesPayableAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    payrollDeductionsAccount: foreignKey({
      name: 'cas_payroll_deductions_account_fk',
      columns: [t.orgId, t.payrollDeductionsAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    salariesExpenseAccount: foreignKey({
      name: 'cas_salaries_expense_account_fk',
      columns: [t.orgId, t.salariesExpenseAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    cashAccount: foreignKey({
      name: 'cas_cash_account_fk',
      columns: [t.orgId, t.cashAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    bankAccount: foreignKey({
      name: 'cas_bank_account_fk',
      columns: [t.orgId, t.bankAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    madaClearingAccount: foreignKey({
      name: 'cas_mada_clearing_account_fk',
      columns: [t.orgId, t.madaClearingAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
  }),
)

/** The next number of a journal's entries in one year. Advanced only by
 *  `nextJournalSequenceCode` inside the posting's transaction, so a rolled-back
 *  posting returns its number. RLS is org-only, like `documentSequences`. */
export const journalSequences = pgTable(
  'journal_sequences',
  {
    orgId: varchar('org_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    journalId: varchar('journal_id', { length: ULID_LENGTH }).notNull(),
    year: integer('year').notNull(),
    nextNumber: integer('next_number').notNull().default(1),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    pk: primaryKey({ name: 'journal_sequences_pk', columns: [t.orgId, t.journalId, t.year] }),
    journal: foreignKey({
      name: 'journal_sequences_journal_fk',
      columns: [t.orgId, t.journalId],
      foreignColumns: [accountJournals.orgId, accountJournals.id],
    }).onDelete('restrict'),
  }),
)
/* ── end F1-03 ── */

/** One accounting month, and whether the ledger may still move inside it
 *  (`drizzle/0157`).
 *
 *  A row exists only once someone has acted on that month: there is no
 *  pre-seeded calendar, because a month nobody has closed is open, and storing
 *  twelve rows a year to say so would mean every organization carries a table
 *  of facts that are all the default. `GET /accounting/periods` therefore
 *  presents a month with no row as `open`, and `readPeriodStatus` in
 *  `accounting/periods.ts` is the one place that reads the absence that way.
 *
 *  `postJournalEntry` refuses an entry dated into a locked period. That is one
 *  lock, not Odoo's two: a second "advisors may still post" date answers a
 *  question the permission matrix already answers, and two dates that disagree
 *  are a support call.
 *
 *  Organization-owned, so `branch_id` is null — a period is closed for the
 *  books, and the books are not a branch's. */
export const fiscalPeriods = pgTable(
  'fiscal_periods',
  {
    ...tenant,
    /** `YYYY-MM`. */
    period: varchar('period', { length: 7 }).notNull(),
    status: varchar('status', { length: 16 }).notNull().default('open'),
    note: text('note'),
    lockedAt: timestamp('locked_at', { withTimezone: true }),
    lockedBy: varchar('locked_by', { length: ULID_LENGTH }),
    /** Why the period was reopened, and by whom. Kept on the row rather than
     *  only in `audit_log` because "this month was reopened on 3 March" is the
     *  first thing an auditor asks about a figure that moved after a filing,
     *  and it should be answerable without a log query. */
    reopenedAt: timestamp('reopened_at', { withTimezone: true }),
    reopenedBy: varchar('reopened_by', { length: ULID_LENGTH }),
    reopenReason: text('reopen_reason'),
  },
  (t) => ({
    periodPerOrg: uniqueIndex('fiscal_periods_org_period_idx').on(t.orgId, t.period),
    byStatus: index('fiscal_periods_status_idx').on(t.orgId, t.status, t.period),
  }),
)

/** The general-ledger entry header.
 *
 *  A posted entry is append-only in the database (OC-01, `drizzle/0106`):
 *  triggers refuse UPDATE, DELETE and TRUNCATE once `status` is `'posted'`, on
 *  this table and on `journal_lines`. A correction is a new, reversing entry —
 *  which is already the only correction `accounting/credit-effects.ts` makes.
 *  A draft entry is ordinary editable data; `journal_lines_balanced`
 *  (`drizzle/0031`) is the rule that governs it. */
export const journalEntries = pgTable(
  'journal_entries',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    entryDate: date('entry_date').notNull(),
    ref: varchar('ref', { length: 64 }),
    narration: text('narration'),
    debitHalalas: money('debit_halalas').notNull().default(0),
    creditHalalas: money('credit_halalas').notNull().default(0),
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    /** What produced this entry — `invoice`, `payment`, `goods_receipt` — and
     *  the id of that document. Together they make a posting traceable back to
     *  the business event, and make a double-post detectable. */
    source: varchar('source', { length: 32 }),
    sourceId: varchar('source_id', { length: ULID_LENGTH }),
    /** The journal the entry was posted in (finance F1-03, `drizzle/0149`).
     *  NULL for entries posted before journals existed: they keep their
     *  `JE-YYYY-NNNN` code and are shown as "Legacy JE". */
    journalId: varchar('journal_id', { length: ULID_LENGTH }),
    /** Odoo `account.move.move_type` (finance F1-04, `drizzle/0150`): `entry`
     *  for a plain journal entry, `out_invoice` / `out_refund` for sales
     *  documents, `in_invoice` / `in_refund` for purchases. Written once by
     *  `postJournalEntry`; history keeps the default `entry`. */
    moveType: varchar('move_type', { length: 16 }).notNull().default('entry'),
    /** The counterparty: a `partners` id from finance F1-05 on. Entries posted
     *  under F1-04 hold the `customers` id (sales) or the `suppliers` id
     *  (purchases) — 0106 forbids rewriting them — and readers resolve those
     *  through `partners.customer_id` / `supplier_id`. No foreign key for that
     *  reason. NULL where the posting has no stable counterparty. */
    partnerId: varchar('partner_id', { length: ULID_LENGTH }),
    /** Odoo's `state` (`draft` / `posted` / `cancel`), derived from `status` by
     *  the `journal_entries_state_sync` trigger. NULL on rows older than 0150. */
    state: varchar('state', { length: 8 }),
    invoiceDate: date('invoice_date'),
    invoiceDateDue: date('invoice_date_due'),
    /** Set on the *reversal* entry, naming the entry it reverses; never on the original. */
    reversedEntryId: varchar('reversed_entry_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    byPartner: index('journal_entries_org_partner_idx').on(t.orgId, t.partnerId),
    reversed: foreignKey({
      name: 'journal_entries_reversed_fk',
      columns: [t.orgId, t.reversedEntryId],
      foreignColumns: [t.orgId, t.id],
    }).onDelete('restrict'),
    codePerOrg: uniqueIndex('journal_org_code_idx').on(t.orgId, t.code),
    byJournal: index('journal_entries_org_journal_date_idx').on(t.orgId, t.journalId, t.entryDate),
    journal: foreignKey({
      name: 'journal_entries_journal_fk',
      columns: [t.orgId, t.journalId],
      foreignColumns: [accountJournals.orgId, accountJournals.id],
    }).onDelete('restrict'),
    bySource: index('journal_entries_source_idx').on(t.orgId, t.source, t.sourceId),
    /* ── a6-defects/DEF-009 ── */
    /** One posting per business event (DEF-009, drizzle/0048). The database
     *  half of `alreadyPosted`/`postOnce`, with the same predicate: manual
     *  entries (no source) and soft-deleted entries are outside it. */
    oncePerSource: uniqueIndex('journal_entries_source_uniq')
      .on(t.orgId, t.source, t.sourceId)
      .where(sql`${t.source} is not null and ${t.deletedAt} is null`),
    /* ── end ── */
    /* ADR-009 (`drizzle/0137`): legal composite FK target for
     *  `journal_lines.journal_entry_id`. */
    orgScopedId: uniqueIndex('journal_entries_org_id_key').on(t.orgId, t.id),
    /* ── MVP-27: a tenant opens its books exactly once ── */
    /* `drizzle/0139`: the opening entry has no document behind it, so 0048's
     * `(org_id, source, source_id)` rule cannot make it unique — each request
     * would bring a fresh `source_id`. This is the rule that makes it one. */
    oneOpeningBalancePerTenant: uniqueIndex('journal_entries_opening_balance_uniq')
      .on(t.orgId)
      .where(sql`${t.source} = 'opening_balance' and ${t.deletedAt} is null`),
    /* ── end MVP-27 ── */
  }),
)

/** The lines that make a journal entry double-entry (DF-001, DF-003).
 *
 *  `journal_entries` carries only a header total, so before this table an
 *  "entry" could not name the accounts it moved and `checkJournalBalanced` —
 *  which takes lines and requires at least two — had nothing to be called
 *  with. Every posting route writes a header and its lines together, in one
 *  transaction, after the rule has passed.
 *
 *  `accountCode` sits beside `accountId` on purpose: the code is what a person
 *  reads on a trial balance and what the posting rules are written against, and
 *  it stays legible on the row if the account is later renamed.
 *
 *  Two database-level rules apply, neither of them modelled here because
 *  drizzle-kit does not model triggers: the lines of one entry must balance
 *  (`journal_lines_balanced`, `drizzle/0031`, checked at COMMIT), and the lines
 *  of a *posted* entry cannot be changed, deleted or truncated at all (OC-01,
 *  `drizzle/0106`).
 */
export const journalLines = pgTable(
  'journal_lines',
  {
    ...tenant,
    journalEntryId: varchar('journal_entry_id', { length: ULID_LENGTH }).notNull(),
    accountId: varchar('account_id', { length: ULID_LENGTH }).notNull(),
    accountCode: varchar('account_code', { length: 24 }).notNull(),
    debitHalalas: money('debit_halalas').notNull().default(0),
    creditHalalas: money('credit_halalas').notNull().default(0),
    narration: text('narration'),
    sort: integer('sort').notNull().default(0),
    /* ── finance F1-04 (`drizzle/0150`): Odoo `account.move.line`. Written at
     *  insert by `postJournalEntry`, never updated; the mutable residual and
     *  matching state is `journal_line_reconcile_state`. ── */
    /** A `partners` id from F1-05 on; a customer / supplier id on lines
     *  posted under F1-04 (see `journalEntries.partnerId`). */
    partnerId: varchar('partner_id', { length: ULID_LENGTH }),
    /** The line's label (data, not translated). */
    name: varchar('name', { length: 200 }),
    dateMaturity: date('date_maturity'),
    /** The tax this line belongs to (`account_taxes`, finance F1-06). */
    taxId: varchar('tax_id', { length: ULID_LENGTH }),
    taxBaseLineId: varchar('tax_base_line_id', { length: ULID_LENGTH }),
    analyticDistribution: jsonb('analytic_distribution'),
    partId: varchar('part_id', { length: ULID_LENGTH }),
    lineQuantity: numeric('quantity', { precision: 14, scale: 3, mode: 'number' }),
  },
  (t) => ({
    orgScopedId: uniqueIndex('journal_lines_org_id_key').on(t.orgId, t.id),
    byEntry: index('journal_lines_entry_idx').on(t.orgId, t.journalEntryId),
    byAccount: index('journal_lines_account_idx').on(t.orgId, t.accountId),
    byTax: index('journal_lines_tax_idx').on(t.orgId, t.taxId).where(sql`tax_id IS NOT NULL`),
    /* ADR-009 Tier 1 (`drizzle/0137`): a ledger line outside its entry, or
     *  against no account, unbalances the books. */
    entry: foreignKey({
      name: 'journal_lines_entry_fk',
      columns: [t.orgId, t.journalEntryId],
      foreignColumns: [journalEntries.orgId, journalEntries.id],
    }).onDelete('restrict'),
    account: foreignKey({
      name: 'journal_lines_account_fk',
      columns: [t.orgId, t.accountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    tax: foreignKey({
      name: 'journal_lines_tax_fk',
      columns: [t.orgId, t.taxId],
      foreignColumns: [accountTaxes.orgId, accountTaxes.id],
    }).onDelete('restrict'),
  }),
)

/** The mutable twin of a frozen invoice / refund entry (finance F1-04,
 *  `drizzle/0150`): Odoo keeps `payment_state` and `amount_residual` on the
 *  move; here they live beside it because a posted `journal_entries` row
 *  refuses UPDATE (`drizzle/0106`). Created by `postJournalEntry` for every
 *  entry whose `move_type` is not `entry`; F1-07's matching updates it. No
 *  `tenant` spread: it has no id, soft-delete or version of its own. */
export const journalEntryPaymentState = pgTable(
  'journal_entry_payment_state',
  {
    orgId: varchar('org_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    /** Copied from the entry so `r_branch` behaves as on `journal_entries`. */
    branchId: varchar('branch_id', { length: ULID_LENGTH }),
    journalEntryId: varchar('journal_entry_id', { length: ULID_LENGTH }).primaryKey(),
    paymentState: varchar('payment_state', { length: 12 }).notNull().default('not_paid'),
    amountResidualHalalas: money('amount_residual_halalas').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    byState: index('journal_entry_payment_state_org_state_idx').on(t.orgId, t.paymentState),
    entry: foreignKey({
      name: 'journal_entry_payment_state_entry_fk',
      columns: [t.orgId, t.journalEntryId],
      foreignColumns: [journalEntries.orgId, journalEntries.id],
    }).onDelete('restrict'),
  }),
)

/** The mutable twin of a frozen journal line on a reconcilable account
 *  (finance F1-04, `drizzle/0150`): Odoo's `amount_residual` and
 *  `matching_number`. Created by `postJournalEntry` with residual = debit −
 *  credit; F1-07's matching engine is the only writer after that. */
export const journalLineReconcileState = pgTable(
  'journal_line_reconcile_state',
  {
    orgId: varchar('org_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    branchId: varchar('branch_id', { length: ULID_LENGTH }),
    journalLineId: varchar('journal_line_id', { length: ULID_LENGTH }).primaryKey(),
    amountResidualHalalas: money('amount_residual_halalas').notNull(),
    matchingNumber: varchar('matching_number', { length: 16 }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    byMatching: index('journal_line_reconcile_state_org_matching_idx').on(t.orgId, t.matchingNumber),
    line: foreignKey({
      name: 'journal_line_reconcile_state_line_fk',
      columns: [t.orgId, t.journalLineId],
      foreignColumns: [journalLines.orgId, journalLines.id],
    }).onDelete('restrict'),
  }),
)

/* ── finance F1-05: partners and payment terms (`drizzle/0151`) ── */

/** Odoo's `account.payment.term`. Org-level (`payment_terms_org_level` CHECK,
 *  SQL only). `lines` is the contract's `paymentTermLines`: an array of
 *  `{ valueType, valueHalalas?, percent?, days, endOfMonth }` with exactly one
 *  balance line; `computeDueDate` reads it. */
export const paymentTerms = pgTable(
  'payment_terms',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    nameAr: varchar('name_ar', { length: 200 }),
    lines: jsonb('lines').notNull(),
    active: boolean('active').notNull().default(true),
    odooExternalId: varchar('odoo_external_id', { length: 128 }),
  },
  (t) => ({
    namePerOrg: uniqueIndex('payment_terms_org_name_idx')
      .on(t.orgId, t.name)
      .where(sql`${t.deletedAt} is null`),
    orgScopedId: uniqueIndex('payment_terms_org_id_key').on(t.orgId, t.id),
  }),
)

/** Odoo's `res.partner`: the one counterparty table. Org-level
 *  (`partners_org_level` CHECK, SQL only). Every customer and supplier has
 *  exactly one partner (`customerId` / `supplierId`), created and kept in step
 *  by the `partners_sync_from_customer` / `_supplier` triggers; the partner
 *  owns the accounting fields neither table has. Archived with `active`,
 *  never deleted. */
export const partners = pgTable(
  'partners',
  {
    ...tenant,
    /** `customer` · `vendor` · `both` (CHECKed). */
    kind: varchar('kind', { length: 16 }).notNull(),
    isCompany: boolean('is_company').notNull().default(false),
    name: varchar('name', { length: 200 }).notNull(),
    nameAr: varchar('name_ar', { length: 200 }),
    ref: varchar('ref', { length: 32 }),
    active: boolean('active').notNull().default(true),
    odooExternalId: varchar('odoo_external_id', { length: 128 }),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    supplierId: varchar('supplier_id', { length: ULID_LENGTH }),
    /* B2: identification — stored identifiers, validated by shape only. */
    vatNumber: varchar('vat_number', { length: 15 }),
    crNumber: varchar('cr_number', { length: 10 }),
    email: varchar('email', { length: 254 }),
    phone: varchar('phone', { length: 32 }),
    website: varchar('website', { length: 254 }),
    /** `ar` · `en` (CHECKed). */
    lang: varchar('lang', { length: 2 }),
    /* The Saudi National Address. */
    buildingNumber: varchar('building_number', { length: 4 }),
    street: varchar('street', { length: 200 }),
    streetAr: varchar('street_ar', { length: 200 }),
    district: varchar('district', { length: 200 }),
    districtAr: varchar('district_ar', { length: 200 }),
    city: varchar('city', { length: 200 }),
    cityAr: varchar('city_ar', { length: 200 }),
    postalCode: varchar('postal_code', { length: 5 }),
    additionalNumber: varchar('additional_number', { length: 4 }),
    unitNumber: varchar('unit_number', { length: 16 }),
    shortAddress: varchar('short_address', { length: 8 }),
    /* B3: customer accounting. */
    /** `individual` · `corporate` · `insurer` · `fleet` (CHECKed): which
     *  receivable role a new invoice posts to. */
    customerKind: varchar('customer_kind', { length: 16 }).notNull().default('individual'),
    receivableAccountId: varchar('receivable_account_id', { length: ULID_LENGTH }),
    creditLimitHalalas: money('credit_limit_halalas'),
    paymentTermId: varchar('payment_term_id', { length: ULID_LENGTH }),
    /* B4: vendor accounting. */
    payableAccountId: varchar('payable_account_id', { length: ULID_LENGTH }),
    supplierPaymentTermId: varchar('supplier_payment_term_id', { length: ULID_LENGTH }),
    bankName: varchar('bank_name', { length: 200 }),
    iban: varchar('iban', { length: 24 }),
    customerRank: integer('customer_rank').notNull().default(0),
    supplierRank: integer('supplier_rank').notNull().default(0),
  },
  (t) => ({
    orgScopedId: uniqueIndex('partners_org_id_key').on(t.orgId, t.id),
    customerPerOrg: uniqueIndex('partners_org_customer_idx')
      .on(t.orgId, t.customerId)
      .where(sql`${t.customerId} is not null`),
    supplierPerOrg: uniqueIndex('partners_org_supplier_idx')
      .on(t.orgId, t.supplierId)
      .where(sql`${t.supplierId} is not null`),
    refPerOrg: uniqueIndex('partners_org_ref_idx')
      .on(t.orgId, t.ref)
      .where(sql`${t.ref} is not null and ${t.deletedAt} is null`),
    byKind: index('partners_org_kind_idx').on(t.orgId, t.kind),
    byVat: index('partners_org_vat_idx').on(t.orgId, t.vatNumber),
    customer: foreignKey({
      name: 'partners_customer_fk',
      columns: [t.orgId, t.customerId],
      foreignColumns: [customers.orgId, customers.id],
    }).onDelete('restrict'),
    supplier: foreignKey({
      name: 'partners_supplier_fk',
      columns: [t.orgId, t.supplierId],
      foreignColumns: [suppliers.orgId, suppliers.id],
    }).onDelete('restrict'),
    receivableAccount: foreignKey({
      name: 'partners_receivable_account_fk',
      columns: [t.orgId, t.receivableAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    payableAccount: foreignKey({
      name: 'partners_payable_account_fk',
      columns: [t.orgId, t.payableAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    paymentTerm: foreignKey({
      name: 'partners_payment_term_fk',
      columns: [t.orgId, t.paymentTermId],
      foreignColumns: [paymentTerms.orgId, paymentTerms.id],
    }).onDelete('restrict'),
    supplierPaymentTerm: foreignKey({
      name: 'partners_supplier_payment_term_fk',
      columns: [t.orgId, t.supplierPaymentTermId],
      foreignColumns: [paymentTerms.orgId, paymentTerms.id],
    }).onDelete('restrict'),
  }),
)

/** One fiscal year an organization has closed, and the entry that closed it
 *  (`drizzle/0158`) — finance F2-08.
 *
 *  The close entry debits each revenue account by its movement over the year,
 *  credits each expense account by its, and carries the net to
 *  `3100 Retained Earnings`, so the year's result leaves the P&L accounts and
 *  sits in equity. It is posted through `postJournalEntry` like everything
 *  else; `source = 'year_end_close'` and `source_id` = this row's id.
 *
 *  Two of these columns are the reason the table exists rather than the close
 *  being re-derived from its entry: `basis`/`period_from`/`period_to` record
 *  the twelve months the close was computed over, which stop being derivable
 *  the moment `finance.fiscalYearStartMonth` (D-001) is changed, and
 *  `retained_earnings_after_halalas` records where retained earnings stood
 *  immediately after the close, which the next posting to `3100` moves. The
 *  migration header carries the full argument.
 *
 *  One row per (org, fiscal_year), by unique index — that is the one-close-
 *  per-year rule, because a close's `source_id` is this row's id and two
 *  attempts would carry two different ids. Organization-owned, so `branch_id`
 *  is null: a year is closed for the books. */
export const yearEndCloses = pgTable(
  'year_end_closes',
  {
    ...tenant,
    /** The calendar year the fiscal year *starts* in — what `?year=` means on
     *  every finance report. */
    fiscalYear: integer('fiscal_year').notNull(),
    /** `fiscal` when the organization had set `finance.fiscalYearStartMonth`
     *  at the time of the close, `calendar` when it had not. */
    basis: varchar('basis', { length: 16 }).notNull(),
    periodFrom: date('period_from').notNull(),
    periodTo: date('period_to').notNull(),
    /** The year's trading as the close computed it. Signed on purpose: a year
     *  whose credit notes exceed its sales has a negative revenue movement. */
    revenueHalalas: money('revenue_halalas').notNull(),
    expenseHalalas: money('expense_halalas').notNull(),
    netIncomeHalalas: money('net_income_halalas').notNull(),
    retainedEarningsCode: varchar('retained_earnings_code', { length: 24 }).notNull(),
    /** Retained earnings immediately after this close. Signed: accumulated
     *  losses are a real position, not an error. */
    retainedEarningsAfterHalalas: money('retained_earnings_after_halalas').notNull(),
    journalEntryId: varchar('journal_entry_id', { length: ULID_LENGTH }).notNull(),
    closedAt: timestamp('closed_at', { withTimezone: true }).notNull().defaultNow(),
    closedBy: varchar('closed_by', { length: ULID_LENGTH }).notNull(),
    note: text('note'),
  },
  (t) => ({
    yearPerOrg: uniqueIndex('year_end_closes_org_year_idx').on(t.orgId, t.fiscalYear),
    byOrg: index('year_end_closes_org_idx').on(t.orgId, t.fiscalYear),
    byEntry: index('year_end_closes_entry_idx').on(t.orgId, t.journalEntryId),
    /** ADR-009 Tier 1: a close names an entry in its own organization, and
     *  that entry cannot be deleted while the close points at it. */
    entry: foreignKey({
      name: 'year_end_closes_journal_entry_fk',
      columns: [t.orgId, t.journalEntryId],
      foreignColumns: [journalEntries.orgId, journalEntries.id],
    }).onDelete('restrict'),
  }),
)

/** Odoo's `account.tax` (finance F1-06, `drizzle/0152`): org-level
 *  (`account_taxes_org_level` CHECK, SQL only). `amountBps` is basis points for
 *  a `percent` tax and halalas for a `fixed` one. `treatment` is the stored
 *  e-invoice category (standard / zero_rated / exempt / out_of_scope). Archived
 *  with `active`; deletable only while no line names it. */
export const accountTaxes = pgTable(
  'account_taxes',
  {
    ...tenant,
    code: varchar('code', { length: 16 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    nameAr: varchar('name_ar', { length: 200 }),
    /** `sale` · `purchase` · `none` (CHECKed). */
    typeTaxUse: varchar('type_tax_use', { length: 16 }).notNull(),
    /** `percent` · `fixed` (CHECKed). */
    amountType: varchar('amount_type', { length: 16 }).notNull().default('percent'),
    amountBps: bigint('amount_bps', { mode: 'number' }).notNull(),
    treatment: varchar('treatment', { length: 16 }).notNull(),
    accountId: varchar('account_id', { length: ULID_LENGTH }),
    refundAccountId: varchar('refund_account_id', { length: ULID_LENGTH }),
    priceInclude: boolean('price_include').notNull().default(false),
    sequence: integer('sequence').notNull().default(0),
    active: boolean('active').notNull().default(true),
    odooExternalId: varchar('odoo_external_id', { length: 128 }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('account_taxes_org_code_idx')
      .on(t.orgId, t.code)
      .where(sql`${t.deletedAt} is null`),
    byUse: index('account_taxes_org_use_idx').on(t.orgId, t.typeTaxUse),
    orgScopedId: uniqueIndex('account_taxes_org_id_key').on(t.orgId, t.id),
    account: foreignKey({
      name: 'account_taxes_account_fk',
      columns: [t.orgId, t.accountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
    refundAccount: foreignKey({
      name: 'account_taxes_refund_account_fk',
      columns: [t.orgId, t.refundAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
  }),
)

/** The boxes of the VAT return a tax reports into (Odoo's tax tags,
 *  simplified). Org-level. Read-only through the API. */
export const taxGrids = pgTable(
  'tax_grids',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    nameAr: varchar('name_ar', { length: 200 }),
    /** `base` · `tax` (CHECKed). */
    kind: varchar('kind', { length: 8 }).notNull(),
    /** `-1` or `1` (CHECKed). */
    sign: smallint('sign').notNull().default(1),
  },
  (t) => ({
    codePerOrg: uniqueIndex('tax_grids_org_code_idx')
      .on(t.orgId, t.code)
      .where(sql`${t.deletedAt} is null`),
    orgScopedId: uniqueIndex('tax_grids_org_id_key').on(t.orgId, t.id),
  }),
)

/** Which grid a tax reports into on an invoice or a refund, as a base or as
 *  a tax amount (Odoo's repartition lines, simplified). Org-level. */
export const accountTaxGrids = pgTable(
  'account_tax_grids',
  {
    ...tenant,
    taxId: varchar('tax_id', { length: ULID_LENGTH }).notNull(),
    gridId: varchar('grid_id', { length: ULID_LENGTH }).notNull(),
    /** `invoice` · `refund` (CHECKed). */
    appliesTo: varchar('applies_to', { length: 8 }).notNull(),
    /** `base` · `tax` (CHECKed). */
    kind: varchar('kind', { length: 8 }).notNull(),
  },
  (t) => ({
    unique: uniqueIndex('account_tax_grids_unique_idx').on(t.orgId, t.taxId, t.gridId, t.appliesTo, t.kind),
    byGrid: index('account_tax_grids_grid_idx').on(t.orgId, t.gridId),
    tax: foreignKey({
      name: 'account_tax_grids_tax_fk',
      columns: [t.orgId, t.taxId],
      foreignColumns: [accountTaxes.orgId, accountTaxes.id],
    }).onDelete('restrict'),
    grid: foreignKey({
      name: 'account_tax_grids_grid_fk',
      columns: [t.orgId, t.gridId],
      foreignColumns: [taxGrids.orgId, taxGrids.id],
    }).onDelete('restrict'),
  }),
)

/* ── finance F1-07: payments and matching (`drizzle/0153`) ── */

/** Odoo's `account.payment.method.line`: how money of one method moves through
 *  one journal in one direction. `paymentAccountId` NULL means the outstanding
 *  account of the direction (`outstandingReceipts` / `outstandingPayments`);
 *  the cash lines name the journal's own account. A line with a branch wins
 *  over the organization's for the same journal, method and direction
 *  (`r_branch` as on `journal_entries`). CHECKs on `payment_type` and
 *  `method_code` are SQL only. */
export const paymentMethodLines = pgTable(
  'payment_method_lines',
  {
    ...tenant,
    journalId: varchar('journal_id', { length: ULID_LENGTH }).notNull(),
    /** The contract's `PAYMENT_METHOD_CODES` (CHECKed). */
    methodCode: varchar('method_code', { length: 32 }).notNull(),
    /** `inbound` · `outbound` (CHECKed). */
    paymentType: varchar('payment_type', { length: 16 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    nameAr: varchar('name_ar', { length: 200 }),
    paymentAccountId: varchar('payment_account_id', { length: ULID_LENGTH }),
    sequence: integer('sequence').notNull().default(10),
    active: boolean('active').notNull().default(true),
    odooExternalId: varchar('odoo_external_id', { length: 128 }),
  },
  (t) => ({
    orgScopedId: uniqueIndex('payment_method_lines_org_id_key').on(t.orgId, t.id),
    orgLevelUnique: uniqueIndex('payment_method_lines_org_level_unique_idx')
      .on(t.orgId, t.journalId, t.methodCode, t.paymentType)
      .where(sql`${t.deletedAt} is null and ${t.branchId} is null`),
    branchUnique: uniqueIndex('payment_method_lines_branch_unique_idx')
      .on(t.orgId, t.journalId, t.methodCode, t.paymentType, t.branchId)
      .where(sql`${t.deletedAt} is null and ${t.branchId} is not null`),
    byMethod: index('payment_method_lines_org_method_idx').on(t.orgId, t.methodCode, t.paymentType),
    journal: foreignKey({
      name: 'payment_method_lines_journal_fk',
      columns: [t.orgId, t.journalId],
      foreignColumns: [accountJournals.orgId, accountJournals.id],
    }).onDelete('restrict'),
    paymentAccount: foreignKey({
      name: 'payment_method_lines_payment_account_fk',
      columns: [t.orgId, t.paymentAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
  }),
)

/** Odoo's `account.payment`. Written by the Register Payment wizard and by
 *  every counter route that moves money (`source` / `source_id` name the
 *  legacy row it mirrors, convention only). `moveId` is its own entry;
 *  `reversalMoveId` the entry that reversed it on cancel. The payment's money
 *  never changes after it is written: a mistake is cancelled (reversed) and
 *  registered again. CHECKs on the enums and `amount_halalas > 0` are SQL only. */
export const accountPayments = pgTable(
  'account_payments',
  {
    ...tenant,
    /** `inbound` · `outbound` (CHECKed). */
    paymentType: varchar('payment_type', { length: 16 }).notNull(),
    /** `customer` · `supplier` (CHECKed). */
    partnerType: varchar('partner_type', { length: 16 }).notNull(),
    /** Nullable as in Odoo: a walk-in invoice has no customer, so no partner. */
    partnerId: varchar('partner_id', { length: ULID_LENGTH }),
    journalId: varchar('journal_id', { length: ULID_LENGTH }).notNull(),
    paymentMethodLineId: varchar('payment_method_line_id', { length: ULID_LENGTH }),
    amountHalalas: money('amount_halalas').notNull(),
    paymentDate: date('payment_date').notNull(),
    memo: text('memo'),
    reference: varchar('reference', { length: 64 }),
    /** `draft` · `in_process` · `paid` · `canceled` · `rejected` (CHECKed). */
    state: varchar('state', { length: 16 }).notNull().default('in_process'),
    moveId: varchar('move_id', { length: ULID_LENGTH }),
    reversalMoveId: varchar('reversal_move_id', { length: ULID_LENGTH }),
    source: varchar('source', { length: 32 }),
    sourceId: varchar('source_id', { length: ULID_LENGTH }),
    odooExternalId: varchar('odoo_external_id', { length: 128 }),
  },
  (t) => ({
    orgScopedId: uniqueIndex('account_payments_org_id_key').on(t.orgId, t.id),
    byPartner: index('account_payments_org_partner_idx').on(t.orgId, t.partnerId),
    byJournal: index('account_payments_org_journal_idx').on(t.orgId, t.journalId),
    byState: index('account_payments_org_state_idx').on(t.orgId, t.state),
    byDate: index('account_payments_org_date_idx').on(t.orgId, t.paymentDate),
    byMove: index('account_payments_org_move_idx').on(t.orgId, t.moveId),
    bySource: index('account_payments_org_source_idx').on(t.orgId, t.source, t.sourceId),
    partner: foreignKey({
      name: 'account_payments_partner_fk',
      columns: [t.orgId, t.partnerId],
      foreignColumns: [partners.orgId, partners.id],
    }).onDelete('restrict'),
    journal: foreignKey({
      name: 'account_payments_journal_fk',
      columns: [t.orgId, t.journalId],
      foreignColumns: [accountJournals.orgId, accountJournals.id],
    }).onDelete('restrict'),
    methodLine: foreignKey({
      name: 'account_payments_method_line_fk',
      columns: [t.orgId, t.paymentMethodLineId],
      foreignColumns: [paymentMethodLines.orgId, paymentMethodLines.id],
    }).onDelete('restrict'),
    move: foreignKey({
      name: 'account_payments_move_fk',
      columns: [t.orgId, t.moveId],
      foreignColumns: [journalEntries.orgId, journalEntries.id],
    }).onDelete('restrict'),
    reversalMove: foreignKey({
      name: 'account_payments_reversal_move_fk',
      columns: [t.orgId, t.reversalMoveId],
      foreignColumns: [journalEntries.orgId, journalEntries.id],
    }).onDelete('restrict'),
  }),
)

/** Odoo's `account.partial.reconcile`: `amountHalalas` of a debit line matched
 *  against the same amount of a credit line. `fullReconcileNumber` is the
 *  group's matching number once every line of it has nothing left open (Odoo's
 *  `account.full.reconcile`). Written and deleted only by
 *  `accounting/reconcile.ts`. CHECKs (`amount_halalas > 0`, two distinct
 *  lines) are SQL only. */
export const journalLinePartialReconciles = pgTable(
  'journal_line_partial_reconciles',
  {
    ...tenant,
    debitLineId: varchar('debit_line_id', { length: ULID_LENGTH }).notNull(),
    creditLineId: varchar('credit_line_id', { length: ULID_LENGTH }).notNull(),
    amountHalalas: money('amount_halalas').notNull(),
    fullReconcileNumber: varchar('full_reconcile_number', { length: 16 }),
  },
  (t) => ({
    orgScopedId: uniqueIndex('journal_line_partial_reconciles_org_id_key').on(t.orgId, t.id),
    byDebit: index('journal_line_partial_reconciles_debit_idx').on(t.orgId, t.debitLineId),
    byCredit: index('journal_line_partial_reconciles_credit_idx').on(t.orgId, t.creditLineId),
    byFull: index('journal_line_partial_reconciles_full_idx').on(t.orgId, t.fullReconcileNumber),
    debitLine: foreignKey({
      name: 'journal_line_partial_reconciles_debit_line_fk',
      columns: [t.orgId, t.debitLineId],
      foreignColumns: [journalLines.orgId, journalLines.id],
    }).onDelete('restrict'),
    creditLine: foreignKey({
      name: 'journal_line_partial_reconciles_credit_line_fk',
      columns: [t.orgId, t.creditLineId],
      foreignColumns: [journalLines.orgId, journalLines.id],
    }).onDelete('restrict'),
  }),
)

/* ── finance F1-08: Odoo external ids (`drizzle/0154`) ── */

/** Odoo's `ir.model.data` for the Odoo import: which record of ours an Odoo
 *  export row (its `id` column) made, so a second run of the same file updates
 *  rows and never duplicates them. Org-level (`odoo_external_ids_org_level`
 *  CHECK, SQL only, as are the `model`, `salis_table` and model↔table CHECKs).
 *  `salisId` is polymorphic — one of four tables, named by `salisTable` — so it
 *  has no foreign key; the same id is also written to the record's own
 *  `odoo_external_id` column. */
export const odooExternalIds = pgTable(
  'odoo_external_ids',
  {
    ...tenant,
    /** The Odoo model: `account.account` · `account.group` · `res.partner` ·
     *  `account.payment.term`. */
    model: varchar('model', { length: 32 }).notNull(),
    odooXmlId: varchar('odoo_xml_id', { length: 128 }).notNull(),
    /** `chart_of_accounts` · `account_groups` · `partners` · `payment_terms`. */
    salisTable: varchar('salis_table', { length: 32 }).notNull(),
    salisId: varchar('salis_id', { length: ULID_LENGTH }).notNull(),
  },
  (t) => ({
    xmlIdPerOrg: uniqueIndex('odoo_external_ids_org_xml_idx')
      .on(t.orgId, t.model, t.odooXmlId)
      .where(sql`${t.deletedAt} is null`),
    recordPerOrg: uniqueIndex('odoo_external_ids_org_record_idx')
      .on(t.orgId, t.salisTable, t.salisId)
      .where(sql`${t.deletedAt} is null`),
  }),
)
