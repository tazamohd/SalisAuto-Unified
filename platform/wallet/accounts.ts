/**
 * Wallet account lifecycle operations.
 *
 * Implements: openAccount, freezeAccount, unfreezeAccount, getBalance,
 * getAccountsByOwner. All functions accept a Drizzle `NodePgDatabase` as
 * the first argument so callers can compose operations inside their own
 * transaction — none of these functions open a top-level transaction.
 *
 * Conventions (from index.ts § Implementation rules):
 *   - DB errors are mapped through `mapPostgresError()` before re-throwing.
 *   - Read paths derive balance from SUM(journal_lines), never from
 *     `balance_cached` alone.
 *   - Write paths lock affected rows with `SELECT … FOR UPDATE` ordered
 *     by account `id` to avoid deadlocks.
 */

import { eq, and, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

import {
  walletAccounts,
  walletJournalLines,
  walletHolds,
} from "../schema/wallet";

import type {
  OpenAccountInput,
  Account,
  Uuid,
} from "./types";

import {
  AccountNotFoundError,
  FrozenAccountError,
  WalletError,
  mapPostgresError,
} from "./errors";

// ─────────────────────────────────────────────────────────────────────────────
// I/O types specific to account operations
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Enriched balance snapshot returned by `getBalance()`.
 *
 * `actualBalance` is the authoritative figure — derived from the journal.
 * `cachedBalance` exists purely for reconciliation comparison.
 * `availableBalance = actualBalance - activeHoldsTotal`.
 */
export interface AccountBalance {
  accountId: string;
  currency: string;
  /** Authoritative balance: SUM(journal_lines) signed by direction. */
  actualBalance: bigint;
  /** Snapshot of `wallet_accounts.balance_cached` — may lag the journal. */
  cachedBalance: bigint;
  /** SUM(amount_minor) of all active holds against this account's owner. */
  activeHoldsTotal: bigint;
  /** actualBalance - activeHoldsTotal. Can be negative if holds > balance. */
  availableBalance: bigint;
}

// ─────────────────────────────────────────────────────────────────────────────
// openAccount
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Idempotently open one wallet account for (ownerKind, ownerId, kind, currency).
 *
 * If an account with that exact tuple already exists the existing row is
 * returned — no duplicate is created. The UNIQUE index
 * `wallet_accounts_owner_kind_currency_idx` is the backstop; we also do an
 * upsert via `ON CONFLICT … DO NOTHING` so the happy-path avoids a thrown
 * constraint violation.
 */
export async function openAccount(
  db: NodePgDatabase,
  input: OpenAccountInput,
): Promise<Account> {
  try {
    // Attempt the insert. ON CONFLICT DO NOTHING means a duplicate tuple is
    // silently skipped — the returned array is empty in that case.
    const inserted = await db
      .insert(walletAccounts)
      .values({
        ownerKind: input.ownerKind,
        ownerId: input.ownerId,
        kind: input.kind,
        currency: input.currency,
        minBalance: input.minBalance != null
          ? input.minBalance.toString()
          : undefined,
        metadata: input.metadata,
      })
      .onConflictDoNothing({
        target: [
          walletAccounts.ownerKind,
          walletAccounts.ownerId,
          walletAccounts.kind,
          walletAccounts.currency,
        ],
      })
      .returning();

    if (inserted.length > 0) {
      return inserted[0];
    }

    // Row already exists — look it up and return it (idempotent).
    const [existing] = await db
      .select()
      .from(walletAccounts)
      .where(
        and(
          eq(walletAccounts.ownerKind, input.ownerKind),
          eq(walletAccounts.ownerId, input.ownerId),
          eq(walletAccounts.kind, input.kind),
          eq(walletAccounts.currency, input.currency),
        ),
      );

    // This should never happen given the ON CONFLICT guard, but be defensive.
    if (!existing) {
      throw new WalletError(
        "WALLET_INTERNAL",
        "openAccount: INSERT succeeded with 0 rows and lookup returned nothing",
      );
    }

    return existing;
  } catch (err) {
    throw mapPostgresError(err);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// freezeAccount
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Freeze an account — sets `frozen_at = NOW()` and records the reason.
 *
 * Future journal-line posts against a frozen account are rejected by the C-4
 * trigger. If the account is already frozen this is a no-op: the existing
 * `frozen_at` / `frozen_reason` are preserved and the current row is returned.
 *
 * @throws AccountNotFoundError if `accountId` does not exist.
 */
export async function freezeAccount(
  db: NodePgDatabase,
  accountId: string,
  reason: string,
): Promise<Account> {
  try {
    // Lock the row to prevent concurrent freeze/unfreeze races.
    const [account] = await db
      .select()
      .from(walletAccounts)
      .where(eq(walletAccounts.id, accountId))
      .for("update");

    if (!account) {
      throw new AccountNotFoundError(accountId);
    }

    // Already frozen — idempotent, return as-is.
    if (account.frozenAt !== null) {
      return account;
    }

    const [updated] = await db
      .update(walletAccounts)
      .set({
        frozenAt: sql`NOW()`,
        frozenReason: reason,
        updatedAt: sql`NOW()`,
      })
      .where(eq(walletAccounts.id, accountId))
      .returning();

    return updated;
  } catch (err) {
    if (err instanceof WalletError) {
      throw err;
    }
    throw mapPostgresError(err);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// unfreezeAccount
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Unfreeze an account — clears `frozen_at` and `frozen_reason`.
 *
 * @throws AccountNotFoundError if `accountId` does not exist.
 * @throws FrozenAccountError  (inverted: account is NOT frozen) — callers
 *         should interpret this as "nothing to unfreeze".
 */
export async function unfreezeAccount(
  db: NodePgDatabase,
  accountId: string,
): Promise<Account> {
  try {
    const [account] = await db
      .select()
      .from(walletAccounts)
      .where(eq(walletAccounts.id, accountId))
      .for("update");

    if (!account) {
      throw new AccountNotFoundError(accountId);
    }

    if (account.frozenAt === null) {
      throw new WalletError(
        "WALLET_NOT_FROZEN",
        `Account ${accountId} is not frozen`,
      );
    }

    const [updated] = await db
      .update(walletAccounts)
      .set({
        frozenAt: null,
        frozenReason: null,
        updatedAt: sql`NOW()`,
      })
      .where(eq(walletAccounts.id, accountId))
      .returning();

    return updated;
  } catch (err) {
    if (err instanceof WalletError) {
      throw err;
    }
    throw mapPostgresError(err);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// getBalance
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Return the authoritative balance for an account — derived from
 * `SUM(journal_lines)`, NOT `balance_cached`.
 *
 * Also computes the total of all *active* holds against the same account
 * so callers can derive the available (spendable) balance.
 *
 * @throws AccountNotFoundError if `accountId` does not exist.
 */
export async function getBalance(
  db: NodePgDatabase,
  accountId: string,
): Promise<AccountBalance> {
  try {
    // 1. Verify the account exists and grab the cached balance + currency.
    const [account] = await db
      .select({
        id: walletAccounts.id,
        currency: walletAccounts.currency,
        balanceCached: walletAccounts.balanceCached,
      })
      .from(walletAccounts)
      .where(eq(walletAccounts.id, accountId));

    if (!account) {
      throw new AccountNotFoundError(accountId);
    }

    // 2. Derive the actual balance from journal lines.
    //    debit = positive, credit = negative (standard ledger sign convention).
    const [derived] = await db
      .select({
        balance: sql<string>`
          COALESCE(
            SUM(
              CASE WHEN ${walletJournalLines.direction} = 'debit'
                   THEN ${walletJournalLines.amountMinor}
                   ELSE -${walletJournalLines.amountMinor}
              END
            ),
            0
          )
        `,
      })
      .from(walletJournalLines)
      .where(eq(walletJournalLines.accountId, accountId));

    // 3. Sum active holds against this account.
    const [holds] = await db
      .select({
        total: sql<string>`COALESCE(SUM(${walletHolds.amountMinor}), 0)`,
      })
      .from(walletHolds)
      .where(
        and(
          eq(walletHolds.accountId, accountId),
          eq(walletHolds.status, "active"),
        ),
      );

    const actualBalance = BigInt(derived?.balance ?? "0");
    const cachedBalance = BigInt(account.balanceCached?.toString() ?? "0");
    const activeHoldsTotal = BigInt(holds?.total ?? "0");
    const availableBalance = actualBalance - activeHoldsTotal;

    return {
      accountId,
      currency: account.currency,
      actualBalance,
      cachedBalance,
      activeHoldsTotal,
      availableBalance,
    };
  } catch (err) {
    if (err instanceof WalletError) {
      throw err;
    }
    throw mapPostgresError(err);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// getAccountsByOwner
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Return every wallet account belonging to (ownerKind, ownerId).
 *
 * Uses the `wallet_accounts_owner_idx` composite index for an efficient
 * lookup. Returns an empty array when no accounts exist — never throws
 * for a missing owner.
 */
export async function getAccountsByOwner(
  db: NodePgDatabase,
  ownerKind: string,
  ownerId: string,
): Promise<Account[]> {
  try {
    const accounts = await db
      .select()
      .from(walletAccounts)
      .where(
        and(
          eq(walletAccounts.ownerKind, ownerKind as Account["ownerKind"]),
          eq(walletAccounts.ownerId, ownerId),
        ),
      );

    return accounts;
  } catch (err) {
    throw mapPostgresError(err);
  }
}

export async function getAccount(
  db: NodePgDatabase,
  accountId: string,
): Promise<Account | null> {
  try {
    const [account] = await db
      .select()
      .from(walletAccounts)
      .where(eq(walletAccounts.id, accountId))
      .limit(1);

    return account ?? null;
  } catch (err) {
    throw mapPostgresError(err);
  }
}
