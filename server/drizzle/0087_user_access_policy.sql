CREATE TABLE "org_access_policy" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26) NOT NULL,
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"access_model" varchar(16) DEFAULT 'role' NOT NULL,
	"branch_confinement" varchar(16) DEFAULT 'off' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_access_grants" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26) NOT NULL,
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"user_id" varchar(26) NOT NULL,
	"module" varchar(32) NOT NULL,
	"actions" varchar(6) DEFAULT '' NOT NULL,
	"reason" text
);
--> statement-breakpoint
ALTER TABLE "org_access_policy" ADD CONSTRAINT "org_access_policy_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_access_grants" ADD CONSTRAINT "user_access_grants_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "org_access_policy_org_idx" ON "org_access_policy" USING btree ("org_id") WHERE "org_access_policy"."deleted_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "user_access_grants_org_user_module_idx" ON "user_access_grants" USING btree ("org_id","user_id","module") WHERE "user_access_grants"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX "user_access_grants_user_idx" ON "user_access_grants" USING btree ("org_id","user_id");--> statement-breakpoint
-- Row-level security for the two access-policy tables.
--
-- Both take the shape 0085 settled on for `rbac_matrix`, and for the same
-- reason: these tables are *read by the authorization path itself*, through the
-- requesting principal's own RLS transaction. A policy that hides a row from
-- the principal does not harden anything — it blinds the resolver, which then
-- falls back to a default. For `org_access_policy` that default is
-- `role`/`off`, so a read denial would silently switch a tenant's branch
-- confinement *off* for exactly the principals it was meant to confine. The
-- denial has to live on the write side, where it cannot fail open.
--
-- So: every scope may read, no narrow scope may write. `self` (a customer) and
-- `external` (a supplier) are refused writes by policy as well as by the
-- route's static `admin` gate, which is the belt the braces are checked
-- against in `tests/portal-supplier.test.ts`.
--
-- `branch_id IS NULL` in r_branch is what makes these org-owned rows visible to
-- a branch-scoped user. Both tables are organization configuration; neither
-- carries a branch.
--
-- Every `app_*()` call is a scalar subquery, per 0078 / DEF-012: PostgreSQL
-- evaluates `(SELECT app_scope())` once as an InitPlan instead of once per
-- row, and `tests/rls-initplan.test.ts` fails any policy that calls one bare.

ALTER TABLE "org_access_policy" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "org_access_policy" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY p_tenant ON "org_access_policy" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));--> statement-breakpoint
CREATE POLICY r_branch ON "org_access_policy" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  );--> statement-breakpoint
CREATE POLICY r_self ON "org_access_policy" AS RESTRICTIVE FOR ALL
  USING (true)
  WITH CHECK ((SELECT app_scope()) <> 'self');--> statement-breakpoint
CREATE POLICY r_external ON "org_access_policy" AS RESTRICTIVE FOR ALL
  USING (true)
  WITH CHECK ((SELECT app_scope()) <> 'external');--> statement-breakpoint

ALTER TABLE "user_access_grants" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "user_access_grants" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY p_tenant ON "user_access_grants" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));--> statement-breakpoint
CREATE POLICY r_branch ON "user_access_grants" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  );--> statement-breakpoint
CREATE POLICY r_self ON "user_access_grants" AS RESTRICTIVE FOR ALL
  USING (true)
  WITH CHECK ((SELECT app_scope()) <> 'self');--> statement-breakpoint
CREATE POLICY r_external ON "user_access_grants" AS RESTRICTIVE FOR ALL
  USING (true)
  WITH CHECK ((SELECT app_scope()) <> 'external');
