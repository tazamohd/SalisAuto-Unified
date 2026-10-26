-- Restore the waiting-room board's external exception on job_cards, and put
-- the three external policies that name a public principal into the
-- InitPlan-safe form.
--
-- 0138 (the vehicle service-history shares) replaces the `r_external` policy
-- on a table rather than widening it, because it needs a second named
-- principal beside the one already there. On `vehicles` it kept 0072's
-- `public-approval` and added `public-history`. On `job_cards` it did not:
-- 0134 had given the waiting-room board `public-waiting-room` on that table,
-- and the replacement named only `public-history`.
--
-- So the board — the public waiting-room display, which is read-only and
-- branch-narrowed on purpose — lost the one exception 0134 gave it, and the
-- counter's queue and the job cards behind it went dark.
--
-- The renumbering is what made it visible: as 0131 (where the branch wrote
-- it) that migration ran *before* 0134, so 0134's board exception was the
-- last word. Renumbered to 0138, it runs after, and its replacement is.
--
-- This restores the board's read and leaves its write refusal alone, and
-- rewrites the three policies that name a principal in the `(SELECT app_user())`
-- form the rest of the schema uses, so the check is an InitPlan rather than a
-- per-row call.

--> statement-breakpoint
DO $$ BEGIN
  DROP POLICY IF EXISTS r_external ON "job_cards";
EXCEPTION WHEN undefined_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  CREATE POLICY r_external ON "job_cards" AS RESTRICTIVE FOR ALL
    USING (
      (SELECT app_scope()) <> 'external'
      OR (SELECT app_user()) IN ('public-waiting-room','public-history')
    )
    WITH CHECK (
      (SELECT app_scope()) <> 'external'
      OR (SELECT app_user()) = 'public-history'
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  DROP POLICY IF EXISTS r_external ON "vehicles";
EXCEPTION WHEN undefined_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  CREATE POLICY r_external ON "vehicles" AS RESTRICTIVE FOR ALL
    USING (
      (SELECT app_scope()) <> 'external'
      OR (SELECT app_user()) IN ('public-approval','public-history')
    )
    WITH CHECK (
      (SELECT app_scope()) <> 'external'
      OR (SELECT app_user()) IN ('public-approval','public-history')
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  DROP POLICY IF EXISTS r_external ON "invoices";
EXCEPTION WHEN undefined_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  CREATE POLICY r_external ON "invoices" AS RESTRICTIVE FOR ALL
    USING (
      (SELECT app_scope()) <> 'external'
      OR (SELECT app_user()) = 'public-history'
    )
    WITH CHECK (
      (SELECT app_scope()) <> 'external'
      OR (SELECT app_user()) = 'public-history'
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;
