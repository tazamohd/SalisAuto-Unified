-- Quality Control (F-045) — the final inspections before vehicle delivery, as
-- `/quality-control` lists them: one row per inspected job card, with the
-- outcome and the inspector.
--
-- Read-only through the generic router (like `branches` before 0053):
-- inspections are recorded by a future QC flow, so there is no writer and no
-- status CHECK here — a CHECK the contract does not pin would refuse rows
-- nothing can explain. `status` (`pending` → `passed` / `failed`) is
-- descriptive until writes exist; `passed` mirrors it for the list.
--
-- The job link is enforced by nothing here: `job_cards` carries no
-- UNIQUE (org_id, id) to reference (0037 says why), and adding one belongs in
-- a coordinated migration, not in this one. A future writer will validate it
-- with an RLS-scoped lookup the way `supplierBills` validates its supplier.

CREATE TABLE IF NOT EXISTS "quality_control" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"job_card_id" varchar(26) NOT NULL,
	"status" varchar(32) NOT NULL DEFAULT 'pending',
	"passed" boolean NOT NULL DEFAULT false,
	"inspected_by" varchar(26),
	"inspected_at" timestamp with time zone,
	"notes" text
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "quality_control" ADD CONSTRAINT "quality_control_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "quality_control_org_idx" ON "quality_control" ("org_id","branch_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "quality_control_job_idx" ON "quality_control" ("org_id","job_card_id");
--> statement-breakpoint
-- RLS, the same three policies as 0037: tenant isolation permissive, branch
-- narrowing restrictive, and `self` denied outright — no customer portal role
-- holds a grant on the `jobcards` module, so a customer reads no QC rows.
ALTER TABLE "quality_control" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "quality_control" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "quality_control" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "quality_control" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "quality_control" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER quality_control_bump_version BEFORE UPDATE ON "quality_control"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
