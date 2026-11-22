-- 0169: a yes/no probe for a customer's booking, so one customer cannot take
-- a bay slot another customer already holds.
--
-- The bay-clash rule (`checkBayFree`, packages/contract/src/rules/workshop.ts)
-- runs in the appointments writer against the rows the caller may see. For a
-- staff member that is the workshop's diary. For a customer it is only their
-- own bookings — `appointments` carries `r_self` — so another customer's
-- booking was invisible and the second request for the same slot was accepted.
--
-- The rule needs an answer the customer's own policy cannot give, so this
-- function reads past it and returns only whether the slot is taken: no row,
-- no name, no plate, no count. It is SECURITY DEFINER for that one read and
-- holds its own tenant line, filtering on `app_org()` explicitly (the owner
-- may be a superuser, which RLS does not bind even when FORCEd — 0031, 0137).
-- The overlap test is `overlaps()` from the contract rule, and cancelled and
-- no-show bookings free their slot, as the writer already treats them.
--
-- The staff path keeps its own check, unchanged; the writer calls this only
-- for a `self`-scope principal.

CREATE OR REPLACE FUNCTION appointment_bay_taken(
  p_bay varchar,
  p_date date,
  p_start_minute integer,
  p_duration_mins integer,
  p_exclude_id varchar DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  org varchar := app_org();
BEGIN
  IF org IS NULL THEN
    RAISE EXCEPTION 'appointment_bay_taken needs a tenant context' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN EXISTS (
    SELECT 1
      FROM appointments a
     WHERE a.org_id = org
       AND a.scheduled_date = p_date
       AND a.bay = p_bay
       AND a.deleted_at IS NULL
       AND a.status NOT IN ('cancelled', 'no-show')
       AND (p_exclude_id IS NULL OR a.id <> p_exclude_id)
       AND a.start_minute < p_start_minute + p_duration_mins
       AND p_start_minute < a.start_minute + a.duration_mins
  );
END
$fn$;
-- EXECUTE stays with PUBLIC, as for `part_branch_stock_apply` (0137): the
-- application role may be created after this migration runs (first deploy),
-- so a grant to it here could be skipped. The function refuses without a
-- tenant context and answers only true or false within the caller's own org.
