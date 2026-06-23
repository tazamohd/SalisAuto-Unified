/**
 * Wallet ledger schema — double-entry accounting for the SALIS super app.
 *
 * Invariants (enforced at the DB + service layer):
 *   1. Every transaction posts ≥2 journal_lines summing to zero per currency:
 *        SUM(amount_minor WHERE direction='debit')  = SUM(amount_minor WHERE direction='credit')
 *   2. journal_lines are IMMUTABLE. Corrections post a new reversing transaction.
 *   3. account balance = SUM(journal_lines) signed by direction.
 *   4. All amounts are bigint minor units (halalas/cents). Never floats.
 *   5. One account per (owner_kind, owner_id, currency, account_kind).
 *
 * Security gate: every change to this file requires `security-lead` review (ADR-0002).
 */

import {
  pgTable,
  pgEnum,
  uuid,
  text,
  bigint,
  timestamp,
  index,
  uniqueIndex,
  jsonb,
  varchar,
  boolean,
  integer,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// ─────────────────────────────────────────────────────────────────────────────
// Enums
// ─────────────────────────────────────────────────────────────────────────────

/** Who owns a wallet account. */
export const accountOwnerKind = pgEnum("wallet_account_owner_kind", [
  "user",          // consumer / driver / individual
  "garage",        // SALIS tenant
  "supplier",      // parts supplier
  "fleet",         // B2B fleet customer
  "platform",      // platform's own accounts (fees, escrow pool, suspense)
  "external",      // mirror of an external rail (Stripe, PayPal, mada PSP, bank)
]);

/**
 * Account "kind" within an owner. An owner can have several accounts:
 *  - cash:       spendable balance
 *  - hold:       reserved for an in-flight transaction (e.g. booking authorization)
 *  - payable:    owed by us to the owner (e.g. garage payout pending)
 *  - receivable: owed to us by the owner (e.g. fleet invoice on terms)
 *  - reward:     loyalty/cashback credit (often non-withdrawable)
 *  - revenue:    platform fee income
 *  - expense:    platform-paid costs (refunds, gateway fees)
 *  - suspense:   landing account for unreconciled inflows; must be drained
 */
export const accountKind = pgEnum("wallet_account_kind", [
  "cash",
  "hold",
  "payable",
  "receivable",
  "reward",
  "revenue",
  "expense",
  "suspense",
]);

/** Whether a journal line debits or credits its account. */
export const journalDirection = pgEnum("wallet_journal_direction", [
  "debit",
  "credit",
]);

/** What real-world event a transaction represents. */
export const txKind = pgEnum("wallet_tx_kind", [
  "topup",                 // external rail → user cash
  "withdraw",              // user cash → external rail
  "transfer",              // internal account → internal account
  "booking_authorize",     // user cash → user hold (reserve funds)
  "booking_capture",       // user hold → garage payable + platform revenue
  "booking_release",       // user hold → user cash (reservation cancelled)
  "payout",                // garage payable → external rail
  "refund",                // garage/platform → user cash
  "fee",                   // any → platform revenue
  "reward_grant",          // platform → user reward
  "reward_redeem",         // user reward → user cash
  "adjustment",            // manual correction (paired with original tx)
  "reversal",              // exact inverse of a prior tx
]);

/** Lifecycle of a transaction. Only `posted` writes journal lines. */
export const txStatus = pgEnum("wallet_tx_status", [
  "pending",   // built but not yet committed
  "posted",    // committed, journal lines written, balances affected
  "reversed",  // a reversal tx has been posted against this one
  "failed",    // never posted (build-time error)
]);

// ─────────────────────────────────────────────────────────────────────────────
// Accounts
// ─────────────────────────────────────────────────────────────────────────────

/**
 * A ledger account. Balance is derived from journal_lines — DO NOT mutate `balance_cached`
 * outside the `postTransaction()` service. `balance_cached` exists for fast reads and
 * MUST equal SUM(journal_lines) signed by direction (verified by a nightly reconciliation job).
 */
export const walletAccounts = pgTable(
  "wallet_accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    ownerKind: accountOwnerKind("owner_kind").notNull(),
    /** UUID of the owning entity (user.id, garage.id, supplier.id, etc.). */
    ownerId: uuid("owner_id").notNull(),

    kind: accountKind("kind").notNull(),

    /** ISO-4217. SAR primary; USD/EUR for cross-border later. */
    currency: varchar("currency", { length: 3 }).notNull(),

    /** Derived from journal_lines. NEVER mutated outside postTransaction(). Minor units. */
    balanceCached: bigint("balance_cached", { mode: "bigint" })
      .notNull()
      .default(sql`0`),

    /**
     * Optional floor (lowest legal balance). For consumer cash accounts this is 0
     * (no overdraft). For platform suspense or fleet receivable it may be negative.
     */
    minBalance: bigint("min_balance", { mode: "bigint" }),

    /** When set, account is frozen — no new lines may post against it. */
    frozenAt: timestamp("frozen_at", { withTimezone: true }),
    frozenReason: text("frozen_reason"),

    /** Free-form labels for ops/reporting. */
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    // One account per (owner, kind, currency). E.g. exactly one "user cash SAR" account
    // per user.
    ownerKindCurrencyUnique: uniqueIndex("wallet_accounts_owner_kind_currency_idx").on(
      t.ownerKind,
      t.ownerId,
      t.kind,
      t.currency,
    ),
    ownerLookupIdx: index("wallet_accounts_owner_idx").on(t.ownerKind, t.ownerId),
    currencyCheck: check(
      "wallet_accounts_currency_iso",
      sql`${t.currency} ~ '^[A-Z]{3}$'`,
    ),
  }),
);

// ─────────────────────────────────────────────────────────────────────────────
// Transactions (the "header") + journal lines (the "body")
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Transaction header. Groups a set of balanced journal_lines.
 *
 * One transaction = one atomic business event (a booking authorization, a payout, etc.).
 * The `idempotency_key` lets clients/services retry safely without double-posting.
 */
export const walletTransactions = pgTable(
  "wallet_transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    kind: txKind("kind").notNull(),
    status: txStatus("status").notNull().default("pending"),

    /** Total moved (one side, in minor units). For reporting; not authoritative. */
    amountMinor: bigint("amount_minor", { mode: "bigint" }).notNull(),
    currency: varchar("currency", { length: 3 }).notNull(),

    /** Per-caller unique key. Prevents double-post on retries. */
    idempotencyKey: varchar("idempotency_key", { length: 128 }).notNull(),

    /** Mini-app that originated this tx ("booking", "roadside", "parts", "topup", …). */
    originApp: varchar("origin_app", { length: 32 }).notNull(),

    /** Domain ref to the originating object (booking_id, order_id, payout_id, …). */
    originRefKind: varchar("origin_ref_kind", { length: 32 }),
    originRefId: uuid("origin_ref_id"),

    /** Free-form business memo (e.g. "Booking #1234 capture"). User-visible. */
    memo: text("memo"),

    /**
     * If this tx is a reversal/correction, points at the original.
     * On the original row, `reversedByTxId` points back here.
     */
    reversesTxId: uuid("reverses_tx_id"),
    reversedByTxId: uuid("reversed_by_tx_id"),

    /** User who initiated, if applicable. Null for system-initiated tx. */
    initiatedByUserId: uuid("initiated_by_user_id"),

    /** When the tx was posted (journal_lines written). Null until posted. */
    postedAt: timestamp("posted_at", { withTimezone: true }),

    /** Free-form labels for ops/reporting. */
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    idempotencyUnique: uniqueIndex("wallet_tx_idempotency_idx").on(
      t.originApp,
      t.idempotencyKey,
    ),
    originRefIdx: index("wallet_tx_origin_ref_idx").on(t.originRefKind, t.originRefId),
    statusIdx: index("wallet_tx_status_idx").on(t.status),
    postedAtIdx: index("wallet_tx_posted_at_idx").on(t.postedAt),
    amountNonNegative: check(
      "wallet_tx_amount_non_negative",
      sql`${t.amountMinor} >= 0`,
    ),
    currencyCheck: check(
      "wallet_tx_currency_iso",
      sql`${t.currency} ~ '^[A-Z]{3}$'`,
    ),
  }),
);

/**
 * Immutable journal lines. Each transaction posts ≥2 lines that sum to zero per currency
 * (debit positive / credit positive, sign applied via `direction`). Once written, NEVER mutated.
 */
export const walletJournalLines = pgTable(
  "wallet_journal_lines",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    txId: uuid("tx_id")
      .notNull()
      .references(() => walletTransactions.id, { onDelete: "restrict" }),

    /** Monotonic position within the transaction (1-based). For audit display. */
    seq: integer("seq").notNull(),

    accountId: uuid("account_id")
      .notNull()
      .references(() => walletAccounts.id, { onDelete: "restrict" }),

    direction: journalDirection("direction").notNull(),

    /** Positive minor units. Sign comes from `direction`. */
    amountMinor: bigint("amount_minor", { mode: "bigint" }).notNull(),

    /** Must match the account's currency. Snapshotted to make journal lines self-contained. */
    currency: varchar("currency", { length: 3 }).notNull(),

    /** Per-line memo for richer audit trails. */
    memo: text("memo"),

    /** When this line was written. Same as the tx posted_at; copied for partition-by-time. */
    postedAt: timestamp("posted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    txSeqUnique: uniqueIndex("wallet_journal_lines_tx_seq_idx").on(t.txId, t.seq),
    accountIdx: index("wallet_journal_lines_account_idx").on(t.accountId, t.postedAt),
    txIdx: index("wallet_journal_lines_tx_idx").on(t.txId),
    amountPositive: check(
      "wallet_journal_lines_amount_positive",
      sql`${t.amountMinor} > 0`,
    ),
    currencyCheck: check(
      "wallet_journal_lines_currency_iso",
      sql`${t.currency} ~ '^[A-Z]{3}$'`,
    ),
  }),
);

// ─────────────────────────────────────────────────────────────────────────────
// External rail mirror — links our internal accounts to Stripe/PayPal/mada/bank
// ─────────────────────────────────────────────────────────────────────────────

export const externalRail = pgEnum("wallet_external_rail", [
  "stripe",
  "paypal",
  "mada",
  "stc_pay",
  "apple_pay",
  "google_pay",
  "sadad",
  "bank_transfer",
  "manual",
]);

/**
 * Bridge between our ledger and an external payment rail. One row per external charge or
 * payout. The `walletTxId` is the internal tx that recorded this movement; the
 * `externalRefId` is what the rail itself uses (Stripe charge ID, mada auth code, etc.).
 */
export const walletExternalMovements = pgTable(
  "wallet_external_movements",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    rail: externalRail("rail").notNull(),
    /** "charge", "refund", "payout", "transfer", … as the rail uses. */
    railOp: varchar("rail_op", { length: 32 }).notNull(),
    /** External rail's own reference (Stripe charge ID, etc.). */
    externalRefId: varchar("external_ref_id", { length: 128 }).notNull(),

    /** Internal tx that this external movement corresponds to. */
    walletTxId: uuid("wallet_tx_id")
      .notNull()
      .references(() => walletTransactions.id, { onDelete: "restrict" }),

    amountMinor: bigint("amount_minor", { mode: "bigint" }).notNull(),
    currency: varchar("currency", { length: 3 }).notNull(),

    /** Rail-side status (e.g. "succeeded", "refunded", "disputed"). */
    railStatus: varchar("rail_status", { length: 32 }).notNull(),

    /** Raw payload from the rail's webhook, for forensic replay. */
    railPayload: jsonb("rail_payload").$type<Record<string, unknown>>(),

    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    railRefUnique: uniqueIndex("wallet_external_movements_ref_idx").on(
      t.rail,
      t.railOp,
      t.externalRefId,
    ),
    walletTxIdx: index("wallet_external_movements_tx_idx").on(t.walletTxId),
  }),
);

// ─────────────────────────────────────────────────────────────────────────────
// Holds — short-lived reservations against a cash account
// ─────────────────────────────────────────────────────────────────────────────

export const holdStatus = pgEnum("wallet_hold_status", [
  "active",
  "captured",
  "released",
  "expired",
]);

/**
 * A logical "reservation" of funds. Created when a consumer authorizes a booking: funds
 * move cash → hold. On service completion the hold is `captured` (becomes the booking's
 * final tx). On cancellation it's `released`. `expires_at` is enforced by a sweeper job.
 *
 * Holds are NOT a separate balance — they're a marker on top of the user's `hold`
 * account. The actual money lives in the user's `hold` account as a debit.
 */
export const walletHolds = pgTable(
  "wallet_holds",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    userId: uuid("user_id").notNull(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => walletAccounts.id, { onDelete: "restrict" }),

    amountMinor: bigint("amount_minor", { mode: "bigint" }).notNull(),
    currency: varchar("currency", { length: 3 }).notNull(),

    /** The tx that moved cash → hold. */
    authorizeTxId: uuid("authorize_tx_id")
      .notNull()
      .references(() => walletTransactions.id, { onDelete: "restrict" }),

    /** The tx that captured or released the hold (null until resolved). */
    resolveTxId: uuid("resolve_tx_id").references(() => walletTransactions.id, {
      onDelete: "restrict",
    }),

    status: holdStatus("status").notNull().default("active"),

    /** Hold automatically expires (sweeper releases it) at this time. */
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),

    /** Which mini-app owns this hold. */
    originApp: varchar("origin_app", { length: 32 }).notNull(),
    originRefKind: varchar("origin_ref_kind", { length: 32 }),
    originRefId: uuid("origin_ref_id"),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    userIdx: index("wallet_holds_user_idx").on(t.userId, t.status),
    expiresIdx: index("wallet_holds_expires_idx").on(t.expiresAt, t.status),
    originIdx: index("wallet_holds_origin_idx").on(t.originApp, t.originRefKind, t.originRefId),
  }),
);

// ─────────────────────────────────────────────────────────────────────────────
// Reconciliation — periodic proof that balance_cached equals derived balance
// ─────────────────────────────────────────────────────────────────────────────

export const reconciliationStatus = pgEnum("wallet_reconciliation_status", [
  "ok",
  "drift",     // cache disagrees with derived sum
  "frozen",    // account was frozen as a result
]);

/**
 * Result of a periodic reconciliation pass. One row per (account, run). If status='drift',
 * the account is frozen pending operator review (`security-lead` SOP).
 */
export const walletReconciliations = pgTable(
  "wallet_reconciliations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    runId: uuid("run_id").notNull(),

    accountId: uuid("account_id")
      .notNull()
      .references(() => walletAccounts.id, { onDelete: "restrict" }),

    cachedBalance: bigint("cached_balance", { mode: "bigint" }).notNull(),
    derivedBalance: bigint("derived_balance", { mode: "bigint" }).notNull(),
    delta: bigint("delta", { mode: "bigint" }).notNull(),

    status: reconciliationStatus("status").notNull(),
    notes: text("notes"),

    ranAt: timestamp("ran_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    runIdx: index("wallet_reconciliations_run_idx").on(t.runId),
    driftIdx: index("wallet_reconciliations_drift_idx").on(t.status, t.ranAt),
  }),
);

// ─────────────────────────────────────────────────────────────────────────────
// Convenience type exports
// ─────────────────────────────────────────────────────────────────────────────

export type WalletAccount = typeof walletAccounts.$inferSelect;
export type NewWalletAccount = typeof walletAccounts.$inferInsert;

export type WalletTransaction = typeof walletTransactions.$inferSelect;
export type NewWalletTransaction = typeof walletTransactions.$inferInsert;

export type WalletJournalLine = typeof walletJournalLines.$inferSelect;
export type NewWalletJournalLine = typeof walletJournalLines.$inferInsert;

export type WalletExternalMovement = typeof walletExternalMovements.$inferSelect;
export type NewWalletExternalMovement = typeof walletExternalMovements.$inferInsert;

export type WalletHold = typeof walletHolds.$inferSelect;
export type NewWalletHold = typeof walletHolds.$inferInsert;

export type WalletReconciliation = typeof walletReconciliations.$inferSelect;
