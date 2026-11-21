-- Fleet portal terms: a monthly budget and an auto-approval limit per fleet,
-- the flag that makes one customer of the fleet its portal manager, and the
-- `app_fleet()` context function the fleet portal's policies read.
--
-- Board: workshop-flow `FleetPortal` (a logged-in fleet manager sees the
-- estimates awaiting their approval, the fleet's vehicles in the workshop, and
-- the month's budget). Who can read what is 0164; this migration only adds
-- the columns and the function.
--
-- Money is integer halalas (bigint) like every other money column. Both
-- columns are NULLable on purpose: NULL means "not configured". A fleet with no
-- budget has no remainder to compute, and a fleet with no auto-approval limit
-- has nothing auto-approved — every sent estimate waits for the manager.
-- Zero is a legal value (a limit of 0 auto-approves nothing; a budget of 0 is
-- an exhausted one); negative is not.
--
-- `customers.fleet_portal_manager` is only meaningful on a customer that
-- belongs to a fleet, so the CHECK ties the two: a manager flag without a
-- `fleet_id` is refused instead of silently granting nothing. The NOT NULL
-- DEFAULT false backfills every existing row, so the CHECK validates at once.
--
-- `app_fleet()` is `app.fleet_id`, which `applyTenantContext` sets only for a
-- self-scoped principal whose customer row is a fleet portal manager, and to ''
-- for everyone else — so it is NULL for staff, plain customers, and any other
-- tenant's fleet manager.

ALTER TABLE "fleets"
  ADD COLUMN IF NOT EXISTS "monthly_budget_halalas" bigint,
  ADD COLUMN IF NOT EXISTS "auto_approval_limit_halalas" bigint;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleets" ADD CONSTRAINT "fleets_monthly_budget_check"
    CHECK ("monthly_budget_halalas" IS NULL OR "monthly_budget_halalas" >= 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleets" ADD CONSTRAINT "fleets_auto_approval_limit_check"
    CHECK ("auto_approval_limit_halalas" IS NULL OR "auto_approval_limit_halalas" >= 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
ALTER TABLE "customers"
  ADD COLUMN IF NOT EXISTS "fleet_portal_manager" boolean NOT NULL DEFAULT false;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "customers" ADD CONSTRAINT "customers_fleet_portal_manager_check"
    CHECK (NOT "fleet_portal_manager" OR "fleet_id" IS NOT NULL);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_fleet() RETURNS text
  LANGUAGE sql STABLE PARALLEL SAFE SET search_path = pg_catalog AS
$$ SELECT nullif(current_setting('app.fleet_id', true), '') $$;
