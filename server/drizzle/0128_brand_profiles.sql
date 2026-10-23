-- V5-02 (P0-11, P0-12): brand identity and the branded document archive.
--
-- Three tables.
--
--  brand_profiles          one row per organization: names, colours, type,
--                          the ids of the uploaded logo / stamp / signature /
--                          letterhead, and the per-kind layouts.
--  brand_branch_details    one row per branch: the address, phone, e-mail and
--                          hours the *optional* branch-details block prints.
--  branded_documents       the archive: the finished, self-contained HTML of a
--                          document as it was issued, with its hash and the
--                          brand version it was drawn with. Append-only.
--
-- **Nothing here can move a legal field.** A layout names only the optional
-- blocks (logo, letterhead, branch-details, body, signature, stamp,
-- footer-note); the locked ZATCA blocks are not columns, not JSON keys and not
-- representable in `layouts`, which the writer validates against a strict
-- schema and this migration pins with a CHECK that the stored JSON object has
-- no key outside the three printable kinds. The colours are CHECKed to
-- `#RRGGBB` so a profile can never carry anything that reaches the document's
-- stylesheet as anything but a colour.
--
-- **Tenant colours are for documents only.** They live here and in the HTML
-- the renderer returns; the app UI keeps the SALIS blue and orange tokens
-- (docs/salis/DECISIONS.md).
--
-- The asset ids are soft links to `documents` rows. The writer resolves each
-- under the caller's RLS and refuses anything that is not an image of at most
-- 1 MB, so a foreign org's document and a missing one get the same 404.

CREATE TABLE IF NOT EXISTS "brand_profiles" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"name_ar" varchar(200) NOT NULL,
	"name_en" varchar(200) NOT NULL,
	"tagline_ar" varchar(200),
	"tagline_en" varchar(200),
	"primary_colour" varchar(7) NOT NULL,
	"accent_colour" varchar(7) NOT NULL,
	"text_colour" varchar(7) NOT NULL,
	"font_family" varchar(8) DEFAULT 'sans' NOT NULL,
	"base_font_pt" integer DEFAULT 10 NOT NULL,
	"paper" varchar(2) DEFAULT 'a4' NOT NULL,
	"header_align" varchar(6) DEFAULT 'start' NOT NULL,
	"logo_document_id" varchar(26),
	"stamp_document_id" varchar(26),
	"signature_document_id" varchar(26),
	"letterhead_document_id" varchar(26),
	"signatory_name_ar" varchar(120),
	"signatory_name_en" varchar(120),
	"signatory_title_ar" varchar(120),
	"signatory_title_en" varchar(120),
	"footer_note_ar" varchar(400),
	"footer_note_en" varchar(400),
	"layouts" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "brand_profiles" ADD CONSTRAINT "brand_profiles_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- One brand per organization. The profile is org-owned, written with a null
-- branch so every branch prints the same identity.
CREATE UNIQUE INDEX IF NOT EXISTS "brand_profiles_org_idx" ON "brand_profiles" ("org_id") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "brand_profiles" ADD CONSTRAINT "brand_profiles_colours_check"
    CHECK (primary_colour ~ '^#[0-9a-fA-F]{6}$' AND accent_colour ~ '^#[0-9a-fA-F]{6}$' AND text_colour ~ '^#[0-9a-fA-F]{6}$');
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "brand_profiles" ADD CONSTRAINT "brand_profiles_type_check"
    CHECK (font_family IN ('sans','serif','naskh','kufi') AND base_font_pt BETWEEN 8 AND 14
           AND paper IN ('a4','a5') AND header_align IN ('start','center'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- `layouts` is an object whose only keys are the printable kinds. A key that
-- named a locked block, or anything else, is refused here as well as by the
-- writer's strict schema.
DO $$ BEGIN
  ALTER TABLE "brand_profiles" ADD CONSTRAINT "brand_profiles_layouts_check"
    CHECK (jsonb_typeof(layouts) = 'object' AND (layouts - 'invoice' - 'estimate' - 'job-card') = '{}'::jsonb);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "brand_branch_details" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"address_ar" varchar(300),
	"address_en" varchar(300),
	"phone" varchar(32),
	"email" varchar(254),
	"hours_ar" varchar(200),
	"hours_en" varchar(200)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "brand_branch_details" ADD CONSTRAINT "brand_branch_details_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "brand_branch_details_branch_idx" ON "brand_branch_details" ("org_id","branch_id") WHERE "deleted_at" IS NULL;
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "branded_documents" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"kind" varchar(8) NOT NULL,
	"locale" varchar(2) NOT NULL,
	"record_id" varchar(26) NOT NULL,
	"record_code" varchar(32) NOT NULL,
	"template_id" varchar(26),
	"title" varchar(200) NOT NULL,
	"html" text NOT NULL,
	"sha256" varchar(64) NOT NULL,
	"size_bytes" integer NOT NULL,
	"brand_version" integer
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "branded_documents" ADD CONSTRAINT "branded_documents_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "branded_documents_record_idx" ON "branded_documents" ("org_id","kind","record_id","created_at");
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "branded_documents" ADD CONSTRAINT "branded_documents_vocab_check"
    CHECK (kind IN ('invoice','estimate','job-card') AND locale IN ('ar','en'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The archive is what was handed to the customer. A tax document that can be
-- edited or deleted after the fact is not an archive, so every UPDATE, DELETE
-- and TRUNCATE is refused here, at statement level so that an UPDATE matching
-- no row (which a row-level trigger never sees) is refused too.
CREATE OR REPLACE FUNCTION branded_documents_is_immutable() RETURNS trigger
  LANGUAGE plpgsql AS
$$
BEGIN
  RAISE EXCEPTION 'the branded document archive is append-only: % on % is not permitted', TG_OP, TG_TABLE_NAME
    USING ERRCODE = 'insufficient_privilege';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER branded_documents_no_update BEFORE UPDATE ON "branded_documents"
  FOR EACH STATEMENT EXECUTE FUNCTION branded_documents_is_immutable();
--> statement-breakpoint
CREATE TRIGGER branded_documents_no_delete BEFORE DELETE ON "branded_documents"
  FOR EACH STATEMENT EXECUTE FUNCTION branded_documents_is_immutable();
--> statement-breakpoint
CREATE TRIGGER branded_documents_no_truncate BEFORE TRUNCATE ON "branded_documents"
  FOR EACH STATEMENT EXECUTE FUNCTION branded_documents_is_immutable();
--> statement-breakpoint

-- Row-level security, the wrapped call form 0078 settled and 0086 applied.
-- `self` and `external` are denied outright: a customer portal login or a
-- supplier login reads no brand profile and no archive through this table.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['brand_profiles','brand_branch_details','branded_documents'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY p_tenant ON %I AS PERMISSIVE FOR ALL
      USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
      WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))$p$, t);
    EXECUTE format($p$CREATE POLICY r_branch ON %I AS RESTRICTIVE FOR ALL
      USING (
        (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
        OR branch_id IS NULL
        OR branch_id = (SELECT app_branch())
      )
      WITH CHECK (
        (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
        OR branch_id IS NULL
        OR branch_id = (SELECT app_branch())
      )$p$, t);
    EXECUTE format($p$CREATE POLICY r_self ON %I AS RESTRICTIVE FOR ALL
      USING ((SELECT app_scope()) <> 'self')
      WITH CHECK ((SELECT app_scope()) <> 'self')$p$, t);
    EXECUTE format($p$CREATE POLICY r_external ON %I AS RESTRICTIVE FOR ALL
      USING ((SELECT app_scope()) <> 'external')
      WITH CHECK ((SELECT app_scope()) <> 'external')$p$, t);
  END LOOP;
END $$;
--> statement-breakpoint
CREATE TRIGGER brand_profiles_bump_version BEFORE UPDATE ON "brand_profiles"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TRIGGER brand_branch_details_bump_version BEFORE UPDATE ON "brand_branch_details"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
