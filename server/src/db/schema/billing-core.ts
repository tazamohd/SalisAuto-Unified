import { index, pgTable, timestamp, uniqueIndex, varchar } from 'drizzle-orm/pg-core'
import { ULID_LENGTH, money } from './_columns'
import { tenant } from './_tenant'

/* ── Billing core C3 (`drizzle/0229`): allocations, disputes, short pays. ── */

/** Payment → many invoices. Append-only; the database refuses an allocation
 *  past the payment's amount. Every single-invoice payment has one (`direct`). */
export const paymentAllocations = pgTable(
  'payment_allocations',
  {
    ...tenant,
    paymentId: varchar('payment_id', { length: ULID_LENGTH }).notNull(),
    invoiceId: varchar('invoice_id', { length: ULID_LENGTH }).notNull(),
    amountHalalas: money('amount_halalas').notNull(),
    /** `oldest_first` · `explicit` · `direct` (CHECKed). */
    mode: varchar('mode', { length: 16 }).notNull(),
  },
  (t) => ({
    orgScopedId: uniqueIndex('payment_allocations_org_id_key').on(t.orgId, t.id),
    byPayment: index('payment_allocations_payment_idx').on(t.orgId, t.paymentId),
    byInvoice: index('payment_allocations_invoice_idx').on(t.orgId, t.invoiceId),
  }),
)

/** A payer's query of an invoice (statement disputes; a disputed short pay). */
export const invoiceDisputes = pgTable(
  'invoice_disputes',
  {
    ...tenant,
    invoiceId: varchar('invoice_id', { length: ULID_LENGTH }).notNull(),
    reasonCode: varchar('reason_code', { length: 32 }).notNull(),
    note: varchar('note', { length: 2000 }).notNull(),
    amountHalalas: money('amount_halalas'),
    /** `open` · `resolved` (CHECKed); resolved is final. */
    status: varchar('status', { length: 16 }).notNull().default('open'),
    /** `credit_note` · `no_change`. */
    outcome: varchar('outcome', { length: 16 }),
    resolutionNote: varchar('resolution_note', { length: 2000 }),
    creditNoteId: varchar('credit_note_id', { length: ULID_LENGTH }),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    resolvedBy: varchar('resolved_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    orgScopedId: uniqueIndex('invoice_disputes_org_id_key').on(t.orgId, t.id),
    byInvoice: index('invoice_disputes_invoice_idx').on(t.orgId, t.invoiceId),
  }),
)

/** A payer paid less than the invoice. Append-only. */
export const shortPays = pgTable(
  'short_pays',
  {
    ...tenant,
    invoiceId: varchar('invoice_id', { length: ULID_LENGTH }).notNull(),
    receivedHalalas: money('received_halalas').notNull(),
    shortfallHalalas: money('shortfall_halalas').notNull(),
    reason: varchar('reason', { length: 500 }).notNull(),
    /** `accept` · `dispute` (CHECKed). */
    resolution: varchar('resolution', { length: 8 }).notNull(),
    creditNoteId: varchar('credit_note_id', { length: ULID_LENGTH }),
    disputeId: varchar('dispute_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    orgScopedId: uniqueIndex('short_pays_org_id_key').on(t.orgId, t.id),
    byInvoice: index('short_pays_invoice_idx').on(t.orgId, t.invoiceId),
  }),
)
