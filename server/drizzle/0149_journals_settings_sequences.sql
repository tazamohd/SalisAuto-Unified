-- Finance F1-03 — journals, default accounts and gapless sequences per journal.
--
-- Until now every posting caller named its accounts by code through the
-- `ACCOUNT` constant in `server/src/accounting/posting.ts`, every payment
-- method posted to 1000, and journal entries were numbered `JE-YYYY-NNNN` from
-- one org-wide counter with no notion of a journal. Odoo posts through
-- journals (`account.journal`), numbers each journal's entries from its own
-- gapless sequence per year (`INV/2026/00001`), and finds the default accounts
-- (receivable, payable, income, VAT …) in company settings. This migration
-- adds the three tables that model needs and the column that ties an entry to
-- its journal.
--
-- What this adds:
--   * `account_journals` — Odoo's `account.journal`: code, bilingual name,
--     type (sale, purchase, bank, cash, general), the default / suspense /
--     profit / loss accounts as same-org composite references to
--     `chart_of_accounts(org_id, id)` (the `journal_lines_account_fk` shape,
--     0141), `active`, `odoo_external_id`. A cash journal is a branch's cash
--     box and may carry `branch_id`; every other journal is the
--     organization's (`account_journals_branch_only_cash` CHECK). Codes are
--     unique per organization among live rows.
--   * `company_accounting_settings` — one row per organization (`org_id`
--     unique, `branch_id IS NULL` CHECKed like `chart_of_accounts_org_level`):
--     every default account the posting rules use, by role, each nullable and
--     each a same-org composite reference to `chart_of_accounts`; plus
--     `fiscal_lock_date`, unused until F2-07. VAT rates are not here (F1-06).
--   * `journal_sequences` — `(org_id, journal_id, year) → next_number`,
--     advanced by INSERT … ON CONFLICT DO UPDATE … RETURNING inside the
--     posting's own transaction (`server/src/accounting/journal-sequences.ts`),
--     so a rolled-back posting returns its number. RLS is org-only, like
--     `document_sequences` (0029): the number space is the organization's and
--     a branch-narrowed view of it would collide.
--   * `journal_entries.journal_id` — nullable. Entries posted before this
--     package keep their `JE-…` code and a NULL journal and are presented as
--     "Legacy JE": a backfill would UPDATE posted rows, which the 0106
--     triggers refuse and which must not be relaxed. Adding a column is DDL,
--     not an UPDATE of a posted row, so 0106 is untouched.
--
-- RLS is the 0147 set in the InitPlan-safe form (`tests/rls-initplan.test.ts`):
-- `p_tenant` permissive; `r_branch`, `r_self`, `r_external` restrictive. The
-- standard `r_branch` already lets a branch-scoped caller read the org-level
-- journals (`branch_id IS NULL`) and its own branch's cash journal, and no
-- other branch's. `journal_sequences` has `p_tenant` and `r_self` only, as
-- `document_sequences` does, plus `r_external`. Grants come from the schema's
-- default privileges, as for every table since 0001.
--
-- Lock order for a posting (`server/src/db/document-sequences.ts`): the
-- document row → its document sequence row → chart_of_accounts rows → the
-- journal sequence row. Nothing takes a document sequence after a journal
-- sequence.
--
-- Down: additive only. Drop the constraint `journal_entries_journal_fk`, the
-- index `journal_entries_org_journal_date_idx` and the column `journal_entries.journal_id`, then the tables
-- `journal_sequences`, `company_accounting_settings` and `account_journals`
-- (their policies, triggers and the function
-- `journal_sequences_monotonic` go with them).

CREATE TABLE IF NOT EXISTS "account_journals" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(8) NOT NULL,
	"name" varchar(200) NOT NULL,
	"name_ar" varchar(200),
	"type" varchar(16) NOT NULL,
	"default_account_id" varchar(26),
	"suspense_account_id" varchar(26),
	"profit_account_id" varchar(26),
	"loss_account_id" varchar(26),
	"active" boolean DEFAULT true NOT NULL,
	"odoo_external_id" varchar(128)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_journals" ADD CONSTRAINT "account_journals_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_journals" ADD CONSTRAINT "account_journals_type_check"
    CHECK ("type" IN ('sale','purchase','bank','cash','general'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A cash journal is a branch's cash box; every other journal is the organization's.
DO $$ BEGIN
  ALTER TABLE "account_journals" ADD CONSTRAINT "account_journals_branch_only_cash"
    CHECK ("type" = 'cash' OR "branch_id" IS NULL);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_journals" ADD CONSTRAINT "account_journals_default_account_fk"
    FOREIGN KEY ("org_id","default_account_id") REFERENCES "public"."chart_of_accounts"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_journals" ADD CONSTRAINT "account_journals_suspense_account_fk"
    FOREIGN KEY ("org_id","suspense_account_id") REFERENCES "public"."chart_of_accounts"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_journals" ADD CONSTRAINT "account_journals_profit_account_fk"
    FOREIGN KEY ("org_id","profit_account_id") REFERENCES "public"."chart_of_accounts"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_journals" ADD CONSTRAINT "account_journals_loss_account_fk"
    FOREIGN KEY ("org_id","loss_account_id") REFERENCES "public"."chart_of_accounts"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "account_journals_org_code_idx" ON "account_journals" USING btree ("org_id","code") WHERE "account_journals"."deleted_at" is null;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "account_journals_org_id_key" ON "account_journals" USING btree ("org_id","id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "account_journals_org_type_branch_idx" ON "account_journals" USING btree ("org_id","type","branch_id");
--> statement-breakpoint

ALTER TABLE "account_journals" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "account_journals" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "account_journals" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "account_journals" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "account_journals" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "account_journals" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER account_journals_bump_version BEFORE UPDATE ON "account_journals"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "company_accounting_settings" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"receivable_individual_account_id" varchar(26),
	"receivable_corporate_account_id" varchar(26),
	"payable_account_id" varchar(26),
	"income_labour_account_id" varchar(26),
	"income_parts_account_id" varchar(26),
	"expense_account_id" varchar(26),
	"discount_allowed_account_id" varchar(26),
	"suspense_account_id" varchar(26),
	"outstanding_receipts_account_id" varchar(26),
	"outstanding_payments_account_id" varchar(26),
	"cash_difference_account_id" varchar(26),
	"exchange_difference_account_id" varchar(26),
	"output_vat_account_id" varchar(26),
	"input_vat_account_id" varchar(26),
	"customer_refunds_account_id" varchar(26),
	"goods_received_not_billed_account_id" varchar(26),
	"inventory_account_id" varchar(26),
	"insurance_claims_receivable_account_id" varchar(26),
	"insurance_settlements_held_account_id" varchar(26),
	"salaries_payable_account_id" varchar(26),
	"payroll_deductions_account_id" varchar(26),
	"salaries_expense_account_id" varchar(26),
	"cash_account_id" varchar(26),
	"bank_account_id" varchar(26),
	"mada_clearing_account_id" varchar(26),
	"fiscal_lock_date" date
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "company_accounting_settings" ADD CONSTRAINT "company_accounting_settings_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "company_accounting_settings" ADD CONSTRAINT "company_accounting_settings_org_level" CHECK (branch_id IS NULL);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- One same-org composite reference per role, in the `journal_lines_account_fk` shape.
DO $$
DECLARE
  col text;
BEGIN
  FOREACH col IN ARRAY ARRAY[
    'receivable_individual','receivable_corporate','payable','income_labour','income_parts',
    'expense','discount_allowed','suspense','outstanding_receipts','outstanding_payments',
    'cash_difference','exchange_difference','output_vat','input_vat','customer_refunds',
    'goods_received_not_billed','inventory','insurance_claims_receivable','insurance_settlements_held',
    'salaries_payable','payroll_deductions','salaries_expense','cash','bank','mada_clearing'
  ] LOOP
    BEGIN
      EXECUTE format(
        'ALTER TABLE "company_accounting_settings" ADD CONSTRAINT %I FOREIGN KEY ("org_id", %I) REFERENCES "public"."chart_of_accounts"("org_id","id") ON DELETE restrict ON UPDATE no action',
        'cas_' || col || '_account_fk', col || '_account_id');
    EXCEPTION WHEN duplicate_object THEN null;
    END;
  END LOOP;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "company_accounting_settings_org_idx" ON "company_accounting_settings" USING btree ("org_id");
--> statement-breakpoint

ALTER TABLE "company_accounting_settings" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "company_accounting_settings" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "company_accounting_settings" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "company_accounting_settings" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "company_accounting_settings" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "company_accounting_settings" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER company_accounting_settings_bump_version BEFORE UPDATE ON "company_accounting_settings"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "journal_sequences" (
	"org_id" varchar(26) NOT NULL,
	"journal_id" varchar(26) NOT NULL,
	"year" integer NOT NULL,
	"next_number" integer DEFAULT 1 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "journal_sequences_pk" PRIMARY KEY("org_id","journal_id","year"),
	CONSTRAINT "journal_sequences_year_valid" CHECK ("year" BETWEEN 2000 AND 9999),
	CONSTRAINT "journal_sequences_next_number_positive" CHECK ("next_number" >= 1)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "journal_sequences" ADD CONSTRAINT "journal_sequences_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "journal_sequences" ADD CONSTRAINT "journal_sequences_journal_fk"
    FOREIGN KEY ("org_id","journal_id") REFERENCES "public"."account_journals"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
ALTER TABLE "journal_sequences" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "journal_sequences" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
-- Org isolation only, no r_branch, on purpose (as `document_sequences`, 0029):
-- the number space belongs to the organization.
CREATE POLICY p_tenant ON "journal_sequences" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_self ON "journal_sequences" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "journal_sequences" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
-- A counter that goes backwards reissues numbers; a gapless series never does.
CREATE OR REPLACE FUNCTION journal_sequences_monotonic() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog AS
$$
BEGIN
  IF NEW.next_number < OLD.next_number THEN
    RAISE EXCEPTION 'journal_sequences: % % may not go backwards (% -> %)',
      OLD.journal_id, OLD.year, OLD.next_number, NEW.next_number
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS journal_sequences_monotonic ON "journal_sequences";
--> statement-breakpoint
CREATE TRIGGER journal_sequences_monotonic BEFORE UPDATE ON "journal_sequences"
  FOR EACH ROW EXECUTE FUNCTION journal_sequences_monotonic();
--> statement-breakpoint

ALTER TABLE "journal_entries" ADD COLUMN IF NOT EXISTS "journal_id" varchar(26);
--> statement-breakpoint
-- Every row has a NULL journal when this runs, so the constraint validates
-- without reading a posted figure; MATCH SIMPLE leaves legacy rows unchecked.
DO $$ BEGIN
  ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_journal_fk"
    FOREIGN KEY ("org_id","journal_id") REFERENCES "public"."account_journals"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "journal_entries_org_journal_date_idx" ON "journal_entries" USING btree ("org_id","journal_id","entry_date");
