/** Finance operations: budgets, expenses, bank statements, saved reports,
 *  loans, equipment warranties and contracts. */
import {
  boolean,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core'
import { money, ULID_LENGTH } from './_columns'
import { tenant } from './_tenant'
import { suppliers } from './procurement'
import { customers } from './customers-vehicles'
import { receipts } from './payments'
import { accountPayments, journalEntries } from './accounting'

/** A planned amount for one account over one period (BLK-013 wave 2, pack AA,
 *  `drizzle/0067_budgets.sql`). Only the plan is stored: the actual it is
 *  compared against is derived from posted `journal_lines` on the same account
 *  and period, every time it is read.
 *
 *  `status` walks `BUDGET_TRANSITIONS` in `@salis/contract` (draft → submitted
 *  → approved → closed, with submitted → draft to return one), enforced by
 *  `routes/budgets.ts`. `submittedAt`/`approvedAt`/`closedAt` and the matching
 *  `*By` columns are written by the transition, never accepted from a client.
 *  Organization-owned, so `branch_id` is null. */
export const budgets = pgTable(
  'budgets',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    accountId: varchar('account_id', { length: ULID_LENGTH }).notNull(),
    accountCode: varchar('account_code', { length: 24 }).notNull(),
    periodStart: date('period_start').notNull(),
    periodEnd: date('period_end').notNull(),
    amountHalalas: money('amount_halalas').notNull(),
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    notes: text('notes'),
    submittedBy: varchar('submitted_by', { length: ULID_LENGTH }),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    approvedBy: varchar('approved_by', { length: ULID_LENGTH }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    closedBy: varchar('closed_by', { length: ULID_LENGTH }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('budgets_org_code_idx').on(t.orgId, t.code),
    accountPeriod: uniqueIndex('budgets_org_account_period_idx').on(
      t.orgId,
      t.accountCode,
      t.periodStart,
      t.periodEnd,
    ),
  }),
)

export const expenses = pgTable(
  'expenses',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    expenseDate: date('expense_date').notNull(),
    category: varchar('category', { length: 120 }),
    vendor: varchar('vendor', { length: 200 }),
    amountHalalas: money('amount_halalas').notNull().default(0),
    status: varchar('status', { length: 16 }).notNull().default('pending'),
  },
  (t) => ({ codePerOrg: uniqueIndex('expenses_org_code_idx').on(t.orgId, t.code) }),
)

/** Bank statement lines (F-028). The *bank* side of a reconciliation — one row
 *  per line on an imported statement — so BankReconciliation has something to
 *  match the recorded receipts against. `direction` is 'credit' (money into the
 *  account) or 'debit' (money out); `matched` and the match columns record a
 *  line reconciled to a book entry. Money is integer halalas like everything
 *  else. Read-only through the generic router; the `match` action is the only
 *  write. */
export const bankStatements = pgTable(
  'bank_statements',
  {
    ...tenant,
    statementDate: date('statement_date').notNull(),
    description: varchar('description', { length: 300 }).notNull(),
    reference: varchar('reference', { length: 64 }),
    bankAccount: varchar('bank_account', { length: 120 }),
    amountHalalas: money('amount_halalas').notNull().default(0),
    /** 'credit' = deposit into the account, 'debit' = withdrawal. */
    direction: varchar('direction', { length: 8 }).notNull(),
    matched: boolean('matched').notNull().default(false),
    /** The book entry this line was reconciled to, once matched. At most one
     *  of the three is non-null (`bank_statements_one_book_side_check`,
     *  `drizzle/0159`), and which one it is *is* the match kind — there is no
     *  `match_kind` column, because a second source of truth for one fact
     *  invites a row whose kind and reference disagree. All three null on a
     *  matched line is legal and means "real, in our books nowhere, ticked
     *  off": a bank fee nobody has posted. */
    matchedReceiptId: varchar('matched_receipt_id', { length: ULID_LENGTH }),
    /** A payment on account through the Register Payment wizard — named for
     *  `account_payments` rather than `payments`, which holds the payments
     *  behind a receipt (`drizzle/0159`). */
    matchedAccountPaymentId: varchar('matched_account_payment_id', { length: ULID_LENGTH }),
    /** A direct posting: a bank fee, a standing order, a correction. */
    matchedJournalEntryId: varchar('matched_journal_entry_id', { length: ULID_LENGTH }),
    matchedAt: timestamp('matched_at', { withTimezone: true }),
  },
  (t) => ({
    byOrg: index('bank_statements_org_idx').on(t.orgId, t.matched),
    /* ADR-009 Tier 1 (`drizzle/0137`): a statement line matched to a receipt
     *  that does not exist is a reconciliation of nothing. */
    receipt: foreignKey({
      name: 'bank_statements_receipt_fk',
      columns: [t.orgId, t.matchedReceiptId],
      foreignColumns: [receipts.orgId, receipts.id],
    }).onDelete('restrict'),
    /* The other two book sides (`drizzle/0159`), with the same tenant-scoped
     * composite discipline: a match names a row in its own organization, and
     * that row cannot be deleted while a reconciliation points at it. */
    accountPayment: foreignKey({
      name: 'bank_statements_account_payment_fk',
      columns: [t.orgId, t.matchedAccountPaymentId],
      foreignColumns: [accountPayments.orgId, accountPayments.id],
    }).onDelete('restrict'),
    journalEntry: foreignKey({
      name: 'bank_statements_journal_entry_fk',
      columns: [t.orgId, t.matchedJournalEntryId],
      foreignColumns: [journalEntries.orgId, journalEntries.id],
    }).onDelete('restrict'),
    byAccountPayment: index('bank_statements_account_payment_idx').on(t.orgId, t.matchedAccountPaymentId),
    byJournalEntry: index('bank_statements_journal_entry_idx').on(t.orgId, t.matchedJournalEntryId),
  }),
)

/** Saved report definitions (F-028). Lets CustomReports persist a report — its
 *  name, the source it runs over, and the filter/column selection as JSON — so
 *  a user can rebuild it later. Scoped to the tenant by RLS; `ownerName` records
 *  who saved it. Writable through the generic router. */
export const savedReports = pgTable(
  'saved_reports',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    /** Which ledger source the report runs over (e.g. `invoices`, `journal`). */
    source: varchar('source', { length: 64 }),
    ownerName: varchar('owner_name', { length: 200 }),
    /** The filter/column selection the builder produced. */
    definition: jsonb('definition').notNull().default({}),
  },
  (t) => ({ byOrg: index('saved_reports_org_idx').on(t.orgId, t.createdBy) }),
)

/** Auto-loan contracts — a financed principal at a rate over a term. The
 *  monthly instalment is a real amortised figure the server computes at
 *  origination (`rules/loans.ts`), stored as integer halalas. Read-only through
 *  the generic router; gated on `accounting`. */
export const loanContracts = pgTable(
  'loan_contracts',
  {
    ...tenant,
    contractNumber: varchar('contract_number', { length: 40 }).notNull(),
    /** The borrower. */
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    borrowerName: varchar('borrower_name', { length: 200 }).notNull(),
    principalHalalas: money('principal_halalas').notNull().default(0),
    /** Annual interest rate in basis points (600 = 6.00%). */
    rateBps: integer('rate_bps').notNull().default(0),
    termMonths: integer('term_months').notNull(),
    startDate: date('start_date').notNull(),
    status: varchar('status', { length: 16 }).notNull().default('active'),
    /** Amortised at origination — never a placeholder. */
    monthlyInstalmentHalalas: money('monthly_instalment_halalas').notNull().default(0),
  },
  (t) => ({
    numberPerOrg: uniqueIndex('loan_contracts_org_number_idx').on(t.orgId, t.contractNumber),
    byOrg: index('loan_contracts_org_idx').on(t.orgId, t.branchId, t.status),
    /* ADR-009 (`drizzle/0137`): legal composite FK target for
     *  `loan_repayments.loan_contract_id`. */
    orgScopedId: uniqueIndex('loan_contracts_org_id_key').on(t.orgId, t.id),
  }),
)

/** Loan repayments — the month-by-month schedule a contract's instalment
 *  implies. Money is integer halalas; the amounts sum to principal + interest
 *  across the schedule. Read-only through the generic router. */
export const loanRepayments = pgTable(
  'loan_repayments',
  {
    ...tenant,
    loanContractId: varchar('loan_contract_id', { length: ULID_LENGTH }).notNull(),
    contractNumber: varchar('contract_number', { length: 40 }).notNull(),
    /** 1-based instalment number within the contract. */
    sequence: integer('sequence').notNull(),
    dueDate: date('due_date').notNull(),
    amountDueHalalas: money('amount_due_halalas').notNull().default(0),
    amountPaidHalalas: money('amount_paid_halalas').notNull().default(0),
    paidDate: date('paid_date'),
    status: varchar('status', { length: 16 }).notNull().default('due'),
  },
  (t) => ({
    byContract: index('loan_repayments_contract_idx').on(t.orgId, t.loanContractId, t.sequence),
    /* ADR-009 Tier 1 (`drizzle/0137`): a repayment with no contract behind
     *  it. */
    contract: foreignKey({
      name: 'loan_repayments_contract_fk',
      columns: [t.orgId, t.loanContractId],
      foreignColumns: [loanContracts.orgId, loanContracts.id],
    }).onDelete('restrict'),
  }),
)

/** Equipment warranties — cover on the shop's own tools and fixed assets
 *  (a lift, a scanner, a paint booth), not a customer's vehicle. Writable
 *  through the generic router — `accounting:c/e/d` — same as `suppliers`:
 *  a flat directory with one lifecycle move (`active` → `claimed`), not a
 *  document with lines. `claimedAt` is server-derived from the status
 *  transition (`writers.ts`), the same discipline `declined_jobs.resolvedAt`
 *  uses, so a claim date can never be typed in rather than recorded when it
 *  actually happened. */
export const equipmentWarranties = pgTable(
  'equipment_warranties',
  {
    ...tenant,
    warrantyNumber: varchar('warranty_number', { length: 32 }).notNull(),
    itemName: varchar('item_name', { length: 200 }).notNull(),
    provider: varchar('provider', { length: 200 }).notNull(),
    /** `full` · `limited` · `extended`. */
    coverage: varchar('coverage', { length: 24 }).notNull().default('full'),
    startDate: date('start_date').notNull(),
    endDate: date('end_date').notNull(),
    /** `active` · `claimed` · `expired`. */
    status: varchar('status', { length: 16 }).notNull().default('active'),
    claimedAt: timestamp('claimed_at', { withTimezone: true }),
    claimNotes: text('claim_notes'),
    notes: text('notes'),
  },
  (t) => ({
    numberPerOrg: uniqueIndex('equipment_warranties_org_number_idx').on(t.orgId, t.warrantyNumber),
    byOrg: index('equipment_warranties_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)

/** Contracts — Contract Management's register, for every agreement that is not
 *  already an entity of its own (fleet service contracts live on `fleets`,
 *  loans on `loan_contracts`, insurance on `insurance_policies`).
 *  `value_halalas` is money. The counterparty is a real customer or supplier
 *  row when it is one, and its name is read from that row. `expiring` and
 *  `lapsed` are derived on read from `end_date` and the contract's own
 *  `notice_days`; `activated_at`/`ended_at` from the transitions. Gated on
 *  `accounting`. */
export const contracts = pgTable(
  'contracts',
  {
    ...tenant,
    /** `CTR-0001`. */
    code: varchar('code', { length: 16 }).notNull(),
    title: varchar('title', { length: 200 }).notNull(),
    /** `customer` · `supplier` · `other`. */
    counterpartyType: varchar('counterparty_type', { length: 16 }).notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    supplierId: varchar('supplier_id', { length: ULID_LENGTH }),
    counterpartyName: varchar('counterparty_name', { length: 200 }).notNull(),
    contractType: varchar('contract_type', { length: 24 }).notNull(),
    startDate: date('start_date').notNull(),
    endDate: date('end_date'),
    valueHalalas: money('value_halalas').notNull().default(0),
    autoRenew: boolean('auto_renew').notNull().default(false),
    noticeDays: integer('notice_days'),
    renewalTerms: text('renewal_terms'),
    /** `draft` · `active` · `expired` · `terminated`. */
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    activatedAt: timestamp('activated_at', { withTimezone: true }),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    notes: text('notes'),
  },
  (t) => ({
    /** ADR-009 Tier 2 (`drizzle/0189`): the party the contract binds.
     *  A single-column key until `0189`. */
    customer: foreignKey({
      name: 'contracts_customer_fk',
      columns: [t.orgId, t.customerId],
      foreignColumns: [customers.orgId, customers.id],
    }).onDelete('restrict'),
    /** ADR-009 Tier 2 (`drizzle/0189`): the counterparty the contract binds.
     *  A single-column key until `0189`. */
    supplier: foreignKey({
      name: 'contracts_supplier_fk',
      columns: [t.orgId, t.supplierId],
      foreignColumns: [suppliers.orgId, suppliers.id],
    }).onDelete('restrict'),
    codePerOrg: uniqueIndex('contracts_org_code_idx').on(t.orgId, t.code),
    byOrg: index('contracts_org_idx').on(t.orgId, t.branchId, t.status, t.endDate),
  }),
)
