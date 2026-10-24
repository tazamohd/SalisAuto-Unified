-- 0122_sales_targets wrote its four RLS policies with bare app_scope()/
-- app_org()/app_branch() calls. 0078 rewrote every policy to wrap those in
-- (SELECT app_x()) so PostgreSQL evaluates them once as an InitPlan rather
-- than once per row, and tests/rls-initplan.test.ts enforces it — so main's
-- own guard has been red on sales_targets since 0122 landed. This recreates
-- the same four policies, unchanged in meaning, in the wrapped form. 0122 is
-- applied history and stays untouched.
DROP POLICY IF EXISTS p_tenant ON "sales_targets";--> statement-breakpoint
DROP POLICY IF EXISTS r_branch ON "sales_targets";--> statement-breakpoint
DROP POLICY IF EXISTS r_self ON "sales_targets";--> statement-breakpoint
DROP POLICY IF EXISTS r_external ON "sales_targets";--> statement-breakpoint
CREATE POLICY p_tenant ON "sales_targets" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));--> statement-breakpoint
CREATE POLICY r_branch ON "sales_targets" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  );--> statement-breakpoint
CREATE POLICY r_self ON "sales_targets" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');--> statement-breakpoint
CREATE POLICY r_external ON "sales_targets" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
