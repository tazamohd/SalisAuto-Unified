-- A technician reads their own bookings.
--
-- `r_own` on `appointments` (0014) compared `technician_id` with the signed-in
-- user's id. `technician_id` holds a `technicians.id`, so it matched no
-- booking anybody gave them and the technician's schedule stayed empty. 0146
-- corrected the same mistake on `job_cards` by going through
-- `technicians.user_id`; this takes the same form.
--
-- Only this one policy is replaced, for the same two scopes, and the
-- `created_by` part is kept. The `app_*()` calls are scalar subqueries, per
-- 0078 and `tests/rls-initplan.test.ts`. The `technicians` subquery runs under
-- the caller's own row-level security, so it cannot reach another
-- organization's record. `appointment_reminders` (0044) and
-- `appointment_services` (0204) narrow through `appointments`, so they follow.
DROP POLICY IF EXISTS r_own ON "appointments";
--> statement-breakpoint
CREATE POLICY r_own ON "appointments" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('own','assigned')
    OR created_by = (SELECT app_user())
    OR technician_id IN (SELECT id FROM technicians WHERE user_id = (SELECT app_user()))
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('own','assigned')
    OR created_by = (SELECT app_user())
    OR technician_id IN (SELECT id FROM technicians WHERE user_id = (SELECT app_user()))
  );
