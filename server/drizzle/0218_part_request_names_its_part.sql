-- A part request remembers which catalogue part it was raised for.
--
-- Until now the request held the part's SKU and, as its description, the
-- part's name on the day. The issue step compared that text with the part's
-- name today, so renaming the part in the catalogue stopped an approved
-- request from being issued although nothing about the need had changed.
--
-- `part_id` is written once, when the technician picks a catalogue part. The
-- issue step follows it and has no text left to compare.
--
-- NO BACKFILL. An older request keeps NULL here and keeps the text check: its
-- wording and its SKU may name two different parts (RP10), and choosing one
-- for it would guess what the technician meant.
--
-- The CHECK is the same rule at the row: a request that names its part is
-- issued with that part or not at all.
--
-- ROLLBACK: drop the constraint pair, the index and the column. Requests then
-- fall back to the text check; nothing else is lost.

ALTER TABLE "job_part_requests" ADD COLUMN IF NOT EXISTS "part_id" varchar(26);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "job_part_requests" ADD CONSTRAINT "job_part_requests_part_fk"
    FOREIGN KEY ("org_id","part_id") REFERENCES "public"."parts"("org_id","id") ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "job_part_requests" ADD CONSTRAINT "job_part_requests_issued_part_chk"
    CHECK (part_id IS NULL OR issued_part_id IS NULL OR issued_part_id = part_id);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "job_part_requests_part_idx" ON "job_part_requests" USING btree ("org_id","part_id")
  WHERE "job_part_requests"."part_id" is not null;
