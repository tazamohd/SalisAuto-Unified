-- Close the global tables that previously had no row-level security.
--
-- plans and system_health remain readable by internal staff scopes. Their
-- writers, and every operation on the other five tables, require platform
-- scope. An unset scope therefore reads nothing and writes nothing. The
-- restrictive self/external policies preserve the deny-by-default invariants
-- enforced by customer-self-scope.test.ts and portal-supplier.test.ts.

ALTER TABLE "plans" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "plans" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
DROP POLICY IF EXISTS p_read ON "plans";
--> statement-breakpoint
CREATE POLICY p_read ON "plans" AS PERMISSIVE FOR SELECT
  USING ((SELECT app_scope()) IN ('all', 'org', 'branch', 'own', 'assigned'));
--> statement-breakpoint
DROP POLICY IF EXISTS p_platform ON "plans";
--> statement-breakpoint
CREATE POLICY p_platform ON "plans" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform')
  WITH CHECK ((SELECT app_scope()) = 'platform');
--> statement-breakpoint
DROP POLICY IF EXISTS r_self ON "plans";
--> statement-breakpoint
CREATE POLICY r_self ON "plans" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
DROP POLICY IF EXISTS r_external ON "plans";
--> statement-breakpoint
CREATE POLICY r_external ON "plans" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

ALTER TABLE "system_health" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "system_health" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
DROP POLICY IF EXISTS p_read ON "system_health";
--> statement-breakpoint
CREATE POLICY p_read ON "system_health" AS PERMISSIVE FOR SELECT
  USING ((SELECT app_scope()) IN ('all', 'org', 'branch', 'own', 'assigned'));
--> statement-breakpoint
DROP POLICY IF EXISTS p_platform ON "system_health";
--> statement-breakpoint
CREATE POLICY p_platform ON "system_health" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform')
  WITH CHECK ((SELECT app_scope()) = 'platform');
--> statement-breakpoint
DROP POLICY IF EXISTS r_self ON "system_health";
--> statement-breakpoint
CREATE POLICY r_self ON "system_health" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
DROP POLICY IF EXISTS r_external ON "system_health";
--> statement-breakpoint
CREATE POLICY r_external ON "system_health" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

-- supplier_applications, otp_challenges, auth_challenges, webhook_events and
-- message_deliveries have no tenant-safe read or write path. Application code
-- reaches them only through withAuthPlane or withControlPlane.
DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'supplier_applications',
    'otp_challenges',
    'auth_challenges',
    'webhook_events',
    'message_deliveries'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', table_name);
    EXECUTE format('DROP POLICY IF EXISTS p_platform ON %I', table_name);
    EXECUTE format(
      'CREATE POLICY p_platform ON %I AS PERMISSIVE FOR ALL USING ((SELECT app_scope()) = ''platform'') WITH CHECK ((SELECT app_scope()) = ''platform'')',
      table_name
    );
    EXECUTE format('DROP POLICY IF EXISTS r_self ON %I', table_name);
    EXECUTE format(
      'CREATE POLICY r_self ON %I AS RESTRICTIVE FOR ALL USING ((SELECT app_scope()) <> ''self'') WITH CHECK ((SELECT app_scope()) <> ''self'')',
      table_name
    );
    EXECUTE format('DROP POLICY IF EXISTS r_external ON %I', table_name);
    EXECUTE format(
      'CREATE POLICY r_external ON %I AS RESTRICTIVE FOR ALL USING ((SELECT app_scope()) <> ''external'') WITH CHECK ((SELECT app_scope()) <> ''external'')',
      table_name
    );
  END LOOP;
END $$;
