-- Fiscal periods: one accounting month, and whether the ledger may still move
-- inside it.
--
-- This is the control the finance screens have been missing. `reporting.ts` in
-- the app says so in as many words — the retained-earnings gap is attributed to
-- "the ledger has no period closes" — and until there is one, a VAT return
-- filed in February can be contradicted by an entry posted into January in
-- March, with nothing anywhere recording that it happened.
--
-- A row exists only once someone has acted on a month. There is no seeded
-- calendar: a month nobody has closed is open, and writing twelve rows a year
-- per organization to state the default would mean every chart carries a table
-- of facts that are all `open`. `readPeriodStatus` in
-- `server/src/accounting/periods.ts` is the single place that reads a missing
-- row as open, and `GET /accounting/periods` presents months with no row the
-- same way.
--
-- One lock, not two. Odoo carries an all-users lock date and an advisors lock
-- date; the second answers "may this particular role still post into March?",
-- which the permission matrix answers already, and two dates that disagree are
-- a support call. Locking and unlocking are both `accounting:a`; posting is
-- `accounting:c`, so the two authorities can be held by different people
-- without inventing a permission the generated RBAC matrix does not have.
--
-- Reopening keeps its reason on the row, not only in `audit_log`. "This month
-- was reopened on 3 March, because …" is the first thing an auditor asks about
-- a figure that moved after a filing, and it should be answerable from the
-- period itself rather than from a log query.
--
-- `branch_id` is null throughout: a period is closed for the books, and the
-- books are the organization's, not a branch's. A NULL-branch row is visible to
-- every branch under `r_branch`, which is what lets a branch-scoped poster in
-- any branch see that January is shut.
--
--                                                            row security
--
-- The discipline since 0001/0010/0014, in the wrapped call form 0078 settled
-- and 0086 applied everywhere: ENABLE + FORCE, `p_tenant` permissive,
-- `r_branch` restrictive, `r_self` denying a self-scoped login outright and
-- `r_external` denying supplier logins — a period lock is the books' own state
-- and no portal has business reading it. `tests/rls-initplan.test.ts` fails on
-- a bare `app_*()` call in a policy body.
CREATE TABLE IF NOT EXISTS "fiscal_periods" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"period" varchar(7) NOT NULL,
	"status" varchar(16) DEFAULT 'open' NOT NULL,
	"note" text,
	"locked_at" timestamp with time zone,
	"locked_by" varchar(26),
	"reopened_at" timestamp with time zone,
	"reopened_by" varchar(26),
	"reopen_reason" text,
	CONSTRAINT "fiscal_periods_period_check"
	  CHECK ("period" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
	CONSTRAINT "fiscal_periods_status_check"
	  CHECK ("status" IN ('open','locked')),
	-- A locked period says when it was locked and by whom; an open one that
	-- was never locked says neither. Without this the table could hold a row
	-- claiming to be locked with no date against it, and the close screen
	-- would have nothing to show beside the month.
	CONSTRAINT "fiscal_periods_locked_stamp_check"
	  CHECK (
	    ("status" = 'locked' AND "locked_at" IS NOT NULL AND "locked_by" IS NOT NULL)
	    OR "status" = 'open'
	  ),
	-- A reopening is three facts or none of them.
	CONSTRAINT "fiscal_periods_reopen_stamp_check"
	  CHECK (
	    num_nonnulls("reopened_at", "reopened_by", "reopen_reason") IN (0, 3)
	  )
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fiscal_periods" ADD CONSTRAINT "fiscal_periods_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- One row per month per organization. This is also the lookup every posting
-- does — `readPeriodStatus` reads exactly one row by (org, period) — so the
-- uniqueness constraint and the hot index are the same index.
CREATE UNIQUE INDEX IF NOT EXISTS "fiscal_periods_org_period_idx"
  ON "fiscal_periods" ("org_id","period");
--> statement-breakpoint
-- The close screen's list: which months are shut, most recent first.
CREATE INDEX IF NOT EXISTS "fiscal_periods_status_idx"
  ON "fiscal_periods" ("org_id","status","period");
--> statement-breakpoint
CREATE TRIGGER fiscal_periods_bump_version BEFORE UPDATE ON "fiscal_periods"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "fiscal_periods" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "fiscal_periods" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "fiscal_periods" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "fiscal_periods" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "fiscal_periods" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "fiscal_periods" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
