CREATE TABLE "rbac_matrix" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26) NOT NULL,
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"module" varchar(32) NOT NULL,
	"role" varchar(32) NOT NULL,
	"actions" varchar(6) DEFAULT '' NOT NULL
);
--> statement-breakpoint
ALTER TABLE "rbac_matrix" ADD CONSTRAINT "rbac_matrix_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "rbac_matrix_org_module_role_idx" ON "rbac_matrix" USING btree ("org_id","module","role") WHERE "rbac_matrix"."deleted_at" is null;--> statement-breakpoint
ALTER TABLE "rbac_matrix" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "rbac_matrix" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY p_tenant ON "rbac_matrix" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());--> statement-breakpoint
CREATE POLICY r_branch ON "rbac_matrix" AS RESTRICTIVE FOR ALL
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