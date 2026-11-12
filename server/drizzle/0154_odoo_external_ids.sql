-- Finance F1-08 — Odoo's external ids (`ir.model.data`) for the Odoo import.
--
-- An Odoo export names each record by an external id (the `id` column:
-- `__export__.account_account_123_abc`, `l10n_sa.1_sa_account_1101`). The
-- importer (`server/src/odoo-import/`) matches a row to the record it made on
-- an earlier run by that id first, so a second run of the same file updates
-- rows and never duplicates them. The id is also written to the record's own
-- `odoo_external_id` column (F1-01 on `chart_of_accounts` and `account_groups`,
-- F1-05 on `partners` and `payment_terms`) so a screen reads it without a
-- join; this table is the index the importer re-runs against.
--
-- What this adds:
--   * `odoo_external_ids` — `model` (the Odoo model the id came from),
--     `odoo_xml_id`, `salis_table` (which of our tables the row is in) and
--     `salis_id`. Org-level (`branch_id IS NULL` CHECK). `model` and
--     `salis_table` are CHECKed to the four pairs the importer writes
--     (`account.account` ↔ `chart_of_accounts`, `account.group` ↔
--     `account_groups`, `res.partner` ↔ `partners`, `account.payment.term` ↔
--     `payment_terms`), so a row can never say a model lives in a table it
--     does not. Two partial unique indexes among live rows: one Odoo id names
--     one record per organization and model; one record has one Odoo id.
--
-- `salis_id` has no foreign key: it points at one of four tables chosen by
-- `salis_table`, so (like `journal_entries.source_id`) it is a polymorphic,
-- convention-only reference; `tests/fk-tenant-references.test.ts` lists it
-- among those. Every other column is local to the row.
--
-- No backfill: an organization's existing `odoo_external_id` columns are
-- copied into this table by the first import run that sees them, not here.
--
-- RLS is the 0148 set in the InitPlan-safe form (`tests/rls-initplan.test.ts`):
-- `p_tenant` permissive; `r_branch`, `r_self`, `r_external` restrictive, FORCE
-- RLS.
--
-- Down: additive. Drop the table `odoo_external_ids` (its policies, indexes
-- and bump_version trigger go with it); the `odoo_external_id` columns on the
-- records keep the ids.

CREATE TABLE IF NOT EXISTS "odoo_external_ids" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"model" varchar(32) NOT NULL,
	"odoo_xml_id" varchar(128) NOT NULL,
	"salis_table" varchar(32) NOT NULL,
	"salis_id" varchar(26) NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "odoo_external_ids" ADD CONSTRAINT "odoo_external_ids_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "odoo_external_ids" ADD CONSTRAINT "odoo_external_ids_org_level" CHECK (branch_id IS NULL);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "odoo_external_ids" ADD CONSTRAINT "odoo_external_ids_model_check"
    CHECK ("model" IN ('account.account','account.group','res.partner','account.payment.term'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "odoo_external_ids" ADD CONSTRAINT "odoo_external_ids_salis_table_check"
    CHECK ("salis_table" IN ('chart_of_accounts','account_groups','partners','payment_terms'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "odoo_external_ids" ADD CONSTRAINT "odoo_external_ids_model_table_check" CHECK (
    ("model" = 'account.account' AND "salis_table" = 'chart_of_accounts')
    OR ("model" = 'account.group' AND "salis_table" = 'account_groups')
    OR ("model" = 'res.partner' AND "salis_table" = 'partners')
    OR ("model" = 'account.payment.term' AND "salis_table" = 'payment_terms')
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "odoo_external_ids_org_xml_idx" ON "odoo_external_ids" USING btree ("org_id","model","odoo_xml_id") WHERE "odoo_external_ids"."deleted_at" is null;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "odoo_external_ids_org_record_idx" ON "odoo_external_ids" USING btree ("org_id","salis_table","salis_id") WHERE "odoo_external_ids"."deleted_at" is null;
--> statement-breakpoint
ALTER TABLE "odoo_external_ids" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "odoo_external_ids" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "odoo_external_ids" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "odoo_external_ids" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "odoo_external_ids" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "odoo_external_ids" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER odoo_external_ids_bump_version BEFORE UPDATE ON "odoo_external_ids"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
