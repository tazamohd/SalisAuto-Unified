-- Let a fleet manager read their own fleet — and only their own fleet.
--
-- A fleet manager is a portal customer: role `customer`, scope `self`, whose
-- `customers` row carries `fleet_portal_manager` and a `fleet_id` (0162).
-- `applyTenantContext` publishes that fleet as `app.fleet_id` for exactly
-- those principals and as '' for everyone else, so `app_fleet()` is NULL for a
-- plain customer, a driver on the fleet, staff, and any foreign tenant.
--
-- 0014's `r_self` policies confine a self-scoped login to
-- `customer_id = app_customer()`. This widens that to the fleet's customers on
-- the five tables the portal reads, and no others:
--
--   fleets      <existing>  OR  id = app_fleet()
--   customers  <existing>  OR  fleet_id = app_fleet()
--   estimates   <existing>  OR  customer_id IN (SELECT id FROM customers)
--   job_cards   (same)
--   vehicles    (same)
--
-- The `IN (SELECT id FROM customers)` form is the one 0014 already uses for
-- `estimate_lines` and `invoice_lines`: the subquery runs under the caller's
-- own RLS, so it resolves to the customers this principal can see — their own
-- row plus, for a manager, their fleet's. `estimate_lines` follows
-- `estimates` for free. Tenant isolation is untouched: `p_tenant` is a
-- separate permissive policy that every one of these still has to pass, and
-- `fleet_id` values are org-scoped by the composite FK of 0138. A manager is
-- still narrowed by `r_branch` to their own branch.
--
-- Only USING is widened. WITH CHECK is left as it was, so a fleet manager can
-- see a driver's estimate but cannot write a row that is not their own: a
-- self-scoped UPDATE of another customer's row fails its check. Nothing in the
-- portal routes updates these tables regardless; this is the second lock.
--
-- Each policy is extended from whatever it is NOW (read from pg_policy)
-- rather than restated from 0014, because 0059 and 0078 have rewritten them
-- since and restating would silently undo that. The step is idempotent: a
-- policy that already names `customers` / `app_fleet` is left alone.

DO $$
DECLARE
  rec record;
  widened text;
BEGIN
  FOR rec IN
    SELECT c.relname AS tbl,
           pg_get_expr(p.polqual, p.polrelid) AS qual
      FROM pg_policy p
      JOIN pg_class c ON c.oid = p.polrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public'
       AND p.polname = 'r_self'
       AND c.relname IN ('fleets','customers','estimates','job_cards','vehicles')
  LOOP
    CONTINUE WHEN rec.qual LIKE '%app_fleet()%' OR rec.qual LIKE '%FROM customers%';
    IF rec.tbl = 'customers' THEN
      widened := format('(%s) OR fleet_id = (SELECT app_fleet())', rec.qual);
    ELSIF rec.tbl = 'fleets' THEN
      -- `fleets` had no self predicate (0014 defaults an unlisted table to
      -- false), so a portal login read none. A manager reads their own fleet.
      widened := format('(%s) OR id = (SELECT app_fleet())', rec.qual);
    ELSE
      widened := format('(%s) OR customer_id IN (SELECT id FROM customers)', rec.qual);
    END IF;
    EXECUTE format('ALTER POLICY r_self ON public.%I USING (%s)', rec.tbl, widened);
  END LOOP;
END $$;
