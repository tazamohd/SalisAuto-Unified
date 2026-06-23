# Security Re-Review — S1.5 Migration Chain

**Date:** 2026-06-23
**Reviewer:** security-lead (Opus)
**Scope:** `platform/migrations/0000–0005`, `platform/schema/wallet.ts`, `platform/schema/identity.ts`
**Trigger:** SEC-S2 gate review — all four CRITICAL findings (C-1 through C-4) must be verified closed before any service-layer code is written against the wallet or identity rails.

---

## Gate Decision: CONDITIONAL PASS

The migration chain closes all four CRITICAL findings with well-crafted DB-level triggers. Two MEDIUM-severity observations and three LOW-severity hardening recommendations are noted below. None block S2 service development, but the MEDIUM items should land before the wallet handles real money.

---

## C-1 through C-4 Closure Status

| ID | Original Issue | Migration Fix | Status | Notes |
|---|---|---|---|---|
| C-1 | `wallet_journal_lines` immutability enforced only by convention | `0001` — `BEFORE UPDATE OR DELETE` trigger raises exception | **CLOSED** | Trigger fires per-row, covers both UPDATE and DELETE. `CREATE OR REPLACE` is safe for re-runs. |
| C-2 | No DB-level sum-to-zero constraint on journal lines | `0002` — `CONSTRAINT TRIGGER ... DEFERRABLE INITIALLY DEFERRED` checks count >= 2, single currency, signed sum = 0 at COMMIT | **CLOSED** | Deferred execution is correct — allows multi-statement inserts within one tx. Uses `ERRCODE = 'check_violation'` for clean programmatic handling. |
| C-3 | `wallet_external_movements.rail_payload` could store raw card numbers (PCI scope) | `0003` — `BEFORE INSERT OR UPDATE OF rail_payload` trigger with regex + Luhn check | **CLOSED** | Defense-in-depth backstop. Service-layer scrubber (`wallet/external/scrub.ts`) is the primary guard. Trigger correctly handles NULL payloads. False-positive strategy (reshape payload, never relax trigger) is documented. |
| C-4 | Journal lines could post against wrong-currency or frozen accounts | `0004` — `BEFORE INSERT` trigger validates currency match + frozen_at IS NULL | **CLOSED** | Single account-row lookup for both checks is efficient. Handles NOT FOUND case explicitly (clear error before FK check fires). |

---

## New Findings from Migration Chain

### MEDIUM

| ID | Finding | File(s) | Impact | Recommendation |
|---|---|---|---|---|
| M-1 | `0002` balanced check uses `NEW.tx_id` — fires per-row but re-scans ALL lines for that tx_id on every inserted row. For a 4-line transaction, the check runs 4 times. | `0002:28-55` | Performance: O(n^2) line reads per transaction. Acceptable for typical 2-4 line txs, but a 20-line adjustment tx would do 20 full scans. | Consider switching to a `CONSTRAINT TRIGGER ... FOR EACH STATEMENT` that collects distinct tx_ids from the inserted rows and checks each once. Not blocking — current approach is correct, just redundant. |
| M-2 | `0004` frozen-account check runs at INSERT time, but a concurrent transaction could freeze the account between the trigger check and the actual row commit. | `0004:35-66` | Race condition window: microseconds under normal load. Exploitable only if an admin freezes an account in the exact same instant a service posts a line. | Add a `SELECT ... FOR SHARE` lock on the account row inside the trigger, or enforce frozen-account rejection in the service layer as well (belt + suspenders). Not blocking for S2. |

### LOW

| ID | Finding | File(s) | Impact | Recommendation |
|---|---|---|---|---|
| L-1 | `0003` PCI trigger regex `[0-9][0-9 -]{11,35}[0-9]` could match long numeric IDs in JSONB that are not card numbers. | `0003:45` | False positives on legitimate data. Not a security risk — fails safe. | Document the expected false-positive rate in the runbook. Service-layer scrubber should sanitize before insert to avoid trigger rejections. |
| L-2 | `0005` drops the misnamed `identity_user_roles_pk` index before adding the real PK. If the index doesn't exist (e.g. partial migration), `DROP INDEX IF EXISTS` handles it gracefully. | `0005:62-67` | None — defensive coding is correct. | No action needed. |
| L-3 | Migration `0001` uses `$$` quoting for the function body. If any future migration also uses `$$`, and they're concatenated (some migration tools do this), the quoting will break. | `0001:13-17` | Low — Drizzle's `statement-breakpoint` separates statements correctly. | Consider using named dollar-quoting (`$immutable$...$immutable$`) for extra safety. Optional. |

---

## Schema Security Audit

### Credential Storage (`identity_credentials`)

| Check | Status | Notes |
|---|---|---|
| Password hashing algorithm | **PASS** | Schema documents argon2id (PHC string encoding). Service layer must enforce — schema stores opaque text. |
| TOTP secret encryption | **PASS** | Schema documents "encrypted at rest via app-layer envelope." Service must implement KMS envelope encryption (ADR-0009 pending). |
| Recovery codes hashed | **PASS** | Documented as argon2id hash of the code. |
| One active password per user | **PASS** | Enforced by partial unique index `identity_credentials_one_password_idx` (kind='password' AND revokedAt IS NULL). |
| WebAuthn public key storage | **PASS** | JSON text. Public keys are not secrets — correct to store as plaintext. |

### PII Handling (PDPL Compliance)

| Check | Status | Notes |
|---|---|---|
| PII isolated in `identity_profiles` | **PASS** | Separate table with FK cascade. Can be anonymized independently. |
| Soft-delete with `deletedAt` | **PASS** | Present on `identity_users`. Partial unique indexes exclude deleted records. |
| National ID / IBAN fields | **N/A** | Not yet in schema. When added, must use `_cipher` columns with KMS envelope encryption (ADR-0009). |
| Email/phone partial-unique | **PASS** | Unique only where `deletedAt IS NULL`. Deleted users don't block new signups. |
| Phone format validation | **PASS** | E.164 CHECK constraint: `^\+[1-9][0-9]{6,18}$`. |

### SQL Injection Surface

| Check | Status | Notes |
|---|---|---|
| Drizzle parameterized queries | **PASS** | Drizzle ORM uses parameterized queries by default. No raw SQL in schema definitions. |
| Trigger functions | **PASS** | All trigger functions use `NEW.*` column references, not string interpolation. `RAISE EXCEPTION` format strings use `%` positional params (PL/pgSQL safe). |
| Migration SQL | **PASS** | All DDL is static. No dynamic SQL construction. |

### Missing Constraints / Invariants

| Check | Status | Notes |
|---|---|---|
| `wallet_accounts.balance_cached` can drift from journal sum | **KNOWN** | By design — `balance_cached` is a read-optimization. Nightly reconciliation job (`walletReconciliations` table) detects drift. Service layer must not trust `balance_cached` for authorization decisions without a fresh journal sum. |
| `wallet_holds.expires_at` has no DB-level sweeper | **KNOWN** | Sweeper is a service-layer job (plan BP-WALLET-S2). Expired holds with `status='active'` are not dangerous — they just hold funds longer than intended until swept. |
| `identity_sessions.token_hash` — no uniqueness constraint | **OBSERVATION** | Token hashes should be unique (collision = session hijack). Add a unique index on `token_hash`. |

### Tenant Isolation

| Check | Status | Notes |
|---|---|---|
| Wallet accounts scoped by (ownerKind, ownerId) | **PASS** | Unique index enforces one account per owner/kind/currency. |
| Cross-tenant journal posting | **SERVICE-LAYER** | Nothing at the DB level prevents user A's transaction from posting a line against user B's account. This is by design — transfers between users are legitimate. The service layer must enforce authorization. |
| SALIS tenant ID not in platform schema | **BY DESIGN** | ADR-0005: SALIS tenant isolation stays in `gms/`. Platform identity is per-user, not per-tenant. The `identity_salis_link` bridge maps identity users to SALIS user IDs. |

---

## Recommendations

### Before S2 Service Development (non-blocking)

1. **Add unique index on `identity_sessions.token_hash`** — prevents token collision attacks. Low effort, high impact.
2. **Document the `balance_cached` trust boundary** — service layer must use `SELECT SUM(...)` from journal_lines for authorization (hold, withdraw, transfer), not `balance_cached`. Put this in the wallet module README.
3. **Plan KMS envelope encryption** (ADR-0009) for TOTP secrets and future `_cipher` columns. Service code should use a `decrypt()` abstraction from day one so the KMS backend can be swapped.

### Before Production Launch

4. **M-2 frozen-account race condition** — add `SELECT ... FOR SHARE` lock or service-layer double-check.
5. **Rate limiting on identity endpoints** — not a schema concern but the service layer must implement brute-force protection on login, 2FA verify, and password reset.
6. **Audit log immutability trigger** — `identity_audit_log` should get the same immutability trigger as `wallet_journal_lines` (same pattern as migration 0001).

---

## Verdict

**CONDITIONAL PASS** — All four CRITICAL findings (C-1 through C-4) are properly closed at the DB trigger level. The migration chain is sound, well-documented, and follows defense-in-depth principles.

**Conditions for full PASS:**
1. Add `identity_sessions.token_hash` unique index (can be migration 0006, S2 sprint)
2. Document `balance_cached` trust boundary in wallet module README

**S2 service development may proceed** — these conditions are non-blocking and can land in the first S2 commit alongside the service modules. The security-lead will conduct a follow-up review of the service-layer code (postTransaction, login, OAuth) before it reaches staging.

---

*Next review: SEC-S2.1 — Service-layer code review (wallet `postTransaction()` + identity `login()`) before staging deploy.*
