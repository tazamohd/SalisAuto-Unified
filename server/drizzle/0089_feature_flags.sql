-- Per-tenant feature toggles: one row per (organization, feature key).
--
-- The two sources this came from describe the same table from different
-- sides. The entity diagram draws `FeatureFlag(Id, GarageId, FlagName,
-- IsEnabled, Source)`; the white-label note describes `tenantFeatures(id,
-- tenantId, featureKey, enabled, config, updatedAt)` and names six headline
-- keys — `aiChatbot`, `predictiveMaintenance`, `partsMarketplace`,
-- `videoEstimates`, `barcodeScanner`, `customerPortal` — while saying plainly
-- that other keys live here too, for workflow definitions, payment-gateway
-- selection and integration preferences. This takes the union: the diagram's
-- `source`, the note's `config`, and no CHECK on the key, because a CHECK
-- naming six keys would refuse the seventh the same note promises.
--
-- ## What an absent row means
--
-- Nothing. There is no default on `enabled`, so a row always states its value
-- outright, and a missing row is *not configured* rather than on or off. A
-- reader resolves it however that feature's own code decides — today, by
-- falling through to the behaviour it already has. The alternative, a
-- `DEFAULT true` as the note sketches, makes a row's absence silently grant a
-- feature, which is the wrong way round for a column whose whole job is to
-- withhold one.
--
-- This table is read. `server/src/routes/feature-flags.ts` serves
-- `GET /feature-flags` from it, `GET /admin/feature-flags` and
-- `PUT /admin/feature-flags/:key` write it, and `registerFeatureGate` refuses
-- a request to a feature whose row says `enabled = false`. The sentence that
-- stood here — "Nothing reads this table yet. It is schema, not a gate" — was
-- true when this migration was written and stopped being true when that route
-- landed. A migration header is the one place a reader trusts about what a
-- table does, so it is corrected here rather than left to age.
--
-- What an absent row means is unchanged: *not configured*. The gate refuses
-- only a feature that has a row saying `false`, so a key nobody has touched
-- keeps the behaviour it already had.
--
-- ## `source`
--
-- Where the value came from, so a later resolver can tell an inherited
-- default from a deliberate exception without keeping a second table:
--
--   plan      the organization's `saas_plans` row implies it (0088)
--   override  somebody set it for this organization specifically
--
-- Two values, both of them things that can actually happen today. A third for
-- a platform-forced flag can be added when something forces one.
--
-- ## Tenancy
--
-- A flag belongs to the organization, not to one of its branches, so
-- `branch_id` stays NULL on every row and the standard `r_branch` policy —
-- which admits `branch_id IS NULL` — lets a branch-scoped principal read it.
-- That is deliberate: a service advisor confined to one branch still has to
-- know whether the barcode scanner exists. Writes are narrowed by the
-- permission check in whatever route eventually makes them, as everywhere
-- else here; `r_self` and `r_external` deny the customer-portal and supplier
-- scopes outright, because neither has any business reading what a garage has
-- bought.

CREATE TABLE IF NOT EXISTS "feature_flags" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"feature_key" varchar(64) NOT NULL,
	"enabled" boolean NOT NULL,
	"source" varchar(16) NOT NULL,
	"config" jsonb
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "feature_flags" ADD CONSTRAINT "feature_flags_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- One live row per key per organization. Partial on `deleted_at IS NULL` so a
-- retired flag keeps its row and its key can be set again.
CREATE UNIQUE INDEX IF NOT EXISTS "feature_flags_org_key_idx"
  ON "feature_flags" ("org_id","feature_key") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "feature_flags_org_idx" ON "feature_flags" ("org_id","branch_id");
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "feature_flags" ADD CONSTRAINT "feature_flags_source_known"
    CHECK ("source" IN ('plan','override'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A key is looked up by exact string, so a leading or trailing space is a row
-- no reader will ever find. Empty is the same bug with nothing to show for it.
DO $$ BEGIN
  ALTER TABLE "feature_flags" ADD CONSTRAINT "feature_flags_key_trimmed"
    CHECK ("feature_key" = btrim("feature_key") AND length("feature_key") > 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
ALTER TABLE "feature_flags" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "feature_flags" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "feature_flags" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "feature_flags" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "feature_flags" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "feature_flags" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER feature_flags_bump_version BEFORE UPDATE ON "feature_flags"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
