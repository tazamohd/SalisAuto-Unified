-- Close the deny-by-default gaps five tables created between 0091 and 0098.
--
-- `tests/customer-self-scope.test.ts` and `tests/portal-supplier.test.ts` each
-- hold the same structural rule: **every table row-level security is enabled
-- on carries an `r_self` policy and an `r_external` policy**, with exactly
-- three plumbing exceptions (`audit_log`, `idempotency_keys`,
-- `organizations`) — the rows the request path writes under whatever principal
-- is in hand, which denying would break the very mutation the grants exist to
-- allow. Both tests were red before this migration, and what they named is
-- real: a table nobody decided a customer's or a counterparty's answer for.
--
-- The gaps, and what each one was missing:
--
--   customer_notification_preferences  (0091)  r_external
--   discount_codes                     (0099)  r_external
--   discount_code_redemptions          (0099)  r_external
--   marketing_consent_records          (0099)  r_external
--   tenant_feature_flags               (0098)  r_self and r_external
--
-- ── Why these are denials and not read-permissive policies ──
--
-- 0085 added `r_external` to five tables the same way, and made one of them —
-- `rbac_matrix` — read-permissive (`USING (true)`, denial in `WITH CHECK`)
-- because that table *is* the authorization data: `loadPermsMatrix` reads the
-- org's cells through the requesting principal's own transaction and falls
-- back to static `PERMS` when it reads none, so denying the read blinds the
-- resolver to a supplier's own grants and 403s the request.
--
-- None of the five below is on that path, and the check was made rather than
-- assumed:
--
-- * `tenant_feature_flags` is read by `hasFeature` (`src/billing/plans.ts`),
--   which is the shape that could be blinded — a flag that reads as absent
--   reads as off. Nothing imports that module today (no route, no test), so
--   there is no live resolver to blind, and when one is wired it will be a
--   staff-scope route. If a customer-portal or supplier-portal screen ever
--   needs a flag, the decision is a deliberate widening with its own access
--   question, not an accident of this migration. Denying both scopes outright
--   is also what 0089 wrote for `feature_flags`, the earlier table of the same
--   shape, in as many words: neither scope "has any business reading what a
--   garage has bought".
-- * `customer_notification_preferences` and `marketing_consent_records` are
--   read by `partitionRecipientsInTx` (`src/notify/customer-preferences.ts`)
--   from `routes/marketing-automation.ts`, which is staff-permissioned. Their
--   existing `r_self` policies are customer-scoped rather than flat — a
--   customer reads its own row — and are left exactly as they are. A supplier
--   has no row here to read and no reason to read anyone else's.
-- * `discount_codes` and `discount_code_redemptions` are read by
--   `routes/promotions.ts` and `routes/invoices.ts`, both staff-permissioned.
--   0099 denies `self` on them already, on the argument that the one code a
--   customer sees is the one on their own document, read through the invoice.
--   The same argument answers `external`, and more plainly: a supplier is not
--   a party to a promotion the workshop runs for its customers.
--
-- ── Shape ──
--
-- Every `app_*()` call is a scalar subquery per 0078 / DEF-012, which
-- `tests/rls-initplan.test.ts` enforces. RESTRICTIVE, `FOR ALL`, the same
-- predicate in `USING` and `WITH CHECK`, matching 0103 — the most recent
-- migration to write these two policies from scratch.
--
-- `discount_codes` and `discount_code_redemptions` deliberately carry no
-- `r_branch` policy (0099: a promotion is company-wide, so the branch policy
-- "has nothing to narrow"). That is unchanged here, and it is why the flat
-- denial below matters on those two in particular: with no `r_branch`, nothing
-- else in the policy set mentioned `external` at all.
--
-- Policy-only for four of the five tables. `schema.ts` gains the three
-- `drizzle/0103` tables it never declared (`vehicle_documents`,
-- `document_expiry_settings`, `expiry_alerts`) in the same change, which is
-- why the tip snapshot moves — no table or column is created here.
-- Every statement is guarded, so a re-run on a database that already has the
-- policy is a no-op.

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
