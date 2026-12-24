/** Store credit: a customer's balance at one workshop and the movements behind
 *  it (`drizzle/0192`). CHECKs, RLS and the append-only triggers are SQL only.
 */
import { date, foreignKey, index, pgTable, text, uniqueIndex, varchar } from 'drizzle-orm/pg-core'
import { money, ULID_LENGTH } from './_columns'
import { tenant } from './_tenant'
import { journalEntries } from './accounting'
import { customers } from './customers-vehicles'

/** One row per customer per workshop, never deleted. `branchId` is always
 *  NULL: credit is the same at every branch. `balanceHalalas` changes only
 *  beside a new movement, under the row's lock. */
export const customerWallets = pgTable(
  'customer_wallets',
  {
    ...tenant,
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    balanceHalalas: money('balance_halalas').notNull().default(0),
    /** `active` · `frozen` (CHECKed). */
    status: varchar('status', { length: 16 }).notNull().default('active'),
  },
  (t) => ({
    orgScopedId: uniqueIndex('customer_wallets_org_id_key').on(t.orgId, t.id),
    onePerCustomer: uniqueIndex('customer_wallets_org_customer_idx').on(t.orgId, t.customerId),
    customer: foreignKey({
      name: 'customer_wallets_customer_fk',
      columns: [t.orgId, t.customerId],
      foreignColumns: [customers.orgId, customers.id],
    }).onDelete('restrict'),
  }),
)

/** Append-only. `source` / `sourceId` name the business event, once each. */
export const walletMovements = pgTable(
  'wallet_movements',
  {
    ...tenant,
    walletId: varchar('wallet_id', { length: ULID_LENGTH }).notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    /** `refund_credit` · `spend` · `cash_out` · `reversal` (CHECKed). */
    kind: varchar('kind', { length: 16 }).notNull(),
    /** Signed: positive adds credit (CHECKed against `kind`). */
    amountHalalas: money('amount_halalas').notNull(),
    balanceAfterHalalas: money('balance_after_halalas').notNull(),
    journalEntryId: varchar('journal_entry_id', { length: ULID_LENGTH }).notNull(),
    source: varchar('source', { length: 32 }).notNull(),
    sourceId: varchar('source_id', { length: ULID_LENGTH }).notNull(),
    reversedMovementId: varchar('reversed_movement_id', { length: ULID_LENGTH }),
    businessDate: date('business_date').notNull(),
    /** The branch it happened at: a fact, not a scope. */
    atBranchId: varchar('at_branch_id', { length: ULID_LENGTH }),
    /** The invoice's or credit note's code as it stood. */
    documentCode: varchar('document_code', { length: 64 }),
    /** How a pay-out was paid. */
    method: varchar('method', { length: 40 }),
    note: text('note'),
  },
  (t) => ({
    orgScopedId: uniqueIndex('wallet_movements_org_id_key').on(t.orgId, t.id),
    oncePerEvent: uniqueIndex('wallet_movements_org_source_idx').on(t.orgId, t.source, t.sourceId),
    oneReversal: uniqueIndex('wallet_movements_one_reversal_idx').on(t.orgId, t.reversedMovementId),
    byWallet: index('wallet_movements_wallet_idx').on(t.orgId, t.walletId, t.createdAt),
    byDay: index('wallet_movements_day_idx').on(t.orgId, t.atBranchId, t.businessDate),
    wallet: foreignKey({
      name: 'wallet_movements_wallet_fk',
      columns: [t.orgId, t.walletId],
      foreignColumns: [customerWallets.orgId, customerWallets.id],
    }).onDelete('restrict'),
    customer: foreignKey({
      name: 'wallet_movements_customer_fk',
      columns: [t.orgId, t.customerId],
      foreignColumns: [customers.orgId, customers.id],
    }).onDelete('restrict'),
    journalEntry: foreignKey({
      name: 'wallet_movements_journal_entry_fk',
      columns: [t.orgId, t.journalEntryId],
      foreignColumns: [journalEntries.orgId, journalEntries.id],
    }).onDelete('restrict'),
    reversed: foreignKey({
      name: 'wallet_movements_reversed_fk',
      columns: [t.orgId, t.reversedMovementId],
      foreignColumns: [t.orgId, t.id],
    }).onDelete('restrict'),
  }),
)
