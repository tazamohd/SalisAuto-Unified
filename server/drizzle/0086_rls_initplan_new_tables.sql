-- DEF-012 follow-up: policies added after 0078 called app_*() once PER ROW.
--
-- 0078 wrapped every app_org()/app_branch()/app_user()/app_scope()/
-- app_customer() call in a scalar subquery, `(SELECT app_org())`, so
-- PostgreSQL evaluates it once per statement as an InitPlan instead of once per
-- row, and noted that policies written by later migrations must use the wrapped
-- form. 0079 (rbac_matrix), 0080 (emerging_technologies), 0081
-- (next_gen_technologies), 0082 (quality_control) and 0083 (workflow_builder)
-- created their policies in the bare form, and 0084 (rbac_matrix r_self) and
-- 0085 (r_external on all five) followed suit, so those five tables lost the
-- optimisation, and tests/rls-initplan.test.ts, which exists to catch exactly
-- this, has been failing on 20 policies (p_tenant, r_branch, r_self and
-- r_external on each table).
--
-- This applies the same rewrite as 0078, unchanged: every policy in `public`,
-- USING and WITH CHECK alike, with the same functions, comparisons and OR
-- structure, so the policies' meaning is unchanged. It is idempotent: a call
-- that is already wrapped is left alone, so the policies 0078 already fixed are
-- not touched (an unchanged policy is not altered at all). The tables' own
-- migrations are left as they were; editing a shipped migration would not
-- change a database that has already applied it.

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
