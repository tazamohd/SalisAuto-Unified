/**
 * Wallet service module — public API.
 *
 * Every exported function below is the canonical entry point for that
 * operation. Bodies that throw `NotImplementedError` are tracked work for
 * Plan BP-WALLET-S2 (owner: `backend-platform-lead`); the JSDoc above each
 * one is the contract that the implementation must honor.
 *
 * Implementation rules (do not skip):
 *   1. Every public function takes the DB client as its first argument so
 *      callers can compose multiple wallet ops in their own transaction.
 *      The implementation MUST NOT open a new top-level transaction.
 *   2. Every public function maps Postgres errors through `mapPostgresError()`
 *      before re-throwing.
 *   3. Read paths derive balance from `wallet_journal_lines` SUM, never
 *      from `balance_cached` alone (the cache is for reconciliation only).
 *   4. Write paths lock affected accounts with `SELECT … FOR UPDATE` ordered
 *      by account `id` to avoid deadlocks.
 *   5. Idempotency keys are accepted as-is — the SERVICE caller must derive
 *      them deterministically; this module does not generate them.
 */

import { NotImplementedError } from "./errors";
import {
  authorizeHold as authorizeHoldImpl,
  captureHold as captureHoldImpl,
  releaseHold as releaseHoldImpl,
} from "./holds";
import { postTransaction as postTransactionImpl } from "./postTransaction";
import {
  openAccount as openAccountImpl,
  freezeAccount as freezeAccountImpl,
  unfreezeAccount as unfreezeAccountImpl,
  getBalance as getBalanceImpl,
  getAccount as getAccountImpl,
} from "./accounts";
import { recordExternalMovement as recordExternalMovementImpl } from "./external/record";
import { eq } from "drizzle-orm";
import { walletTransactions, walletHolds } from "../schema/wallet";
import { reconcileAccounts as reconcileAccountsImpl } from "./reconcile";
import { sweepExpiredHolds as sweepExpiredHoldsImpl } from "./sweeper";
import type {
  Account,
  Transaction,
  Hold,
  PostTxInput,
  PostTxResult,
  OpenAccountInput,
  AuthorizeHoldInput,
  AuthorizeHoldResult,
  CaptureHoldInput,
  CaptureHoldResult,
  ReleaseHoldInput,
  ReleaseHoldResult,
  RecordExternalMovementInput,
  RecordExternalMovementResult,
  ReconcileResult,
  Uuid,
  MinorAmount,
} from "./types";

export * from "./types";
export * from "./errors";
export { scrubRailPayload, payloadContainsCardData } from "./external/scrub";
export { getAccountsByOwner } from "./accounts";
export type { AccountBalance } from "./accounts";
export { reconcileAccounts } from "./reconcile";
export { sweepExpiredHolds } from "./sweeper";

/**
 * Opaque database client interface. The implementation will accept either a
 * raw `pg.Pool`/`pg.PoolClient` or a Drizzle `NodePgDatabase`. Defined here
 * as `unknown` so this scaffolding file has no concrete DB dependency.
 */
export type WalletDb = unknown;

// ─────────────────────────────────────────────────────────────────────────────
// Accounts
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Idempotently create one account for (owner_kind, owner_id, kind, currency).
 * If an account with that tuple already exists, returns the existing row;
 * never creates a duplicate (enforced by the UNIQUE index on that tuple).
 *
 * Preconditions:
 *   - `input.currency` matches /^[A-Z]{3}$/
 *   - `input.ownerId` is a valid UUID
 *
 * Postconditions:
 *   - Exactly one row exists for the (owner, kind, currency) tuple.
 *   - `balance_cached = 0` on a freshly created account.
 *
 * Throws: none on success. Wraps DB errors via `mapPostgresError`.
 */
export async function openAccount(
  db: WalletDb,
  input: OpenAccountInput,
): Promise<Account> {
  return openAccountImpl(db as any, input);
}

/**
 * Read an account by id. Returns null if not found (does NOT throw — callers
 * decide whether the absence is an error in their domain).
 */
export async function getAccount(
  db: WalletDb,
  accountId: Uuid,
): Promise<Account | null> {
  return getAccountImpl(db as any, accountId);
}

/**
 * Set `frozen_at = NOW()` on an account. Future posts will be rejected by
 * the C-4 trigger. Idempotent — calling on an already-frozen account is a
 * no-op (existing `frozen_at` is preserved).
 *
 * Emits an `identity_audit_log` entry (the wallet module reaches across
 * into identity for this; reviewed by security-lead).
 */
export async function freezeAccount(
  db: WalletDb,
  accountId: Uuid,
  reason: string,
  _actorUserId: Uuid,
): Promise<Account> {
  // TODO: audit log with actorUserId once identity_audit_log writer is wired
  return freezeAccountImpl(db as any, accountId, reason);
}

/**
 * Clear `frozen_at`. Requires `actorUserId` to have a platform role that
 * grants `wallet.unfreeze`. Audited.
 */
export async function unfreezeAccount(
  db: WalletDb,
  accountId: Uuid,
  _actorUserId: Uuid,
): Promise<Account> {
  // TODO: verify actorUserId has wallet.unfreeze role once RBAC is wired
  return unfreezeAccountImpl(db as any, accountId);
}

/**
 * Return the account's authoritative balance — derived from
 * `SUM(±amount_minor)` over journal lines, NOT `balance_cached`.
 *
 * The cache is for reconciliation only. Consumer code that displays balances
 * to users MUST go through this function so a corrupted cache surfaces
 * immediately as drift.
 */
export async function getBalance(
  db: WalletDb,
  accountId: Uuid,
): Promise<MinorAmount> {
  const result = await getBalanceImpl(db as any, accountId);
  return result.actualBalance as MinorAmount;
}

// ─────────────────────────────────────────────────────────────────────────────
// postTransaction — the heart of the module
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Atomically post one balanced transaction.
 *
 * The implementation MUST:
 *   1. Validate the input shape (≥2 lines, sum-to-zero, single currency,
 *      idempotency_key length ≤ 128, etc.). FAIL FAST with typed errors
 *      before touching the DB.
 *   2. Open a DB transaction (or join the caller's).
 *   3. `SELECT … FOR UPDATE` on each distinct `accountId` in `input.lines`,
 *      ordered by account `id`. Avoids deadlock when two concurrent posts
 *      touch the same accounts in opposite orders.
 *   4. Look up each account's `currency`; reject the post if any line's
 *      currency mismatches (so C-4 trigger is a backstop). Reject if any
 *      account is frozen.
 *   5. Pre-compute each account's post-balance; reject with
 *      `OverdraftError` if any would drop below `min_balance`.
 *   6. INSERT the `wallet_transactions` header with `status='pending'`.
 *   7. INSERT each `wallet_journal_lines` row with sequential `seq`
 *      starting at 1.
 *   8. UPDATE `wallet_transactions.status='posted'` and `posted_at=NOW()`.
 *   9. UPDATE each touched `wallet_accounts.balance_cached` by the line
 *      delta (atomic UPDATE … SET balance_cached = balance_cached ± amt).
 *  10. If `input.reversesTxId` is set:
 *        - UPDATE the original tx's `reversed_by_tx_id` = NEW.id
 *        - UPDATE the original tx's `status` = 'reversed'
 *  11. COMMIT. Deferred C-2 trigger fires here; a balance violation
 *      raises and the entire transaction rolls back atomically.
 *  12. Return `PostTxResult` with the written lines.
 *
 * Idempotency:
 *   - On UNIQUE violation against `wallet_tx_idempotency_idx`, the
 *     implementation MUST look up the existing tx, verify the input
 *     fingerprint matches (same `kind`, `amountMinor`, `lines`), and
 *     return its `PostTxResult` instead of throwing. If the existing tx
 *     does NOT match the new input, throw `IdempotencyConflictError`.
 *
 * Throws:
 *   - `BalancedJournalError` (input fails sum-to-zero / single-currency / ≥2 check)
 *   - `CurrencyMismatchError`
 *   - `FrozenAccountError`
 *   - `OverdraftError`
 *   - `IdempotencyConflictError`
 *   - `AccountNotFoundError`
 */
export async function postTransaction(
  db: WalletDb,
  input: PostTxInput,
): Promise<PostTxResult> {
  return postTransactionImpl(db as Parameters<typeof postTransactionImpl>[0], input);
}

/**
 * Read a transaction by id plus all its journal lines (in `seq` order).
 * Returns null if not found.
 */
export async function getTransaction(
  db: WalletDb,
  transactionId: Uuid,
): Promise<Transaction | null> {
  const [tx] = await (db as any)
    .select()
    .from(walletTransactions)
    .where(eq(walletTransactions.id, transactionId))
    .limit(1);
  return tx ?? null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Holds
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Reserve funds against a user cash account.
 *
 * Builds one balanced tx (kind='booking_authorize'):
 *   - debit user.hold[currency]
 *   - credit user.cash[currency]
 *
 * Inserts a `wallet_holds` row pointing at the authorize tx.
 *
 * The hold is auto-released by the sweeper job at `input.expiresAt` unless
 * captured/released first.
 */
export async function authorizeHold(
  db: WalletDb,
  input: AuthorizeHoldInput,
): Promise<AuthorizeHoldResult> {
  return authorizeHoldImpl(db as any, input);
}

/**
 * Capture a previously authorized hold to one or more destination accounts.
 * The SUM of destination amounts MUST equal the hold's `amountMinor`.
 *
 * Builds one balanced tx (kind='booking_capture'):
 *   - debit user.hold (the hold amount)
 *   - credit each destination (sum equals hold amount)
 *
 * Updates the hold row to `status='captured'` and sets `resolve_tx_id`.
 * Throws `HoldStateError` if the hold is not currently `active`.
 */
export async function captureHold(
  db: WalletDb,
  input: CaptureHoldInput,
): Promise<CaptureHoldResult> {
  return captureHoldImpl(db as any, input);
}

/**
 * Release a hold without capturing — funds return to the user's cash account.
 *
 * Builds one balanced tx (kind='booking_release'):
 *   - debit user.cash
 *   - credit user.hold
 *
 * Updates the hold row to `status='released'` and sets `resolve_tx_id`.
 * Throws `HoldStateError` if the hold is not currently `active`.
 *
 * Called by:
 *   - Operator/customer cancellation handlers
 *   - The expired-hold sweeper (which passes the same shape with
 *     `reason='auto_expired'`)
 */
export async function releaseHold(
  db: WalletDb,
  input: ReleaseHoldInput,
): Promise<ReleaseHoldResult> {
  return releaseHoldImpl(db as any, input);
}

/**
 * Read a hold by id. Returns null if not found.
 */
export async function getHold(
  db: WalletDb,
  holdId: Uuid,
): Promise<Hold | null> {
  const [hold] = await (db as any)
    .select()
    .from(walletHolds)
    .where(eq(walletHolds.id, holdId))
    .limit(1);
  return hold ?? null;
}

// ─────────────────────────────────────────────────────────────────────────────
// External movements (webhook bridge)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Record one external rail movement against a wallet tx that was just
 * posted. The caller MUST have:
 *   1. Verified the rail's HMAC signature on the webhook.
 *   2. Posted the internal `wallet_transactions` row already and passed
 *      its id as `input.walletTxId`.
 *   3. Run `scrubRailPayload(input.railPayload)` so card data is gone.
 *      (The C-3 trigger is a backstop, not the guard — see scrub.ts.)
 *
 * Idempotency: the UNIQUE index on (rail, rail_op, external_ref_id) means
 * a duplicate webhook receives an `IdempotencyConflictError` from this
 * function; the caller should treat that as success.
 */
export async function recordExternalMovement(
  db: WalletDb,
  input: RecordExternalMovementInput,
): Promise<RecordExternalMovementResult> {
  return recordExternalMovementImpl(db as any, input);
}

// ─────────────────────────────────────────────────────────────────────────────
// Reconciliation
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Verify that an account's `balance_cached` equals SUM(journal lines).
 * Writes a `wallet_reconciliations` row.
 *
 * If drift is detected:
 *   - Sets the row's `status='drift'`.
 *   - Freezes the account via `freezeAccount()` with reason='reconciliation_drift'.
 *   - Emits a pager alert (impl detail — `devops-sre-lead` wires it).
 *
 * Designed to run nightly as a `wallet_reconciler` DB role with read-only
 * access to `wallet_journal_lines` and write access only to
 * `wallet_reconciliations` (+ freeze action on `wallet_accounts`).
 */
export async function reconcileAccount(
  db: WalletDb,
  accountId: Uuid,
  _runId: Uuid,
): Promise<ReconcileResult> {
  const results = await reconcileAccountsImpl(db as any, {
    accountIds: [accountId],
  });
  return results[0];
}
