-- 0163 (promoted 2026-11-20 from drizzle/drafts/0156_rls_gap_tables.sql,
-- unchanged in substance; D-1). Closes the row-level-security gap found on salis_auto: seven tables had no
-- RLS at all, and salis_app held write grants on six of them.
--
-- Policy shape follows the existing conventions:
--   * platform-only access for control-plane tables (0001, 0033 login_throttle)
--   * an explicit deny-by-default `r_self` on every RLS table (0014). The
--     suite tests/customer-self-scope.test.ts fails on any RLS table without it.
--   * `app_scope()` is wrapped as `(SELECT app_scope())`, the initplan form
--     from 0078/0087 (taken from migration comments; not yet checked against
--     tests/rls-initplan.test.ts).
--
-- Split into two groups:
--   A. Applied by this draft: `plans`, `supplier_applications`, `system_health`.
--   B. Commented out at the bottom: pre-tenant auth-plane tables. Their
--      migrations say "no RLS" on purpose, so enabling it is a behaviour change
--      that must be verified path by path first.

--> statement-breakpoint
-- A. plans — platform-owned price catalogue. Every tenant may read it; only the
-- platform scope may write it. Customers are denied by r_self.
ALTER TABLE plans ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE plans FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY plans_read ON plans AS PERMISSIVE FOR SELECT
  USING (true);
--> statement-breakpoint
CREATE POLICY plans_platform_write ON plans AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform')
  WITH CHECK ((SELECT app_scope()) = 'platform');
--> statement-breakpoint
CREATE POLICY r_self ON plans AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');

--> statement-breakpoint
-- A. supplier_applications — pre-tenant control-plane table, reachable only
-- through platform-scoped routes (0001 comment). No code in src/ reads or
-- writes it yet.
ALTER TABLE supplier_applications ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE supplier_applications FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY platform_only ON supplier_applications AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform')
  WITH CHECK ((SELECT app_scope()) = 'platform');
--> statement-breakpoint
CREATE POLICY r_self ON supplier_applications AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');

--> statement-breakpoint
-- A. system_health — same control-plane rule. src/routes/system-status.ts is
-- the only reader (line 48). Confirm that route runs under platform scope
-- before applying, or it will read zero rows. Nothing writes this table in
-- this build.
ALTER TABLE system_health ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE system_health FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY platform_only ON system_health AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform')
  WITH CHECK ((SELECT app_scope()) = 'platform');
--> statement-breakpoint
CREATE POLICY r_self ON system_health AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');

--> statement-breakpoint
-- A. Least privilege on the grants. No code path writes these three tables
-- through salis_app, so the application role keeps SELECT only.
--
-- IMPORTANT: scripts/migrate.ts applies a blanket grant to the application role
-- on every run, and the OTP narrowing there is done in migrate.ts for exactly
-- this reason. A REVOKE in a SQL migration alone would be re-granted on the
-- next deploy. Put these REVOKEs in migrate.ts beside the otp_challenges block,
-- and keep them here too so the database is correct when the migration runs
-- alone. Guarded: on a freshly built database (the backup/restore drill, a
-- first deploy) migrations run before migrate.ts creates the role, and an
-- unguarded REVOKE aborts the whole run with `role "salis_app" does not
-- exist`. When the role is created later, migrate.ts applies the same
-- narrowing right after its blanket grant.
DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'salis_app') THEN
    REVOKE INSERT, UPDATE, DELETE ON plans FROM salis_app;
    REVOKE INSERT, UPDATE, DELETE ON supplier_applications FROM salis_app;
    REVOKE INSERT, UPDATE, DELETE ON system_health FROM salis_app;
  END IF;
END $$;

--> statement-breakpoint
-- B. NOT APPLIED. Pre-tenant auth-plane tables. Enable only after confirming
-- every reader/writer runs under withAuthPlane (platform scope), and after
-- adding an r_self policy to each (the self-scope suite requires one):
--   otp_challenges   read by src/auth/otp.ts (~line 205) — check its scope first
--   auth_challenges  written/read by src/auth/sso.ts and src/auth/webauthn.ts
--   webhook_events, message_deliveries — provider webhook / messaging writers
--
-- ALTER TABLE otp_challenges ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE otp_challenges FORCE ROW LEVEL SECURITY;
-- CREATE POLICY platform_only ON otp_challenges AS PERMISSIVE FOR ALL
--   USING ((SELECT app_scope()) = 'platform')
--   WITH CHECK ((SELECT app_scope()) = 'platform');
-- CREATE POLICY r_self ON otp_challenges AS RESTRICTIVE FOR ALL
--   USING ((SELECT app_scope()) <> 'self')
--   WITH CHECK ((SELECT app_scope()) <> 'self');
-- (repeat for auth_challenges, webhook_events, message_deliveries)

--> statement-breakpoint
-- The deny-by-default rule for portal logins, which
-- tests/portal-supplier.test.ts pins for EVERY RLS-enabled table: an
-- `r_external` restrictive policy, so a supplier principal is narrowed here
-- by name and not merely by the absence of a permissive policy. The plan
-- catalogue is workshop-facing (every tenant may read it); no external portal
-- has business with any of the three.
CREATE POLICY r_external ON plans AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE POLICY r_external ON supplier_applications AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE POLICY r_external ON system_health AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
