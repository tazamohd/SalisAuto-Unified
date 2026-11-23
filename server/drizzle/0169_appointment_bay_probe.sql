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
-- no name, no plate, no count. It holds its own tenant line, filtering on
-- `app_org()` explicitly (the owner may be a superuser, which RLS does not
-- bind even when FORCEd — 0031, 0137).
--
-- SECURITY DEFINER alone does not read past `r_self` when the owner is not a
-- superuser: FORCE RLS binds the owner too, and the caller's `app.scope`
-- ('self') travels into the body. So the read is split the way
-- `stock_network` is (0137): the inner half raises `app.scope` to 'all' for
-- its own body, which lifts `r_self`, `r_own` and `r_branch` and keeps
-- `p_tenant`; the outer half passes the caller's real scope in, and the inner
-- half answers only an allowlist of scopes — never `external`.
-- The overlap test is `overlaps()` from the contract rule, and cancelled and
-- no-show bookings free their slot, as the writer already treats them.
--
-- The staff path keeps its own check, unchanged; the writer calls this only
-- for a `self`-scope principal.

CREATE OR REPLACE FUNCTION appointment_bay_taken_probe(
  p_caller_scope text,
  p_bay varchar,
  p_date date,
  p_start_minute integer,
  p_duration_mins integer,
  p_exclude_id varchar
)
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public SET app.scope = 'all' AS $fn$
DECLARE
  org varchar := app_org();
BEGIN
  IF org IS NULL THEN
    RAISE EXCEPTION 'appointment_bay_taken needs a tenant context' USING ERRCODE = 'insufficient_privilege';
  END IF;
  -- An allowlist, so a scope added later is refused until someone decides it
  -- should be answered. `self` is the customer this exists for; the rest are
  -- staff, who could read the diary anyway.
  IF p_caller_scope IS NULL
     OR p_caller_scope NOT IN ('self', 'platform', 'all', 'org', 'branch', 'own', 'assigned') THEN
    RAISE EXCEPTION 'appointment_bay_taken is not available to this account' USING ERRCODE = 'insufficient_privilege';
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
--> statement-breakpoint
-- Nothing but the outer half may call the inner one: it takes the scope as an
-- argument, so a direct call could claim any scope it liked.
REVOKE EXECUTE ON FUNCTION appointment_bay_taken_probe(text, varchar, date, integer, integer, varchar) FROM PUBLIC;
--> statement-breakpoint
-- Outer half: SECURITY DEFINER so it may call the inner one, but with no
-- function-level SET, so `app_scope()` here still reads the caller's session.
-- EXECUTE stays with PUBLIC, as for `stock_network` and
-- `part_branch_stock_apply` (0137): the application role may be created after
-- this migration runs (first deploy), so a grant to it here could be skipped.
CREATE OR REPLACE FUNCTION appointment_bay_taken(
  p_bay varchar,
  p_date date,
  p_start_minute integer,
  p_duration_mins integer,
  p_exclude_id varchar DEFAULT NULL
)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $fn$
  SELECT appointment_bay_taken_probe(app_scope(), p_bay, p_date, p_start_minute, p_duration_mins, p_exclude_id)
$fn$;
