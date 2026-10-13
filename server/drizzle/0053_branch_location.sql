-- Branch location, for the public garage directory.
--
-- A customer who has not registered anywhere yet finds a garage on a map
-- (`GET /public/garages`) and registers with it. A branch appears there once
-- it has a pin: `lat_micro` / `lng_micro` are integer micro-degrees like
-- `tow_requests` (0040), `address` and `phone` are what the card shows.
-- All nullable — a branch without a pin is simply not on the map, and nothing
-- that exists today changes.
--
-- The CHECKs keep a pin on the globe and keep it whole: both halves or
-- neither, so a branch cannot be listed at latitude 24 and longitude NULL.
--
-- No RLS change. The directory read runs on the authentication plane
-- (`src/auth/directory.ts`), which is the one place that spans tenants, and
-- it reads only these columns plus the organization's name — never a tenant's
-- records.

ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "address" varchar(300);
--> statement-breakpoint
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "phone" varchar(32);
--> statement-breakpoint
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "lat_micro" integer;
--> statement-breakpoint
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "lng_micro" integer;
--> statement-breakpoint
ALTER TABLE "branches" DROP CONSTRAINT IF EXISTS "branches_pin_range_check";
--> statement-breakpoint
ALTER TABLE "branches" ADD CONSTRAINT "branches_pin_range_check" CHECK (
  ("lat_micro" IS NULL OR ("lat_micro" BETWEEN -90000000 AND 90000000))
  AND ("lng_micro" IS NULL OR ("lng_micro" BETWEEN -180000000 AND 180000000))
);
--> statement-breakpoint
ALTER TABLE "branches" DROP CONSTRAINT IF EXISTS "branches_pin_whole_check";
--> statement-breakpoint
ALTER TABLE "branches" ADD CONSTRAINT "branches_pin_whole_check"
  CHECK (("lat_micro" IS NULL) = ("lng_micro" IS NULL));
