-- Finance F1-01 — the chart of accounts in Odoo's data model.
--
-- SALIS AUTO's accounting follows Odoo's model and words (finance handoff,
-- DECISIONS D2/D3/D11): `account.account` is `chart_of_accounts`, and
-- `account.group` is the new `account_groups`. Until now an account carried
-- only a five-class `type` (`Assets` … `Expense`), which cannot tell a
-- receivable from the cash box or a payable from VAT due — the distinctions
-- reconciliation, aged balances and an Odoo import (F1-08) all need.
--
-- What this adds to `chart_of_accounts`:
--   * `account_type` — Odoo's 18 technical account types, CHECKed. NOT NULL,
--     backfilled from `type`, then refined for the codes the seed and
--     `server/src/accounting/posting.ts` already give a meaning (cash, the two
--     receivables, the payable, inventory).
--   * `name_ar`, `reconcile`, `currency`, `deprecated`, `note`,
--     `odoo_external_id`, `group_id` — Odoo's own fields. `group_id` is a
--     same-org reference to `account_groups.id` without a foreign key, the way
--     `parent_id` already is.
--
-- `type` stays. It is the derived five-class view the posting sign rule
-- (`DEBIT_POSITIVE`) and the statements read, and a BEFORE INSERT OR UPDATE
-- trigger, `chart_of_accounts_sync_class()`, now keeps it equal to the class of
-- `account_type` whoever writes the row. A writer that names only `type` (the
-- older provisioning inserts, raw SQL in the test suite) still works: the
-- trigger fills `account_type` from `type` first, with the same rule as the
-- backfill below. `accountClassOf` in `packages/contract/src/entities/account.ts`
-- is the same mapping in TypeScript; `off_balance` maps to `Assets` there and
-- here (see that module's note).
--
-- `account_groups` is an org-level tenant table — one set of books per
-- organization, so `branch_id IS NULL` is CHECKed exactly as
-- `chart_of_accounts_org_level` (0034) does. RLS is the 0143 set in the
-- InitPlan-safe form (`tests/rls-initplan.test.ts`): `p_tenant` permissive;
-- `r_branch`, `r_self`, `r_external` restrictive; a customer or supplier
-- session reads no group. Grants come from the schema's default privileges,
-- as for every table since 0001.
--
-- Nothing here touches `journal_entries`, `journal_lines` or the 0106
-- immutability triggers, and no posted figure is rewritten: the backfill
-- writes only the new columns of `chart_of_accounts` (and the trigger
-- re-derives `type` to the value it already has).
--
-- Down: additive only. Drop the trigger `chart_of_accounts_sync_class` and its
-- function, the functions `chart_of_accounts_default_type` and
-- `chart_of_accounts_class_of`, the CHECK `chart_of_accounts_account_type_check`, the index
-- `coa_org_group_idx`, the eight added columns of `chart_of_accounts`, and the
-- table `account_groups`.

ALTER TABLE "chart_of_accounts"
  ADD COLUMN IF NOT EXISTS "name_ar" varchar(200),
  ADD COLUMN IF NOT EXISTS "account_type" varchar(32),
  ADD COLUMN IF NOT EXISTS "reconcile" boolean DEFAULT false NOT NULL,
  ADD COLUMN IF NOT EXISTS "currency" varchar(3),
  ADD COLUMN IF NOT EXISTS "deprecated" boolean DEFAULT false NOT NULL,
  ADD COLUMN IF NOT EXISTS "note" text,
  ADD COLUMN IF NOT EXISTS "odoo_external_id" varchar(128),
  ADD COLUMN IF NOT EXISTS "group_id" varchar(26);
--> statement-breakpoint

-- The default Odoo type for a five-class `type`. Case-insensitive and by
-- prefix, so a stray `asset` or `liability` written by an older form or a
-- test fixture lands in its class rather than failing the NOT NULL below; a
-- value that names no class at all is refused by the trigger with a message
-- that says so. Used by the backfill here and by the trigger.
CREATE OR REPLACE FUNCTION chart_of_accounts_default_type(p_class text) RETURNS text
  LANGUAGE sql IMMUTABLE
  SET search_path = pg_catalog AS
$$
  SELECT CASE
    WHEN lower(p_class) LIKE 'asset%' THEN 'asset_current'
    WHEN lower(p_class) LIKE 'liabilit%' THEN 'liability_current'
    WHEN lower(p_class) LIKE 'equit%' THEN 'equity'
    WHEN lower(p_class) LIKE 'revenue%' OR lower(p_class) LIKE 'income%' THEN 'income'
    WHEN lower(p_class) LIKE 'expense%' THEN 'expense'
  END
$$;
--> statement-breakpoint

-- Backfill. FORCE RLS applies to the migrator too: the migration owner is not
-- a superuser (see 0029 and 0034), so without a scope these UPDATEs would match
-- zero rows on a populated database, "succeed", and the SET NOT NULL below
-- would then fail on the rows they could not see. The platform scope is raised
-- for the backfill only and reset straight after, as 0034 does on this table.
SELECT set_config('app.scope', 'platform', true);
--> statement-breakpoint
-- The class decides the default type …
UPDATE "chart_of_accounts" SET "account_type" = public.chart_of_accounts_default_type("type")
  WHERE "account_type" IS NULL;
--> statement-breakpoint
-- … and the codes the seeded chart and posting.ts give a meaning are refined.
-- Scoped by code (every organization's seeded chart uses these codes) and by
-- the class the row already has, so a garage that used one of these codes for
-- something else keeps its class — and the sign its balance is kept in.
UPDATE "chart_of_accounts" SET "account_type" = 'asset_cash' WHERE "code" = '1000' AND "type" = 'Assets';
--> statement-breakpoint
UPDATE "chart_of_accounts" SET "account_type" = 'asset_receivable', "reconcile" = true WHERE "code" = '1100' AND "type" = 'Assets';
--> statement-breakpoint
UPDATE "chart_of_accounts" SET "account_type" = 'asset_receivable', "reconcile" = true WHERE "code" = '1150' AND "type" = 'Assets';
--> statement-breakpoint
UPDATE "chart_of_accounts" SET "account_type" = 'liability_payable', "reconcile" = true WHERE "code" = '2000' AND "type" = 'Liabilities';
--> statement-breakpoint
UPDATE "chart_of_accounts" SET "account_type" = 'asset_current' WHERE "code" = '1200' AND "type" = 'Assets';
--> statement-breakpoint
SELECT set_config('app.scope', '', true);
--> statement-breakpoint

DO $$ BEGIN
  ALTER TABLE "chart_of_accounts" ADD CONSTRAINT "chart_of_accounts_account_type_check"
    CHECK ("account_type" IN (
      'asset_receivable','asset_cash','asset_current','asset_non_current','asset_prepayments','asset_fixed',
      'liability_payable','liability_credit_card','liability_current','liability_non_current',
      'equity','equity_unaffected',
      'income','income_other',
      'expense','expense_depreciation','expense_direct_cost',
      'off_balance'
    ));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- `type` is derived from `account_type`; a row that names only `type` gets the
-- backfill's default type for its class first. On an UPDATE that changes `type`
-- alone (an older writer re-classing an account), `account_type` follows the
-- new class rather than silently reverting it.
-- The five-class view of an Odoo account type — `accountClassOf` in the
-- contract. `off_balance` is `Assets` (see packages/contract/src/entities/account.ts).
CREATE OR REPLACE FUNCTION chart_of_accounts_class_of(p_account_type text) RETURNS text
  LANGUAGE sql IMMUTABLE
  SET search_path = pg_catalog AS
$$
  SELECT CASE
    WHEN p_account_type IS NULL THEN NULL
    WHEN p_account_type LIKE 'asset\_%' THEN 'Assets'
    WHEN p_account_type LIKE 'liability\_%' THEN 'Liabilities'
    WHEN p_account_type LIKE 'equity%' THEN 'Equity'
    WHEN p_account_type LIKE 'income%' THEN 'Revenue'
    WHEN p_account_type LIKE 'expense%' THEN 'Expense'
    ELSE 'Assets'
  END
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION chart_of_accounts_sync_class() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog AS
$$
DECLARE
  derived text;
BEGIN
  IF NEW.account_type IS NULL
     OR (TG_OP = 'UPDATE'
         AND NEW.account_type IS NOT DISTINCT FROM OLD.account_type
         AND NEW.type IS DISTINCT FROM OLD.type) THEN
    derived := public.chart_of_accounts_default_type(NEW.type);
    IF derived IS NULL THEN
      RAISE EXCEPTION 'chart_of_accounts: "%" is not an account class and no account_type was given', NEW.type
        USING ERRCODE = 'check_violation';
    END IF;
    /* A re-spelling of the same class (`asset` → `Assets`) keeps the specific
     * type the row already has. */
    IF NEW.account_type IS NULL
       OR public.chart_of_accounts_class_of(NEW.account_type) <> public.chart_of_accounts_class_of(derived) THEN
      NEW.account_type := derived;
    END IF;
  END IF;
  /* Assigned only when the two disagree, so a row already in step is left
   * exactly as written (and any other BEFORE trigger comparing NEW.type with
   * OLD.type sees no change it did not cause). */
  IF NEW.type IS DISTINCT FROM public.chart_of_accounts_class_of(NEW.account_type) THEN
    NEW.type := public.chart_of_accounts_class_of(NEW.account_type);
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS chart_of_accounts_sync_class ON "chart_of_accounts";
--> statement-breakpoint
CREATE TRIGGER chart_of_accounts_sync_class BEFORE INSERT OR UPDATE ON "chart_of_accounts"
  FOR EACH ROW EXECUTE FUNCTION chart_of_accounts_sync_class();
--> statement-breakpoint

ALTER TABLE "chart_of_accounts" ALTER COLUMN "account_type" SET NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "coa_org_group_idx" ON "chart_of_accounts" USING btree ("org_id","group_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "account_groups" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code_prefix_start" varchar(24) NOT NULL,
	"code_prefix_end" varchar(24) NOT NULL,
	"name" varchar(200) NOT NULL,
	"name_ar" varchar(200),
	"parent_id" varchar(26),
	"odoo_external_id" varchar(128)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_groups" ADD CONSTRAINT "account_groups_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_groups" ADD CONSTRAINT "account_groups_org_level" CHECK (branch_id IS NULL);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_groups" ADD CONSTRAINT "account_groups_range_check"
    CHECK (code_prefix_start <= code_prefix_end);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "account_groups_org_range_idx" ON "account_groups" USING btree ("org_id","code_prefix_start","code_prefix_end") WHERE "account_groups"."deleted_at" is null;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "account_groups_org_parent_idx" ON "account_groups" USING btree ("org_id","parent_id");
--> statement-breakpoint

ALTER TABLE "account_groups" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "account_groups" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "account_groups" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "account_groups" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "account_groups" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "account_groups" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

CREATE TRIGGER account_groups_bump_version BEFORE UPDATE ON "account_groups"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
