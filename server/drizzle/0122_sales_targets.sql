-- Sales targets (V5-10 — Sales Management). A revenue goal for the
-- organization over one period. Only the goal is stored; the achievement it
-- is compared against is derived from non-draft invoices over the same period
-- whenever it is read (routes/sales-targets.ts), so the two can never drift —
-- the same plan-vs-actual discipline as budgets (0067).
--
-- Money is bigint halalas; timestamps are timestamptz. Organization-owned, so
-- branch_id is null and every branch sees the target; a branch-scoped reader's
-- achievement is its own branch's invoices under RLS, which the route labels.
CREATE TABLE IF NOT EXISTS "sales_targets" (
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
	"period_start" date NOT NULL,
	"period_end" date NOT NULL,
	"target_halalas" bigint NOT NULL,
	"notes" text,
	CONSTRAINT "sales_targets_amount_positive" CHECK ("target_halalas" > 0),
	CONSTRAINT "sales_targets_period_order" CHECK ("period_end" >= "period_start")
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "sales_targets" ADD CONSTRAINT "sales_targets_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "sales_targets_org_code_idx" ON "sales_targets" ("org_id","code");
--> statement-breakpoint
-- One target per organization per period: a second goal for the same dates
-- would make "target vs achievement" ambiguous.
CREATE UNIQUE INDEX IF NOT EXISTS "sales_targets_org_period_idx" ON "sales_targets" ("org_id","period_start","period_end");
--> statement-breakpoint
-- RLS written out literally rather than in a DO $$ loop (see 0025): the docs
-- coverage check reads these statements as text. Tenant isolation permissive
-- (platform sees all, everyone else only their own org); branch narrowing
-- restrictive (targets are organization-owned, so branch_id is null and every
-- branch sees them); `self` — a customer on the portal — and `external` — a
-- supplier — denied outright: an organization's sales plans are none of theirs.
--> statement-breakpoint
ALTER TABLE "sales_targets" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "sales_targets" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "sales_targets" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "sales_targets" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "sales_targets" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "sales_targets" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
--> statement-breakpoint
CREATE TRIGGER sales_targets_bump_version BEFORE UPDATE ON "sales_targets"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
