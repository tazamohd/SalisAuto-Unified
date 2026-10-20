-- 0099 (promotions) created four policies in the bare form again:
-- p_tenant and r_self on discount_codes and on discount_code_redemptions call
-- app_org()/app_scope() once PER ROW instead of once per statement, and
-- tests/rls-initplan.test.ts fails on exactly those four.
--
-- This re-applies 0086's rewrite unchanged: every policy in `public`, USING and
-- WITH CHECK alike, with each bare app_*() call wrapped as a scalar subquery and
-- the policy's meaning untouched. It is idempotent, so the policies 0078 and
-- 0086 already fixed are left alone. 0099 itself is not edited; a shipped
-- migration does not change a database that has already applied it.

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
