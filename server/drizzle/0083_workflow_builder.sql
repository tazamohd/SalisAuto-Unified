-- Workflow Builder (D-WorkflowBuilder) — the defined workflows, as
-- `/workflow-builder` lists them: one row per workflow, with its status and
-- run count as the API holds them.
--
-- Read-only through the generic router (like `branches` before 0053):
-- definitions are authored by a future designer flow, so there is no writer
-- and no status CHECK here — a CHECK the contract does not pin would refuse
-- rows nothing can explain. `status` (`draft` → `active` → `archived`) is
-- descriptive until writes exist. `steps` is schemaless by design: the canvas
-- has no fixed step shape yet, and a shape invented here would refuse the
-- designs the future flow produces. `run_count` stays 0 until a runner exists
-- to increment it; a 0 that means "never run" is honest, a invented count
-- would not be.

CREATE TABLE IF NOT EXISTS "workflow_builder" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"title" varchar(200) NOT NULL,
	"name_ar" varchar(200),
	"description" text,
	"steps" jsonb NOT NULL DEFAULT '[]'::jsonb,
	"status" varchar(32) NOT NULL DEFAULT 'draft',
	"run_count" integer NOT NULL DEFAULT 0
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "workflow_builder" ADD CONSTRAINT "workflow_builder_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "workflow_builder_org_idx" ON "workflow_builder" ("org_id","branch_id");
--> statement-breakpoint
-- RLS, the same three policies as 0037: tenant isolation permissive, branch
-- narrowing restrictive, and `self` denied outright — no customer portal role
-- holds a grant on the `aiadmin` module, so a customer reads no definitions.
ALTER TABLE "workflow_builder" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "workflow_builder" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "workflow_builder" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "workflow_builder" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "workflow_builder" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER workflow_builder_bump_version BEFORE UPDATE ON "workflow_builder"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
