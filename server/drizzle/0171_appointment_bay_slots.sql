-- Let a customer's booking see that a bay is taken — and nothing else.
--
-- The appointments writer refuses a booking that overlaps one already in the
-- same bay (`checkBayFree`). It reads the existing bookings inside the
-- request's transaction, under the caller's own RLS. For staff that is the
-- whole picture. For a customer (`self` scope) `r_self` (0014) narrows
-- `appointments` to their own rows, so another customer's 09:00 booking was
-- invisible, the check saw an empty bay, and the slot was double-booked.
--
-- This function is the read the check needs and no more: the start minute and
-- duration of the live bookings in one bay on one date. No name, plate, phone
-- or id leaves it, so the 422 the customer gets ("<bay> is already booked for
-- that time.") is all they learn.
--
-- The shape follows `stock_network_rows` (0137): scope raised to 'all' for
-- the body only, and the body filters on `app_org()` itself, so the raised
-- scope never widens the tenant. A caller with no organization reads nothing.
-- The branch fence applies when the caller carries a branch, as `r_branch`
-- does for branch-scoped staff.
CREATE OR REPLACE FUNCTION appointment_bay_slots(p_date date, p_bay text, p_exclude varchar)
RETURNS TABLE (start_minute integer, duration_mins integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public SET app.scope = 'all' AS $fn$
  SELECT a.start_minute, a.duration_mins
    FROM appointments a
   WHERE app_org() IS NOT NULL
     AND a.org_id = app_org()
     AND (a.branch_id IS NULL OR app_branch() IS NULL OR a.branch_id = app_branch())
     AND a.scheduled_date = p_date
     AND a.bay = p_bay
     AND a.deleted_at IS NULL
     AND a.status NOT IN ('cancelled', 'no-show')
     AND (p_exclude IS NULL OR a.id <> p_exclude)
$fn$;
