-- Dashboard Widgets (BLK-004). `DashboardWidgets.tsx` showed nine hand-picked
-- widgets with a hardcoded `enabled` flag and `position`, identical for every
-- org. The widget catalog itself stays static product content in the app --
-- there is no per-org invention to make there -- but which widgets an org has
-- turned off, and in what order, needs somewhere real to live. This is that:
-- one row per (org, widget key) an org has customized, `enabled`/`position`
-- writable through the generic router. A widget with no row here shows the
-- catalog's own default (enabled, catalog order). Same universal columns,
-- RLS + version-bump discipline every tenant table gets since 0001/0010:
-- tenant isolation permissive (platform sees all, everyone else their own
-- org), branch narrowing restrictive, self-scope denied outright (a customer
-- portal has no business reading or writing the shop's own dashboard layout).

CREATE TABLE IF NOT EXISTS "dashboard_widget_prefs" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"widget_key" varchar(64) NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"position" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "dashboard_widget_prefs" ADD CONSTRAINT "dashboard_widget_prefs_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "dashboard_widget_prefs_org_widget_idx" ON "dashboard_widget_prefs" ("org_id","widget_key");
--> statement-breakpoint
ALTER TABLE "dashboard_widget_prefs" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "dashboard_widget_prefs" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "dashboard_widget_prefs" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "dashboard_widget_prefs" AS RESTRICTIVE FOR ALL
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
-- Deny-by-default for the `self` scope (0014's discipline). A customer must
-- never see or change the shop's own dashboard layout; there is no self
-- predicate to write, so the answer is a flat refusal rather than a
-- narrowing.
CREATE POLICY r_self ON "dashboard_widget_prefs" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER dashboard_widget_prefs_bump_version BEFORE UPDATE ON "dashboard_widget_prefs"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
