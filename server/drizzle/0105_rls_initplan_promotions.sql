-- DEF-012 again: the policies added by 0099-0103 call app_*() once PER ROW.
--
-- 0078 wrapped every app_org()/app_branch()/app_user()/app_scope()/
-- app_customer() call in a scalar subquery, `(SELECT app_org())`, so PostgreSQL
-- evaluates it once per statement as an InitPlan rather than once per row
-- (measured: a tenant's count(*) over 150k rows, 440 ms to 33 ms). 0086 had to
-- re-apply that rewrite because 0079-0085 wrote their policies in the bare
-- form. It has happened again: 0099 (discount_codes, discount_code_redemptions)
-- created `p_tenant` and `r_self` bare, so those tables lost the optimisation
-- and tests/rls-initplan.test.ts — which exists to catch exactly this — has
-- been failing on four policies.
--
-- This is 0086's sweep, re-run unchanged, for the same reason and with the same
-- guarantees: every policy in `public`, USING and WITH CHECK alike, keeps its
-- functions, comparisons and OR structure, so no policy's meaning changes. It
-- is idempotent — a call already wrapped is left alone, and a policy that needs
-- no change is not altered at all — so re-running it over the policies 0078 and
-- 0086 already fixed is a no-op. The tables' own migrations are left as they
-- were; editing a shipped migration would not change a database that has
-- already applied it.
--
-- Generic rather than four hand-written ALTER POLICY statements on purpose: the
-- same slip has now happened twice, and a sweep repairs whatever else arrived
-- in the bare form without needing to know which migration wrote it.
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
