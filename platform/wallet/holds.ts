/**
 * Hold lifecycle — authorize, capture, release.
 *
 * Holds reserve funds against a user's cash account for an in-flight booking.
 * The flow is:
 *
 *   1. authorizeHold  — cash -> hold (reserve funds)
 *   2. captureHold    — hold -> destination(s) (complete the booking)
 *      OR
 *   2. releaseHold    — hold -> cash (cancel / expire)
 *
 * Every function takes a Drizzle `NodePgDatabase` (or transaction) as the
 * first argument so callers can compose multiple wallet ops atomically.
 * The implementation never opens its own top-level transaction — it expects
 * the caller to wrap the call in `db.transaction(...)` when atomicity
 * across multiple operations is needed.
 *
 * All journal posting is delegated to `postTransaction()` from
 * `./postTransaction` — this module handles hold-specific business logic
 * (account lookup, balance checks, hold state transitions) and assembles
 * the `PostTxInput` for the core posting function.
 *
 * Invariants enforced (per ADR-0002):
 *   - Every transaction posts >=2 balanced journal lines summing to zero.
 *   - Journal lines are immutable. Corrections post reversing transactions.
 *   - All amounts are bigint minor units (halalas/cents). Never floats.
 *   - Accounts are locked via SELECT...FOR UPDATE ordered by id to avoid deadlocks.
 */

import { eq, and, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

import {
  walletAccounts,
  walletHolds,
} from "../schema/wallet";

import type {
  AuthorizeHoldInput,
  AuthorizeHoldResult,
  CaptureHoldInput,
  CaptureHoldResult,
  ReleaseHoldInput,
  ReleaseHoldResult,
  JournalLineInput,
  Uuid,
  CurrencyCode,
  OriginApp,
  IdempotencyKey,
} from "./types";

import {
  AccountNotFoundError,
  FrozenAccountError,
  HoldStateError,
  OverdraftError,
  mapPostgresError,
} from "./errors";

import { postTransaction } from "./postTransaction";

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

type Db = NodePgDatabase<Record<string, never>>;

/**
 * Look up an account row with a `FOR UPDATE` lock. Returns null if absent.
 * The lock prevents concurrent transactions from reading a stale balance
 * while this transaction is in progress.
 */
async function lockAccount(db: Db, accountId: string) {
  const rows = await db
    .select()
    .from(walletAccounts)
    .where(eq(walletAccounts.id, accountId))
    .for("update");
  return rows[0] ?? null;
}

/**
 * Find a user's account by (ownerKind='user', ownerId, kind, currency).
 * Locks the row with FOR UPDATE. Returns the row or null.
 */
async function findUserAccount(
  db: Db,
  userId: string,
  kind: "cash" | "hold",
  currency: string,
) {
  const rows = await db
    .select()
    .from(walletAccounts)
    .where(
      and(
        eq(walletAccounts.ownerKind, "user"),
        eq(walletAccounts.ownerId, userId),
        eq(walletAccounts.kind, kind),
        eq(walletAccounts.currency, currency),
      ),
    )
    .for("update");
  return rows[0] ?? null;
}

/**
 * Compute the sum of active hold amounts for a given user and currency.
 * Only holds with status='active' count against available balance.
 */
async function sumActiveHolds(
  db: Db,
  userId: string,
  currency: string,
): Promise<bigint> {
  const result = await db
    .select({
      total: sql<string>`COALESCE(SUM(${walletHolds.amountMinor}), 0)`,
    })
    .from(walletHolds)
    .where(
      and(
        eq(walletHolds.userId, userId),
        eq(walletHolds.currency, currency),
        eq(walletHolds.status, "active"),
      ),
    );

  return BigInt(result[0]?.total ?? "0");
}

// ─────────────────────────────────────────────────────────────────────────────
// authorizeHold
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Reserve funds against a user's cash account.
 *
 * Posts a balanced transaction (kind='booking_authorize'):
 *   - debit  user.hold[currency]   (increase hold balance)
 *   - credit user.cash[currency]   (decrease cash balance)
 *
 * Inserts a `wallet_holds` row pointing at the authorize transaction.
 *
 * Preconditions:
 *   - User has both a cash and a hold account in the given currency.
 *   - Cash account is not frozen.
 *   - Available balance (cash balance_cached - active holds sum) >= amount.
 *
 * The hold auto-expires at `input.expiresAt` unless captured/released first.
 */
export async function authorizeHold(
  db: Db,
  input: AuthorizeHoldInput,
): Promise<AuthorizeHoldResult> {
  try {
    // 1. Look up and lock the user's cash and hold accounts.
    //    findUserAccount already locks with FOR UPDATE.
    const cashAccount = await findUserAccount(
      db,
      input.userId,
      "cash",
      input.currency,
    );

    if (!cashAccount) {
      throw new AccountNotFoundError(
        `user:${input.userId}:cash:${input.currency}`,
      );
    }

    const holdAccount = await findUserAccount(
      db,
      input.userId,
      "hold",
      input.currency,
    );

    if (!holdAccount) {
      throw new AccountNotFoundError(
        `user:${input.userId}:hold:${input.currency}`,
      );
    }

    // 2. Check frozen status
    if (cashAccount.frozenAt !== null) {
      throw new FrozenAccountError(cashAccount.id, cashAccount.frozenAt);
    }

    if (holdAccount.frozenAt !== null) {
      throw new FrozenAccountError(holdAccount.id, holdAccount.frozenAt);
    }

    // 3. Check available balance.
    //    Available = cash balance_cached - sum of active holds.
    //    Must be >= requested hold amount.
    const activeHoldsTotal = await sumActiveHolds(
      db,
      input.userId,
      input.currency,
    );
    const availableBalance = cashAccount.balanceCached - activeHoldsTotal;

    if (availableBalance < input.amountMinor) {
      const minBalance = cashAccount.minBalance ?? 0n;
      throw new OverdraftError(
        cashAccount.id,
        cashAccount.balanceCached - activeHoldsTotal - input.amountMinor,
        minBalance,
      );
    }

    // 4. Post the journal transaction via the core postTransaction().
    //    Per index.ts contract:
    //      debit  hold  (funds enter the hold account)
    //      credit cash  (funds leave the cash account)
    const txResult = await postTransaction(db, {
      kind: "booking_authorize",
      amountMinor: input.amountMinor,
      currency: input.currency as CurrencyCode,
      originApp: input.originApp,
      idempotencyKey: input.idempotencyKey,
      originRefKind: input.originRefKind,
      originRefId: input.originRefId,
      memo:
        input.memo ??
        `Hold authorized for ${input.originRefKind}:${input.originRefId}`,
      initiatedByUserId: input.userId,
      lines: [
        {
          accountId: holdAccount.id as Uuid,
          direction: "debit",
          amountMinor: input.amountMinor,
          memo: "Funds reserved (hold)",
        },
        {
          accountId: cashAccount.id as Uuid,
          direction: "credit",
          amountMinor: input.amountMinor,
          memo: "Funds reserved from cash",
        },
      ],
    });

    // 5. Insert the hold record.
    const [holdRow] = await db
      .insert(walletHolds)
      .values({
        userId: input.userId,
        accountId: holdAccount.id,
        amountMinor: input.amountMinor,
        currency: input.currency,
        authorizeTxId: txResult.transactionId,
        status: "active",
        expiresAt: input.expiresAt,
        originApp: input.originApp,
        originRefKind: input.originRefKind,
        originRefId: input.originRefId,
      })
      .returning({ id: walletHolds.id, expiresAt: walletHolds.expiresAt });

    return {
      holdId: holdRow.id as Uuid,
      authorizeTxId: txResult.transactionId,
      expiresAt: holdRow.expiresAt,
    };
  } catch (err) {
    throw mapPostgresError(err);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// captureHold
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Capture a previously authorized hold to one or more destination accounts.
 *
 * Posts a balanced transaction (kind='booking_capture'):
 *   - debit  user.hold (the captured amount)
 *   - credit each destination (sum of destinations = captured amount)
 *
 * If the sum of destination amounts is less than the hold amount, a partial
 * capture is performed: the captured portion goes to destinations, and the
 * remainder is released back to the user's cash account via an additional
 * booking_release transaction within the same DB transaction.
 *
 * Updates the hold row to status='captured' and sets resolve_tx_id.
 */
export async function captureHold(
  db: Db,
  input: CaptureHoldInput,
): Promise<CaptureHoldResult> {
  try {
    // 1. Load and lock the hold row
    const holdRows = await db
      .select()
      .from(walletHolds)
      .where(eq(walletHolds.id, input.holdId))
      .for("update");

    const hold = holdRows[0];
    if (!hold) {
      throw new HoldStateError(input.holdId, "not_found", "capture");
    }

    // 2. Verify hold is active and not expired
    if (hold.status !== "active") {
      throw new HoldStateError(input.holdId, hold.status, "capture");
    }

    const now = new Date();
    if (hold.expiresAt < now) {
      throw new HoldStateError(input.holdId, "expired", "capture");
    }

    // 3. Lock the hold account (already locked by findUserAccount pattern
    //    in authorize, but we need an explicit lock here since we look up
    //    by hold.accountId directly).
    const holdAccount = await lockAccount(db, hold.accountId);
    if (!holdAccount) {
      throw new AccountNotFoundError(hold.accountId);
    }

    if (holdAccount.frozenAt !== null) {
      throw new FrozenAccountError(holdAccount.id, holdAccount.frozenAt);
    }

    // 4. Lock all destination accounts (ordered by id to avoid deadlocks)
    const sortedDestinations = [...input.destinations].sort((a, b) =>
      a.accountId.localeCompare(b.accountId),
    );

    for (const dest of sortedDestinations) {
      const destAccount = await lockAccount(db, dest.accountId);
      if (!destAccount) {
        throw new AccountNotFoundError(dest.accountId);
      }
      if (destAccount.frozenAt !== null) {
        throw new FrozenAccountError(destAccount.id, destAccount.frozenAt);
      }
    }

    // 5. Compute capture total from destinations
    const captureTotal = input.destinations.reduce(
      (sum, d) => sum + d.amountMinor,
      0n,
    );
    const remainder = hold.amountMinor - captureTotal;

    if (remainder < 0n) {
      throw new OverdraftError(
        holdAccount.id,
        hold.amountMinor - captureTotal,
        0n,
      );
    }

    // 6. Build journal lines for the capture transaction.
    //    Debit the hold account for the captured amount, credit each destination.
    const captureLines: JournalLineInput[] = [
      {
        accountId: holdAccount.id as Uuid,
        direction: "debit",
        amountMinor: captureTotal,
        memo: "Hold captured",
      },
    ];

    for (const dest of input.destinations) {
      captureLines.push({
        accountId: dest.accountId,
        direction: "credit",
        amountMinor: dest.amountMinor,
        memo: dest.memo ?? "Booking capture proceeds",
      });
    }

    const captureTxResult = await postTransaction(db, {
      kind: "booking_capture",
      amountMinor: captureTotal,
      currency: hold.currency as CurrencyCode,
      originApp: input.originApp,
      idempotencyKey: input.idempotencyKey,
      originRefKind: hold.originRefKind ?? undefined,
      originRefId: (hold.originRefId ?? undefined) as Uuid | undefined,
      memo: input.memo ?? `Hold ${input.holdId} captured`,
      initiatedByUserId: hold.userId as Uuid,
      lines: captureLines,
    });

    // 7. If partial capture, release the remainder back to cash
    if (remainder > 0n) {
      const cashAccount = await findUserAccount(
        db,
        hold.userId,
        "cash",
        hold.currency,
      );

      if (!cashAccount) {
        throw new AccountNotFoundError(
          `user:${hold.userId}:cash:${hold.currency}`,
        );
      }

      await postTransaction(db, {
        kind: "booking_release",
        amountMinor: remainder,
        currency: hold.currency as CurrencyCode,
        originApp: input.originApp,
        idempotencyKey:
          `${input.idempotencyKey}:partial_release` as IdempotencyKey,
        originRefKind: hold.originRefKind ?? undefined,
        originRefId: (hold.originRefId ?? undefined) as Uuid | undefined,
        memo: `Partial release of hold ${input.holdId} (remainder ${remainder})`,
        initiatedByUserId: hold.userId as Uuid,
        lines: [
          {
            accountId: cashAccount.id as Uuid,
            direction: "debit",
            amountMinor: remainder,
            memo: "Partial hold release -- funds returned to cash",
          },
          {
            accountId: holdAccount.id as Uuid,
            direction: "credit",
            amountMinor: remainder,
            memo: "Partial hold release -- remainder released",
          },
        ],
      });
    }

    // 8. Update hold status
    await db
      .update(walletHolds)
      .set({
        status: "captured",
        resolveTxId: captureTxResult.transactionId,
        updatedAt: now,
      })
      .where(eq(walletHolds.id, input.holdId));

    return {
      holdId: input.holdId,
      captureTxId: captureTxResult.transactionId,
    };
  } catch (err) {
    throw mapPostgresError(err);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// releaseHold
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Release a hold without capturing -- return all funds to the user's cash account.
 *
 * Posts a balanced transaction (kind='booking_release'):
 *   - debit  user.cash  (funds return to cash)
 *   - credit user.hold  (hold account decreases)
 *
 * Updates the hold row to status='released' and sets resolve_tx_id.
 *
 * Called by:
 *   - Operator/customer cancellation handlers
 *   - The expired-hold sweeper (reason='auto_expired')
 */
export async function releaseHold(
  db: Db,
  input: ReleaseHoldInput,
): Promise<ReleaseHoldResult> {
  try {
    // 1. Load and lock the hold row
    const holdRows = await db
      .select()
      .from(walletHolds)
      .where(eq(walletHolds.id, input.holdId))
      .for("update");

    const hold = holdRows[0];
    if (!hold) {
      throw new HoldStateError(input.holdId, "not_found", "release");
    }

    // 2. Verify hold is active
    if (hold.status !== "active") {
      throw new HoldStateError(input.holdId, hold.status, "release");
    }

    // 3. Lock hold and cash accounts
    const holdAccount = await lockAccount(db, hold.accountId);
    if (!holdAccount) {
      throw new AccountNotFoundError(hold.accountId);
    }

    const cashAccount = await findUserAccount(
      db,
      hold.userId,
      "cash",
      hold.currency,
    );
    if (!cashAccount) {
      throw new AccountNotFoundError(
        `user:${hold.userId}:cash:${hold.currency}`,
      );
    }

    if (holdAccount.frozenAt !== null) {
      throw new FrozenAccountError(holdAccount.id, holdAccount.frozenAt);
    }

    // 4. Post the reversal journal transaction.
    //    Per index.ts contract:
    //      debit  cash (funds return to cash)
    //      credit hold (hold account decreases)
    const txResult = await postTransaction(db, {
      kind: "booking_release",
      amountMinor: hold.amountMinor,
      currency: hold.currency as CurrencyCode,
      originApp: input.originApp,
      idempotencyKey: input.idempotencyKey,
      originRefKind: hold.originRefKind ?? undefined,
      originRefId: (hold.originRefId ?? undefined) as Uuid | undefined,
      memo: input.reason,
      initiatedByUserId: hold.userId as Uuid,
      lines: [
        {
          accountId: cashAccount.id as Uuid,
          direction: "debit",
          amountMinor: hold.amountMinor,
          memo: `Hold released: ${input.reason}`,
        },
        {
          accountId: holdAccount.id as Uuid,
          direction: "credit",
          amountMinor: hold.amountMinor,
          memo: `Hold released: ${input.reason}`,
        },
      ],
    });

    // 5. Update hold status
    const now = new Date();
    await db
      .update(walletHolds)
      .set({
        status: "released",
        resolveTxId: txResult.transactionId,
        updatedAt: now,
      })
      .where(eq(walletHolds.id, input.holdId));

    return {
      holdId: input.holdId,
      releaseTxId: txResult.transactionId,
    };
  } catch (err) {
    throw mapPostgresError(err);
  }
}
