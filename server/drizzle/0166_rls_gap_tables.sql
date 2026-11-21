-- Closes the row-level-security gap the 2026-11-18 acceptance audit opened as
-- D-1: seven tables had no RLS at all while `salis_app` held write grants on
-- six of them. This migration applies RLS to five of the seven; the remaining
-- two (`webhook_events`, `message_deliveries`) get a narrower grant instead,
-- with the reason written at the bottom of this file.
--
-- Policy shape follows the existing conventions:
--   * platform-only access for control-plane tables (0001, 0033 login_throttle)
--   * an explicit deny-by-default `r_self` on every RLS table (0014). The
--     suite tests/customer-self-scope.test.ts fails on any RLS table without it.
--   * `app_scope()` wrapped as `(SELECT app_scope())`, the initplan form from
--     0078/0087, so the policies stay parallel-safe (rls-initplan.test.ts).
--
-- Group A — catalogue and control-plane tables no runtime code writes:
--   plans, supplier_applications, system_health. Verified before applying:
--   no `.insert(plans)` / `.update(...)` on any of the three anywhere in
--   src/ or scripts/; `plans` is read through the caller's transaction only
--   (src/billing/plans.ts) and never under a `self` scope; `system_health`'s
--   one reader (src/routes/system-status.ts) queries it only under a
--   platform-scoped principal; `supplier_applications` has no reader at all.
--
-- Group B — the auth plane's challenge tables: `otp_challenges`,
-- `auth_challenges`. Every reader and writer inside src/auth already runs
-- through `withAuthPlane`; the three route files that used to reach the table
-- with a tenant transaction (estimate-otp, public-approval, repair-cases)
-- now use the auth-plane wrappers exported from src/auth/otp.ts, so the
-- platform-only policy below matches the real access model.

--> statement-breakpoint
-- A. plans — platform-owned price catalogue. Every tenant may read it; only
-- the platform scope may write it (and nothing in this build does). Customers
-- are denied by r_self.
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
-- the only reader and queries it only when the principal's scope is
-- 'platform', so the policy pins what the route already checks.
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
-- B. otp_challenges — live authentication material. Platform-only: the auth
-- plane (src/auth/**) writes and consumes codes, and the three approval-OTP
-- routes go through the same plane since the wrappers landed. No tenant or
-- self-scoped transaction may read or write a code.
ALTER TABLE otp_challenges ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE otp_challenges FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY platform_only ON otp_challenges AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform')
  WITH CHECK ((SELECT app_scope()) = 'platform');
--> statement-breakpoint
CREATE POLICY r_self ON otp_challenges AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');

--> statement-breakpoint
-- B. auth_challenges — SSO and WebAuthn ceremony rows, written and consumed
-- only by src/auth/sso.ts and src/auth/webauthn.ts, both exclusively through
-- `withAuthPlane`.
ALTER TABLE auth_challenges ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE auth_challenges FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY platform_only ON auth_challenges AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform')
  WITH CHECK ((SELECT app_scope()) = 'platform');
--> statement-breakpoint
CREATE POLICY r_self ON auth_challenges AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');

--> statement-breakpoint
-- Least privilege on the grants. No code path writes the group-A tables
-- through salis_app, so the application role keeps SELECT only on them.
--
-- IMPORTANT: scripts/migrate.ts applies a blanket grant to the application
-- role on every run (same reason the otp_challenges narrowing lives there).
-- The REVOKEs below make a standalone migration run correct; migrate.ts
-- re-applies them after its blanket grant so the next deploy cannot widen
-- them back.
REVOKE INSERT, UPDATE, DELETE ON plans FROM salis_app;
--> statement-breakpoint
REVOKE INSERT, UPDATE, DELETE ON supplier_applications FROM salis_app;
--> statement-breakpoint
REVOKE INSERT, UPDATE, DELETE ON system_health FROM salis_app;

--> statement-breakpoint
-- C. webhook_events and message_deliveries — reviewed, deliberately NOT given
-- RLS in this migration. Both are org-agnostic operational ledgers (neither
-- carries an org_id), and their writers legitimately run with no app scope at
-- all: the HMAC-verified webhook route inserts webhook_events and advances
-- message_deliveries on the bare pool (src/routes/messaging.ts), and the
-- messaging ledger reserves/marks its rows in its own unscoped transactions
-- (src/integrations/messaging.ts). A platform_only policy would refuse every
-- one of those writes; giving them a tenant policy is meaningless without a
-- tenant column. The narrowest hardening that holds today is revoking the
-- grant nothing uses: no code path ever DELETEs from either table, and a
-- retention sweep must go through the platform operator's own connection, so
-- DELETE is taken away from the application role. RLS for these two tables
-- is tracked in docs/gov-access and requires scope-tagged ledger transactions
-- first (open question recorded there).
REVOKE DELETE ON webhook_events FROM salis_app;
--> statement-breakpoint
REVOKE DELETE ON message_deliveries FROM salis_app;
