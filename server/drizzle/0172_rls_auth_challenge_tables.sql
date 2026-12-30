-- 0172 — group B of the D-1 RLS gap: `otp_challenges` and `auth_challenges`.
--
-- 0163 applied group A only (plans, supplier_applications, system_health) and
-- left group B commented out. The branch that wrote it had landed group B as
-- its own 0166 after checking the auth plane path by path; merge 26b2ab50
-- dropped that file as a duplicate of 0163, which it was not. This restores
-- the group-B half.
--
-- Every reader and writer of both tables already runs on the auth plane:
-- `withAuthPlane` (app.scope = 'platform') in src/auth/service.ts, sso.ts and
-- webauthn.ts, and the approval-OTP routes through
-- `issueBoundChallengeOnAuthPlane` / `verifyBoundChallengeOnAuthPlane`. So
-- `platform_only` matches what the code already does, and RLS now refuses a
-- tenant-scoped touch before grants are consulted.
--
-- `r_self` and `r_external` are the deny-by-default restrictive pair every RLS
-- table carries (0014; tests/portal-supplier.test.ts requires `r_external`).
-- Grants are unchanged: the otp_challenges column narrowing stays in
-- scripts/migrate.ts.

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
