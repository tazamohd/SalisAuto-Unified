-- 0193 — a bank account takes an opening balance (FI6).
-- (renumber at merge)
--
-- The Bank Account Management screen could say how each account moved and
-- never what it held: statement lines carry a free `bank_account` label, the
-- summary grouped by it, and there was nowhere to keep a balance. So every
-- account read "no available balance", and the reconciliation could not be
-- started from a known figure.
--
-- This is that somewhere: one row per (organization, account label), holding
-- the balance the account had at the close of one day. Nothing is stored as
-- "the balance" — it is the opening balance plus the lines dated after that
-- day, summed when the summary is read, so it can never disagree with
-- the lines beside it.
--
-- Decisions:
--
--   - One row per account label, not per line. The balance belongs to the
--     account; a line is one movement in it.
--   - The label is the statements' own, matched exactly, so the summary joins
--     the balance to the right lines. A row with no lines yet is a new
--     account given its balance before its first import; the summary lists
--     it with zero counts.
--   - Signed `bigint`, like every money column: an account can be overdrawn
--     on the day it opens in the books.
--   - The day is part of the balance ("as at the close of"). Without it an
--     opening balance could only mean "before every line ever imported", a
--     figure nobody can read off a bank statement; with it, the accountant
--     enters the balance the bank shows for a day, and lines dated on or
--     before that day are left out of the balance.
--   - It is the bank's figure and posts nothing. The ledger has its own
--     opening balances (`opening_balances`, `POST /accounting/opening-balances`);
--     this is the bank side the reconciliation compares against.
--   - Organization-owned: `branch_id` is null, so a branch-scoped principal
--     reads and writes under `r_branch`'s null branch, as `budgets` do.
--
-- Row-level security, the 0037 set every tenant table since has copied
-- (`drizzle/0178` is the latest): `p_tenant` confines each organization to its
-- own rows, `r_branch` narrows a branch-scoped principal to its branch or to
-- organization-owned rows, and `r_self` / `r_external` deny the customer and
-- supplier scopes outright — a bank balance is the workshop's business.

CREATE TABLE "bank_accounts" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL,
  "branch_id" varchar(26),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamp with time zone,
  "version" integer DEFAULT 1 NOT NULL,
  "account" varchar(120) NOT NULL,
  "opening_balance_halalas" bigint NOT NULL,
  "opening_as_of" date NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "bank_accounts" ADD CONSTRAINT "bank_accounts_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX "bank_accounts_org_account_idx" ON "bank_accounts" ("org_id", "account");
--> statement-breakpoint
-- The database bumps the version and stamps the update, as on every other
-- tenant table (0001): replacing a balance moves the row, and a hand-written
-- UPDATE must not be able to leave a stale version behind.
CREATE TRIGGER bank_accounts_bump_version BEFORE UPDATE ON "bank_accounts"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "bank_accounts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "bank_accounts" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "bank_accounts" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "bank_accounts" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_self ON "bank_accounts" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "bank_accounts" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
