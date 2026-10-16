-- The plan catalogue `organizations.plan` has never had behind it.
--
-- `organizations.plan` is a bare `varchar(40)` with no CHECK, no catalogue and
-- no writer: `scripts/seed.ts` sets `'enterprise'` and `'starter'`, and every
-- other reference in the server reads it. `routes/subscription.ts` says so in
-- its own docstring, and refuses to invent the rest:
--
--   "There is no plan catalogue anywhere in the schema — no price list, no
--    per-plan seat or storage limit, no billing-amount column — so this does
--    not invent one."
--
-- This adds the catalogue. It does not fill it: what a plan costs and how many
-- seats it carries are product facts nobody in this repository has stated, and
-- a migration is the wrong place to make them up. The table ships empty, the
-- limit and price columns are nullable, and NULL means unknown rather than
-- unlimited or free. `scripts/seed.ts` inserts the two codes the seed already
-- uses so a developer database joins.
--
-- ## Why this table carries no `org_id`
--
-- A plan is a platform product offered to every tenant, not a row one tenant
-- owns — the same shape as `organizations` itself. So it takes the global
-- columns (id, timestamps, version) and none of the tenant ones, and its
-- policies split on scope rather than on `org_id`:
--
--   p_read      every internal principal reads the catalogue, because the
--               subscription screen has to name the plan the org is on
--   p_platform  only the platform scope writes it
--   r_self      a customer-portal principal reads nothing
--   r_external  a supplier principal reads nothing
--
-- `r_external` is not optional: `tests/portal-supplier.test.ts` ("the
-- deny-by-default rule itself") asserts that every table with RLS enabled
-- carries one, bar three named plumbing tables. Every `app_*()` call is a
-- scalar subquery so the planner evaluates it once as an InitPlan, which is
-- what 0086 rewrote the older policies to do and what `rls-initplan.test.ts`
-- pins.
--
-- ## Why `organizations.saas_plan_id` rather than an FK on `plan`
--
-- `plan` holds the code, so a foreign key from it to `saas_plans.code` would
-- be the tighter model — and would abort this migration on any deployment
-- holding a plan string the catalogue does not list. Nothing in the server
-- writes `plan`, so no code path can repair such a row before the constraint
-- lands. A separate nullable `saas_plan_id`, backfilled where the codes match,
-- cannot fail that way: an unmatched organization keeps its label and points
-- at no catalogue row. It is also what the data model this came from draws —
-- `Garage.SaasPlanId` beside `Garage` — rather than a reinterpretation of it.
-- `plan` stays the label; `saas_plan_id` is the link.

CREATE TABLE IF NOT EXISTS "saas_plans" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"code" varchar(40) NOT NULL,
	"name" varchar(120) NOT NULL,
	"name_ar" varchar(120),
	"description" text,
	"description_ar" text,
	"max_users" integer,
	"max_branches" integer,
	"monthly_price_halalas" bigint,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
-- The code is what `organizations.plan` already stores, so it is the join key
-- and has to be unique. Partial on `deleted_at IS NULL`: a retired plan keeps
-- its row for the organizations still pointing at it, and its code can be
-- reissued.
CREATE UNIQUE INDEX IF NOT EXISTS "saas_plans_code_key"
  ON "saas_plans" ("code") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
-- Money is minor units in a bigint here as everywhere else, and the same
-- non-negative CHECK `db-invariants.test.ts` pins for part prices applies: a
-- plan may be free (0) or unpriced (NULL), never worth less than nothing.
DO $$ BEGIN
  ALTER TABLE "saas_plans" ADD CONSTRAINT "saas_plans_price_nonneg"
    CHECK ("monthly_price_halalas" IS NULL OR "monthly_price_halalas" >= 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A limit is a count of real things, so zero is not a plan, it is a mistake.
DO $$ BEGIN
  ALTER TABLE "saas_plans" ADD CONSTRAINT "saas_plans_limits_positive"
    CHECK (("max_users" IS NULL OR "max_users" > 0)
       AND ("max_branches" IS NULL OR "max_branches" > 0));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
ALTER TABLE "saas_plans" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "saas_plans" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_read ON "saas_plans" AS PERMISSIVE FOR SELECT
  USING (true);
--> statement-breakpoint
CREATE POLICY p_platform ON "saas_plans" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform')
  WITH CHECK ((SELECT app_scope()) = 'platform');
--> statement-breakpoint
CREATE POLICY r_self ON "saas_plans" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "saas_plans" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER saas_plans_bump_version BEFORE UPDATE ON "saas_plans"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "saas_plan_id" varchar(26);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "organizations" ADD CONSTRAINT "organizations_saas_plan_id_saas_plans_id_fk"
    FOREIGN KEY ("saas_plan_id") REFERENCES "public"."saas_plans"("id")
    ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Empty on a fresh database, and the link for every organization whose label
-- already matches a catalogue code on one that is not.
UPDATE "organizations" o
   SET "saas_plan_id" = p."id"
  FROM "saas_plans" p
 WHERE p."code" = o."plan"
   AND p."deleted_at" IS NULL
   AND o."saas_plan_id" IS NULL;
