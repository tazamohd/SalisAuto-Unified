-- NextGen Technologies (F-203) — the pipeline innovations this product tracks,
-- as `/next-gen-technologies` lists them: one row per technology, from concept
-- to fully integrated, with the record count the register holds for it.
--
-- Read-only through the generic router (like `branches` before 0053): rows are
-- curated by a future administration flow, so there is no writer and no status
-- CHECK here — a CHECK the contract does not pin would refuse rows nothing can
-- explain. `status` and `integration_status` are descriptive until writes exist.
-- Same-org links are not applicable: this register references nothing.

CREATE TABLE IF NOT EXISTS "next_gen_technologies" (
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
	"name_ar" varchar(200),
	"category" varchar(64),
	"status" varchar(32) NOT NULL DEFAULT 'concept',
	"record_count" integer NOT NULL DEFAULT 0,
	"integration_status" varchar(32) NOT NULL DEFAULT 'planning'
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "next_gen_technologies" ADD CONSTRAINT "next_gen_technologies_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "next_gen_technologies_org_idx" ON "next_gen_technologies" ("org_id","branch_id");
--> statement-breakpoint
-- RLS, the same three policies as 0037: tenant isolation permissive, branch
-- narrowing restrictive, and `self` denied outright — no customer portal role
-- holds a grant on the `ai` module, so a customer reads no register rows.
ALTER TABLE "next_gen_technologies" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "next_gen_technologies" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "next_gen_technologies" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "next_gen_technologies" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "next_gen_technologies" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER next_gen_technologies_bump_version BEFORE UPDATE ON "next_gen_technologies"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
