-- 0005_schema_bug_fixes
--
-- Wraps the 4 schema bugs flagged by database-lead in the S1 migration
-- handoff report. All four are additive at the catalog level — no data
-- migration required; safe to apply against any database where the prior
-- 0000–0004 migrations ran clean.
--
-- 1. wallet_transactions.reverses_tx_id     — missing self-FK
-- 2. wallet_transactions.reversed_by_tx_id  — missing self-FK
-- 3. wallet_holds.user_id                   — missing FK to identity_users
-- 4. identity_user_roles                    — uniqueIndex named "_pk"
--                                              instead of a real PRIMARY KEY
-- 5. wallet_transactions.amount_minor       — explicit documentation of the
--                                              `>= 0` intent (zero-amount
--                                              adjustment/reversal txs are
--                                              legitimate; journal lines
--                                              themselves require `> 0`)
--
-- ON DELETE policy: RESTRICT throughout. Wallet records are financial state
-- and must never be silently broken by a cascade. Deletions, when needed,
-- must be deliberate and go through a service-layer reversal flow.

-- ─────────────────────────────────────────────────────────────────────────
-- 1 + 2. Self-referential FKs on wallet_transactions reversal pair
-- ─────────────────────────────────────────────────────────────────────────

ALTER TABLE wallet_transactions
  ADD CONSTRAINT wallet_transactions_reverses_tx_id_fkey
  FOREIGN KEY (reverses_tx_id)
  REFERENCES wallet_transactions(id)
  ON DELETE RESTRICT;
--> statement-breakpoint

ALTER TABLE wallet_transactions
  ADD CONSTRAINT wallet_transactions_reversed_by_tx_id_fkey
  FOREIGN KEY (reversed_by_tx_id)
  REFERENCES wallet_transactions(id)
  ON DELETE RESTRICT;
--> statement-breakpoint

-- ─────────────────────────────────────────────────────────────────────────
-- 3. wallet_holds.user_id FK to identity_users
-- ─────────────────────────────────────────────────────────────────────────

ALTER TABLE wallet_holds
  ADD CONSTRAINT wallet_holds_user_id_fkey
  FOREIGN KEY (user_id)
  REFERENCES identity_users(id)
  ON DELETE RESTRICT;
--> statement-breakpoint

-- ─────────────────────────────────────────────────────────────────────────
-- 4. identity_user_roles — replace mislabeled uniqueIndex with a real PK
--
-- The S0 Drizzle schema used `uniqueIndex("identity_user_roles_pk")`
-- intending a composite primary key. Drizzle Kit emitted a unique index,
-- not a PK constraint, leaving the table without a primary key. ORM clients
-- relying on PK metadata (e.g. for upsert) would silently mis-behave.
-- Drop the misnamed index and add a proper composite PRIMARY KEY.
-- ─────────────────────────────────────────────────────────────────────────

DROP INDEX IF EXISTS identity_user_roles_pk;
--> statement-breakpoint

ALTER TABLE identity_user_roles
  ADD CONSTRAINT identity_user_roles_pkey
  PRIMARY KEY (user_id, role_id);
--> statement-breakpoint

-- ─────────────────────────────────────────────────────────────────────────
-- 5. Document the `>= 0` intent on wallet_transactions.amount_minor
-- ─────────────────────────────────────────────────────────────────────────

COMMENT ON COLUMN wallet_transactions.amount_minor IS
  'Total moved on one side, minor units. Header amount only — journal lines are authoritative. The CHECK constraint permits 0 to support structural/adjustment transactions that move only revenue/expense (no user-cash side). Per ADR-0002, journal line amounts are strictly > 0.';
