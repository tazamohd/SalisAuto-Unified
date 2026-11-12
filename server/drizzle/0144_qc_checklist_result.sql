-- Workshop flow phase 5 — quality control that is recorded.
--
-- `quality_control` (0082) already holds one row per QC attempt on a job card:
-- pass/fail, inspector, time, notes. What it never held is *what was checked*.
-- Two columns:
--
--   checklist  the items checked on this attempt, as recorded: each item's
--              key and label at the time (a garage may rename an item later;
--              the record keeps what the inspector actually saw), whether it
--              passed, and an optional note.
--   result     'pass' or 'return' — the decision this attempt records. Null on
--              rows from before this migration, which the gate reads by their
--              `passed` flag.
--
-- The qc → delivery and qc → repair gates (D-219, `workshop.gateQcRecorded`)
-- read the latest attempt on the card. A row is never edited: a car that comes
-- back to QC gets a new attempt, so the history of returns survives.
--
-- No policy changes: the table's RLS is 0082's, made initplan-safe by 0086.

ALTER TABLE "quality_control" ADD COLUMN IF NOT EXISTS "checklist" jsonb DEFAULT '[]'::jsonb NOT NULL;
--> statement-breakpoint
ALTER TABLE "quality_control" ADD COLUMN IF NOT EXISTS "result" varchar(16);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "quality_control" ADD CONSTRAINT "quality_control_result_check"
    CHECK ("result" IS NULL OR "result" IN ('pass','return'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A pass is a pass: the flag and the decision cannot disagree on a new row.
DO $$ BEGIN
  ALTER TABLE "quality_control" ADD CONSTRAINT "quality_control_result_passed_check"
    CHECK ("result" IS NULL OR ("result" = 'pass') = "passed");
EXCEPTION WHEN duplicate_object THEN null; END $$;
