-- 0168: row-level security on the two pre-tenant auth-plane tables 0163 left
-- out (its group B): `otp_challenges` and `auth_challenges`.
--
-- 0163 gated this on one condition: every reader and writer must already run
-- under `withAuthPlane` (platform scope), or enabling RLS would make those
-- reads return nothing. Checked path by path on 2026-11-22:
--   otp_challenges   src/auth/otp.ts helpers take the caller's `tx`; every
--                    caller wraps them in `withAuthPlane` — the twelve call
--                    sites in src/auth/service.ts (registration, login,
--                    invite, reset, phone verification) and
--                    `issue/verifyBoundChallengeOnAuthPlane`, which the
--                    estimate, repair-case and public-approval routes use.
--   auth_challenges  src/auth/sso.ts (state insert/take) and
--                    src/auth/webauthn.ts (register, login, punch) touch it
--                    only inside `withAuthPlane`.
-- `webhook_events` and `message_deliveries`, which 0163's note also named,
-- are written by provider webhooks and messaging under other scopes and are
-- not part of this migration.
--
-- Policy shape is 0163's for control-plane tables: one permissive
-- `platform_only`, plus the restrictive `r_self` (tests/customer-self-scope)
-- and `r_external` (tests/portal-supplier) every RLS table carries. The grants
-- are unchanged: scripts/migrate.ts already narrows otp_challenges.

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
CREATE POLICY r_external ON otp_challenges AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');

--> statement-breakpoint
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
CREATE POLICY r_external ON auth_challenges AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
