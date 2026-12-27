-- A technician's own appointments are the ones assigned to their technician row.
--
-- `r_own` compared `appointments.technician_id` with `app_user()`, but the
-- column holds `technicians.id`, not a `users.id`. A technician token therefore
-- matched no appointment assigned to them. `job_cards.r_own` already resolves
-- the assignment through `technicians.user_id` (0002/0014); appointments now
-- does the same, and `created_by` still lets a technician see a booking they
-- entered themselves.

DROP POLICY r_own ON appointments;
--> statement-breakpoint
CREATE POLICY r_own ON appointments AS RESTRICTIVE FOR ALL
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
