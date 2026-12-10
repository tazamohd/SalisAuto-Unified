-- 0173 — check-in intake on the job card: fuel level, belongings, add-ons and
-- the reported issues, as columns.
--
-- Completing a check-in (`POST /jobs/:id/transition`, `checkin → inspection`)
-- is the intake act: the receiver reads the odometer, the fuel level and what
-- the customer left in the car, and writes down what the customer said. The
-- odometer already had a home (`job_cards.odometer_km`, `odometer_readings`,
-- `vehicles.mileage_km` — CC-04); the rest travelled only as the transition's
-- free-text `reason`, which is an audit field: no screen could read a fuel
-- level back, no report could count belongings, and a reason is truncated at
-- 500 characters.
--
-- Four nullable columns on `job_cards`, written by the transition route alone
-- and only on that edge:
--
--   fuel_eighths      integer, CHECK 0..8 — the unit vehicles.fuel_eighths and
--                     the loaner register already use, so a reading taken at
--                     the counter compares with one taken later. 0 is a real
--                     reading (the car arrived dry); NULL is "not recorded".
--   belongings        text[], CHECK holds the contract's five stable keys
--                     (CHECK_IN_BELONGINGS) — labels are the screen's to
--                     translate, the row keeps the key.
--   addons_accepted   text[] — the service packages the customer accepted at
--                     the counter, by name (what the estimate stage prices).
--   reported_issues   text — the customer's own words as typed at the counter,
--                     beside `complaint` (what the booking said), never over it.
--
-- No new table, so no new policy: `job_cards` already carries the tenant,
-- branch and self-scope policies (0001, 0014) and FORCE ROW LEVEL SECURITY,
-- and these columns inherit them. The application role's table-level grants
-- (scripts/migrate.ts) cover the new columns.
--
-- No back-fill. A card checked in before this migration has no intake to
-- recover — what it had is its transition's `reason` on the audit trail, and
-- parsing that text into structured fields would be guessing.

ALTER TABLE "job_cards" ADD COLUMN "fuel_eighths" integer;--> statement-breakpoint
ALTER TABLE "job_cards" ADD COLUMN "belongings" text[];--> statement-breakpoint
ALTER TABLE "job_cards" ADD COLUMN "addons_accepted" text[];--> statement-breakpoint
ALTER TABLE "job_cards" ADD COLUMN "reported_issues" text;--> statement-breakpoint
ALTER TABLE "job_cards" ADD CONSTRAINT "job_cards_fuel_eighths_chk"
  CHECK ("fuel_eighths" IS NULL OR "fuel_eighths" BETWEEN 0 AND 8);--> statement-breakpoint
ALTER TABLE "job_cards" ADD CONSTRAINT "job_cards_belongings_chk"
  CHECK (
    "belongings" IS NULL
    OR "belongings" <@ ARRAY['sunglasses','phone_charger','documents','spare_key','gps_device']::text[]
  );
