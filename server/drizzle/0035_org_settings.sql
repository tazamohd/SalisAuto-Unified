-- Organization & branch settings (BLK-013, pack P). Settings.tsx and
-- AdvancedSettings.tsx rendered an honest gap naming `workshopSettings`: the
-- prototype's phone, hours and toggles were useState literals that saved
-- nowhere. This is where they live now.
--
-- Shape: one org-level row (branch_id NULL) plus at most one live override row
-- per branch. Every value column is nullable: NULL on the org row means "not
-- configured" (the screen says so -- no invented default); NULL on a branch row
-- means "inherit the org value". Legal-entity fields (invoice text, locale,
-- display prefixes) are org-only, and a CHECK keeps them off branch rows so a
-- future import or route cannot give one branch its own invoice wording under
-- the org's single VAT registration.
--
-- Deliberately absent:
--   * the VAT rate -- deployment configuration (routes/organization.ts); a
--     column here would be a control the pricing rule ignores;
--   * a status column -- so no lifecycle and no transition table.
-- display_prefixes are presentation labels only. They never touch
-- document_sequences (0029) or any stored or ZATCA-stamped code.
--
-- No seed rows: an org starts "not configured", which is the honest state.

CREATE TABLE IF NOT EXISTS "org_settings" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"contact_phone" varchar(24),
	"business_hours" jsonb,
	"notify_email" boolean,
	"notify_sms" boolean,
	"invoice_terms" text,
	"invoice_terms_ar" text,
	"invoice_footer" text,
	"invoice_footer_ar" text,
	"default_language" varchar(2),
	"timezone" varchar(64),
	"calendar" varchar(20),
	"display_prefixes" jsonb,
	CONSTRAINT "org_settings_language_chk" CHECK (default_language IS NULL OR default_language IN ('ar','en')),
	CONSTRAINT "org_settings_calendar_chk" CHECK (calendar IS NULL OR calendar IN ('gregory','islamic-umalqura')),
	CONSTRAINT "org_settings_hours_shape_chk" CHECK (business_hours IS NULL OR jsonb_typeof(business_hours) = 'array'),
	CONSTRAINT "org_settings_prefixes_shape_chk" CHECK (display_prefixes IS NULL OR jsonb_typeof(display_prefixes) = 'object'),
	CONSTRAINT "org_settings_text_len_chk" CHECK (
		coalesce(char_length(invoice_terms), 0) <= 2000 AND coalesce(char_length(invoice_terms_ar), 0) <= 2000
		AND coalesce(char_length(invoice_footer), 0) <= 500 AND coalesce(char_length(invoice_footer_ar), 0) <= 500),
	CONSTRAINT "org_settings_org_only_fields_chk" CHECK (branch_id IS NULL OR (
		invoice_terms IS NULL AND invoice_terms_ar IS NULL AND invoice_footer IS NULL AND invoice_footer_ar IS NULL
		AND default_language IS NULL AND timezone IS NULL AND calendar IS NULL AND display_prefixes IS NULL))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "org_settings" ADD CONSTRAINT "org_settings_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "org_settings" ADD CONSTRAINT "org_settings_branch_id_branches_id_fk"
    FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- One live org row; one live override per branch. Partial on deleted_at so a
-- reverted (soft-deleted) override can be re-created. A concurrent first
-- insert loses here with 23505; the route turns that into a 409 conflict.
-- The names deliberately avoid the `<table>_org_<column>_idx` convention:
-- app.ts reads the colliding field out of that shape, and there is no single
-- form field to blame for a second settings row.
CREATE UNIQUE INDEX IF NOT EXISTS "org_settings_single_default_idx" ON "org_settings" ("org_id")
  WHERE branch_id IS NULL AND deleted_at IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "org_settings_branch_override_idx" ON "org_settings" ("org_id","branch_id")
  WHERE branch_id IS NOT NULL AND deleted_at IS NULL;
--> statement-breakpoint
ALTER TABLE "org_settings" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "org_settings" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "org_settings" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "org_settings" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
-- Deny-by-default for the `self` scope (0014's discipline): a customer login is
-- not "the org" and has no business reading or writing its configuration.
CREATE POLICY r_self ON "org_settings" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
-- Defence in depth for the route rule "only an org-wide scope changes the org
-- row". r_branch has to admit branch_id IS NULL for *reads* -- every branch
-- sees the org defaults -- so it would also admit a branch-scoped UPDATE of
-- the org row. These narrow the writes separately; SELECT is untouched.
CREATE POLICY r_org_row_write_ins ON "org_settings" AS RESTRICTIVE FOR INSERT
  WITH CHECK (branch_id IS NOT NULL OR app_scope() NOT IN ('branch','own','self','assigned','external'));
--> statement-breakpoint
CREATE POLICY r_org_row_write_upd ON "org_settings" AS RESTRICTIVE FOR UPDATE
  USING (branch_id IS NOT NULL OR app_scope() NOT IN ('branch','own','self','assigned','external'))
  WITH CHECK (branch_id IS NOT NULL OR app_scope() NOT IN ('branch','own','self','assigned','external'));
--> statement-breakpoint
CREATE POLICY r_org_row_write_del ON "org_settings" AS RESTRICTIVE FOR DELETE
  USING (branch_id IS NOT NULL OR app_scope() NOT IN ('branch','own','self','assigned','external'));
--> statement-breakpoint
CREATE TRIGGER org_settings_bump_version BEFORE UPDATE ON "org_settings"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
