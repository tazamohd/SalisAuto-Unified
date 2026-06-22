/**
 * Wallet error taxonomy.
 *
 * Every public function in `platform/wallet/` throws a subclass of
 * `WalletError`. The taxonomy is keyed to the Postgres ERRCODE values raised
 * by the C-1..C-4 triggers so app code can pattern-match without parsing
 * messages.
 *
 * Pattern for service code:
 *
 *   try {
 *     await pgClient.query("INSERT INTO wallet_journal_lines ...", [...]);
 *   } catch (err) {
 *     throw mapPostgresError(err);
 *   }
 *
 * `mapPostgresError()` lives in this file and is the single place trigger
 * exceptions become typed errors.
 */

/**
 * Base class. Never throw `WalletError` directly — always a subclass.
 */
export class WalletError extends Error {
  /** Stable code for client error mapping; same shape as Postgres SQLSTATE. */
  readonly code: string;

  constructor(code: string, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = this.constructor.name;
    this.code = code;
  }
}

/**
 * Per-tx invariants (sum-to-zero, single currency, ≥2 lines) violated.
 * Surfaced by `0002_journal_balanced_constraint.sql` at commit time.
 */
export class BalancedJournalError extends WalletError {
  constructor(message: string, options?: ErrorOptions) {
    super("WALLET_UNBALANCED", message, options);
  }
}

/**
 * Attempted to UPDATE or DELETE a `wallet_journal_lines` row. Post a
 * reversal transaction instead.
 * Surfaced by `0001_journal_immutability_trigger.sql`.
 */
export class JournalImmutabilityError extends WalletError {
  constructor(message: string, options?: ErrorOptions) {
    super("WALLET_IMMUTABLE_JOURNAL", message, options);
  }
}

/**
 * Journal line currency disagreed with its target account's currency.
 * Surfaced by `0004_journal_account_guards.sql` (currency branch).
 */
export class CurrencyMismatchError extends WalletError {
  readonly accountId: string;
  readonly accountCurrency: string;
  readonly lineCurrency: string;

  constructor(
    accountId: string,
    accountCurrency: string,
    lineCurrency: string,
    options?: ErrorOptions,
  ) {
    super(
      "WALLET_CURRENCY_MISMATCH",
      `Journal line currency ${lineCurrency} does not match account ${accountId} currency ${accountCurrency}`,
      options,
    );
    this.accountId = accountId;
    this.accountCurrency = accountCurrency;
    this.lineCurrency = lineCurrency;
  }
}

/**
 * Tried to post against a frozen account. Either the operator must unfreeze
 * the account, or the originating mini-app must route around it.
 * Surfaced by `0004_journal_account_guards.sql` (freeze branch) — or by the
 * service layer's pre-flight check.
 */
export class FrozenAccountError extends WalletError {
  readonly accountId: string;
  readonly frozenAt: Date | null;

  constructor(accountId: string, frozenAt: Date | null, options?: ErrorOptions) {
    super(
      "WALLET_ACCOUNT_FROZEN",
      `Cannot post against frozen account ${accountId}`,
      options,
    );
    this.accountId = accountId;
    this.frozenAt = frozenAt;
  }
}

/**
 * A `rail_payload` JSONB value contained a Luhn-passing 13-19 digit
 * sequence and was rejected by the C-3 trigger. The service-layer scrubber
 * (`platform/wallet/external/scrub.ts`) MUST run before insert; this error
 * indicates the scrubber was bypassed or buggy.
 */
export class PciViolationError extends WalletError {
  constructor(message: string, options?: ErrorOptions) {
    super("WALLET_PCI_PAYLOAD", message, options);
  }
}

/**
 * Posting this tx would drive an account below its `min_balance`. Surfaced
 * by the service layer; not yet enforced by a DB constraint (security-lead
 * H-1, scheduled for S2/S3).
 */
export class OverdraftError extends WalletError {
  readonly accountId: string;
  readonly attemptedBalance: bigint;
  readonly minBalance: bigint;

  constructor(
    accountId: string,
    attemptedBalance: bigint,
    minBalance: bigint,
    options?: ErrorOptions,
  ) {
    super(
      "WALLET_OVERDRAFT",
      `Posting would leave account ${accountId} at ${attemptedBalance} (min ${minBalance})`,
      options,
    );
    this.accountId = accountId;
    this.attemptedBalance = attemptedBalance;
    this.minBalance = minBalance;
  }
}

/**
 * A duplicate transaction was attempted with the same idempotency key.
 * Surfaced by the UNIQUE index on `(origin_app, idempotency_key)`. The
 * service layer should look up the prior tx and return its result instead
 * of re-posting.
 */
export class IdempotencyConflictError extends WalletError {
  readonly originApp: string;
  readonly idempotencyKey: string;

  constructor(originApp: string, idempotencyKey: string, options?: ErrorOptions) {
    super(
      "WALLET_IDEMPOTENCY_CONFLICT",
      `Transaction with origin_app=${originApp} idempotency_key=${idempotencyKey} already posted`,
      options,
    );
    this.originApp = originApp;
    this.idempotencyKey = idempotencyKey;
  }
}

/**
 * Tried to capture or release a hold that is not currently `active`
 * (e.g. already captured, released, or expired). Caller should reload
 * the hold and decide whether to no-op or surface the state.
 */
export class HoldStateError extends WalletError {
  readonly holdId: string;
  readonly currentStatus: string;
  readonly attemptedAction: "capture" | "release";

  constructor(
    holdId: string,
    currentStatus: string,
    attemptedAction: "capture" | "release",
    options?: ErrorOptions,
  ) {
    super(
      "WALLET_HOLD_STATE",
      `Cannot ${attemptedAction} hold ${holdId} (status=${currentStatus})`,
      options,
    );
    this.holdId = holdId;
    this.currentStatus = currentStatus;
    this.attemptedAction = attemptedAction;
  }
}

/**
 * Looked up an account by id and found nothing. Distinct from
 * `FrozenAccountError` (account exists but is frozen).
 */
export class AccountNotFoundError extends WalletError {
  readonly accountId: string;

  constructor(accountId: string, options?: ErrorOptions) {
    super("WALLET_ACCOUNT_NOT_FOUND", `Account ${accountId} not found`, options);
    this.accountId = accountId;
  }
}

/**
 * Looked up a transaction by id and found nothing.
 */
export class TransactionNotFoundError extends WalletError {
  readonly transactionId: string;

  constructor(transactionId: string, options?: ErrorOptions) {
    super(
      "WALLET_TRANSACTION_NOT_FOUND",
      `Transaction ${transactionId} not found`,
      options,
    );
    this.transactionId = transactionId;
  }
}

/**
 * Operation is not yet implemented. Used in `index.ts` for the stubs that
 * Plan BP-WALLET-S2 will fill in. Throwing this in production is always a
 * bug — backend-platform-lead must replace every NotImplementedError with
 * a real body before merging.
 */
export class NotImplementedError extends WalletError {
  constructor(operation: string) {
    super(
      "WALLET_NOT_IMPLEMENTED",
      `wallet.${operation}() is not implemented yet (Plan BP-WALLET-S2)`,
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Postgres error mapper
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Minimal shape of a node-postgres error we care about.
 */
interface PgErrorShape {
  code?: string;
  message?: string;
  constraint?: string;
  table?: string;
  detail?: string;
}

function isPgError(err: unknown): err is PgErrorShape {
  return typeof err === "object" && err !== null && "code" in err;
}

/**
 * Translate a raw Postgres error from a wallet operation into the typed
 * error taxonomy. Pass through anything we don't recognize.
 *
 * Centralizing this here means every place that talks to the wallet tables
 * can `throw mapPostgresError(err)` without duplicating the pattern-match.
 */
export function mapPostgresError(err: unknown): unknown {
  if (!isPgError(err)) {
    return err;
  }

  const msg = err.message ?? "";

  // C-1: immutability trigger uses RAISE EXCEPTION with no explicit ERRCODE,
  // so it surfaces as plpgsql's default. Match on message substring.
  if (msg.includes("wallet_journal_lines are immutable")) {
    return new JournalImmutabilityError(msg, { cause: err });
  }

  // C-2, C-4: triggers use ERRCODE = 'check_violation' (23514).
  if (err.code === "23514") {
    if (msg.includes("is not balanced")) {
      return new BalancedJournalError(msg, { cause: err });
    }
    if (msg.includes("must use a single currency")) {
      return new BalancedJournalError(msg, { cause: err });
    }
    if (msg.includes("must post at least")) {
      return new BalancedJournalError(msg, { cause: err });
    }
    if (msg.includes("currency") && msg.includes("does not match")) {
      // The trigger embeds account id + both currencies; finer parsing is
      // possible but service code should treat the raw message as
      // operator-facing only.
      return new CurrencyMismatchError("?", "?", "?", { cause: err });
    }
    if (msg.includes("frozen account")) {
      return new FrozenAccountError("?", null, { cause: err });
    }
    if (msg.includes("appears to contain a card number")) {
      return new PciViolationError(msg, { cause: err });
    }
  }

  // FK violation from the C-4 trigger's NOT FOUND branch, or from the schema
  // FKs added in 0005.
  if (err.code === "23503") {
    if (err.table === "wallet_journal_lines" || msg.includes("wallet_journal_lines")) {
      return new AccountNotFoundError("?", { cause: err });
    }
  }

  // Idempotency: UNIQUE violation on wallet_tx_idempotency_idx.
  if (err.code === "23505" && err.constraint?.includes("idempotency")) {
    return new IdempotencyConflictError("?", "?", { cause: err });
  }

  return err;
}
