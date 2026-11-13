-- TecDoc parts catalogue — the lookup log and catalogue references on a part.
--
-- Two tenant tables behind `server/src/integrations/tecdoc.ts` and
-- `server/src/routes/parts-catalog.ts`:
--
--   parts_catalog_lookups     one row per question a workshop asked the
--                             catalogue (a search, or the articles for one of
--                             its vehicles): what was asked, how many articles
--                             came back, from which transport, and whether that
--                             transport was the mock. `articles` caches the
--                             answer until `expires_at`; a purge nulls both and
--                             keeps the row. No credential and no provider error
--                             body is stored here.
--
--   part_catalog_references   a brand's article number and the OE numbers it
--                             replaces, recorded against one of the workshop's
--                             own `parts` rows — typed in today (`manual`),
--                             saved from a catalogue answer tomorrow (`catalog`).
--                             The normalised number is what the partial unique
--                             index compares, so one part cannot carry the same
--                             article number twice under two spellings.
--
-- No live TecDoc adapter ships in this build: the only transport that writes a
-- lookup row is the mock, which lists no article and says so (`mock = true`).
--
-- Both references are composite, tenant-scoped foreign keys (ADR-009): a lookup
-- about a vehicle names one of this organization's vehicles, and a reference
-- belongs to one of this organization's parts.
--
-- RLS is the `vin_decodes` shape: organization-wide (`p_tenant`), narrowed to a
-- branch for branch-scoped staff (`r_branch`), and denied outright to a customer
-- (`r_self`) and to a supplier or link principal (`r_external`) — a catalogue
-- lookup and a part's cross-references are the shop's working record. Every
-- `app_*()` call is a scalar subquery (0078, DEF-012), which
-- `tests/rls-initplan.test.ts` enforces.

CREATE TABLE IF NOT EXISTS "parts_catalog_lookups" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"provider_key" varchar(64) NOT NULL,
	"kind" varchar(32) NOT NULL,
	"search_type" varchar(24),
	"query" varchar(160) NOT NULL,
	"vehicle_id" varchar(26),
	"result_count" integer DEFAULT 0 NOT NULL,
	"source" varchar(16) NOT NULL,
	"mock" boolean NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone,
	"articles" jsonb,
	"requested_by" varchar(26)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "part_catalog_references" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"part_id" varchar(26) NOT NULL,
	"provider_key" varchar(64) NOT NULL,
	"source" varchar(16) NOT NULL,
	"brand_name" varchar(120) NOT NULL,
	"article_number" varchar(80) NOT NULL,
	"article_number_normalized" varchar(80) NOT NULL,
	"oe_numbers" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"article_id" varchar(64),
	"note" varchar(500)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "parts_catalog_lookups" ADD CONSTRAINT "parts_catalog_lookups_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "parts_catalog_lookups" ADD CONSTRAINT "parts_catalog_lookups_vehicle_fk"
    FOREIGN KEY ("org_id","vehicle_id") REFERENCES "public"."vehicles"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "part_catalog_references" ADD CONSTRAINT "part_catalog_references_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "part_catalog_references" ADD CONSTRAINT "part_catalog_references_part_fk"
    FOREIGN KEY ("org_id","part_id") REFERENCES "public"."parts"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The vocabularies the contract fixes (`partsCatalogLookupKind`,
-- `partsCatalogSource`, `partsCatalogSearchType`, `partCatalogReferenceSource`).
DO $$ BEGIN
  ALTER TABLE "parts_catalog_lookups" ADD CONSTRAINT "parts_catalog_lookups_kind_check"
    CHECK ("kind" IN ('search','vehicle_applicability'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "parts_catalog_lookups" ADD CONSTRAINT "parts_catalog_lookups_source_check"
    CHECK ("source" IN ('mock','live'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "parts_catalog_lookups" ADD CONSTRAINT "parts_catalog_lookups_search_type_check"
    CHECK ("search_type" IS NULL OR "search_type" IN ('article_number','oe_number','trade_number','text'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A mock answer is never recorded as live: the flag and the source agree.
DO $$ BEGIN
  ALTER TABLE "parts_catalog_lookups" ADD CONSTRAINT "parts_catalog_lookups_mock_source_check"
    CHECK ("mock" = ("source" = 'mock'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "part_catalog_references" ADD CONSTRAINT "part_catalog_references_source_check"
    CHECK ("source" IN ('manual','catalog'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "parts_catalog_lookups_org_idx" ON "parts_catalog_lookups" USING btree ("org_id","branch_id","fetched_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "parts_catalog_lookups_vehicle_idx" ON "parts_catalog_lookups" USING btree ("org_id","vehicle_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "part_catalog_references_part_idx" ON "part_catalog_references" USING btree ("org_id","part_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "part_catalog_references_live_idx" ON "part_catalog_references" USING btree ("org_id","part_id","article_number_normalized") WHERE "part_catalog_references"."deleted_at" IS NULL;
--> statement-breakpoint

ALTER TABLE "parts_catalog_lookups" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "parts_catalog_lookups" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "parts_catalog_lookups" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "parts_catalog_lookups" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "parts_catalog_lookups" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "parts_catalog_lookups" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

ALTER TABLE "part_catalog_references" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "part_catalog_references" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "part_catalog_references" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "part_catalog_references" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "part_catalog_references" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "part_catalog_references" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

CREATE TRIGGER parts_catalog_lookups_bump_version BEFORE UPDATE ON "parts_catalog_lookups"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TRIGGER part_catalog_references_bump_version BEFORE UPDATE ON "part_catalog_references"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
