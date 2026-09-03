/**
 * postTransaction — the core double-entry ledger posting function.
 *
 * Atomically validates and writes a balanced set of journal lines against
 * the wallet ledger. This is the ONLY code path that writes to
 * `wallet_transactions`, `wallet_journal_lines`, and mutates
 * `wallet_accounts.balance_cached`.
 *
 * Invariants enforced (see ADR-0002):
 *   - Every tx posts >= 2 journal lines summing to zero per currency.
 *   - Journal lines are immutable. Corrections post a reversing tx.
 *   - All amounts are bigint minor units. Never floats.
 *
 * The caller is responsible for wrapping this in a database transaction
 * (rule #1 from index.ts). This function does NOT open its own top-level
 * transaction — it operates within whatever transactional context the
 * caller provides via the Drizzle `db` handle.
 */

import { eq, and, sql, asc } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

import {
  walletAccounts,
  walletTransactions,
  walletJournalLines,
} from "../schema/wallet";
import type { WalletAccount } from "../schema/wallet";

import type {
  PostTxInput,
  PostTxResult,
  JournalLine,
  Uuid,
} from "./types";

import {
  BalancedJournalError,
  CurrencyMismatchError,
  FrozenAccountError,
  OverdraftError,
  AccountNotFoundError,
  IdempotencyConflictError,
  mapPostgresError,
} from "./errors";

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

const ZERO = 0n;

// ─────────────────────────────────────────────────────────────────────────────
// Input validation (fail fast before touching the DB)
// ─────────────────────────────────────────────────────────────────────────────

function validateInput(input: PostTxInput): void {
  const { lines, currency, idempotencyKey } = input;

  // Must have at least 2 lines
  if (lines.length < 2) {
    throw new BalancedJournalError(
      `Transaction must post at least 2 journal lines, got ${lines.length}`,
    );
  }

  // Idempotency key length constraint (DB column is varchar(128))
  if (idempotencyKey.length === 0 || idempotencyKey.length > 128) {
    throw new BalancedJournalError(
      `Idempotency key must be 1-128 characters, got ${idempotencyKey.length}`,
    );
  }

  // All line amounts must be positive (the DB has a CHECK > 0)
  for (const line of lines) {
    if (line.amountMinor <= ZERO) {
      throw new BalancedJournalError(
        `Journal line amount must be positive, got ${line.amountMinor} for account ${line.accountId}`,
      );
    }
  }

  // Single currency: every line implicitly uses the tx-level currency.
  // The service layer verifies each account's currency matches below.
  // But we check the tx header currency format here.
  if (!/^[A-Z]{3}$/.test(currency)) {
    throw new BalancedJournalError(
      `Currency must be 3 uppercase letters (ISO-4217), got "${currency}"`,
    );
  }

  // Sum-to-zero: SUM(debit amounts) must equal SUM(credit amounts).
  // Convention: debit positive, credit positive — the *signed* sum
  // (debits minus credits) must be zero.
  let debitSum = ZERO;
  let creditSum = ZERO;

  for (const line of lines) {
    if (line.direction === "debit") {
      debitSum += line.amountMinor;
    } else if (line.direction === "credit") {
      creditSum += line.amountMinor;
    } else {
      throw new BalancedJournalError(
        `Invalid direction "${String(line.direction)}" — must be "debit" or "credit"`,
      );
    }
  }

  if (debitSum !== creditSum) {
    throw new BalancedJournalError(
      `Transaction is not balanced: debits=${debitSum}, credits=${creditSum} (delta=${debitSum - creditSum})`,
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Compute the signed effect of a journal line on an account balance.
 * For asset-like accounts:
 *   debit  → balance increases  (+amountMinor)
 *   credit → balance decreases  (-amountMinor)
 *
 * balance_cached stores the running signed total, so:
 *   debit  adds, credit subtracts.
 */
function signedDelta(direction: "debit" | "credit", amountMinor: bigint): bigint {
  return direction === "debit" ? amountMinor : -amountMinor;
}

/**
 * Compute the net effect on each account. Returns a Map of
 * accountId -> net signed delta.
 */
function computeNetEffects(
  lines: readonly { accountId: string; direction: "debit" | "credit"; amountMinor: bigint }[],
): Map<string, bigint> {
  const effects = new Map<string, bigint>();
  for (const line of lines) {
    const current = effects.get(line.accountId) ?? ZERO;
    effects.set(line.accountId, current + signedDelta(line.direction, line.amountMinor));
  }
  return effects;
}

// ─────────────────────────────────────────────────────────────────────────────
// Core implementation
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Atomically post one balanced transaction.
 *
 * @param db  - Drizzle NodePgDatabase handle (within the caller's transaction).
 * @param input - Fully specified transaction input.
 * @returns The posted transaction with its written journal lines.
 *
 * @throws {BalancedJournalError}      Input fails sum-to-zero / single-currency / >= 2 lines.
 * @throws {CurrencyMismatchError}     Line currency disagrees with account currency.
 * @throws {FrozenAccountError}        Account is frozen.
 * @throws {OverdraftError}            Post-balance would drop below min_balance.
 * @throws {AccountNotFoundError}      Account id does not exist.
 * @throws {IdempotencyConflictError}  Duplicate idempotency key with different payload.
 */
export async function postTransaction(
  db: NodePgDatabase,
  input: PostTxInput,
): Promise<PostTxResult> {
  // ── Step 1: Fail-fast input validation ──────────────────────────────────
  validateInput(input);

  // ── Step 2: Idempotency check ──────────────────────────────────────────
  // Look up by (originApp, idempotencyKey) before locking accounts, so a
  // replay returns instantly without contending for row locks.
  const existingResult = await checkIdempotency(db, input);
  if (existingResult !== null) {
    return existingResult;
  }

  // ── Step 3: Lock accounts (SELECT ... FOR UPDATE, ordered by id) ───────
  const distinctAccountIds = [...new Set(input.lines.map((l) => l.accountId))];
  // Sort to prevent deadlocks when two concurrent posts touch the same
  // accounts in opposite order.
  distinctAccountIds.sort();

  const lockedAccounts = await lockAccounts(db, distinctAccountIds);

  // ── Step 4: Validate each account ──────────────────────────────────────
  const accountMap = new Map<string, WalletAccount>();
  for (const acct of lockedAccounts) {
    accountMap.set(acct.id, acct);
  }

  for (const accountId of distinctAccountIds) {
    const acct = accountMap.get(accountId);
    if (!acct) {
      throw new AccountNotFoundError(accountId);
    }
    if (acct.frozenAt !== null) {
      throw new FrozenAccountError(accountId, acct.frozenAt);
    }
    if (acct.currency !== input.currency) {
      throw new CurrencyMismatchError(accountId, acct.currency, input.currency);
    }
  }

  // ── Step 5: Check min_balance constraints ──────────────────────────────
  const netEffects = computeNetEffects(input.lines);

  for (const [accountId, netDelta] of netEffects) {
    const acct = accountMap.get(accountId)!;
    const postBalance = acct.balanceCached + netDelta;

    if (acct.minBalance !== null && postBalance < acct.minBalance) {
      throw new OverdraftError(accountId, postBalance, acct.minBalance);
    }
  }

  // ── Step 6: INSERT wallet_transactions header (status='pending') ───────
  let txRows: typeof walletTransactions.$inferSelect[];
  try {
    txRows = await db
      .insert(walletTransactions)
      .values({
        kind: input.kind,
        status: "pending",
        amountMinor: input.amountMinor,
        currency: input.currency,
        idempotencyKey: input.idempotencyKey,
        originApp: input.originApp,
        originRefKind: input.originRefKind ?? null,
        originRefId: input.originRefId ?? null,
        memo: input.memo ?? null,
        reversesTxId: input.reversesTxId ?? null,
        initiatedByUserId: input.initiatedByUserId ?? null,
        metadata: input.metadata ?? null,
      })
      .returning();
  } catch (err: unknown) {
    // Handle idempotency UNIQUE violation: the key may have been inserted
    // between our check above and this INSERT (race condition).
    const mapped = mapPostgresError(err);
    if (mapped instanceof IdempotencyConflictError) {
      const raceResult = await checkIdempotency(db, input);
      if (raceResult !== null) {
        return raceResult;
      }
      // If we still can't find it, something unexpected happened — rethrow.
    }
    throw mapped;
  }

  const tx = txRows[0];

  // ── Step 7: INSERT wallet_journal_lines (seq 1-based) ──────────────────
  const lineValues = input.lines.map((line, idx) => ({
    txId: tx.id,
    seq: idx + 1,
    accountId: line.accountId,
    direction: line.direction,
    amountMinor: line.amountMinor,
    currency: input.currency,
    memo: line.memo ?? null,
    postedAt: sql`NOW()`,
  }));

  let writtenLines: JournalLine[];
  try {
    writtenLines = await db
      .insert(walletJournalLines)
      .values(lineValues)
      .returning() as JournalLine[];
  } catch (err: unknown) {
    throw mapPostgresError(err);
  }

  // ── Step 8: UPDATE tx to status='posted', postedAt=NOW() ──────────────
  const [postedTx] = await db
    .update(walletTransactions)
    .set({
      status: "posted",
      postedAt: sql`NOW()`,
    })
    .where(eq(walletTransactions.id, tx.id))
    .returning();

  // ── Step 9: UPDATE wallet_accounts.balance_cached for each account ─────
  for (const [accountId, netDelta] of netEffects) {
    try {
      await db
        .update(walletAccounts)
        .set({
          balanceCached: sql`${walletAccounts.balanceCached} + ${netDelta}`,
          updatedAt: sql`NOW()`,
        })
        .where(eq(walletAccounts.id, accountId));
    } catch (err: unknown) {
      throw mapPostgresError(err);
    }
  }

  // ── Step 10: If reversal, update the original tx ───────────────────────
  if (input.reversesTxId) {
    try {
      await db
        .update(walletTransactions)
        .set({
          reversedByTxId: tx.id,
          status: "reversed",
        })
        .where(eq(walletTransactions.id, input.reversesTxId));
    } catch (err: unknown) {
      throw mapPostgresError(err);
    }
  }

  // ── Step 11: Return PostTxResult ───────────────────────────────────────
  // Sort lines by seq for deterministic output.
  const sortedLines = [...writtenLines].sort((a, b) => a.seq - b.seq);

  return {
    transactionId: postedTx.id as Uuid,
    status: "posted",
    postedAt: postedTx.postedAt!,
    lines: sortedLines,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Idempotency check
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Look up an existing transaction by (originApp, idempotencyKey). If found,
 * verify the input fingerprint matches. Returns a PostTxResult for the
 * existing tx, or null if no duplicate exists.
 *
 * Throws IdempotencyConflictError if the existing tx does NOT match the
 * new input (same key, different payload = caller bug).
 */
async function checkIdempotency(
  db: NodePgDatabase,
  input: PostTxInput,
): Promise<PostTxResult | null> {
  const existing = await db
    .select()
    .from(walletTransactions)
    .where(
      and(
        eq(walletTransactions.originApp, input.originApp),
        eq(walletTransactions.idempotencyKey, input.idempotencyKey),
      ),
    )
    .limit(1);

  if (existing.length === 0) {
    return null;
  }

  const existingTx = existing[0];

  // Fingerprint verification: the retried request must match the original.
  // We compare kind, amountMinor, and currency as the essential identity.
  const kindMatches = existingTx.kind === input.kind;
  const amountMatches = existingTx.amountMinor === input.amountMinor;
  const currencyMatches = existingTx.currency === input.currency;

  if (!kindMatches || !amountMatches || !currencyMatches) {
    throw new IdempotencyConflictError(input.originApp, input.idempotencyKey);
  }

  // Load the journal lines for the existing tx.
  const existingLines = await db
    .select()
    .from(walletJournalLines)
    .where(eq(walletJournalLines.txId, existingTx.id))
    .orderBy(asc(walletJournalLines.seq));

  return {
    transactionId: existingTx.id as Uuid,
    status: "posted",
    postedAt: existingTx.postedAt!,
    lines: existingLines as JournalLine[],
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Account locking
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Lock the given accounts with SELECT ... FOR UPDATE, ordered by id to
 * prevent deadlocks. Returns the locked account rows.
 *
 * The ids array MUST already be sorted ascending.
 */
async function lockAccounts(
  db: NodePgDatabase,
  sortedAccountIds: readonly string[],
): Promise<WalletAccount[]> {
  // Drizzle does not have native FOR UPDATE support on select, so we use
  // a raw SQL query via db.execute. The result from node-postgres driver
  // is a QueryResult whose `.rows` contains the actual row data.
  //
  // We lock one-by-one in sorted order to guarantee consistent lock
  // ordering across concurrent transactions.
  const lockedAccounts: WalletAccount[] = [];

  for (const accountId of sortedAccountIds) {
    const result = await db.execute(
      sql`SELECT * FROM wallet_accounts WHERE id = ${accountId} FOR UPDATE`,
    );

    // db.execute returns QueryResult; rows are in .rows (node-postgres)
    // or directly iterable depending on drizzle version. Handle both.
    const rows = Array.isArray(result) ? result : (result as { rows?: unknown[] }).rows ?? [];

    if (rows.length > 0) {
      lockedAccounts.push(mapAccountRow(rows[0] as Record<string, unknown>));
    }
    // If not found, we don't push — the caller checks for missing accounts.
  }

  return lockedAccounts;
}

/**
 * Map a raw row from a SELECT * on wallet_accounts into the WalletAccount
 * shape expected by Drizzle's inferred type. Raw pg rows use snake_case
 * column names; Drizzle's inferred type uses camelCase.
 */
function mapAccountRow(row: Record<string, unknown>): WalletAccount {
  return {
    id: row.id as string,
    ownerKind: row.owner_kind as WalletAccount["ownerKind"],
    ownerId: row.owner_id as string,
    kind: row.kind as WalletAccount["kind"],
    currency: row.currency as string,
    balanceCached: BigInt(row.balance_cached as string | number | bigint),
    minBalance: row.min_balance !== null && row.min_balance !== undefined
      ? BigInt(row.min_balance as string | number | bigint)
      : null,
    frozenAt: row.frozen_at !== null && row.frozen_at !== undefined
      ? new Date(row.frozen_at as string | number)
      : null,
    frozenReason: (row.frozen_reason as string) ?? null,
    metadata: (row.metadata as Record<string, unknown>) ?? null,
    createdAt: new Date(row.created_at as string | number),
    updatedAt: new Date(row.updated_at as string | number),
  };
}
