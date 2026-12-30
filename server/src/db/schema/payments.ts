/** Payments: payments, receipts, daily closes, the payment gateway, saved
 *  payment tokens and inbound webhooks. */
import {
  boolean,
  date,
  foreignKey,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import { money, ULID_LENGTH } from './_columns'
import { tenant } from './_tenant'
import { invoices } from './invoicing'
import { branches } from './tenancy'

export const payments = pgTable(
  'payments',
  {
    ...tenant,
    invoiceId: varchar('invoice_id', { length: ULID_LENGTH }),
    paidOn: date('paid_on').notNull(),
    method: varchar('method', { length: 40 }).notNull(),
    methodAr: varchar('method_ar', { length: 60 }),
    reference: varchar('reference', { length: 64 }),
    amountHalalas: money('amount_halalas').notNull(),
    note: text('note'),
    /** Who paid (`drizzle/0229`), for a payment that pays many invoices
     *  through `payment_allocations`. Null for a counter payment. */
    partnerId: varchar('partner_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    orgScopedId: uniqueIndex('payments_org_id_key').on(t.orgId, t.id),
    byInvoice: index('payments_invoice_idx').on(t.orgId, t.invoiceId),
    /* ADR-009 Tier 1 (`drizzle/0137`): a payment against no invoice cannot be
     *  reconciled. Nullable (an unallocated payment), so MATCH SIMPLE skips
     *  the check only where `invoice_id` itself is null. */
    invoice: foreignKey({
      name: 'payments_invoice_fk',
      columns: [t.orgId, t.invoiceId],
      foreignColumns: [invoices.orgId, invoices.id],
    }).onDelete('restrict'),
  }),
)

// ── Workshop Flow · finance ──
/** The branch's end-of-day cash-up (`drizzle/0146`). One row per branch per
 *  business day. The expected figures are summed from `payments` by the route
 *  inside the transaction that writes the row, never sent by a client; the
 *  variance is `counted − expected` and the only signed money here. `closed`
 *  is final (the route refuses a second close with 409). */
export const dailyCloses = pgTable(
  'daily_closes',
  {
    ...tenant,
    /** Not null here: a till is one branch's. */
    branchId: varchar('branch_id', { length: ULID_LENGTH }).notNull(),
    businessDate: date('business_date').notNull(),
    openedBy: varchar('opened_by', { length: ULID_LENGTH }),
    closedBy: varchar('closed_by', { length: ULID_LENGTH }),
    expectedCashHalalas: money('expected_cash_halalas').notNull().default(0),
    countedCashHalalas: money('counted_cash_halalas'),
    varianceHalalas: money('variance_halalas'),
    cardTotalHalalas: money('card_total_halalas').notNull().default(0),
    transferTotalHalalas: money('transfer_total_halalas').notNull().default(0),
    invoiceCount: integer('invoice_count').notNull().default(0),
    status: varchar('status', { length: 16 }).notNull().default('open'),
    note: varchar('note', { length: 500 }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
  },
  (t) => ({
    perBranchDay: uniqueIndex('daily_closes_branch_day_idx').on(t.orgId, t.branchId, t.businessDate),
  }),
)

export const receipts = pgTable(
  'receipts',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    receiptDate: date('receipt_date').notNull(),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    invoiceCode: varchar('invoice_code', { length: 32 }),
    method: varchar('method', { length: 40 }).notNull(),
    amountHalalas: money('amount_halalas').notNull(),
    status: varchar('status', { length: 16 }).notNull().default('pending'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('receipts_org_code_idx').on(t.orgId, t.code),
    /* ADR-009 (`drizzle/0137`): legal composite FK target for
     *  `bank_statements.matched_receipt_id`. */
    orgScopedId: uniqueIndex('receipts_org_id_key').on(t.orgId, t.id),
  }),
)

/** One of a workshop's Moyasar accounts (`drizzle/0219`). `id` is what
 *  `gateway_payments.account_ref` names, and is in its notification address.
 *  A closed account takes no new payment and keeps its keys, so money already
 *  taken on it can still be read and refunded. */
export const cardAccounts = pgTable(
  'card_accounts',
  {
    ...tenant,
    name: varchar('name', { length: 80 }).notNull(),
    credentialsSealed: text('credentials_sealed'),
    credentialsDigest: varchar('credentials_digest', { length: 64 }),
    credentialsUpdatedAt: timestamp('credentials_updated_at', { withTimezone: true }),
    /** Digest of the secret key alone: the same account is not stored twice. */
    secretDigest: varchar('secret_digest', { length: 64 }),
    paymentsEnabled: boolean('payments_enabled').notNull().default(false),
    /** `credentials_digest` of the keys Moyasar last accepted. */
    checkedDigest: varchar('checked_digest', { length: 64 }),
    healthOk: boolean('health_ok'),
    healthMode: varchar('health_mode', { length: 8 }),
    healthCheckedAt: timestamp('health_checked_at', { withTimezone: true }),
    healthDetail: text('health_detail'),
    healthDetailAr: text('health_detail_ar'),
    /** Moyasar's webhook verification code, for the owner to enter there. */
    webhookCode: varchar('webhook_code', { length: 12 }),
    webhookCodeAt: timestamp('webhook_code_at', { withTimezone: true }),
    webhookReceivedAt: timestamp('webhook_received_at', { withTimezone: true }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    closedBy: varchar('closed_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    orgScopedId: unique('card_accounts_org_id_key').on(t.orgId, t.id),
    onePerName: uniqueIndex('card_accounts_org_name_idx')
      .on(t.orgId, sql`lower(${t.name})`)
      .where(sql`${t.deletedAt} IS NULL`),
    onePerSecret: uniqueIndex('card_accounts_org_secret_idx')
      .on(t.orgId, t.secretDigest)
      .where(sql`${t.secretDigest} IS NOT NULL`),
  }),
)

/** The account a branch's card payments go to (`drizzle/0219`). One row per
 *  branch, `branch_id` being the branch itself; no account, no card payment. */
export const branchCardAccounts = pgTable(
  'branch_card_accounts',
  {
    ...tenant,
    branchId: varchar('branch_id', { length: ULID_LENGTH }).notNull(),
    cardAccountId: varchar('card_account_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    onePerBranch: uniqueIndex('branch_card_accounts_branch_idx').on(t.orgId, t.branchId),
    byAccount: index('branch_card_accounts_account_idx').on(t.orgId, t.cardAccountId),
    branch: foreignKey({
      name: 'branch_card_accounts_branch_fk',
      columns: [t.orgId, t.branchId],
      foreignColumns: [branches.orgId, branches.id],
    }).onDelete('restrict'),
    account: foreignKey({
      name: 'branch_card_accounts_account_fk',
      columns: [t.orgId, t.cardAccountId],
      foreignColumns: [cardAccounts.orgId, cardAccounts.id],
    }).onDelete('restrict'),
  }),
)

/** A card payment taken through a gateway (`integrations/payments.ts`), from
 *  the moment a checkout is opened until it is captured, failed or refunded.
 *
 *  The row exists *before* any money moves so that a webhook or a browser
 *  callback always has something to reconcile against, and so a capture is an
 *  idempotent state transition on a locked row rather than an insert that a
 *  retried webhook could repeat. `payment_id` is the `payments` row the capture
 *  produced — the same row a counter payment produces, posted to the ledger by
 *  the same function. */
export const gatewayPayments = pgTable(
  'gateway_payments',
  {
    ...tenant,
    invoiceId: varchar('invoice_id', { length: ULID_LENGTH }).notNull(),
    /** The workshop's account it was opened with, for good (`card_accounts`):
     *  linking the branch to another account does not change it. */
    accountRef: varchar('account_ref', { length: ULID_LENGTH }),
    /** `moyasar` · `mock`. */
    provider: varchar('provider', { length: 24 }).notNull(),
    /** `hosted` (the gateway's own payment page) · `token` (a card tokenised in
     *  the browser by the gateway's JS; the number never reaches this API). */
    mode: varchar('mode', { length: 16 }).notNull(),
    /** The gateway's id for the checkout it opened — a Moyasar invoice id for
     *  `hosted`, a Moyasar payment id for `token`. */
    providerRef: varchar('provider_ref', { length: 80 }),
    /** The gateway's id for the settled payment. Refunds target this. */
    providerPaymentId: varchar('provider_payment_id', { length: 80 }),
    amountHalalas: money('amount_halalas').notNull(),
    currency: varchar('currency', { length: 3 }).notNull(),
    /** `initiated` · `paid` · `unapplied` · `failed` · `cancelled` · `expired` ·
     *  `partially_refunded` · `refunded`. */
    status: varchar('status', { length: 20 }).notNull().default('initiated'),
    refundedHalalas: money('refunded_halalas').notNull().default(0),
    redirectUrl: text('redirect_url'),
    paymentId: varchar('payment_id', { length: ULID_LENGTH }),
    capturedAt: timestamp('captured_at', { withTimezone: true }),
    failureReason: text('failure_reason'),
    mock: boolean('mock').notNull().default(false),
    /** What the gateway took, set once it says the money moved. */
    capturedHalalas: money('captured_halalas'),
    receiptCode: varchar('receipt_code', { length: 32 }),
    /** Whose request confirmed it. Null when a notification or the
     *  reconciliation job did. */
    confirmedBy: varchar('confirmed_by', { length: ULID_LENGTH }),
    /** When reconciliation last asked the gateway. */
    checkedAt: timestamp('checked_at', { withTimezone: true }),
  },
  (t) => ({
    oneOpen: uniqueIndex('gateway_payments_one_open_idx')
      .on(t.orgId, t.invoiceId)
      .where(sql`status = 'initiated' AND deleted_at IS NULL`),
    byInvoice: index('gateway_payments_invoice_idx').on(t.orgId, t.invoiceId),
    byRef: uniqueIndex('gateway_payments_provider_ref_idx').on(t.provider, t.providerRef),
    byAccount: index('gateway_payments_account_idx').on(t.orgId, t.accountRef).where(sql`${t.accountRef} IS NOT NULL`),
    account: foreignKey({
      name: 'gateway_payments_account_fk',
      columns: [t.orgId, t.accountRef],
      foreignColumns: [cardAccounts.orgId, cardAccounts.id],
    }).onDelete('restrict'),
  }),
)

/** A refund of a gateway card payment against an issued credit note
 *  (`POST /credit-notes/:id/card-refund`). The row is written `processing`
 *  *before* the gateway is called, so a crash between the two leaves a row
 *  that says a refund may be in flight — never one that says it did or did not
 *  happen. `refunded` once the gateway confirms; `credit_note_refund_id` once
 *  the credit-note refund is recorded and posted. `failed` means the gateway
 *  refused, nothing left the account, and the same key may retry. */
export const gatewayRefunds = pgTable(
  'gateway_refunds',
  {
    ...tenant,
    gatewayPaymentId: varchar('gateway_payment_id', { length: ULID_LENGTH }).notNull(),
    /** Null for a refund of `unapplied` money, which no invoice ever took. */
    creditNoteId: varchar('credit_note_id', { length: ULID_LENGTH }),
    /** The request's `Idempotency-Key`: one gateway refund per key. */
    idempotencyKey: varchar('idempotency_key', { length: 128 }).notNull(),
    amountHalalas: money('amount_halalas').notNull(),
    /** `processing` · `refunded` · `failed`. */
    status: varchar('status', { length: 16 }).notNull().default('processing'),
    providerRefundRef: varchar('provider_refund_ref', { length: 80 }),
    creditNoteRefundId: varchar('credit_note_refund_id', { length: ULID_LENGTH }),
    failureReason: text('failure_reason'),
    mock: boolean('mock').notNull().default(false),
    /** When the request last went to the gateway. */
    sentAt: timestamp('sent_at', { withTimezone: true }),
    /** When reconciliation last asked the gateway about it. */
    checkedAt: timestamp('checked_at', { withTimezone: true }),
  },
  (t) => ({
    perKey: uniqueIndex('gateway_refunds_org_key_idx').on(t.orgId, t.idempotencyKey),
    byPayment: index('gateway_refunds_payment_idx').on(t.orgId, t.gatewayPaymentId),
    byNote: index('gateway_refunds_note_idx').on(t.orgId, t.creditNoteId),
  }),
)

/** Every provider webhook delivery this API accepted, keyed by the provider's
 *  own event id. The unique index is the idempotency: a redelivered event
 *  collides and is acknowledged without being processed twice.
 *
 *  Not tenant-owned. A webhook arrives before anything knows which tenant it
 *  belongs to; the handler resolves that from the verified payload and does
 *  the tenant work under `withTenant`. Nothing here is business data. */
export const webhookEvents = pgTable(
  'webhook_events',
  {
    id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
    provider: varchar('provider', { length: 24 }).notNull(),
    eventId: varchar('event_id', { length: 160 }).notNull(),
    eventType: varchar('event_type', { length: 60 }).notNull(),
    /** `processed` · `ignored` · `failed`. */
    outcome: varchar('outcome', { length: 16 }).notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ unique: uniqueIndex('webhook_events_provider_event_idx').on(t.provider, t.eventId) }),
)

// ── BLK-013 wave 2 · pack AH1 ──

/** Saved payment methods (customer app wallet) — the payment provider's opaque
 *  token reference only. No PAN, CVV, expiry or cardholder name has a column;
 *  `drizzle/0045_customer_app.sql` CHECKs every free-text column against a 12+
 *  digit run. `brand`/`last4` are as the tokeniser reported them. Readable only
 *  under the `self` scope (`r_holder_only`): staff never see a token reference. */
export const paymentTokens = pgTable(
  'payment_tokens',
  {
    ...tenant,
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    provider: varchar('provider', { length: 40 }).notNull(),
    tokenRef: varchar('token_ref', { length: 200 }).notNull(),
    brand: varchar('brand', { length: 24 }),
    last4: varchar('last4', { length: 4 }),
    label: varchar('label', { length: 60 }),
    /** `active` · `removed`. */
    status: varchar('status', { length: 16 }).notNull().default('active'),
    /** True when the reference came from the mock tokeniser. */
    mock: boolean('mock').notNull().default(false),
    removedAt: timestamp('removed_at', { withTimezone: true }),
  },
  (t) => ({
    refPerOrg: uniqueIndex('payment_tokens_org_ref_idx').on(t.orgId, t.provider, t.tokenRef),
    byCustomer: index('payment_tokens_customer_idx').on(t.orgId, t.customerId, t.status),
  }),
)
