-- Put the last `r_external` policy that calls `app_user()` per row into the
-- InitPlan-safe form.
--
-- 0140 rewrote "the three external policies that name a public principal" —
-- `job_cards`, `vehicles`, `invoices` — from a bare `app_user()` to
-- `(SELECT app_user())`, so PostgreSQL evaluates the principal once as an
-- InitPlan instead of once per row. It missed a fourth: the policy 0138 had
-- created two statements earlier on `vehicle_history_shares` itself.
--
-- `tests/rls-initplan.test.ts` exists to catch precisely this and reported it:
--
--     policies calling app_*() per row: vehicle_history_shares.r_external
--
-- The predicate is unchanged in meaning. `app_user()` is STABLE and takes no
-- argument, so wrapping it in a scalar subquery cannot alter the rows it
-- admits — the same two server-side principals, the hash lookup and the
-- org-scoped read, and a supplier session still keeps 0069's deny. What
-- changes is that a share table scanned under an external session calls the
-- function once rather than for every row it considers.
--
-- Nothing is widened here. Both the USING and the WITH CHECK sides keep the
-- same principal list they have had since 0138.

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
