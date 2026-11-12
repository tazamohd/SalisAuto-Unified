-- Finance F1-06 — taxes as records, and invoices as moves.
--
-- Until now the VAT rate was one constant (`VAT_RATE_BPS`) and a posting wrote
-- two aggregate lines: all the income to one account and all the tax to
-- another. Odoo keeps taxes as records (`account.tax`), puts a tax and an
-- income account on every document line, and posts one income line per
-- document line and one tax line per tax, so the entry reads like the
-- invoice. This migration adds the records; the posting code that uses them is
-- in `server/src/accounting/document-postings.ts`.
--
-- What this adds:
--   * `account_taxes` — Odoo's `account.tax`, org-level (`branch_id IS NULL`
--     CHECK): `code` (unique per organization among live rows), bilingual
--     name, `type_tax_use` (sale / purchase / none), `amount_type` (percent /
--     fixed), `amount_bps` (basis points for a percent tax, halalas for a
--     fixed one, never negative), `treatment` (the stored category the
--     e-invoice reports: standard / zero_rated / exempt / out_of_scope; a
--     category only, no clearance claim is made), the tax account and an
--     optional refund account (same-org composite FKs to `chart_of_accounts`),
--     `price_include`, `sequence`, `active`, `odoo_external_id`.
--   * `tax_grids` — Odoo's tax tags, simplified: the boxes of the VAT return
--     (`kind` base / tax, `sign` ±1), unique `code` per organization among
--     live rows.
--   * `account_tax_grids` — which grid a tax reports into on an invoice or a
--     refund, as a base or as a tax amount (Odoo's repartition lines).
--   * `journal_lines.tax_id` (added by 0149 with no reference) now references
--     `account_taxes`. Every existing value is NULL, so the constraint
--     validates at once; no posted row is touched (0106).
--   * `invoice_lines`, `credit_note_lines`, `debit_note_lines` gain `tax_id`
--     and `income_account_id`, both nullable same-org composite FKs. NULL
--     means "the organization's default sale tax" and "the role of the line's
--     kind", so no backfill is needed.
--
-- RLS is the 0148 set in the InitPlan-safe form (`tests/rls-initplan.test.ts`):
-- `p_tenant` permissive; `r_branch`, `r_self`, `r_external` restrictive, FORCE
-- RLS. Every reference is a same-org composite foreign key ON DELETE RESTRICT
-- (`tests/fk-tenant-references.test.ts`), so a tax can never point at another
-- organization's account and cannot be deleted while a line names it.
--
-- Down: additive only. Drop the columns `invoice_lines.tax_id`,
-- `invoice_lines.income_account_id` and the same two on `credit_note_lines`
-- and `debit_note_lines`, the constraint `journal_lines_tax_fk`, then the
-- tables `account_tax_grids`, `tax_grids` and `account_taxes` (their policies,
-- indexes and bump_version triggers go with them).

-- ─────────────────────────────────────────────────── account_taxes: account.tax
CREATE TABLE IF NOT EXISTS "account_taxes" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(16) NOT NULL,
	"name" varchar(200) NOT NULL,
	"name_ar" varchar(200),
	"type_tax_use" varchar(16) NOT NULL,
	"amount_type" varchar(16) DEFAULT 'percent' NOT NULL,
	"amount_bps" bigint NOT NULL,
	"treatment" varchar(16) NOT NULL,
	"account_id" varchar(26),
	"refund_account_id" varchar(26),
	"price_include" boolean DEFAULT false NOT NULL,
	"sequence" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"odoo_external_id" varchar(128)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_taxes" ADD CONSTRAINT "account_taxes_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_taxes" ADD CONSTRAINT "account_taxes_org_level" CHECK (branch_id IS NULL);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_taxes" ADD CONSTRAINT "account_taxes_type_tax_use_check" CHECK ("type_tax_use" IN ('sale','purchase','none'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_taxes" ADD CONSTRAINT "account_taxes_amount_type_check" CHECK ("amount_type" IN ('percent','fixed'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_taxes" ADD CONSTRAINT "account_taxes_treatment_check" CHECK ("treatment" IN ('standard','zero_rated','exempt','out_of_scope'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_taxes" ADD CONSTRAINT "account_taxes_amount_nonneg" CHECK ("amount_bps" >= 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "account_taxes_org_code_idx" ON "account_taxes" USING btree ("org_id","code") WHERE "account_taxes"."deleted_at" is null;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "account_taxes_org_use_idx" ON "account_taxes" USING btree ("org_id","type_tax_use");
--> statement-breakpoint
-- Legal composite FK target for journal lines and document lines (ADR-009).
CREATE UNIQUE INDEX IF NOT EXISTS "account_taxes_org_id_key" ON "account_taxes" USING btree ("org_id","id");
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_taxes" ADD CONSTRAINT "account_taxes_account_fk"
    FOREIGN KEY ("org_id","account_id") REFERENCES "public"."chart_of_accounts"("org_id","id") ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_taxes" ADD CONSTRAINT "account_taxes_refund_account_fk"
    FOREIGN KEY ("org_id","refund_account_id") REFERENCES "public"."chart_of_accounts"("org_id","id") ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
ALTER TABLE "account_taxes" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "account_taxes" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "account_taxes" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "account_taxes" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "account_taxes" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "account_taxes" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER account_taxes_bump_version BEFORE UPDATE ON "account_taxes"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
-- ────────────────────────────────────────────────────────── tax_grids: tax tags
CREATE TABLE IF NOT EXISTS "tax_grids" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(32) NOT NULL,
	"name" varchar(200) NOT NULL,
	"name_ar" varchar(200),
	"kind" varchar(8) NOT NULL,
	"sign" smallint DEFAULT 1 NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tax_grids" ADD CONSTRAINT "tax_grids_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tax_grids" ADD CONSTRAINT "tax_grids_org_level" CHECK (branch_id IS NULL);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tax_grids" ADD CONSTRAINT "tax_grids_kind_check" CHECK ("kind" IN ('base','tax'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tax_grids" ADD CONSTRAINT "tax_grids_sign_check" CHECK ("sign" IN (-1, 1));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "tax_grids_org_code_idx" ON "tax_grids" USING btree ("org_id","code") WHERE "tax_grids"."deleted_at" is null;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "tax_grids_org_id_key" ON "tax_grids" USING btree ("org_id","id");
--> statement-breakpoint
ALTER TABLE "tax_grids" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "tax_grids" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "tax_grids" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "tax_grids" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "tax_grids" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "tax_grids" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER tax_grids_bump_version BEFORE UPDATE ON "tax_grids"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
-- ───────────────────────────── account_tax_grids: which box a tax reports into
CREATE TABLE IF NOT EXISTS "account_tax_grids" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"tax_id" varchar(26) NOT NULL,
	"grid_id" varchar(26) NOT NULL,
	"applies_to" varchar(8) NOT NULL,
	"kind" varchar(8) NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_tax_grids" ADD CONSTRAINT "account_tax_grids_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_tax_grids" ADD CONSTRAINT "account_tax_grids_org_level" CHECK (branch_id IS NULL);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_tax_grids" ADD CONSTRAINT "account_tax_grids_applies_to_check" CHECK ("applies_to" IN ('invoice','refund'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_tax_grids" ADD CONSTRAINT "account_tax_grids_kind_check" CHECK ("kind" IN ('base','tax'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_tax_grids" ADD CONSTRAINT "account_tax_grids_tax_fk"
    FOREIGN KEY ("org_id","tax_id") REFERENCES "public"."account_taxes"("org_id","id") ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_tax_grids" ADD CONSTRAINT "account_tax_grids_grid_fk"
    FOREIGN KEY ("org_id","grid_id") REFERENCES "public"."tax_grids"("org_id","id") ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "account_tax_grids_unique_idx" ON "account_tax_grids" USING btree ("org_id","tax_id","grid_id","applies_to","kind");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "account_tax_grids_grid_idx" ON "account_tax_grids" USING btree ("org_id","grid_id");
--> statement-breakpoint
ALTER TABLE "account_tax_grids" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "account_tax_grids" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "account_tax_grids" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "account_tax_grids" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "account_tax_grids" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "account_tax_grids" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER account_tax_grids_bump_version BEFORE UPDATE ON "account_tax_grids"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
-- ─────────────────────────────────── journal_lines.tax_id now has its reference
-- Every existing value is NULL (0149 added the column with no writer), so the
-- constraint validates immediately and no posted row is updated.
DO $$ BEGIN
  ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_tax_fk"
    FOREIGN KEY ("org_id","tax_id") REFERENCES "public"."account_taxes"("org_id","id") ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "journal_lines_tax_idx" ON "journal_lines" USING btree ("org_id","tax_id") WHERE "tax_id" IS NOT NULL;
--> statement-breakpoint

-- ───────────────────────────────── document lines carry a tax and an income account
ALTER TABLE "invoice_lines" ADD COLUMN IF NOT EXISTS "tax_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "invoice_lines" ADD COLUMN IF NOT EXISTS "income_account_id" varchar(26);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "invoice_lines" ADD CONSTRAINT "invoice_lines_tax_fk"
    FOREIGN KEY ("org_id","tax_id") REFERENCES "public"."account_taxes"("org_id","id") ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "invoice_lines" ADD CONSTRAINT "invoice_lines_income_account_fk"
    FOREIGN KEY ("org_id","income_account_id") REFERENCES "public"."chart_of_accounts"("org_id","id") ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
ALTER TABLE "credit_note_lines" ADD COLUMN IF NOT EXISTS "tax_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "credit_note_lines" ADD COLUMN IF NOT EXISTS "income_account_id" varchar(26);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "credit_note_lines" ADD CONSTRAINT "credit_note_lines_tax_fk"
    FOREIGN KEY ("org_id","tax_id") REFERENCES "public"."account_taxes"("org_id","id") ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "credit_note_lines" ADD CONSTRAINT "credit_note_lines_income_account_fk"
    FOREIGN KEY ("org_id","income_account_id") REFERENCES "public"."chart_of_accounts"("org_id","id") ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
ALTER TABLE "debit_note_lines" ADD COLUMN IF NOT EXISTS "tax_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "debit_note_lines" ADD COLUMN IF NOT EXISTS "income_account_id" varchar(26);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "debit_note_lines" ADD CONSTRAINT "debit_note_lines_tax_fk"
    FOREIGN KEY ("org_id","tax_id") REFERENCES "public"."account_taxes"("org_id","id") ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "debit_note_lines" ADD CONSTRAINT "debit_note_lines_income_account_fk"
    FOREIGN KEY ("org_id","income_account_id") REFERENCES "public"."chart_of_accounts"("org_id","id") ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "invoice_lines_tax_idx" ON "invoice_lines" USING btree ("org_id","tax_id") WHERE "tax_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "credit_note_lines_tax_idx" ON "credit_note_lines" USING btree ("org_id","tax_id") WHERE "tax_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "debit_note_lines_tax_idx" ON "debit_note_lines" USING btree ("org_id","tax_id") WHERE "tax_id" IS NOT NULL;
