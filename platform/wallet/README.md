# platform/wallet — service module scaffolding

> Status: **scaffolding only.** Types, error model, public API surface, and
> the PCI scrubber are concrete. The actual implementations of
> `postTransaction()`, `authorizeHold()`, `captureHold()`, `releaseHold()`,
> `openAccount()`, `getBalance()`, and the reconciliation/sweeper jobs land
> via Plan **BP-WALLET-S2** (owner: `backend-platform-lead`).
>
> This README + the type/error/scrub files define the **contract** that
> Plan BP-WALLET-S2 must satisfy. Anything in `index.ts` that throws
> `NotImplementedError` is on backend-platform-lead's plate.

---

## What this module is

The wallet rail. It implements ADR-0002's double-entry ledger over the
`wallet_*` tables in `platform/schema/wallet.ts`. Every money movement —
booking authorizations, garage payouts, refunds, top-ups, reward grants,
inter-mini-app transfers — flows through one public entrypoint:

```ts
postTransaction(input: PostTxInput): Promise<PostTxResult>
```

All other operations (`authorizeHold`, `captureHold`, etc.) are thin wrappers
that build the right journal lines and call `postTransaction` once.

## What this module is NOT

- **Not** a payment-rail SDK. Stripe/PayPal/mada are handled by
  `platform/wallet/external/` (webhook receivers that call into this module).
- **Not** a billing engine. Subscriptions and recurring charges sit one layer
  above this module and call `postTransaction` to record settlement.
- **Not** a fraud system. Fraud signals are produced by `data-ai-lead`'s
  pipeline; this module only ingests their decisions via `metadata`.

## Invariants this module preserves (ADR-0002)

The DB triggers from migrations `0001`–`0004` enforce these structurally. The
service layer is the **second line of defense** — every operation here must
write code that would still produce a correct result if the triggers were
removed.

| # | Invariant | DB enforcement | Service-layer obligation |
|---|---|---|---|
| 1 | Per-tx: `SUM(±amount_minor) = 0`, single currency, ≥2 lines | `0002` deferred constraint trigger | Build balanced lines explicitly; never trust input arithmetic |
| 2 | `wallet_journal_lines` are immutable | `0001` BEFORE UPDATE OR DELETE trigger | Never attempt updates; corrections always post reversals |
| 3 | Line currency = account currency | `0004` BEFORE INSERT trigger | Look up account currency before building lines; never trust the caller's `currency` field |
| 4 | No posts against frozen accounts | `0004` BEFORE INSERT trigger | Surface a typed `FrozenAccountError` early; don't waste a DB round-trip on a doomed post |
| 5 | `wallet_external_movements.rail_payload` is card-data-free | `0003` PAN Luhn-check trigger | Run `scrubRailPayload()` before INSERT; **the trigger is a backstop, not the guard** |
| 6 | Account `min_balance` enforced (no overdraft on consumer cash) | NOT YET in DB (H-1) | `SELECT … FOR UPDATE` on source accounts; assert post-balance ≥ `min_balance`; fail with `OverdraftError` |
| 7 | Idempotency on retries | UNIQUE index `(origin_app, idempotency_key)` (security-lead H-2 wants tighter granularity) | Compute idempotency keys deterministically from the business event; never `crypto.randomUUID()` for keys |
| 8 | Holds resolve correctly | NOT in DB | Sweeper job releases expired holds atomically with the release tx |

The 17 service-layer guarantees from the security review are summarized in
`platform/docs/program-plan.md` §3.1 + §3.2 — they map onto the runtime
contracts below.

---

## Public API surface

```ts
import {
  openAccount,
  getAccount,
  freezeAccount,
  unfreezeAccount,
  getBalance,
  postTransaction,
  authorizeHold,
  captureHold,
  releaseHold,
  getTransaction,
  reconcileAccount,
  scrubRailPayload,
} from "platform/wallet";
```

Each is documented in `index.ts` with its full signature, preconditions,
postconditions, and the error classes it can throw.

### Operation cheat sheet

| Op | What it does | Triggers ADR-0002 invariants checked |
|---|---|---|
| `openAccount` | Idempotent creation of one (owner, kind, currency) account | All — establishes the substrate |
| `getAccount` / `getBalance` | Read; returns derived balance (NOT `balance_cached`) | Reads only; reconciliation runs separately |
| `freezeAccount` / `unfreezeAccount` | Operator action; blocks new posts | #4 |
| `postTransaction` | The atomic post. Inserts header + balanced lines in one DB tx. | #1, #2, #3, #4 |
| `authorizeHold` | Builds 1 tx that debits user `cash` → credits user `hold` | #1, #3, #4 |
| `captureHold` | Builds 1 tx that debits user `hold` → credits destination + platform `revenue` | #1, #2, #3, #4 |
| `releaseHold` | Builds 1 tx that debits user `hold` → credits user `cash` | #1, #3 |
| `getTransaction` | Returns header + all journal lines (read-only) | — |
| `reconcileAccount` | Verifies `balance_cached` = SUM(journal lines). Writes `wallet_reconciliations` row. | — |
| `scrubRailPayload` | Strips PAN/CVV/expiry from a webhook JSONB | #5 |

---

## Error model

All errors are subclasses of `WalletError`. The taxonomy is keyed to the
Postgres `ERRCODE` values used by the triggers so app code can pattern-match:

| Error class | When | Maps to |
|---|---|---|
| `BalancedJournalError` | C-2 trigger raised | `ERRCODE=23514` from `0002` |
| `JournalImmutabilityError` | C-1 trigger raised | `0001` |
| `CurrencyMismatchError` | C-4 trigger raised, currency branch | `0004` |
| `FrozenAccountError` | C-4 trigger raised, freeze branch (or pre-flight check) | `0004` |
| `PciViolationError` | C-3 trigger raised | `0003` |
| `OverdraftError` | Service-layer (no DB enforcement yet — H-1) | n/a |
| `IdempotencyConflictError` | UNIQUE violation on `(origin_app, idempotency_key)` | `ERRCODE=23505` |
| `HoldStateError` | Tried to capture/release a hold that's not `active` | n/a |
| `AccountNotFoundError` | Lookup returned 0 rows | `ERRCODE=foreign_key_violation` |

Every public function documents which of these it may throw.

---

## Runtime contracts (the 17 guarantees, condensed)

These must be enforced by `postTransaction()` and friends — they're called
out throughout `index.ts` next to the relevant function:

1. **`SELECT … FOR UPDATE`** on all source accounts (ordered by `id`) before computing balances. Prevents concurrent overdraft.
2. **Re-derive balance** within the same DB tx after every post; never trust a stale cache.
3. **PAN scrubber** on `rail_payload` BEFORE insert — never let raw webhook into `external/record.ts` without going through `scrub.ts`.
4. **Hold sweeper** posts release tx atomically with the hold-row UPDATE.
5. **Reconciliation** runs as a separate role with read-only access to `wallet_journal_lines` and write access only to `wallet_reconciliations`. On `drift`, freezes the account and pages.
6. **Webhook verify** — rail-specific HMAC before any DB write.
7. **Deterministic idempotency keys** — derived from business event, not random.
8. **Multi-currency txs** (future): per-currency zero-sum, never aggregated.
9. **Token storage** (identity module): SHA-256 hex (sessions) or argon2id (credentials) — verified by a unit test.
10. **OAuth nonce atomic claim** (identity module).
11. **User-delete flow** (identity module): PDPL right-to-erasure semantics.
12. **2FA window enforcement** for sensitive endpoints (wallet writes, KYC updates).
13. **Audit log writes** require IP + UA; missing context = rejection on sensitive endpoints.
14. **Envelope encryption** with KMS version recorded on every cipher row.
15. **PII scrubber** for free-form text fields.
16. **`identity_salis_link`** writes restricted to migration role; app role read-only.
17. **Cross-tenant role check** — platform-tier roles double-check tenant scope before exposing cross-tenant data.

Items 1–8 land here in `platform/wallet/`. Items 9–17 land in
`platform/identity/` (scaffolding deferred to backend-platform-lead).

---

## Directory layout

```
platform/wallet/
├── README.md           ← you are here
├── index.ts            ← public API; signatures + scaffolded throws
├── types.ts            ← input/output type definitions
├── errors.ts           ← typed error classes
├── external/
│   └── scrub.ts        ← PCI scrubber (CONCRETE — landed in scaffolding)
└── __tests__/          ← qa-lead owns; deferred to Plan QA-STRATEGY-S2
```

Plan BP-WALLET-S2 fills in `index.ts` and adds:

```
platform/wallet/
├── accounts.ts         ← openAccount, getAccount, freeze/unfreeze
├── postTransaction.ts  ← the sacred function
├── holds.ts            ← authorize/capture/release
├── balance.ts          ← derived balance reads
├── reconcile.ts        ← nightly reconciliation job
├── sweeper.ts          ← expired-hold release job
└── external/
    └── record.ts       ← webhook-receiver entry points
```

---

## Concretely landed in this scaffolding

- `types.ts` — full type definitions for every public op.
- `errors.ts` — full taxonomy.
- `external/scrub.ts` — real, tested PAN/CVV/expiry redaction. This is the
  service-layer counterpart to the C-3 DB trigger. **The scrubber is the
  primary guard; the trigger is the backstop.**
- `index.ts` — every public op declared with full signature, doc comment,
  preconditions/postconditions, and throws-list. Body is `throw new
  NotImplementedError(...)` so TypeScript compiles and `backend-platform-lead`
  has a tracked work item per function.

What's deferred to BP-WALLET-S2:
- Function bodies (everything in `index.ts` that throws `NotImplementedError`).
- The `accounts.ts` / `postTransaction.ts` / `holds.ts` / `balance.ts` /
  `reconcile.ts` / `sweeper.ts` / `external/record.ts` modules.
- DB client wiring (whether to take a Pool from outside or build one internally).
- Test suite (qa-lead).
