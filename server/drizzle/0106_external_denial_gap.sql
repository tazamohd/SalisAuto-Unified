-- Close the `r_external` gap: five RLS-enabled tables a supplier principal
-- was not narrowed on.
--
-- `tests/portal-supplier.test.ts` and `tests/customer-self-scope.test.ts` each
-- assert that **every** table with row-level security carries the matching
-- narrow-scope policy, and that only three plumbing tables (`audit_log`,
-- `idempotency_keys`, `organizations`) are exempt — those three are named in
-- both the tests and the migrations that created them, because denying them
-- would break the very mutation a customer's grants exist to allow. Both
-- tests fail on `main`: five tables are missing `r_external`, and one of those
-- is missing `r_self` as well.
--
-- What that meant in practice. RLS here is deny-by-default *only where a
-- policy says so*: `p_tenant` narrows by organization, and the restrictive
-- `r_branch` / `r_self` / `r_external` policies narrow or deny the scopes that
-- must not see everything their organization can. A table with no
-- `r_external` is a table a **supplier portal** principal reads at its
-- organization's full width. On these five that is a customer's notification
-- preferences and marketing consent, the workshop's discount codes and who
-- redeemed them, and the tenant's feature flags — none of which a supplier has
-- any business reading.
--
-- These are additions only. No existing policy is dropped or rewritten, so no
-- scope that reads these tables today loses anything: `r_external` restricts
-- the `external` scope and nothing else, and the `r_self` added to
-- `tenant_feature_flags` restricts `self` and nothing else. The four tables
-- that already carry a narrowing `r_self` keep it exactly as it is — a
-- customer still sees their own preference and consent rows.
--
-- Every `app_*()` call is a scalar subquery, per 0078 / DEF-012 and the form
-- 0086 applied everywhere, so PostgreSQL evaluates it once per statement
-- rather than once per row (`tests/rls-initplan.test.ts`).

-- ── customer_notification_preferences (MM-08) ──
-- Keeps its narrowing `r_self` (a customer manages their own channels); a
-- supplier is denied outright.
CREATE POLICY r_external ON "customer_notification_preferences" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

-- ── marketing_consent_records (MM-08) ──
-- Same shape: the customer's own consent rows stay reachable to them, and a
-- supplier reads none of them. Consent is the record that proves a marketing
-- send was permitted, so widening who can read it is not a small thing.
CREATE POLICY r_external ON "marketing_consent_records" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

-- ── discount_codes and discount_code_redemptions (MM-11) ──
-- Both already deny `self`: a customer cannot read the code list or the
-- redemption ledger. A supplier could, which is the same disclosure by the
-- other door — what the workshop discounts, and for whom.
CREATE POLICY r_external ON "discount_codes" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE POLICY r_external ON "discount_code_redemptions" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

-- ── tenant_feature_flags ──
-- The only one of the five missing **both** narrow-scope policies, so it is
-- the only one where a customer portal principal was also unnarrowed. Which
-- features an organization has bought is the operator's and the tenant's
-- business, not a portal visitor's.
--
-- Checked before denying rather than after: nothing a portal reaches touches
-- this table. `GET /feature-flags` reads `feature_flags` — a different table,
-- which already carries both policies — and the only readers of
-- `tenant_feature_flags` are `hasFeature()` and `planOf()` in
-- `src/billing/plans.ts`, reached from the platform plan-assignment path under
-- a scope these two policies do not restrict.
CREATE POLICY r_self ON "tenant_feature_flags" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "tenant_feature_flags" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
