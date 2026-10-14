-- DEF-012 (Batch 13 V14): the list and summary endpoints scanned whole tables.
--
-- Measured on a 1.6 GB rehearsal database (scale-drill-dataset.ts, 150k
-- estimates), as the application role under an org-scope context:
--
--   estimates  count(*)                  440 ms -> 33 ms
--   estimates  page (order by created_at) 400 ms -> 0.3 ms
--   customers  page                       150 ms -> 0.5 ms
--   appointments page (start_minute)      550 ms -> 0.6 ms
--
-- Two causes, two changes.
--
-- 1. Every policy called app_scope()/app_org()/... once PER ROW. They are
--    STABLE SQL functions over current_setting(), but STABLE only promises
--    the value does not change within a statement; the planner still inlines
--    and evaluates them for every row it filters. Wrapped as a scalar
--    subquery, `(SELECT app_org())` becomes an InitPlan evaluated once per
--    statement and compared as a parameter, which is the standard remedy for
--    RLS predicates. The policies' meaning is unchanged: same functions, same
--    comparisons, same OR structure. This rewrites every policy in `public`
--    in place, USING and WITH CHECK alike, and is idempotent (an already
--    wrapped call is left alone). Policies written by later migrations must
--    use the wrapped form; tests/rls-initplan.test.ts fails on any policy
--    that calls an app_*() function bare.
--
-- 2. The generic collection list orders by the registry's default sort
--    (created_at, or start_minute for appointments) and pages with LIMIT; no
--    index matched that order, so every page sorted the tenant's whole table.
--    These partial indexes match the order and carry the columns the RLS
--    policies read (INCLUDE), so a page is an index walk that stops after 50
--    rows and the page count can be an index-only scan. The org_id is not the
--    leading key on purpose: p_tenant's `scope = 'platform' OR org_id = …`
--    keeps org_id from being an index condition, so a leading org_id would be
--    ignored (measured: the planner chose a sequential scan).
--
-- Pre-production: plain CREATE INDEX inside the migration transaction. On a
-- large live database these would be built CONCURRENTLY, outside one.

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
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "customers_list_created_idx"
  ON "customers" ("created_at", "id") INCLUDE ("org_id", "branch_id") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vehicles_list_created_idx"
  ON "vehicles" ("created_at", "id") INCLUDE ("org_id", "branch_id", "customer_id") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "estimates_list_created_idx"
  ON "estimates" ("created_at", "id") INCLUDE ("org_id", "branch_id", "customer_id") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "invoices_list_created_idx"
  ON "invoices" ("created_at", "id") INCLUDE ("org_id", "branch_id", "customer_id") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "job_cards_list_created_idx"
  ON "job_cards" ("created_at", "id") INCLUDE ("org_id", "branch_id", "customer_id", "created_by", "assigned_tech_id") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "appointments_list_start_idx"
  ON "appointments" ("start_minute", "id") INCLUDE ("org_id", "branch_id", "customer_id", "technician_id", "created_by") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "parts_list_created_idx"
  ON "parts" ("created_at", "id") INCLUDE ("org_id", "branch_id", "customer_visible") WHERE "deleted_at" IS NULL;
