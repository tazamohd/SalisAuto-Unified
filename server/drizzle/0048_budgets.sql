-- Budgets (BLK-013 wave 2, pack AA — Budget-Management). A planned amount for
-- one chart-of-accounts account over one period. Only the plan is stored; the
-- actual it is compared against is derived from posted journal_lines on the
-- same account and period whenever it is read, so the two can never drift.
--
-- Money is bigint halalas; timestamps are timestamptz. The status lifecycle
-- (draft -> submitted -> approved -> closed, submitted -> draft to return one)
-- is BUDGET_TRANSITIONS in @salis/contract, enforced by routes/budgets.ts; the
-- CHECK below only keeps the column inside the known set.
CREATE TABLE IF NOT EXISTS "budgets" (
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
	"account_id" varchar(26) NOT NULL,
	"account_code" varchar(24) NOT NULL,
	"period_start" date NOT NULL,
	"period_end" date NOT NULL,
	"amount_halalas" bigint NOT NULL,
	"status" varchar(16) DEFAULT 'draft' NOT NULL,
	"notes" text,
	"submitted_by" varchar(26),
	"submitted_at" timestamp with time zone,
	"approved_by" varchar(26),
	"approved_at" timestamp with time zone,
	"closed_by" varchar(26),
	"closed_at" timestamp with time zone,
	CONSTRAINT "budgets_amount_positive" CHECK ("amount_halalas" > 0),
	CONSTRAINT "budgets_period_order" CHECK ("period_end" >= "period_start"),
	CONSTRAINT "budgets_status_known" CHECK ("status" IN ('draft','submitted','approved','closed'))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "budgets" ADD CONSTRAINT "budgets_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "budgets_org_code_idx" ON "budgets" ("org_id","code");
--> statement-breakpoint
-- One budget per account per period: a second plan for the same account and
-- the same dates would make "budget vs actual" ambiguous.
CREATE UNIQUE INDEX IF NOT EXISTS "budgets_org_account_period_idx" ON "budgets" ("org_id","account_code","period_start","period_end");
--> statement-breakpoint
-- RLS written out literally rather than in a DO $$ loop (see 0025): the docs
-- coverage check reads these statements as text. Tenant isolation permissive
-- (platform sees all, everyone else only their own org); branch narrowing
-- restrictive (budgets are organization-owned, so branch_id is null and every
-- branch sees them); `self` — a customer on the portal — and `external` — a
-- supplier — denied outright: an organization's plans are none of theirs.
--> statement-breakpoint
ALTER TABLE "budgets" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "budgets" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "budgets" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "budgets" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "budgets" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "budgets" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
--> statement-breakpoint
CREATE TRIGGER budgets_bump_version BEFORE UPDATE ON "budgets"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
