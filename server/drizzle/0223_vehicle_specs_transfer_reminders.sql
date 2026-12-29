-- 0223 — what the vehicle profile records (BOARD-014).
--
--   - `vehicles`: engine, gearbox, colour, fuel, engine oil and tyre size, as
--     staff read them off the car. All optional and free text; no value is
--     filled in here or derived from the VIN, so every existing car stays "not
--     recorded".
--   - `vehicle_documents.last_reminded_at`: when the messaging provider last
--     accepted a text to the owner about the paper. A paper filed in place of
--     an old one is a new row and starts with none.
--   - `service_reminders`: a reminder may also come from work the customer
--     declined; `source_id` is then the `declined_jobs` row.
--
-- The three tables are already under forced row-level security and the new
-- columns sit under the policies they have. Every column is nullable without a
-- default, so no table is rewritten; the two CHECKs are replaced by wider ones
-- that every existing row satisfies.

ALTER TABLE "vehicles"
  ADD COLUMN "engine" varchar(60),
  ADD COLUMN "gearbox" varchar(40),
  ADD COLUMN "colour" varchar(40),
  ADD COLUMN "fuel" varchar(40),
  ADD COLUMN "engine_oil" varchar(40),
  ADD COLUMN "tyre_size" varchar(24);
--> statement-breakpoint
ALTER TABLE "vehicle_documents" ADD COLUMN "last_reminded_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "service_reminders" DROP CONSTRAINT "service_reminders_created_from_check";
--> statement-breakpoint
ALTER TABLE "service_reminders" ADD CONSTRAINT "service_reminders_created_from_check"
  CHECK ("created_from" IN ('job','invoice','manual','declined_job'));
--> statement-breakpoint
ALTER TABLE "service_reminders" DROP CONSTRAINT "service_reminders_source_check";
--> statement-breakpoint
ALTER TABLE "service_reminders" ADD CONSTRAINT "service_reminders_source_check"
  CHECK (("created_from" = 'manual') = ("source_id" IS NULL));
