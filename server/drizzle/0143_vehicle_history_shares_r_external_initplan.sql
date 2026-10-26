-- Put the fourth external policy that names a public principal into the
-- InitPlan-safe form.
--
-- 0140 rewrote `job_cards`, `vehicles` and `invoices` — the three policies
-- that name a public principal — from a bare `app_user()` call to
-- `(SELECT app_user())`, so the tenant context is evaluated once per
-- statement rather than once per row (DEF-012). It left the fourth one:
-- `vehicle_history_shares.r_external`, which 0138 wrote in the bare form.
--
-- The predicate is otherwise unchanged — the same two public principals, the
-- same read and write scopes, the same deny for a supplier session. Only the
-- call's shape changes, and `rls-initplan.test.ts` is what says so.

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
