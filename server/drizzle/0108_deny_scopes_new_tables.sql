-- Deny the `self` and `external` scopes on the tables 0091, 0098 and 0099
-- created without them.
--
-- `tests/customer-self-scope.test.ts` and `tests/portal-supplier.test.ts` ("the
-- deny-by-default rule itself") assert that every RLS-enabled table carries an
-- `r_self` and an `r_external` policy, with the same three plumbing exceptions
-- (`audit_log`, `idempotency_keys`, `organizations`). These tables were missing
-- one or both:
--
--   tenant_feature_flags               (0098)  r_self, r_external
--   discount_codes                     (0099)  r_external
--   discount_code_redemptions          (0099)  r_external
--   customer_notification_preferences  (0091)  r_external
--   marketing_consent_records          (0091)  r_external
--
-- As 0084 and 0085 did for earlier tables, this makes the denial explicit
-- rather than emergent, so a later policy change cannot widen these tables to
-- a customer or a counterparty by accident.
--
-- No customer or supplier request reads any of them under its own scope:
-- `tenant_feature_flags` is read only by `billing/plans.ts` `hasFeature`, which
-- has no caller; promotions are staff surfaces; and the two notification
-- tables already narrow a customer to their own rows with `r_self` (0091),
-- which this leaves alone. So the flat `<> 'self'` / `<> 'external'` predicate
-- is the right one, not the read-permissive shape 0085 gave `rbac_matrix`.
--
-- Every `app_scope()` call is a scalar subquery, per 0078 / DEF-012, so
-- `tests/rls-initplan.test.ts` stays green.

DO $$ BEGIN
  CREATE POLICY r_self ON "tenant_feature_flags" AS RESTRICTIVE FOR ALL
    USING ((SELECT app_scope()) <> 'self')
    WITH CHECK ((SELECT app_scope()) <> 'self');
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  CREATE POLICY r_external ON "tenant_feature_flags" AS RESTRICTIVE FOR ALL
    USING ((SELECT app_scope()) <> 'external')
    WITH CHECK ((SELECT app_scope()) <> 'external');
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  CREATE POLICY r_external ON "discount_codes" AS RESTRICTIVE FOR ALL
    USING ((SELECT app_scope()) <> 'external')
    WITH CHECK ((SELECT app_scope()) <> 'external');
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  CREATE POLICY r_external ON "discount_code_redemptions" AS RESTRICTIVE FOR ALL
    USING ((SELECT app_scope()) <> 'external')
    WITH CHECK ((SELECT app_scope()) <> 'external');
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  CREATE POLICY r_external ON "customer_notification_preferences" AS RESTRICTIVE FOR ALL
    USING ((SELECT app_scope()) <> 'external')
    WITH CHECK ((SELECT app_scope()) <> 'external');
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  CREATE POLICY r_external ON "marketing_consent_records" AS RESTRICTIVE FOR ALL
    USING ((SELECT app_scope()) <> 'external')
    WITH CHECK ((SELECT app_scope()) <> 'external');
EXCEPTION WHEN duplicate_object THEN null; END $$;
