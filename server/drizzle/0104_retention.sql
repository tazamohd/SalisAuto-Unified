-- V5-04 (P0-16): data retention — the policy per data class, the record of
-- each run, and the ledger that makes the job idempotent.
--
-- Four tables, and the design turns on two of them.
--
-- `retention_policies` holds one policy per (tenant, data class). The class
-- vocabulary is the contract's `DATA_CLASSES`, not a database enum: a class
-- added to the taxonomy must not need a migration to be usable. What IS pinned
-- here is the half that matters — the classes the law requires us to keep
-- (tax invoices, the accounting ledger, the audit trail, the evidence of a
-- consent) cannot carry a policy at all. That rule is enforced in three
-- places: the contract refuses the class, the route answers 422, and the CHECK
-- below refuses the row. Three layers for one rule, because the failure it
-- prevents — a tenant quietly erasing a statutory record — is not one anybody
-- can put back.
--
-- No retention PERIOD is created here, and none is defaulted. `retention_months`
-- is nullable with no default, `enabled` defaults to false, and
-- `counsel_confirmed_at` starts null; the job acts only when all three say so.
-- The periods Saudi PDPL, the tax regulation and the companies law actually
-- require are a legal question this repository cannot answer, and a number
-- shipped as a default would be read as advice. The open questions are in
-- `docs/gov-access/pdpl-retention.md`.
--
-- `retention_erasures` is where idempotency lives, in the database rather than
-- in the job's control flow: one row per (class, source row) under a unique
-- index, and every eraser's candidate query excludes rows that already have an
-- entry. A replayed or concurrent run therefore inserts nothing and anonymises
-- nothing. The same table is the archive — for `action = 'archive'`, `snapshot`
-- carries the whole source row as it was before anonymisation, which is what
-- makes `archive` honestly different from `anonymise` rather than a second word
-- for it. For `anonymise` the snapshot must be null, and a CHECK pins that
-- correspondence: without it the table could drift into holding a copy of data
-- a tenant believes was anonymised.
--
-- Nothing here deletes a row. A row that vanished could not be shown to have
-- been handled, and the figures built on it (how many jobs, what revenue)
-- would move when a retention policy ran.
--
-- Policy style is 0102's, which is 0078's wrapped-call form applied by 0086:
-- every app_*() is wrapped in a scalar subquery so PostgreSQL evaluates it
-- once per statement instead of once per row (tests/rls-initplan.test.ts
-- checks this). `self` and `external` are denied outright on all four tables:
-- retention is an owner-level administrative concern gated on the `admin`
-- module, which no portal or supplier role holds, so a customer login reads no
-- policy, no run and no ledger row.

CREATE TABLE IF NOT EXISTS "retention_policies" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"data_class" varchar(48) NOT NULL,
	"retention_months" integer,
	"action" varchar(16) DEFAULT 'anonymise' NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"counsel_confirmed_at" timestamp with time zone,
	"counsel_confirmed_by" varchar(26),
	"counsel_note" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "retention_runs" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"trigger" varchar(16) NOT NULL,
	"status" varchar(16) NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"rows_anonymised" integer DEFAULT 0 NOT NULL,
	"rows_archived" integer DEFAULT 0 NOT NULL,
	"classes_acted" integer DEFAULT 0 NOT NULL,
	"classes_skipped" integer DEFAULT 0 NOT NULL,
	"classes_failed" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "retention_run_items" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"run_id" varchar(26) NOT NULL,
	"data_class" varchar(48) NOT NULL,
	"action" varchar(16),
	"rows_affected" integer DEFAULT 0 NOT NULL,
	"skip_reason" varchar(32),
	"error" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "retention_erasures" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"data_class" varchar(48) NOT NULL,
	"source_table" varchar(64) NOT NULL,
	"source_id" varchar(26) NOT NULL,
	"action" varchar(16) NOT NULL,
	"run_id" varchar(26) NOT NULL,
	"erased_at" timestamp with time zone DEFAULT now() NOT NULL,
	"snapshot" jsonb
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "retention_policies" ADD CONSTRAINT "retention_policies_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "retention_runs" ADD CONSTRAINT "retention_runs_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "retention_run_items" ADD CONSTRAINT "retention_run_items_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "retention_erasures" ADD CONSTRAINT "retention_erasures_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- One policy per class per tenant: a class cannot carry two periods.
CREATE UNIQUE INDEX IF NOT EXISTS "retention_policies_org_class_idx"
  ON "retention_policies" ("org_id","data_class");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "retention_runs_org_started_idx"
  ON "retention_runs" ("org_id","started_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "retention_run_items_run_idx"
  ON "retention_run_items" ("org_id","run_id");
--> statement-breakpoint
-- One item per class per run: a replayed write cannot double-report.
CREATE UNIQUE INDEX IF NOT EXISTS "retention_run_items_run_class_idx"
  ON "retention_run_items" ("org_id","run_id","data_class");
--> statement-breakpoint
-- The idempotency guarantee: one ledger row per (class, source row), so a
-- replayed or concurrent run inserts nothing rather than anonymising twice.
CREATE UNIQUE INDEX IF NOT EXISTS "retention_erasures_once_idx"
  ON "retention_erasures" ("org_id","data_class","source_table","source_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "retention_erasures_run_idx"
  ON "retention_erasures" ("org_id","run_id");
--> statement-breakpoint
-- The exempt classes, named where SQL can see them. These are the records the
-- law requires us to keep, and no policy may exist for one. The list is the
-- `exempt: true` half of the contract's `DATA_CLASSES`, and
-- tests/retention.test.ts asserts the two lists are identical rather than
-- merely similar — a class that became exempt in the contract but not here
-- would be settable in the database.
DO $$ BEGIN
  ALTER TABLE "retention_policies" ADD CONSTRAINT "retention_policies_not_exempt_check"
    CHECK (data_class NOT IN ('marketing_consent','audit_trail','tax_invoice','accounting_ledger'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The action vocabulary, pinned where the contract pins it (`RETENTION_ACTIONS`).
-- Deletion is deliberately not a value: see the file header.
DO $$ BEGIN
  ALTER TABLE "retention_policies" ADD CONSTRAINT "retention_policies_action_check"
    CHECK (action IN ('anonymise','archive'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A period outside these bounds is a typo, not a policy. Bounds, not advice:
-- the shipped state is still no period at all.
DO $$ BEGIN
  ALTER TABLE "retention_policies" ADD CONSTRAINT "retention_policies_months_check"
    CHECK (retention_months IS NULL OR (retention_months >= 1 AND retention_months <= 600));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A confirmation nobody is named for cannot be relied on later, and a named
-- confirmer with no time is not a confirmation.
DO $$ BEGIN
  ALTER TABLE "retention_policies" ADD CONSTRAINT "retention_policies_counsel_check"
    CHECK ((counsel_confirmed_at IS NULL) = (counsel_confirmed_by IS NULL));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "retention_runs" ADD CONSTRAINT "retention_runs_trigger_check"
    CHECK (trigger IN ('schedule','manual'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "retention_runs" ADD CONSTRAINT "retention_runs_status_check"
    CHECK (status IN ('completed','failed'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- An item either acted or was skipped with a named reason, never both and
-- never neither: a run that reported "0 rows" with no reason is
-- indistinguishable from a job that is quietly broken.
DO $$ BEGIN
  ALTER TABLE "retention_run_items" ADD CONSTRAINT "retention_run_items_outcome_check"
    CHECK (
      (skip_reason IS NOT NULL AND action IS NULL AND rows_affected = 0)
      OR (skip_reason IS NULL AND action IS NOT NULL)
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- An error belongs to the one reason that means an error: `failed`. Without
-- this a class that raised could be filed under `nothing_due`, which reads as
-- "the policy ran and found nothing" — the opposite of what happened.
DO $$ BEGIN
  ALTER TABLE "retention_run_items" ADD CONSTRAINT "retention_run_items_error_check"
    CHECK ((error IS NOT NULL) = (skip_reason = 'failed'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "retention_run_items" ADD CONSTRAINT "retention_run_items_skip_reason_check"
    CHECK (skip_reason IS NULL OR skip_reason IN (
      'exempt','no_policy','disabled','no_period','counsel_not_confirmed','nothing_due','failed'
    ));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "retention_erasures" ADD CONSTRAINT "retention_erasures_action_check"
    CHECK (action IN ('anonymise','archive'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The snapshot corresponds to the action: `archive` keeps the row it replaced,
-- `anonymise` must not. Without this the ledger could drift into holding a
-- copy of data a tenant believes was anonymised — the one failure that would
-- make the whole feature a lie.
DO $$ BEGIN
  ALTER TABLE "retention_erasures" ADD CONSTRAINT "retention_erasures_snapshot_check"
    CHECK ((action = 'archive') = (snapshot IS NOT NULL));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Row-level security, the wrapped call form 0078 settled and 0086 applied.
ALTER TABLE "retention_policies" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "retention_policies" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "retention_policies" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
-- Retention is organization-wide, never per branch: a policy is the tenant's
-- single answer for a data class, and `branch_id` is always null on these
-- rows. The branch predicate is written anyway, in the same shape every other
-- table carries, so a branch-scoped administrator reads the org's policy
-- (branch_id IS NULL admits it) rather than an empty list.
CREATE POLICY r_branch ON "retention_policies" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "retention_policies" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "retention_policies" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER retention_policies_bump_version BEFORE UPDATE ON "retention_policies"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "retention_runs" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "retention_runs" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "retention_runs" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "retention_runs" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "retention_runs" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "retention_runs" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER retention_runs_bump_version BEFORE UPDATE ON "retention_runs"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "retention_run_items" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "retention_run_items" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "retention_run_items" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "retention_run_items" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "retention_run_items" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "retention_run_items" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER retention_run_items_bump_version BEFORE UPDATE ON "retention_run_items"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "retention_erasures" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "retention_erasures" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "retention_erasures" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "retention_erasures" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "retention_erasures" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "retention_erasures" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
-- Append-only, for the reason `audit_log` and `marketing_consent_records` are:
-- a ledger that can be edited is not evidence that anything was erased, and an
-- archive that can be edited is not an archive. The grants in
-- `scripts/migrate.ts` withhold UPDATE and DELETE from the application role;
-- this trigger states the same intent in the database, so it holds for any
-- role, including the table owner.
CREATE OR REPLACE FUNCTION retention_erasures_append_only() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog
AS $$
BEGIN
  RAISE EXCEPTION 'retention_erasures is append-only: % is refused', TG_OP
    USING ERRCODE = 'restrict_violation';
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS retention_erasures_no_update ON "retention_erasures";
--> statement-breakpoint
CREATE TRIGGER retention_erasures_no_update BEFORE UPDATE OR DELETE ON "retention_erasures"
  FOR EACH ROW EXECUTE FUNCTION retention_erasures_append_only();
--> statement-breakpoint
DROP TRIGGER IF EXISTS retention_erasures_no_truncate ON "retention_erasures";
--> statement-breakpoint
CREATE TRIGGER retention_erasures_no_truncate BEFORE TRUNCATE ON "retention_erasures"
  FOR EACH STATEMENT EXECUTE FUNCTION retention_erasures_append_only();
