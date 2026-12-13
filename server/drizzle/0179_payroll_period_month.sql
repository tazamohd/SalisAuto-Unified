-- 0179 — a payroll period is a real calendar month: `YYYY-MM` with MM 01–12.
--
-- The contract's `payrollPeriod` checked only `\d{4}-\d{2}`, so `2026-13`,
-- `2026-00` or `2026-18` were accepted and stored. `tests/hr.test.ts` minted
-- `2026-1${random 0–8}` for its draft runs, which is how a run labelled
-- `2026-13` came to exist. Such a run has no last day to date its ledger
-- entry on (`payrollEntryDate` falls back to "today"), sorts after December,
-- and matches no commission period. The contract now refuses a month outside
-- 01–12; this migration cleans up what is already stored and makes the
-- database refuse it too.
--
-- Three steps, in this order:
--
--   1. **Draft runs with an impossible period are soft-deleted**, with their
--      live lines. A draft has posted nothing to the ledger and its intended
--      month cannot be inferred (`2026-13` might have meant 2027-01 or nothing
--      at all), so relabelling would be a guess. Soft delete is reversible:
--      an owner who wants one back restores it with a corrected period in the
--      same UPDATE (the CHECK in step 2 refuses a restore that keeps the bad
--      label). Lines are deleted before their run so no live line is left
--      pointing at a deleted run.
--   2. **The CHECK is added `NOT VALID`.** A run *posted* with an impossible
--      period is frozen (§5b: a posted run cannot be reopened or edited) and
--      has a journal entry referencing it, so this migration does not touch
--      it. `NOT VALID` lets the constraint exist over such a row while every
--      INSERT and UPDATE from now on is checked.
--   3. **The CHECK is validated when nothing violates it**, which is every
--      database that never posted a bad run (CI, a fresh install, and staging
--      unless someone posted one). Where a posted bad run exists the
--      constraint stays NOT VALID, still enforcing new writes; the run is
--      listed by `SELECT id, org_id, period FROM payroll_runs WHERE NOT
--      (period ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')` for a human to review.
--
-- The pattern is the contract's `PAYROLL_PERIOD_PATTERN`. `schema.ts` does not
-- model CHECK constraints, so there is no schema or snapshot change.
--
-- Row security. No policy is added or altered. The cleanup has to reach every
-- tenant — a bad period anywhere is the same defect — but both tables are
-- FORCE ROW LEVEL SECURITY (0009), which binds the owner too: run as the
-- migration role with no `app.org_id`, the two UPDATEs would match nothing,
-- and step 3 would then try to validate over rows it could not see. So FORCE
-- is lifted for the cleanup and restored straight after, inside the one
-- transaction drizzle runs pending migrations in; no other session ever sees
-- the tables without it. Lifting FORCE only exempts the owner — the API's
-- `salis_app` role is not the owner, so its policies never stopped applying.
ALTER TABLE "payroll_lines" NO FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "payroll_runs" NO FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
UPDATE "payroll_lines" AS l
SET "deleted_at" = now(), "updated_at" = now()
FROM "payroll_runs" AS r
WHERE l."payroll_run_id" = r."id"
  AND l."org_id" = r."org_id"
  AND l."deleted_at" IS NULL
  AND r."deleted_at" IS NULL
  AND r."status" = 'draft'
  AND r."period" !~ '^[0-9]{4}-(0[1-9]|1[0-2])$';
--> statement-breakpoint
UPDATE "payroll_runs"
SET "deleted_at" = now(), "updated_at" = now()
WHERE "deleted_at" IS NULL
  AND "status" = 'draft'
  AND "period" !~ '^[0-9]{4}-(0[1-9]|1[0-2])$';
--> statement-breakpoint
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'payroll_runs_period_month_chk'
      AND conrelid = 'payroll_runs'::regclass
  ) THEN
    ALTER TABLE "payroll_runs"
      ADD CONSTRAINT "payroll_runs_period_month_chk"
      CHECK ("period" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$') NOT VALID;
  END IF;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM "payroll_runs"
    WHERE NOT ("period" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
  ) THEN
    ALTER TABLE "payroll_runs" VALIDATE CONSTRAINT "payroll_runs_period_month_chk";
  END IF;
END $$;
--> statement-breakpoint
ALTER TABLE "payroll_lines" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "payroll_runs" FORCE ROW LEVEL SECURITY;
