-- Put vehicle_history_shares' external policy in the InitPlan-safe form.
--
-- 0138 created `r_external` on `vehicle_history_shares` with a bare
-- `app_user()` call in USING and WITH CHECK, so the principal check ran once
-- per row instead of once per statement (the shape DEF-012 removed and
-- rls-initplan.test.ts guards). 0140 rewrote the three other external
-- policies 0138 touched and missed this one.
--
-- Same table, same RESTRICTIVE FOR ALL policy, same predicate: only the call
-- is wrapped as `(SELECT app_user())`.

--> statement-breakpoint
DO $$ BEGIN
  DROP POLICY IF EXISTS r_external ON "vehicle_history_shares";
EXCEPTION WHEN undefined_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  CREATE POLICY r_external ON "vehicle_history_shares" AS RESTRICTIVE FOR ALL
    USING (
      (SELECT app_scope()) <> 'external'
      OR (SELECT app_user()) IN ('public-history','public-history-lookup')
    )
    WITH CHECK (
      (SELECT app_scope()) <> 'external'
      OR (SELECT app_user()) IN ('public-history','public-history-lookup')
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;
