-- 0192 — measured readings on an inspection finding (FIX-008).
--
-- The inspection board reports what the technician measured, not only whether
-- a point passed: brake-pad thickness and tyre tread depth in millimetres, and
-- the battery's voltage and state of charge. No column held a number or a
-- unit, so those figures could not be recorded or shown.
--
-- `measurements` is a list of `{ key, hundredths }`:
--
--   - `key` is one of a fixed vocabulary owned by the contract
--     (`INSPECTION_MEASUREMENTS` in `packages/contract/src/entities/inspection.ts`):
--     `pad_thickness` (mm), `tread_depth` (mm), `battery_voltage` (V),
--     `battery_charge` (%). The key fixes the unit, so a reading cannot be
--     stored with a unit that disagrees with what was measured.
--   - `hundredths` is the reading as an integer count of hundredths of that
--     unit — 2.5 mm is 250, 12.6 V is 1260 — for the same reason money is
--     halalas: no binary float is ever stored or summed.
--
-- One finding can carry more than one reading (the battery has two), which is
-- why this is a list and not a value/unit column pair. An empty list is "not
-- measured"; it is the default, so every existing finding reads as not
-- measured rather than as zero.
--
-- Two CHECKs hold what is true of every reading whoever writes it: the column
-- is a list, and every value in it is a non-negative whole number of
-- hundredths. The key vocabulary, the per-key bounds and uniqueness are the
-- contract's, enforced at the two write paths that reach this column
-- (`POST /job-cards/:id/inspection-findings` and the generic PATCH): the
-- bounds are typo guards that may be retuned, and a stored reading must not
-- become unreadable when they are.
--
-- Row security. No policy is added or altered: the column joins a table that
-- is already ENABLE + FORCE ROW LEVEL SECURITY with the tenant, branch and
-- assignment policies of 0137 and later, and those policies govern the row,
-- whichever columns it has.
ALTER TABLE "inspection_findings"
  ADD COLUMN "measurements" jsonb DEFAULT '[]'::jsonb NOT NULL;
--> statement-breakpoint
ALTER TABLE "inspection_findings"
  ADD CONSTRAINT "inspection_findings_measurements_array"
  CHECK (jsonb_typeof("measurements") = 'array');
--> statement-breakpoint
ALTER TABLE "inspection_findings"
  ADD CONSTRAINT "inspection_findings_measurements_whole"
  CHECK (NOT jsonb_path_exists(
    "measurements",
    '$[*] ? (!exists(@.hundredths) || @.hundredths.type() != "number" || @.hundredths < 0 || @.hundredths != @.hundredths.floor())'
  ));
