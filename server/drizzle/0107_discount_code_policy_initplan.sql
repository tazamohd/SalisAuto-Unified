-- Wrap the `app_*()` calls in MM-11's four discount-code policies, so they are
-- evaluated once per statement instead of once per row.
--
-- `tests/rls-initplan.test.ts` fails on `main` for exactly these four:
--
--     discount_codes.p_tenant, discount_codes.r_self,
--     discount_code_redemptions.p_tenant, discount_code_redemptions.r_self
--
-- The rule it enforces is 0078 / DEF-012, which 0086 then applied to every
-- policy in the schema: a bare `app_scope()` in a policy predicate is a
-- volatile function call PostgreSQL re-evaluates **per row**, while
-- `(SELECT app_scope())` is an InitPlan it evaluates **once per statement**.
-- On a sequential scan of a large table that is the difference between one
-- call and one call per row, and the planner cannot hoist it for us because
-- the function is not marked stable. 0099 created these two tables with the
-- bare form, which is simply the older idiom; nothing about discount codes
-- needs it.
--
-- **This changes no access whatsoever.** Each policy below is recreated with
-- the identical predicate, the identical permissive/restrictive kind and the
-- identical `FOR ALL` command — only the evaluation form differs. For the
-- record, this is what was there before, read back from `pg_policy`:
--
--     p_tenant  PERMISSIVE   USING / CHECK
--       (app_scope() = 'platform' OR org_id = app_org())
--     r_self    RESTRICTIVE  USING / CHECK
--       (app_scope() <> 'self')
--
-- and what is below is the same two predicates with each call wrapped.
--
-- Dropping and recreating a policy leaves no window in which the table is
-- unprotected: drizzle applies a migration inside one transaction, so the
-- drop and the create commit together, and a concurrent reader sees either
-- the old policy or the new one.
--
-- Neither table carries `r_branch`, and this does not add one: MM-11 made
-- discount codes organization-wide rather than per-branch, and changing that
-- is a decision about the feature, not about how a predicate is evaluated.
-- `r_external` is added to both by 0106, which this migration follows.

-- ── discount_codes ──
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

-- ── discount_code_redemptions ──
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
