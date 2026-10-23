-- Workflow runs (V5-09) — the runner behind the definitions 0083 recorded.
--
-- 0083 created `workflow_builder` read-only and said why each column stayed
-- unconstrained: "there is no writer and no status CHECK here — a CHECK the
-- contract does not pin would refuse rows nothing can explain", and
-- "`run_count` stays 0 until a runner exists to increment it". Both premises
-- have now changed, and only where they changed does this migration tighten
-- anything:
--
--   * `status` is pinned by `workflowStatus` in @salis/contract and takes
--     writes through the generic router, so the CHECK it was waiting for is
--     added. The table is empty in every environment (nothing seeds it), so
--     no existing row has to be explained away.
--   * `run_count` is incremented by the runner from here on. The column is
--     unchanged; what changes is that the 0 now means "not yet run" rather
--     than "nothing can run".
--
-- `steps` stays `jsonb` with no CHECK, deliberately, for exactly the reason
-- 0083 gave: the canvas may store shapes this runner does not execute, and a
-- CHECK here would refuse them at the door. The contract's `workflowSteps`
-- describes the one shape that runs, and the runner refuses the others by
-- name. Validation of a shape belongs where the shape is interpreted.
--
-- Money is bigint halalas; timestamps are timestamptz.

-- What a definition runs against (`workflowSubjectKind`). NULL means "nothing":
-- a stored drawing that is listed and edited and never starts a run, which is
-- what every row predating this migration is.
ALTER TABLE "workflow_builder" ADD COLUMN IF NOT EXISTS "applies_to" varchar(32);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "workflow_builder" ADD CONSTRAINT "workflow_builder_status_known"
    CHECK ("status" IN ('draft','active','archived'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "workflow_builder" ADD CONSTRAINT "workflow_builder_applies_to_known"
    CHECK ("applies_to" IS NULL OR "applies_to" IN ('requisition'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- One active definition per subject kind per organization. Two would make
-- "which chain approved this requisition" depend on row order, which is the
-- one question a run record exists to answer. Draft and archived definitions
-- are unlimited: only an active one is ever started.
CREATE UNIQUE INDEX IF NOT EXISTS "workflow_builder_active_subject_idx"
  ON "workflow_builder" ("org_id","applies_to")
  WHERE "status" = 'active' AND "applies_to" IS NOT NULL AND "deleted_at" IS NULL;
--> statement-breakpoint

-- One subject walking one definition. `steps_snapshot` is the chain as it stood
-- when the run started: editing or archiving the definition afterwards must not
-- rewrite what a half-decided run is walking, and must not change what an
-- already-decided run says happened. Without the snapshot, a step inserted
-- mid-run would silently un-approve a requisition that had cleared the chain.
CREATE TABLE IF NOT EXISTS "workflow_runs" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"workflow_id" varchar(26) NOT NULL,
	"subject_kind" varchar(32) NOT NULL,
	"subject_id" varchar(26) NOT NULL,
	"subject_reference" varchar(64) NOT NULL,
	"steps_snapshot" jsonb NOT NULL,
	"step_count" integer NOT NULL,
	"current_step" integer NOT NULL DEFAULT 0,
	"status" varchar(16) NOT NULL DEFAULT 'running',
	"amount_halalas" bigint NOT NULL,
	"started_by" varchar(26),
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"settled_at" timestamp with time zone,
	-- No 'cancelled': the only wired subject cannot retract a submission
	-- (`REQUISITION_STATUS_TRANSITIONS` sends `submitted` to `approved` or
	-- `rejected` and nowhere else), so nothing could ever set it. See
	-- `workflowRunStatus` in @salis/contract.
	CONSTRAINT "workflow_runs_status_known" CHECK ("status" IN ('running','approved','rejected')),
	CONSTRAINT "workflow_runs_subject_kind_known" CHECK ("subject_kind" IN ('requisition')),
	CONSTRAINT "workflow_runs_step_count_positive" CHECK ("step_count" > 0),
	-- `current_step` is an index into the snapshot while running, and equals
	-- `step_count` once every step has been decided. It may never point past
	-- the end of the chain.
	CONSTRAINT "workflow_runs_current_step_in_range"
	  CHECK ("current_step" >= 0 AND "current_step" <= "step_count"),
	-- A settled run has a settlement time and a running one does not. The two
	-- are written together or not at all, so "running with a settled_at" — the
	-- state that makes a stuck run look finished — cannot be stored.
	CONSTRAINT "workflow_runs_settled_at_matches_status"
	  CHECK (("status" = 'running') = ("settled_at" IS NULL))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "workflow_runs" ADD CONSTRAINT "workflow_runs_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "workflow_runs" ADD CONSTRAINT "workflow_runs_workflow_id_workflow_builder_id_fk"
    FOREIGN KEY ("workflow_id") REFERENCES "public"."workflow_builder"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- At most one live run per subject. A second would mean two chains deciding one
-- requisition, and the approve route would pick whichever came back first.
CREATE UNIQUE INDEX IF NOT EXISTS "workflow_runs_live_subject_idx"
  ON "workflow_runs" ("org_id","subject_kind","subject_id")
  WHERE "status" = 'running' AND "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "workflow_runs_org_idx"
  ON "workflow_runs" ("org_id","branch_id","status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "workflow_runs_subject_idx"
  ON "workflow_runs" ("org_id","subject_kind","subject_id");
--> statement-breakpoint

-- One row per step of a run, written in full when the run starts: the whole
-- chain is visible — decided and not yet decided — from the first moment,
-- rather than appearing a step at a time. A decision fills in the three
-- `decided_*` columns; it never inserts or deletes a row, so the record of
-- what the chain was cannot drift from the record of what was decided.
CREATE TABLE IF NOT EXISTS "workflow_run_steps" (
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
	"step_index" integer NOT NULL,
	"step_key" varchar(40) NOT NULL,
	"step_title" varchar(200) NOT NULL,
	"approver_role" varchar(32) NOT NULL,
	"decision" varchar(16) NOT NULL DEFAULT 'pending',
	"decided_by" varchar(26),
	"decided_at" timestamp with time zone,
	"reason" text,
	CONSTRAINT "workflow_run_steps_decision_known"
	  CHECK ("decision" IN ('pending','approved','rejected','skipped')),
	CONSTRAINT "workflow_run_steps_step_index_non_negative" CHECK ("step_index" >= 0),
	-- A decided step says who decided it and when; a pending one says neither.
	-- `skipped` is decided by the run ending, not by a person, so it carries a
	-- time and no decider.
	CONSTRAINT "workflow_run_steps_decided_by_matches_decision"
	  CHECK (("decision" IN ('approved','rejected')) = ("decided_by" IS NOT NULL)),
	CONSTRAINT "workflow_run_steps_decided_at_matches_decision"
	  CHECK (("decision" = 'pending') = ("decided_at" IS NULL))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "workflow_run_steps" ADD CONSTRAINT "workflow_run_steps_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "workflow_run_steps" ADD CONSTRAINT "workflow_run_steps_run_id_workflow_runs_id_fk"
    FOREIGN KEY ("run_id") REFERENCES "public"."workflow_runs"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- One row per step index within a run: the snapshot and the decisions are the
-- same list, so a duplicate index would make "step 2" two different things.
CREATE UNIQUE INDEX IF NOT EXISTS "workflow_run_steps_run_index_idx"
  ON "workflow_run_steps" ("run_id","step_index");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "workflow_run_steps_org_idx"
  ON "workflow_run_steps" ("org_id","branch_id");
--> statement-breakpoint
-- RLS for both tables, written out literally rather than in a DO $$ loop (see
-- 0025): the docs coverage check reads these statements as text. Every
-- `app_*()` call is a scalar subquery, the form 0078 established and
-- `tests/rls-initplan.test.ts` enforces — a bare call brings the per-row
-- evaluation cost back on its own table.
--
-- Tenant isolation permissive (platform sees all, everyone else only their own
-- org); branch narrowing restrictive, and these rows do carry a branch — a run
-- inherits its subject's, so a branch-scoped approver sees the runs for the
-- requisitions they can already see, and no others. `self` — a customer on the
-- portal — and `external` — a supplier — denied outright: an organization's
-- internal approval chain is neither's business. A supplier sees purchase
-- orders, never who inside the garage had to sign off on raising one.
ALTER TABLE "workflow_runs" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "workflow_runs" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "workflow_runs" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "workflow_runs" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "workflow_runs" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "workflow_runs" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER workflow_runs_bump_version BEFORE UPDATE ON "workflow_runs"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "workflow_run_steps" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "workflow_run_steps" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "workflow_run_steps" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "workflow_run_steps" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "workflow_run_steps" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "workflow_run_steps" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER workflow_run_steps_bump_version BEFORE UPDATE ON "workflow_run_steps"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
