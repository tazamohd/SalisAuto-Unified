-- Job card: the vehicle's parts and the check-in odometer.
--
-- `vehicle_label` stays the one line the board, the search and every print
-- shows ("Toyota Camry 2.5 2022"). These columns are its parts — brand,
-- series, model, model year — recorded separately so a report can group by
-- brand or year without parsing a string, plus the odometer reading taken
-- when the car was checked in.
--
-- All nullable: a card opened before this migration, or by a caller that
-- only had a label (the appointment hand-off copies the appointment's label;
-- the AI tool takes a label), carries nulls here and keeps its label. The
-- form that opens a card from the counter fills every one of them.
--
-- `odometer_km` is the reading at check-in, distinct from `vehicles.mileage_km`
-- (the car's latest known reading). The CHECKs bound the year to the range a
-- road car can plausibly carry and refuse a negative odometer; the upper
-- bound on the year is loose on purpose, since a database constraint cannot
-- know the current calendar year — the contract refuses anything past next
-- year, and the CHECK is the backstop against a typo like 20222.
--
-- The same four parts go on `vehicles` (where they properly live — the car's
-- own record) and on `appointments` (a booking names the car before any
-- record exists, and the job card opened from it copies them). The odometer
-- is the job card's alone: `vehicles.mileage_km` is already the car's latest
-- reading, and a booking has no reading to take.
--
-- No RLS change: these are columns on tables whose policies already cover
-- every row, and no new index — nothing filters on them yet.

ALTER TABLE "vehicles" ADD COLUMN IF NOT EXISTS "vehicle_brand" varchar(60);
--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN IF NOT EXISTS "vehicle_series" varchar(80);
--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN IF NOT EXISTS "vehicle_model" varchar(60);
--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN IF NOT EXISTS "vehicle_year" integer;
--> statement-breakpoint
ALTER TABLE "vehicles" DROP CONSTRAINT IF EXISTS "vehicles_vehicle_year_check";
--> statement-breakpoint
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_vehicle_year_check"
  CHECK ("vehicle_year" IS NULL OR ("vehicle_year" >= 1950 AND "vehicle_year" <= 2100));
--> statement-breakpoint

ALTER TABLE "appointments" ADD COLUMN IF NOT EXISTS "vehicle_brand" varchar(60);
--> statement-breakpoint
ALTER TABLE "appointments" ADD COLUMN IF NOT EXISTS "vehicle_series" varchar(80);
--> statement-breakpoint
ALTER TABLE "appointments" ADD COLUMN IF NOT EXISTS "vehicle_model" varchar(60);
--> statement-breakpoint
ALTER TABLE "appointments" ADD COLUMN IF NOT EXISTS "vehicle_year" integer;
--> statement-breakpoint
-- The VIN as given at booking. Not unique: the vehicle record (`vehicles.vin`,
-- unique per tenant) is the authority; a booking only carries it forward.
ALTER TABLE "appointments" ADD COLUMN IF NOT EXISTS "vin" varchar(17);
--> statement-breakpoint
ALTER TABLE "appointments" DROP CONSTRAINT IF EXISTS "appointments_vehicle_year_check";
--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_vehicle_year_check"
  CHECK ("vehicle_year" IS NULL OR ("vehicle_year" >= 1950 AND "vehicle_year" <= 2100));
--> statement-breakpoint

ALTER TABLE "job_cards" ADD COLUMN IF NOT EXISTS "vehicle_brand" varchar(60);
--> statement-breakpoint
ALTER TABLE "job_cards" ADD COLUMN IF NOT EXISTS "vehicle_series" varchar(80);
--> statement-breakpoint
ALTER TABLE "job_cards" ADD COLUMN IF NOT EXISTS "vehicle_model" varchar(60);
--> statement-breakpoint
ALTER TABLE "job_cards" ADD COLUMN IF NOT EXISTS "vehicle_year" integer;
--> statement-breakpoint
ALTER TABLE "job_cards" ADD COLUMN IF NOT EXISTS "odometer_km" integer;
--> statement-breakpoint
ALTER TABLE "job_cards" DROP CONSTRAINT IF EXISTS "job_cards_vehicle_year_check";
--> statement-breakpoint
ALTER TABLE "job_cards" ADD CONSTRAINT "job_cards_vehicle_year_check"
  CHECK ("vehicle_year" IS NULL OR ("vehicle_year" >= 1950 AND "vehicle_year" <= 2100));
--> statement-breakpoint
ALTER TABLE "job_cards" DROP CONSTRAINT IF EXISTS "job_cards_odometer_km_check";
--> statement-breakpoint
ALTER TABLE "job_cards" ADD CONSTRAINT "job_cards_odometer_km_check"
  CHECK ("odometer_km" IS NULL OR ("odometer_km" >= 0 AND "odometer_km" <= 9999999));
