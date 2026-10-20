-- DEF-012 again, on the two promotions tables (0099).
--
-- 0078 rewrote every policy so `app_org()`/`app_scope()`/`app_branch()`/
-- `app_user()`/`app_customer()` are called as scalar subqueries —
-- `(SELECT app_org())` — which PostgreSQL hoists into an InitPlan and
-- evaluates once per statement instead of once per row, and noted that policies
-- written by later migrations must use the wrapped form. 0086 swept up the
-- migrations between 0079 and 0085 that had not. 0099 (`discount_codes`,
-- `discount_code_redemptions`) was written afterwards in the bare form, so
-- those two tables carry the per-row cost on four policies and
-- tests/rls-initplan.test.ts has been failing on them.
--
-- `ALTER POLICY` rather than a drop and a recreate: the predicate is rewritten
-- in place, so no statement runs in between with the policy missing — on a
-- table whose point is tenant isolation, a window with no policy is the one
-- thing not worth risking. The predicates are otherwise unchanged, character
-- for character: the same functions, the same comparisons, the same OR
-- structure, USING and WITH CHECK alike.

ALTER POLICY p_tenant ON "discount_codes"
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
ALTER POLICY r_self ON "discount_codes"
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
ALTER POLICY p_tenant ON "discount_code_redemptions"
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
ALTER POLICY r_self ON "discount_code_redemptions"
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
