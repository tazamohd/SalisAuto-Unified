-- HR: employee cost breakdown.
--
-- What one employee costs the workshop each month, built from HR's Cost
-- Breakdown sheet: allowances, the two Labour Law provisions (leave salary,
-- end of service), yearly or two-yearly costs spread over the months they
-- cover (air ticket, medical insurance, iqama, work permit, visa) and monthly
-- government fees (GOSI, Nitaqat, Ajeer), plus an overhead and markup that turn
-- the cost into a monthly billing rate.
--
-- Two tables:
--
--   employee_cost_profiles — one row per employee: nationality, leave days
--     (null = the Labour Law default), overhead and markup.
--   employee_cost_lines    — the employee's lines. `PUT /employees/:id/
--     cost-breakdown` replaces the whole set: the old lines are soft-deleted
--     and the new ones inserted in one transaction, under the profile's
--     version check.
--
-- The basic salary is not stored here: it is `employees.salary_halalas`, so
-- payroll and the breakdown read one figure. Monthly amounts and totals are
-- never stored either: they are worked out on read by `computeCostBreakdown`
-- (`packages/contract/src/rules/employee-cost.ts`), so a change of salary or
-- of length of service moves the provisions without a rewrite.
--
-- Money is bigint halalas. The CHECKs mirror the zod refinements in
-- `packages/contract/src/entities/employee-cost.ts`.
--
-- Row security, the 0165 shape (0085/0086 discipline): ENABLE + FORCE,
-- `p_tenant` permissive, `r_branch` restrictive, every `app_*()` a scalar
-- subquery. Cost data is HR's: `r_own`, `r_self` and `r_external` deny the
-- technician, customer/fleet and supplier scopes outright — unlike
-- `employees`, a technician does not read even their own row here.

CREATE TABLE IF NOT EXISTS "employee_cost_profiles" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"employee_id" varchar(26) NOT NULL,
	"nationality" varchar(12) DEFAULT 'non_saudi' NOT NULL,
	"annual_leave_days" smallint,
	"overhead_halalas" bigint DEFAULT 0 NOT NULL,
	"markup_basis_points" integer DEFAULT 0 NOT NULL,
	"notes" text,
	CONSTRAINT "employee_cost_profiles_nationality_check"
	  CHECK ("nationality" IN ('saudi','non_saudi')),
	CONSTRAINT "employee_cost_profiles_leave_days_check"
	  CHECK ("annual_leave_days" IS NULL OR "annual_leave_days" BETWEEN 21 AND 60),
	CONSTRAINT "employee_cost_profiles_overhead_check"
	  CHECK ("overhead_halalas" >= 0),
	CONSTRAINT "employee_cost_profiles_markup_check"
	  CHECK ("markup_basis_points" BETWEEN 0 AND 100000)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "employee_cost_lines" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"employee_id" varchar(26) NOT NULL,
	"code" varchar(24) NOT NULL,
	"label" varchar(120) NOT NULL,
	"label_ar" varchar(120),
	"category" varchar(16) NOT NULL,
	"basis" varchar(20) NOT NULL,
	"amount_halalas" bigint DEFAULT 0 NOT NULL,
	"period_months" smallint,
	"rate_basis_points" integer,
	"in_wage_base" boolean DEFAULT false NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "employee_cost_lines_code_check"
	  CHECK ("code" IN ('HOUSING','TRANSPORT','FOOD','OTHER_ALLOWANCE','LEAVE_SALARY','END_OF_SERVICE',
	                    'AIR_TICKET','MEDICAL','IQAMA','WORK_PERMIT','GOSI','NITAQAT','AJEER','VISA','CUSTOM')),
	CONSTRAINT "employee_cost_lines_category_check"
	  CHECK ("category" IN ('allowance','provision','benefit','government','other')),
	CONSTRAINT "employee_cost_lines_basis_check"
	  CHECK ("basis" IN ('monthly','amortised','leave_provision','eos_provision','percent_of_wage')),
	CONSTRAINT "employee_cost_lines_amount_check"
	  CHECK ("amount_halalas" >= 0),
	-- An amortised cost says how many months it covers; nothing else does.
	CONSTRAINT "employee_cost_lines_period_check"
	  CHECK (("basis" = 'amortised') = ("period_months" IS NOT NULL)
	         AND ("period_months" IS NULL OR "period_months" BETWEEN 1 AND 60)),
	-- A percentage line has a rate; nothing else does.
	CONSTRAINT "employee_cost_lines_rate_check"
	  CHECK (("basis" = 'percent_of_wage') = ("rate_basis_points" IS NOT NULL)
	         AND ("rate_basis_points" IS NULL OR "rate_basis_points" BETWEEN 0 AND 10000)),
	-- Provisions and percentages are worked out from the wage.
	CONSTRAINT "employee_cost_lines_derived_amount_check"
	  CHECK ("basis" IN ('monthly','amortised') OR "amount_halalas" = 0),
	-- Only a fixed monthly amount can be part of the wage the others use.
	CONSTRAINT "employee_cost_lines_wage_base_check"
	  CHECK (NOT "in_wage_base" OR "basis" = 'monthly')
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "employee_cost_profiles" ADD CONSTRAINT "employee_cost_profiles_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "employee_cost_profiles" ADD CONSTRAINT "employee_cost_profiles_employee_fk"
    FOREIGN KEY ("org_id","employee_id") REFERENCES "public"."employees"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "employee_cost_lines" ADD CONSTRAINT "employee_cost_lines_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "employee_cost_lines" ADD CONSTRAINT "employee_cost_lines_employee_fk"
    FOREIGN KEY ("org_id","employee_id") REFERENCES "public"."employees"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "employee_cost_profiles_org_employee_idx"
  ON "employee_cost_profiles" ("org_id","employee_id");
--> statement-breakpoint
-- Each standard line at most once per employee; any number of CUSTOM lines.
CREATE UNIQUE INDEX IF NOT EXISTS "employee_cost_lines_org_employee_code_idx"
  ON "employee_cost_lines" ("org_id","employee_id","code")
  WHERE "code" <> 'CUSTOM' AND "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "employee_cost_lines_employee_idx"
  ON "employee_cost_lines" ("org_id","employee_id","sort");
--> statement-breakpoint
CREATE TRIGGER employee_cost_profiles_bump_version BEFORE UPDATE ON "employee_cost_profiles"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TRIGGER employee_cost_lines_bump_version BEFORE UPDATE ON "employee_cost_lines"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "employee_cost_profiles" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "employee_cost_profiles" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "employee_cost_profiles" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "employee_cost_profiles" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_own ON "employee_cost_profiles" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "employee_cost_profiles" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "employee_cost_profiles" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
ALTER TABLE "employee_cost_lines" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "employee_cost_lines" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "employee_cost_lines" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "employee_cost_lines" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_own ON "employee_cost_lines" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "employee_cost_lines" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "employee_cost_lines" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
