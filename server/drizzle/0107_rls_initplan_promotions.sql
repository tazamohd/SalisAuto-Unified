-- DEF-012 follow-up, round three: 0099 (promotions) wrote its policies in the
-- bare per-row form again.
--
-- 0078 wrapped every app_org()/app_branch()/app_user()/app_scope()/
-- app_customer() call in a scalar subquery, `(SELECT app_org())`, so
-- PostgreSQL evaluates it once per statement as an InitPlan instead of once
-- per row. 0086 re-applied the rewrite generically after five migrations had
-- regressed, and tests/rls-initplan.test.ts exists to catch the next one — it
-- has been failing on four policies since the MM-11 merge: p_tenant and
-- r_self on discount_codes and on discount_code_redemptions (0099 wrote the
-- bare form; its own commit records that its tests were never executed).
--
-- This applies 0086's rewrite unchanged: every policy in `public`, USING and
-- WITH CHECK alike, with the same functions, comparisons and OR structure, so
-- the policies' meaning is unchanged. It is idempotent: a call that is already
-- wrapped is left alone, so every policy earlier migrations fixed is not
-- touched, and any other bare policy that slipped in alongside 0099 is
-- repaired by the same pass. 0099 itself is left as it was; editing a shipped
-- migration would not change a database that has already applied it.

-- ── Part two: the deny-by-default gaps the same merges left ──
--
-- tests/customer-self-scope.test.ts and tests/portal-supplier.test.ts assert
-- that every RLS-enabled table carries `r_self` and `r_external` restrictive
-- policies, with exactly three plumbing exceptions (`audit_log`,
-- `idempotency_keys`, `organizations`) — the invariant 0084 and 0085
-- established. The migrations below missed it:
--
--   tenant_feature_flags            (0089) — no r_self, no r_external
--   customer_notification_preferences (0091) — no r_external
--   marketing_consent_records       (0091) — no r_external
--   discount_codes                  (0099) — no r_external
--   discount_code_redemptions       (0099) — no r_external
--
-- None of these is read by a portal principal today (feature flags are
-- operator configuration with no caller under a portal scope; the preference
-- and consent tables are written by `self` through their own routes, which
-- r_self must therefore NOT deny — only `external` is), so, as in 0085, this
-- closes the gap between the named invariant and the policies implementing it
-- rather than a live leak. The flat 0067/0070 predicate is right for all five.

DO $$ BEGIN
  CREATE POLICY r_self ON "tenant_feature_flags" AS RESTRICTIVE FOR ALL
    USING (app_scope() <> 'self')
    WITH CHECK (app_scope() <> 'self');
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  CREATE POLICY r_external ON "tenant_feature_flags" AS RESTRICTIVE FOR ALL
    USING (app_scope() <> 'external')
    WITH CHECK (app_scope() <> 'external');
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  CREATE POLICY r_external ON "customer_notification_preferences" AS RESTRICTIVE FOR ALL
    USING (app_scope() <> 'external')
    WITH CHECK (app_scope() <> 'external');
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  CREATE POLICY r_external ON "marketing_consent_records" AS RESTRICTIVE FOR ALL
    USING (app_scope() <> 'external')
    WITH CHECK (app_scope() <> 'external');
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  CREATE POLICY r_external ON "discount_codes" AS RESTRICTIVE FOR ALL
    USING (app_scope() <> 'external')
    WITH CHECK (app_scope() <> 'external');
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  CREATE POLICY r_external ON "discount_code_redemptions" AS RESTRICTIVE FOR ALL
    USING (app_scope() <> 'external')
    WITH CHECK (app_scope() <> 'external');
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The InitPlan rewrite runs LAST, so the five policies created above are
-- wrapped by the same pass that repairs 0099's.
DO $$
DECLARE
  pol record;
  qual text;
  chk text;
  stmt text;
  marker text;
BEGIN
  FOR pol IN
    SELECT p.polname, c.relname,
           pg_get_expr(p.polqual, p.polrelid) AS qual,
           pg_get_expr(p.polwithcheck, p.polrelid) AS chk
      FROM pg_policy p
      JOIN pg_class c ON c.oid = p.polrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public'
  LOOP
    marker := '__already_wrapped_';
    WHILE position(marker IN coalesce(pol.qual, '') || coalesce(pol.chk, '')) > 0 LOOP
      marker := marker || '_';
    END LOOP;
    qual := regexp_replace(pol.qual, '(SELECT[[:space:]]+)app_(org|branch|user|scope|customer)\(\)', '\1' || marker || '\2__', 'gi');
    qual := regexp_replace(qual, '\m(app_(org|branch|user|scope|customer))\(\)', '(SELECT \1())', 'g');
    qual := regexp_replace(qual, marker || '(org|branch|user|scope|customer)__', 'app_\1()', 'g');
    chk := regexp_replace(pol.chk, '(SELECT[[:space:]]+)app_(org|branch|user|scope|customer)\(\)', '\1' || marker || '\2__', 'gi');
    chk := regexp_replace(chk, '\m(app_(org|branch|user|scope|customer))\(\)', '(SELECT \1())', 'g');
    chk := regexp_replace(chk, marker || '(org|branch|user|scope|customer)__', 'app_\1()', 'g');
    IF qual IS DISTINCT FROM pol.qual OR chk IS DISTINCT FROM pol.chk THEN
      stmt := format('ALTER POLICY %I ON public.%I', pol.polname, pol.relname);
      IF qual IS NOT NULL THEN stmt := stmt || format(' USING (%s)', qual); END IF;
      IF chk IS NOT NULL THEN stmt := stmt || format(' WITH CHECK (%s)', chk); END IF;
      EXECUTE stmt;
    END IF;
  END LOOP;
END $$;
