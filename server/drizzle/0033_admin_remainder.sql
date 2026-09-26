-- ── BLK-013 wave 2 · pack AH2 ──
-- Admin remainder (BLK-013). Six screens showed an honest gap state naming a
-- collection that did not exist; this migration is what they read instead.
--
--   Templates             -> document_templates
--   Document-Management   -> documents (bytes on disk via storage/documents.ts)
--   Franchise-Management  -> franchise_units (royalty base = that branch's invoices)
--   Globalization-Layer   -> four locale columns on organizations
--   Tools                 -> workshop_tools + workshop_tool_checkouts (append-only)
--   Sales-Guide           -> sales_playbook_entries
--
-- Every new table carries the universal tenant columns and the same policy set
-- 0028 established: tenant isolation permissive (platform sees all, everyone
-- else their own org), branch narrowing restrictive, and the `self` scope
-- denied outright -- a customer portal has no business reading the shop's
-- templates, files, franchise terms, tool register or sales playbook.
--
-- Enumerated varchar columns get CHECK constraints so a value outside the
-- contract's enum cannot be written by a seed, a repair query or a future
-- route that skips the Zod guard. Money is bigint halalas; a royalty rate is an
-- integer of basis points.
--
-- References to another tenant table are COMPOSITE (org_id, x_id) ->
-- (org_id, id), so a row can only ever point at a row of its own tenant by
-- construction -- the 0026 discipline. The unique keys those need on
-- branches / technicians / equipment_warranties are added guarded, because a
-- sibling migration may add the same key.

-- ─── organizations: locale defaults ────────────────────────────────────────
-- The organization row had no locale, timezone, calendar or digit settings at
-- all (checked before adding: only name/name_ar/slug/cr/vat/plan/status).
-- Currency is deliberately NOT a column: every money column is halalas, the
-- SAR minor unit, and an editable currency would be a setting the ledger
-- ignores.
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "default_language" varchar(2) DEFAULT 'ar' NOT NULL;
--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "timezone" varchar(64) DEFAULT 'Asia/Riyadh' NOT NULL;
--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "calendar" varchar(16) DEFAULT 'gregorian' NOT NULL;
--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "number_format" varchar(8) DEFAULT 'latn' NOT NULL;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "organizations" ADD CONSTRAINT "organizations_default_language_check"
    CHECK ("default_language" IN ('ar','en'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "organizations" ADD CONSTRAINT "organizations_calendar_check"
    CHECK ("calendar" IN ('gregorian','hijri','both'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "organizations" ADD CONSTRAINT "organizations_number_format_check"
    CHECK ("number_format" IN ('latn','arab'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The zone name itself is validated against the runtime's IANA database by the
-- contract (`isValidTimeZone`); the database only bounds its shape.
DO $$ BEGIN
  ALTER TABLE "organizations" ADD CONSTRAINT "organizations_timezone_check"
    CHECK ("timezone" ~ '^[A-Za-z0-9_+\-]+(/[A-Za-z0-9_+\-]+)*$');
EXCEPTION WHEN duplicate_object THEN null; END $$;

--> statement-breakpoint
-- ─── same-tenant keys the composite references below need ──────────────────
DO $$ BEGIN
  ALTER TABLE "branches" ADD CONSTRAINT "branches_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_object OR duplicate_table THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "technicians" ADD CONSTRAINT "technicians_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_object OR duplicate_table THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "equipment_warranties" ADD CONSTRAINT "equipment_warranties_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_object OR duplicate_table THEN null; END $$;

--> statement-breakpoint
-- ─── document_templates ─────────────────────────────────────────────────────
-- Org-owned wording for estimates, invoices, job cards and SMS / WhatsApp /
-- email messages. The placeholder allowlist per kind is enforced by the writer
-- (it needs the contract's list); the database enforces the enums, the email-
-- only subject and the body bound.
CREATE TABLE IF NOT EXISTS "document_templates" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"name" varchar(120) NOT NULL,
	"kind" varchar(16) NOT NULL,
	"locale" varchar(2) NOT NULL,
	"subject" varchar(200),
	"body" text NOT NULL,
	"status" varchar(16) DEFAULT 'draft' NOT NULL,
	CONSTRAINT "document_templates_kind_check" CHECK ("kind" IN ('estimate','invoice','job-card','sms','whatsapp','email')),
	CONSTRAINT "document_templates_locale_check" CHECK ("locale" IN ('ar','en')),
	CONSTRAINT "document_templates_status_check" CHECK ("status" IN ('draft','active','archived')),
	CONSTRAINT "document_templates_subject_check" CHECK ("subject" IS NULL OR "kind" = 'email'),
	CONSTRAINT "document_templates_body_check" CHECK (char_length("body") BETWEEN 1 AND 20000)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "document_templates" ADD CONSTRAINT "document_templates_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "document_templates_org_kind_locale_name_idx"
  ON "document_templates" ("org_id","kind","locale","name") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "document_templates_org_idx" ON "document_templates" ("org_id","kind","status");

--> statement-breakpoint
-- ─── documents ──────────────────────────────────────────────────────────────
-- Metadata for an uploaded file. `mime_type` is the type the file's own
-- signature proved (server/src/storage/documents.ts), never the upload's
-- label; `storage_key` is server-generated and never presented. A document's
-- bytes never change -- a corrected scan is a new document -- so only its
-- title, category and link are editable, and deletion is soft.
CREATE TABLE IF NOT EXISTS "documents" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"title" varchar(200) NOT NULL,
	"category" varchar(24) DEFAULT 'other' NOT NULL,
	"entity_type" varchar(16),
	"entity_id" varchar(26),
	"file_name" varchar(255) NOT NULL,
	"mime_type" varchar(100) NOT NULL,
	"size_bytes" integer NOT NULL,
	"sha256" varchar(64) NOT NULL,
	"storage_key" varchar(200) NOT NULL,
	"uploaded_by" varchar(26),
	CONSTRAINT "documents_category_check" CHECK ("category" IN ('contract','insurance','registration','invoice','warranty','hr','compliance','other')),
	CONSTRAINT "documents_entity_type_check" CHECK ("entity_type" IS NULL OR "entity_type" IN ('customer','vehicle','job','invoice','supplier','employee')),
	CONSTRAINT "documents_entity_pair_check" CHECK (("entity_type" IS NULL) = ("entity_id" IS NULL)),
	CONSTRAINT "documents_mime_type_check" CHECK ("mime_type" IN ('application/pdf','image/png','image/jpeg','image/webp')),
	CONSTRAINT "documents_size_check" CHECK ("size_bytes" > 0 AND "size_bytes" <= 10485760),
	CONSTRAINT "documents_sha256_check" CHECK ("sha256" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "documents" ADD CONSTRAINT "documents_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "documents_org_idx" ON "documents" ("org_id","branch_id","category");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "documents_entity_idx" ON "documents" ("org_id","entity_type","entity_id");

--> statement-breakpoint
-- ─── franchise_units ────────────────────────────────────────────────────────
-- A franchise agreement over one of this tenant's own branches. `branch_id`
-- IS the franchised branch, so it is NOT NULL here (unlike the universal
-- column's default) and references branches by the composite key; and it
-- means `r_branch` narrows a branch manager to their own unit. One live unit
-- per branch.
CREATE TABLE IF NOT EXISTS "franchise_units" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(16) NOT NULL,
	"franchisee_name" varchar(200) NOT NULL,
	"franchisee_contact" varchar(200),
	"agreement_start" date NOT NULL,
	"agreement_end" date,
	"royalty_rate_bps" integer DEFAULT 0 NOT NULL,
	"fee_halalas" bigint DEFAULT 0 NOT NULL,
	"status" varchar(16) DEFAULT 'prospect' NOT NULL,
	"notes" text,
	CONSTRAINT "franchise_units_royalty_rate_check" CHECK ("royalty_rate_bps" BETWEEN 0 AND 10000),
	CONSTRAINT "franchise_units_fee_check" CHECK ("fee_halalas" >= 0),
	CONSTRAINT "franchise_units_dates_check" CHECK ("agreement_end" IS NULL OR "agreement_end" >= "agreement_start"),
	CONSTRAINT "franchise_units_status_check" CHECK ("status" IN ('prospect','active','suspended','terminated'))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "franchise_units" ADD CONSTRAINT "franchise_units_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "franchise_units" ADD CONSTRAINT "franchise_units_org_branch_fk"
    FOREIGN KEY ("org_id","branch_id") REFERENCES "public"."branches"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "franchise_units_org_code_idx" ON "franchise_units" ("org_id","code");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "franchise_units_org_branch_idx"
  ON "franchise_units" ("org_id","branch_id") WHERE "deleted_at" IS NULL;

--> statement-breakpoint
-- ─── workshop_tools ─────────────────────────────────────────────────────────
-- The shop's tool and equipment register. Warranty cover is a reference to
-- equipment_warranties (0022), never a copy of its provider and dates.
-- `status = 'checked_out'` exactly when someone holds the tool: the CHECK ties
-- the two together so the register cannot say "checked out" to nobody, or
-- name a holder for a tool on the shelf.
CREATE TABLE IF NOT EXISTS "workshop_tools" (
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
	"category" varchar(16) DEFAULT 'other' NOT NULL,
	"serial_number" varchar(80),
	"location" varchar(80),
	"assigned_technician_id" varchar(26),
	"assigned_technician_name" varchar(200),
	"calibration_due" date,
	"warranty_id" varchar(26),
	"status" varchar(16) DEFAULT 'available' NOT NULL,
	"holder_technician_id" varchar(26),
	"holder_technician_name" varchar(200),
	"notes" text,
	CONSTRAINT "workshop_tools_category_check" CHECK ("category" IN ('hand','power','diagnostic','lifting','measuring','specialty','other')),
	CONSTRAINT "workshop_tools_status_check" CHECK ("status" IN ('available','checked_out','maintenance','retired')),
	CONSTRAINT "workshop_tools_holder_check" CHECK (("status" = 'checked_out') = ("holder_technician_id" IS NOT NULL))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "workshop_tools" ADD CONSTRAINT "workshop_tools_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "workshop_tools" ADD CONSTRAINT "workshop_tools_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_object OR duplicate_table THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "workshop_tools" ADD CONSTRAINT "workshop_tools_assigned_technician_fk"
    FOREIGN KEY ("org_id","assigned_technician_id") REFERENCES "public"."technicians"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "workshop_tools" ADD CONSTRAINT "workshop_tools_holder_technician_fk"
    FOREIGN KEY ("org_id","holder_technician_id") REFERENCES "public"."technicians"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "workshop_tools" ADD CONSTRAINT "workshop_tools_warranty_fk"
    FOREIGN KEY ("org_id","warranty_id") REFERENCES "public"."equipment_warranties"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "workshop_tools_org_code_idx" ON "workshop_tools" ("org_id","code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "workshop_tools_org_idx" ON "workshop_tools" ("org_id","branch_id","status");

--> statement-breakpoint
-- ─── workshop_tool_checkouts (append-only) ─────────────────────────────────
-- Who had which tool, when. Written only by POST /workshop-tools/:id/checkout
-- and /return, in the same transaction that moves the tool's status. UPDATE,
-- DELETE and TRUNCATE are refused for everyone, including the table owner --
-- the footing audit_log stands on (0001, 0011): a history that can be edited
-- is not a history.
CREATE TABLE IF NOT EXISTS "workshop_tool_checkouts" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"tool_id" varchar(26) NOT NULL,
	"tool_code" varchar(16) NOT NULL,
	"action" varchar(16) NOT NULL,
	"technician_id" varchar(26),
	"technician_name" varchar(200),
	"note" varchar(500),
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "workshop_tool_checkouts_action_check" CHECK ("action" IN ('checkout','return')),
	CONSTRAINT "workshop_tool_checkouts_technician_check" CHECK ("action" <> 'checkout' OR "technician_id" IS NOT NULL)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "workshop_tool_checkouts" ADD CONSTRAINT "workshop_tool_checkouts_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "workshop_tool_checkouts" ADD CONSTRAINT "workshop_tool_checkouts_tool_fk"
    FOREIGN KEY ("org_id","tool_id") REFERENCES "public"."workshop_tools"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "workshop_tool_checkouts" ADD CONSTRAINT "workshop_tool_checkouts_technician_fk"
    FOREIGN KEY ("org_id","technician_id") REFERENCES "public"."technicians"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "workshop_tool_checkouts_tool_idx" ON "workshop_tool_checkouts" ("org_id","tool_id","recorded_at");
--> statement-breakpoint
CREATE OR REPLACE FUNCTION workshop_tool_checkouts_is_immutable() RETURNS trigger
  LANGUAGE plpgsql AS
$$
BEGIN
  RAISE EXCEPTION 'workshop_tool_checkouts is append-only: % is not permitted', TG_OP
    USING ERRCODE = 'insufficient_privilege';
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS workshop_tool_checkouts_no_update ON "workshop_tool_checkouts";
--> statement-breakpoint
CREATE TRIGGER workshop_tool_checkouts_no_update BEFORE UPDATE ON "workshop_tool_checkouts"
  FOR EACH STATEMENT EXECUTE FUNCTION workshop_tool_checkouts_is_immutable();
--> statement-breakpoint
DROP TRIGGER IF EXISTS workshop_tool_checkouts_no_delete ON "workshop_tool_checkouts";
--> statement-breakpoint
CREATE TRIGGER workshop_tool_checkouts_no_delete BEFORE DELETE ON "workshop_tool_checkouts"
  FOR EACH STATEMENT EXECUTE FUNCTION workshop_tool_checkouts_is_immutable();
--> statement-breakpoint
DROP TRIGGER IF EXISTS workshop_tool_checkouts_no_truncate ON "workshop_tool_checkouts";
--> statement-breakpoint
CREATE TRIGGER workshop_tool_checkouts_no_truncate BEFORE TRUNCATE ON "workshop_tool_checkouts"
  FOR EACH STATEMENT EXECUTE FUNCTION workshop_tool_checkouts_is_immutable();

--> statement-breakpoint
-- ─── sales_playbook_entries ────────────────────────────────────────────────
-- The org's own sales guidance for its advisors. No win-rate, conversion or
-- score column, on purpose: nothing records which advice an advisor followed
-- on which sale. `published_at` is derived from `published` by the writer, and
-- the CHECK keeps the pair consistent.
CREATE TABLE IF NOT EXISTS "sales_playbook_entries" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"title" varchar(200) NOT NULL,
	"category" varchar(16) DEFAULT 'other' NOT NULL,
	"body" text NOT NULL,
	"locale" varchar(2) NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"published" boolean DEFAULT false NOT NULL,
	"published_at" timestamp with time zone,
	CONSTRAINT "sales_playbook_entries_category_check" CHECK ("category" IN ('prospecting','discovery','objection','closing','upsell','follow-up','other')),
	CONSTRAINT "sales_playbook_entries_locale_check" CHECK ("locale" IN ('ar','en')),
	CONSTRAINT "sales_playbook_entries_position_check" CHECK ("position" >= 0),
	CONSTRAINT "sales_playbook_entries_body_check" CHECK (char_length("body") BETWEEN 1 AND 10000),
	CONSTRAINT "sales_playbook_entries_published_check" CHECK ("published" = ("published_at" IS NOT NULL))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "sales_playbook_entries" ADD CONSTRAINT "sales_playbook_entries_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sales_playbook_entries_org_idx" ON "sales_playbook_entries" ("org_id","locale","position");

--> statement-breakpoint
-- ─── RLS: the same set on all six tables ────────────────────────────────────
-- Written out per table rather than generated in a DO loop, so each table's
-- policies are readable here and visible to the docs extractor.
-- None is a customer's own record, so `self` is denied outright (0014).
ALTER TABLE "document_templates" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "document_templates" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "document_templates" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "document_templates" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "document_templates" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
ALTER TABLE "documents" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "documents" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "documents" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "documents" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "documents" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
ALTER TABLE "franchise_units" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "franchise_units" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "franchise_units" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "franchise_units" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "franchise_units" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
ALTER TABLE "workshop_tools" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "workshop_tools" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "workshop_tools" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "workshop_tools" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "workshop_tools" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
ALTER TABLE "workshop_tool_checkouts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "workshop_tool_checkouts" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "workshop_tool_checkouts" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "workshop_tool_checkouts" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "workshop_tool_checkouts" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
ALTER TABLE "sales_playbook_entries" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "sales_playbook_entries" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "sales_playbook_entries" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "sales_playbook_entries" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "sales_playbook_entries" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
-- Version bump on every table a row of which can be updated. The checkout log
-- gets none: it cannot be updated at all.
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'document_templates',
    'documents',
    'franchise_units',
    'workshop_tools',
    'sales_playbook_entries'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON %I', t || '_bump_version', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION bump_version()', t || '_bump_version', t);
  END LOOP;
END $$;
