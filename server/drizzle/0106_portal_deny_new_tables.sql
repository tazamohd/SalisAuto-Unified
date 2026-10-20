-- The deny-by-default rules, for the tables that arrived after 0085 and 0082.
--
-- Two controls, both of them "a portal login is not staff":
--
--   r_external   a supplier portal login reads and writes nothing on this
--                table (0085 added it to every table that existed then)
--   r_self       a customer portal login is narrowed, or denied (0082)
--
-- `tests/portal-supplier.test.ts` and `tests/customer-self-scope.test.ts` each
-- list the three plumbing tables a portal mutation genuinely needs — audit_log,
-- idempotency_keys, organizations — and fail on anything else that has RLS on
-- but no such policy. Both have been failing: five tables created after 0085
-- never got `r_external`, and `tenant_feature_flags` (0098) never got either.
--
--   customer_notification_preferences   0094
--   marketing_consent_records           0094
--   discount_codes                      0099
--   discount_code_redemptions           0099
--   tenant_feature_flags                0098  (r_external *and* r_self)
--
-- What each one was exposing, concretely: a supplier login could read the
-- garage's discount codes and how often each had been spent, a customer's
-- notification preferences and their marketing-consent history; and both a
-- supplier and a customer could read which features the tenant has switched on.
-- None of those is a portal's business. No staff scope is affected: these
-- policies restrict `external` and `self` only, so every existing read by a
-- staff principal is unchanged.
--
-- The deny is total on both sides (USING and WITH CHECK) rather than 0085's
-- read-allowed `USING (true)`, which that migration used only for `rbac_matrix`,
-- where a portal does need to resolve its own grants. Nothing here is read by
-- either portal.
--
-- Written in the scalar-subquery form (`(SELECT app_scope())`) that 0078
-- established and 0086 and 0105 had to restore, so these policies evaluate the
-- context once per statement rather than once per row.
--
-- Idempotent: each is wrapped so re-running finds the policy already there.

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
  CREATE POLICY r_external ON "tenant_feature_flags" AS RESTRICTIVE FOR ALL
    USING ((SELECT app_scope()) <> 'external')
    WITH CHECK ((SELECT app_scope()) <> 'external');
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A customer portal has no business knowing which features the garage pays for.
DO $$ BEGIN
  CREATE POLICY r_self ON "tenant_feature_flags" AS RESTRICTIVE FOR ALL
    USING ((SELECT app_scope()) <> 'self')
    WITH CHECK ((SELECT app_scope()) <> 'self');
EXCEPTION WHEN duplicate_object THEN null; END $$;
