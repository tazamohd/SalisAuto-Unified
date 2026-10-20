-- CC-07 (checklist item N14): technician and advisor commissions.
--
-- `commission_rules` is the org's configuration: a rule says who earns
-- (`earner_role`), which invoices qualify (`scope` + `service`/`canned_job_id`),
-- how much (`type`/`rate_bps`/`fixed_halalas`), on what (`base`), and at which
-- invoice state (`trigger`, delivered or paid). `commission_lines` are the
-- derived, immutable rows the payroll statement reads: an accrual is positive,
-- a reversal negative, and one live accrual per (invoice, rule, trigger) is
-- held by a partial unique index.
--
-- `invoice_lines.canned_job_id` is the one small addition to an existing table:
-- the provenance a `canned_job`-scoped rule matches on. It is null for a
-- hand-typed line, so an org with no such rules is unaffected.
--
-- Row-level security: both tables are gated on `hr`, whose holders are all
-- staff scopes (owner, manager, accountant, hr), so `r_self` and `r_external`
-- deny outright. Policies use the wrapped `(SELECT app_*())` form 0078/0087
-- require, so `tests/rls-initplan.test.ts` does not fail.

ALTER TABLE "invoice_lines" ADD COLUMN "canned_job_id" varchar(26);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "invoice_lines_canned_job_idx" ON "invoice_lines" ("org_id","canned_job_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "commission_rules" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"name" varchar(160) NOT NULL,
	"earner_role" varchar(16) NOT NULL,
	"scope" varchar(16) NOT NULL,
	"service" varchar(32),
	"canned_job_id" varchar(26),
	"employee_id" varchar(26),
	"type" varchar(16) NOT NULL,
	"rate_bps" integer,
	"fixed_halalas" bigint,
	"base" varchar(16) NOT NULL,
	"trigger" varchar(16) DEFAULT 'paid' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "commission_rules_earner_role_chk" CHECK ("earner_role" IN ('technician','advisor')),
	CONSTRAINT "commission_rules_scope_chk" CHECK ("scope" IN ('role','service','canned_job')),
	CONSTRAINT "commission_rules_type_chk" CHECK ("type" IN ('percentage','fixed')),
	CONSTRAINT "commission_rules_base_chk" CHECK ("base" IN ('labour','parts','total')),
	CONSTRAINT "commission_rules_trigger_chk" CHECK ("trigger" IN ('delivered','paid')),
	CONSTRAINT "commission_rules_rate_chk" CHECK (
		("type" = 'percentage' AND "rate_bps" IS NOT NULL AND "rate_bps" >= 0 AND "fixed_halalas" IS NULL)
		OR ("type" = 'fixed' AND "fixed_halalas" IS NOT NULL AND "fixed_halalas" >= 0 AND "rate_bps" IS NULL)
	),
	CONSTRAINT "commission_rules_scope_fields_chk" CHECK (
		("scope" = 'role' AND "service" IS NULL AND "canned_job_id" IS NULL)
		OR ("scope" = 'service' AND "service" IS NOT NULL AND "canned_job_id" IS NULL)
		OR ("scope" = 'canned_job' AND "canned_job_id" IS NOT NULL AND "service" IS NULL)
	)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "commission_rules" ADD CONSTRAINT "commission_rules_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "commission_rules" ADD CONSTRAINT "commission_rules_canned_job_id_canned_jobs_id_fk"
    FOREIGN KEY ("canned_job_id") REFERENCES "public"."canned_jobs"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "commission_rules" ADD CONSTRAINT "commission_rules_employee_id_employees_id_fk"
    FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commission_rules_org_idx" ON "commission_rules" ("org_id","active");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commission_rules_canned_job_idx" ON "commission_rules" ("org_id","canned_job_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commission_rules_employee_idx" ON "commission_rules" ("org_id","employee_id");
--> statement-breakpoint
ALTER TABLE "commission_rules" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "commission_rules" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "commission_rules" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "commission_rules" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "commission_rules" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "commission_rules" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER commission_rules_bump_version BEFORE UPDATE ON "commission_rules"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "commission_lines" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"commission_rule_id" varchar(26) NOT NULL,
	"invoice_id" varchar(26) NOT NULL,
	"credit_note_id" varchar(26),
	"reverses_line_id" varchar(26),
	"employee_id" varchar(26) NOT NULL,
	"employee_name" varchar(200) NOT NULL,
	"period" varchar(7) NOT NULL,
	"base_kind" varchar(16) NOT NULL,
	"base_amount_halalas" bigint NOT NULL,
	"type" varchar(16) NOT NULL,
	"rate_bps" integer,
	"fixed_halalas" bigint,
	"amount_halalas" bigint NOT NULL,
	"status" varchar(16) DEFAULT 'accrued' NOT NULL,
	"trigger" varchar(16) NOT NULL,
	"earned_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "commission_lines_status_chk" CHECK ("status" IN ('accrued','reversed')),
	CONSTRAINT "commission_lines_base_kind_chk" CHECK ("base_kind" IN ('labour','parts','total')),
	CONSTRAINT "commission_lines_type_chk" CHECK ("type" IN ('percentage','fixed')),
	CONSTRAINT "commission_lines_trigger_chk" CHECK ("trigger" IN ('delivered','paid'))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "commission_lines" ADD CONSTRAINT "commission_lines_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "commission_lines" ADD CONSTRAINT "commission_lines_commission_rule_id_commission_rules_id_fk"
    FOREIGN KEY ("commission_rule_id") REFERENCES "public"."commission_rules"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "commission_lines" ADD CONSTRAINT "commission_lines_invoice_id_invoices_id_fk"
    FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "commission_lines" ADD CONSTRAINT "commission_lines_credit_note_id_credit_notes_id_fk"
    FOREIGN KEY ("credit_note_id") REFERENCES "public"."credit_notes"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "commission_lines" ADD CONSTRAINT "commission_lines_reverses_line_id_commission_lines_id_fk"
    FOREIGN KEY ("reverses_line_id") REFERENCES "public"."commission_lines"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "commission_lines" ADD CONSTRAINT "commission_lines_employee_id_employees_id_fk"
    FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commission_lines_invoice_idx" ON "commission_lines" ("org_id","invoice_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commission_lines_employee_period_idx" ON "commission_lines" ("org_id","employee_id","period");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commission_lines_rule_idx" ON "commission_lines" ("org_id","commission_rule_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "commission_lines_once_accrued_idx"
  ON "commission_lines" ("invoice_id","commission_rule_id","trigger")
  WHERE "status" = 'accrued' AND "deleted_at" IS NULL;
--> statement-breakpoint
ALTER TABLE "commission_lines" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "commission_lines" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "commission_lines" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "commission_lines" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "commission_lines" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "commission_lines" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER commission_lines_bump_version BEFORE UPDATE ON "commission_lines"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
