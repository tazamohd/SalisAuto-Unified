-- 0205 — a quality check records its road test (BOARD-045).
--
-- The quality-check board draws two figures beside the notes: how far the car
-- was driven and what the odometer read afterwards. A `quality_control` row
-- held neither.
--
--   road_test_m       how far the car was driven, in whole metres, so "6.4 km"
--                     is 6400 and never a float.
--   odometer_after_km the odometer after the drive, in whole kilometres.
--
-- Both are nullable: a check with no road test recorded has no figure, not a
-- zero, and every attempt from before this migration has none. The route
-- refuses an odometer below the card's check-in reading; that compares two
-- tables, so it is not a CHECK here.
--
-- The odometer stays on the attempt. `odometer_readings` and the vehicle's
-- mileage are still written by check-in, the walkaround and delivery alone.
--
-- No policy changes: the table's RLS is 0082's, made initplan-safe by 0086.
--
-- Renumber at merge if another migration has taken 0205 by then.

ALTER TABLE "quality_control" ADD COLUMN "road_test_m" integer;
--> statement-breakpoint
ALTER TABLE "quality_control" ADD COLUMN "odometer_after_km" integer;
--> statement-breakpoint
ALTER TABLE "quality_control" ADD CONSTRAINT "quality_control_road_test_range" CHECK ("road_test_m" BETWEEN 100 AND 999900);
--> statement-breakpoint
ALTER TABLE "quality_control" ADD CONSTRAINT "quality_control_odometer_after_range" CHECK ("odometer_after_km" BETWEEN 0 AND 9999999);
