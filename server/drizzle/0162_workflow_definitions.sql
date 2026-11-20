CREATE TABLE "workflow_definitions" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"name" varchar(200) NOT NULL,
	"description" text,
	"status" varchar(16) DEFAULT 'Draft' NOT NULL,
	"definition" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "workflow_definitions" ADD CONSTRAINT "workflow_definitions_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "workflow_definitions_org_idx" ON "workflow_definitions" USING btree ("org_id","branch_id");--> statement-breakpoint
-- D-26: the Workflow Builder's canvas-document store, beside the runnable
-- chains in workflow_builder (0083/0124). `definition` is deliberately
-- schemaless jsonb: the canvas has no fixed step shape, and the contract this
-- table serves (tests/workflow-definitions.test.ts) is that a saved document
-- round-trips exactly. Nothing executes a row here, so rows may be deleted.
--
--                                                            row security
--
-- The discipline since 0001/0010/0014, in the wrapped call form 0078 settled
-- and 0086 applied everywhere: ENABLE + FORCE, `p_tenant` permissive,
-- `r_branch` restrictive, `r_self` denying a self-scoped login outright and
-- `r_external` denying supplier logins — a workflow drawing is the
-- organization's configuration and no portal has business reading it.
CREATE TRIGGER workflow_definitions_bump_version BEFORE UPDATE ON "workflow_definitions"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "workflow_definitions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "workflow_definitions" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "workflow_definitions" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "workflow_definitions" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "workflow_definitions" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "workflow_definitions" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
