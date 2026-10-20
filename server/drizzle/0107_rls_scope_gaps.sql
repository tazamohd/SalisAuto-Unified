-- Row-level security gaps left by 0098 (plan catalogue) and 0099 (promotions),
-- and the bare `app_*()` calls 0099 wrote. Three suites have been failing on
-- them since those migrations landed; each one is a standing ratchet, so the
-- fix belongs in SQL rather than in the expectations.
--
-- 1. **`tests/portal-supplier.test.ts`** lists every RLS-enabled table a
--    supplier (`external`) principal is not narrowed on, and expects nothing
--    but the request path's own plumbing. Five tables were in it:
--    `tenant_feature_flags`, `discount_codes`, `discount_code_redemptions`,
--    `customer_notification_preferences` and `marketing_consent_records`.
-- 2. **`tests/customer-self-scope.test.ts`** does the same for `self`.
--    `tenant_feature_flags` was the one entry: 0098 enabled RLS with only
--    `p_tenant` and `r_branch`.
-- 3. **`tests/rls-initplan.test.ts`** requires every `app_*()` call inside a
--    policy to be a scalar subquery (0078 / DEF-012), so the planner evaluates
--    it once per statement instead of once per row. 0099 wrote `app_scope()`
--    and `app_org()` bare in four policies; they are recreated here with the
--    same predicates in the wrapped form. No row's visibility changes.
--
-- The new denials are plain — `(SELECT app_scope()) <> '<scope>'` — rather than
-- an ownership predicate, because none of these five tables holds anything a
-- narrowed principal is entitled to a share of:
--
--   * A tenant's feature flags are the operator's and the tenant's
--     configuration. `hasFeature` has no caller on a portal path.
--   * A promotion and its redemption ledger are org-level, which is why 0099
--     gave neither an `r_branch`; the one code a customer reads is the one on
--     their own document, read through the document. A supplier reads neither.
--   * A customer's notification preferences and consent records belong to that
--     customer, and `r_self` already narrows them to `app_customer()`. A
--     supplier is not a customer and has no share of either.
--
-- `DROP POLICY IF EXISTS` then `CREATE POLICY` rather than `ALTER POLICY`: the
-- predicates are written out in full here, so a reader sees the whole policy
-- and not a patch against the one 0099 wrote.

-- ────────────────────────────── 1. tenant_feature_flags (0098) ──────────────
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

-- ────────────────────── 2. discount_codes (0099): wrap, then deny ───────────
DROP POLICY IF EXISTS p_tenant ON "discount_codes";
--> statement-breakpoint
CREATE POLICY p_tenant ON "discount_codes" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
DROP POLICY IF EXISTS r_self ON "discount_codes";
--> statement-breakpoint
CREATE POLICY r_self ON "discount_codes" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
DO $$ BEGIN
  CREATE POLICY r_external ON "discount_codes" AS RESTRICTIVE FOR ALL
    USING ((SELECT app_scope()) <> 'external')
    WITH CHECK ((SELECT app_scope()) <> 'external');
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- ──────────────── 3. discount_code_redemptions (0099): the same ─────────────
DROP POLICY IF EXISTS p_tenant ON "discount_code_redemptions";
--> statement-breakpoint
CREATE POLICY p_tenant ON "discount_code_redemptions" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
DROP POLICY IF EXISTS r_self ON "discount_code_redemptions";
--> statement-breakpoint
CREATE POLICY r_self ON "discount_code_redemptions" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
DO $$ BEGIN
  CREATE POLICY r_external ON "discount_code_redemptions" AS RESTRICTIVE FOR ALL
    USING ((SELECT app_scope()) <> 'external')
    WITH CHECK ((SELECT app_scope()) <> 'external');
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- ──────── 4. the two customer-consent tables: the external denial only ──────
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
