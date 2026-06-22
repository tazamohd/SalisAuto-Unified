/**
 * Input/output type definitions for the wallet service module.
 *
 * Runtime validation (Zod, TypeBox, or equivalent) is intentionally NOT
 * specified here — Plan BP-WALLET-S2 chooses the library. Service entry
 * points MUST validate every input field against the constraints
 * documented in JSDoc before calling internals; the type checker alone is
 * not sufficient (a caller can pass `as any`).
 */

import type {
  walletAccounts,
  walletTransactions,
  walletJournalLines,
  walletHolds,
  walletExternalMovements,
} from "../schema/wallet";

// ─────────────────────────────────────────────────────────────────────────────
// Primitive aliases — give names to the things the type system can't enforce
// ─────────────────────────────────────────────────────────────────────────────

/**
 * RFC 4122 v4 UUID as text. Validate with a UUID regex at the entry point.
 * Branded so a caller can't accidentally pass a free-form string.
 */
export type Uuid = string & { readonly __brand: "Uuid" };

/**
 * ISO-4217 currency code (3 uppercase letters). Validate `/^[A-Z]{3}$/`.
 */
export type CurrencyCode = string & { readonly __brand: "CurrencyCode" };

/**
 * Positive integer minor units (halalas/cents). Service code stores this as
 * `bigint`; JSON I/O typically converts to string to avoid precision loss.
 */
export type MinorAmount = bigint;

/**
 * Mini-app slug. Lowercase, snake_case, ≤32 chars. E.g. "booking",
 * "roadside", "parts", "topup".
 */
export type OriginApp = string & { readonly __brand: "OriginApp" };

/**
 * Deterministic idempotency key derived from the business event.
 * MUST NOT be `crypto.randomUUID()` — that defeats idempotency.
 * ≤128 chars (DB column width).
 */
export type IdempotencyKey = string & { readonly __brand: "IdempotencyKey" };

// ─────────────────────────────────────────────────────────────────────────────
// Re-exports from the Drizzle schema so callers don't need two imports
// ─────────────────────────────────────────────────────────────────────────────

export type Account = typeof walletAccounts.$inferSelect;
export type Transaction = typeof walletTransactions.$inferSelect;
export type JournalLine = typeof walletJournalLines.$inferSelect;
export type Hold = typeof walletHolds.$inferSelect;
export type ExternalMovement = typeof walletExternalMovements.$inferSelect;

// ─────────────────────────────────────────────────────────────────────────────
// openAccount
// ─────────────────────────────────────────────────────────────────────────────

export interface OpenAccountInput {
  ownerKind: "user" | "garage" | "supplier" | "fleet" | "platform" | "external";
  ownerId: Uuid;
  kind:
    | "cash"
    | "hold"
    | "payable"
    | "receivable"
    | "reward"
    | "revenue"
    | "expense"
    | "suspense";
  currency: CurrencyCode;
  /**
   * Lowest legal balance. Defaults to null (no floor). For consumer cash
   * accounts this MUST be `0n` — set explicitly.
   */
  minBalance?: MinorAmount;
  metadata?: Record<string, unknown>;
}

// ─────────────────────────────────────────────────────────────────────────────
// postTransaction — the single atomic post
// ─────────────────────────────────────────────────────────────────────────────

/**
 * One journal line in a transaction. The service computes `seq` automatically
 * (1, 2, 3, ...). Currency on the line MUST equal the account's currency;
 * the service looks it up and rejects mismatches before issuing the INSERT
 * (so the C-4 trigger is a backstop, not the primary gate).
 */
export interface JournalLineInput {
  accountId: Uuid;
  direction: "debit" | "credit";
  amountMinor: MinorAmount;
  memo?: string;
}

export interface PostTxInput {
  kind:
    | "topup"
    | "withdraw"
    | "transfer"
    | "booking_authorize"
    | "booking_capture"
    | "booking_release"
    | "payout"
    | "refund"
    | "fee"
    | "reward_grant"
    | "reward_redeem"
    | "adjustment"
    | "reversal";

  /** Total moved on one side, minor units. Header only — lines are authoritative. */
  amountMinor: MinorAmount;
  currency: CurrencyCode;

  originApp: OriginApp;
  idempotencyKey: IdempotencyKey;
  originRefKind?: string;
  originRefId?: Uuid;

  memo?: string;
  initiatedByUserId?: Uuid;
  metadata?: Record<string, unknown>;

  /** ≥2 lines summing to zero. The service validates BEFORE issuing INSERTs. */
  lines: readonly JournalLineInput[];

  /**
   * If this is a reversal of a prior tx, the original tx id. The service
   * sets `reverses_tx_id` on this row and `reversed_by_tx_id` on the
   * original, and flips the original's status to `reversed`.
   */
  reversesTxId?: Uuid;
}

export interface PostTxResult {
  transactionId: Uuid;
  status: "posted";
  postedAt: Date;
  /** Lines as written, including their generated `id` and `seq`. */
  lines: readonly JournalLine[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Holds
// ─────────────────────────────────────────────────────────────────────────────

export interface AuthorizeHoldInput {
  userId: Uuid;
  amountMinor: MinorAmount;
  currency: CurrencyCode;
  originApp: OriginApp;
  /** Deterministic per-business-event. */
  idempotencyKey: IdempotencyKey;
  originRefKind: string;
  originRefId: Uuid;
  /** When the hold auto-releases if not captured. Sweeper enforces. */
  expiresAt: Date;
  memo?: string;
}

export interface AuthorizeHoldResult {
  holdId: Uuid;
  authorizeTxId: Uuid;
  expiresAt: Date;
}

export interface CaptureHoldInput {
  holdId: Uuid;
  /**
   * Destination split. The hold amount must equal the SUM of destination
   * amounts. Typical capture: garage payable + platform revenue (fee).
   */
  destinations: ReadonlyArray<{
    accountId: Uuid;
    amountMinor: MinorAmount;
    memo?: string;
  }>;
  originApp: OriginApp;
  idempotencyKey: IdempotencyKey;
  memo?: string;
}

export interface CaptureHoldResult {
  holdId: Uuid;
  captureTxId: Uuid;
}

export interface ReleaseHoldInput {
  holdId: Uuid;
  originApp: OriginApp;
  idempotencyKey: IdempotencyKey;
  /**
   * Why the hold is being released. Free-form but MUST pass the PII
   * scrubber when stored in `wallet_transactions.memo`.
   */
  reason: string;
}

export interface ReleaseHoldResult {
  holdId: Uuid;
  releaseTxId: Uuid;
}

// ─────────────────────────────────────────────────────────────────────────────
// Reconciliation
// ─────────────────────────────────────────────────────────────────────────────

export interface ReconcileResult {
  accountId: Uuid;
  cachedBalance: MinorAmount;
  derivedBalance: MinorAmount;
  delta: MinorAmount;
  status: "ok" | "drift" | "frozen";
}

// ─────────────────────────────────────────────────────────────────────────────
// External movements (webhook receivers — record-only here; verification
// and parsing live in `platform/wallet/external/record.ts` per BP-WALLET-S2)
// ─────────────────────────────────────────────────────────────────────────────

export interface RecordExternalMovementInput {
  rail:
    | "stripe"
    | "paypal"
    | "mada"
    | "stc_pay"
    | "apple_pay"
    | "google_pay"
    | "sadad"
    | "bank_transfer"
    | "manual";
  railOp: string;
  externalRefId: string;
  walletTxId: Uuid;
  amountMinor: MinorAmount;
  currency: CurrencyCode;
  railStatus: string;
  /**
   * Raw payload from the rail. MUST be passed through `scrubRailPayload()`
   * BEFORE landing here — record.ts is responsible for that step.
   */
  railPayload: Record<string, unknown> | null;
  occurredAt: Date;
}

export interface RecordExternalMovementResult {
  externalMovementId: Uuid;
}
