-- OC-04 (checklist item N39): SaaS plan catalogue and per-tenant feature flags.
--
-- `organizations.plan` was a free-text string the tenant was simply "on" — no
-- catalogue, no limits, nothing to check a tenant against. This adds the two
-- tables that give it meaning:
--
--   * `plans` — the platform-owned catalogue: code (the string
--     organizations.plan has always carried), display name, `limits` jsonb
--     (numeric ceilings for checkLimit + the `features` array a plan grants),
--     `is_active`. Names and limits are EDITABLE PLACEHOLDERS: they are what
--     the code needs to run, not a packaging decision.
--   * `tenant_feature_flags` — one row per (org, feature key). `source`
--     'plan' rows are the defaults the org's plan grants and are replaced
--     wholesale on plan assignment; 'override' rows are a platform operator's
--     per-tenant decision and win. No row means off.
--
-- No data is lost and no tenant changes plan: every distinct
-- organizations.plan value that has no catalogue row becomes one (name = the
-- code itself, generous generic limits, active), so every existing plan
-- string resolves to a row after this migration. The seed's curated plans
-- (`starter`/`growth`/`enterprise`) use INSERT ... ON CONFLICT DO NOTHING so
-- the same statement is idempotent on a fresh database and on a migrated one.
--
-- Row-level security: `tenant_feature_flags` is tenant-owned (p_tenant +
-- r_branch, the wrapped `(SELECT app_*())` form 0078/0087 require, so
-- `tests/rls-initplan.test.ts` does not fail). `plans` is platform-owned like
-- `organizations` itself — no RLS, nothing tenant-secret in a price list.

CREATE TABLE IF NOT EXISTS "plans" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"code" varchar(40) NOT NULL,
	"name" varchar(120) NOT NULL,
	"limits" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "plans_code_key" UNIQUE ("code")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "tenant_feature_flags" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"key" varchar(80) NOT NULL,
	"enabled" boolean NOT NULL,
	"source" varchar(16) DEFAULT 'plan' NOT NULL,
	CONSTRAINT "tenant_feature_flags_source_chk" CHECK ("source" IN ('plan','override'))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tenant_feature_flags" ADD CONSTRAINT "tenant_feature_flags_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tenant_feature_flags_org_idx" ON "tenant_feature_flags" ("org_id","key");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "tenant_feature_flags_org_key_unique"
  ON "tenant_feature_flags" ("org_id","key") WHERE "deleted_at" IS NULL;
--> statement-breakpoint

-- ──────────────────────────────────── carry every existing plan string over
--
-- One catalogue row per distinct value already on organizations.plan, so no
-- tenant's plan stops resolving. A live row carries a `features` array every
-- plan grants by default — receipt email is a live route today
-- (`POST /receipts/:id/email`, which gains a hasFeature gate), so the
-- migration must leave every existing tenant able to use it.
INSERT INTO "plans" ("id", "code", "name", "limits", "is_active")
SELECT substr(replace(gen_random_uuid()::text, '-', ''), 1, 26),
       o.plan,
       o.plan,
       '{"maxUsers": 500, "maxBranches": 100, "features": ["email_receipts"]}'::jsonb,
       true
  FROM (SELECT DISTINCT plan FROM organizations) o
 WHERE NOT EXISTS (SELECT 1 FROM plans p WHERE p.code = o.plan);
--> statement-breakpoint

-- Materialize the plan-source flag rows for every existing tenant, so the
-- catalogue's defaults are in force from the moment this commits.
INSERT INTO "tenant_feature_flags" ("id", "org_id", "key", "enabled", "source")
SELECT substr(replace(gen_random_uuid()::text, '-', ''), 1, 26),
       o.id,
       f.feature,
       true,
       'plan'
  FROM organizations o
  JOIN plans p ON p.code = o.plan
  CROSS JOIN LATERAL jsonb_array_elements_text(p.limits -> 'features') AS f(feature)
 WHERE o.deleted_at IS NULL
   AND NOT EXISTS (
     SELECT 1 FROM tenant_feature_flags t
      WHERE t.org_id = o.id AND t.key = f.feature AND t.deleted_at IS NULL
   );
--> statement-breakpoint

ALTER TABLE "tenant_feature_flags" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "tenant_feature_flags" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "tenant_feature_flags" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "tenant_feature_flags" AS RESTRICTIVE FOR ALL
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
