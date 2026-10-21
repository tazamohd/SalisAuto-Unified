-- CC-02: expected duration on the job card, and the records the technician
-- KPIs are computed from (checklist W3).
--
-- No new table. Every figure this adds is derived from rows the workshop
-- already keeps — job cards, CC-01's `job_time_entries`, `time_clock_entries`,
-- `staff_schedules` and `customer_feedback`. What was missing was two
-- recorded facts that no aggregate can derive:
--
--   1. **how long the work was expected to take** (`job_cards.expected_minutes`)
--   2. **which earlier job a second visit redoes** (`job_cards.redoes_job_card_id`)
--
-- Until 0094 there was nothing to compare an expectation against: the
-- leaderboard's comment said efficiency "would need estimated-versus-actual
-- labour hours per job" and refused to invent one. 0094 added the net timer
-- minutes; this migration adds the other half, and the division lives in
-- `packages/contract/src/rules/technician-kpis.ts` so one module defines it.
--
-- ─── Why `expected_source` is a column and not a comment ──────────────────
--
-- 90 typed by an advisor and 90 read off the canned job's standard time are
-- the same integer. When an efficiency figure is disputed — and a figure that
-- ranks named staff by revenue will be — the question is always where the
-- expectation came from. So it is recorded: `manual`, `standard`, or
-- `suggested` (the median net time of this garage's own completed jobs of the
-- same service). The three `expected_*` columns are pinned to each other by
-- CHECKs: a minute count with no source, or a source with no minute count, is
-- refused by the database rather than left for a route to remember.
--
-- `expected_set_by` is on the row and not only in the audit log. An expected
-- duration is an expectation somebody is accountable for; reading the audit
-- log to find out who set it is not the same as the record saying so.
--
-- ─── Why the comeback link is a self-reference and not a flag ─────────────
--
-- A boolean `was_rework` would say a job was redone without saying what it
-- redid, so the rework KPI could not attribute it: the comeback counts against
-- the technician of the **original** job, which is the only attribution that
-- answers "did the work hold?". The link is therefore to the job card itself,
-- with a FK (restrict — the original must not be deletable out from under the
-- figure) and a CHECK that it is never the job's own id. A comeback on a
-- comeback is deliberately allowed: that chain is the most informative thing a
-- quality report can show, and forbidding it would record less truth, not more.
--
-- ─── Why the standard time sits on `canned_jobs` ──────────────────────────
--
-- The brief says "prefill from the standard job time on the canned job", and
-- `canned_jobs` (0020) has `price_halalas` and `line_count` and no duration at
-- all — the catalog prices a bundle and never timed it. Two columns are added:
-- `standard_minutes`, and `service`, which is which of the job-card services
-- the package is the garage's standard bundle for. The service column is not
-- optional cleverness: `category` is free text an advisor types, so without
-- `service` nothing can look a standard time up from a job card. The partial
-- unique index makes at most one canned job per organization the standard for
-- a service, so the prefill resolves one number rather than choosing between
-- two.
--
-- ─── No RLS work here ─────────────────────────────────────────────────────
--
-- Both tables already have RLS enabled, forced, and their policies — 0014 and
-- later for `job_cards`, 0020 for `canned_jobs`. A column added to a table
-- under RLS is covered by the table's existing policies; adding or restating a
-- policy here would fork the two definitions. The new columns carry no
-- per-row visibility rule of their own: an expected duration is as visible as
-- the job card it is on, which is the correct answer and the existing one.
--
-- Who may *write* the expected duration is not an RLS question either — it is
-- a per-garage role decision (`workshop.expectedDurationRoles`, D-094) read by
-- `server/src/routes/workshop.ts` on the assign route. Unset, `jobcards:e`
-- alone governs, exactly as before this migration.

ALTER TABLE "job_cards" ADD COLUMN IF NOT EXISTS "expected_minutes" integer;
--> statement-breakpoint
ALTER TABLE "job_cards" ADD COLUMN IF NOT EXISTS "expected_source" varchar(16);
--> statement-breakpoint
ALTER TABLE "job_cards" ADD COLUMN IF NOT EXISTS "expected_set_by" varchar(26);
--> statement-breakpoint
ALTER TABLE "job_cards" ADD COLUMN IF NOT EXISTS "expected_set_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "job_cards" ADD COLUMN IF NOT EXISTS "redoes_job_card_id" varchar(26);
--> statement-breakpoint

-- The source names are the contract's `expectedSource` enum. A name the
-- application cannot render is a real defect, so the database refuses it.
DO $$ BEGIN
  ALTER TABLE "job_cards" ADD CONSTRAINT "job_cards_expected_source_chk"
    CHECK ("expected_source" IS NULL OR "expected_source" IN ('manual','standard','suggested'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- The minute count and its source stand or fall together.
DO $$ BEGIN
  ALTER TABLE "job_cards" ADD CONSTRAINT "job_cards_expected_pair_chk"
    CHECK (("expected_minutes" IS NULL) = ("expected_source" IS NULL));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- 1 … 1440 minutes: zero is not "not stated" (NULL is), and the ceiling is a
-- day of clock time. Mirrors EXPECTED_MINUTES_MIN/MAX in the contract rules.
DO $$ BEGIN
  ALTER TABLE "job_cards" ADD CONSTRAINT "job_cards_expected_minutes_chk"
    CHECK ("expected_minutes" IS NULL OR ("expected_minutes" >= 1 AND "expected_minutes" <= 1440));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- Who set it and when are recorded together with what was set.
DO $$ BEGIN
  ALTER TABLE "job_cards" ADD CONSTRAINT "job_cards_expected_setter_chk"
    CHECK (
      ("expected_minutes" IS NULL AND "expected_set_by" IS NULL AND "expected_set_at" IS NULL)
      OR ("expected_minutes" IS NOT NULL AND "expected_set_by" IS NOT NULL AND "expected_set_at" IS NOT NULL)
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- A job cannot be the comeback for itself.
DO $$ BEGIN
  ALTER TABLE "job_cards" ADD CONSTRAINT "job_cards_redoes_not_self_chk"
    CHECK ("redoes_job_card_id" IS NULL OR "redoes_job_card_id" <> "id");
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- `restrict`: the original job must not be deletable out from under a rework
-- figure that counts against its technician. Same discipline as every other FK
-- in this schema. Cross-tenant linking is impossible on top of this — the
-- assigning route resolves the target under the caller's own RLS context, so a
-- job card in another organization reads as absent (404, never 403).
DO $$ BEGIN
  ALTER TABLE "job_cards" ADD CONSTRAINT "job_cards_redoes_job_card_id_job_cards_id_fk"
    FOREIGN KEY ("redoes_job_card_id") REFERENCES "public"."job_cards"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- Comebacks are read by the job they redo, not by themselves. Partial:
-- almost no job card is a comeback.
CREATE INDEX IF NOT EXISTS "job_cards_redoes_idx" ON "job_cards" ("org_id","redoes_job_card_id")
  WHERE "redoes_job_card_id" IS NOT NULL;
--> statement-breakpoint

-- ─── canned_jobs: the standard job time ──────────────────────────────────

ALTER TABLE "canned_jobs" ADD COLUMN IF NOT EXISTS "service" varchar(32);
--> statement-breakpoint
ALTER TABLE "canned_jobs" ADD COLUMN IF NOT EXISTS "standard_minutes" integer;
--> statement-breakpoint

-- Same bounds as a job card's expected duration — the one prefills the other,
-- and a standard time the job card would refuse is not a standard time.
DO $$ BEGIN
  ALTER TABLE "canned_jobs" ADD CONSTRAINT "canned_jobs_standard_minutes_chk"
    CHECK ("standard_minutes" IS NULL OR ("standard_minutes" >= 1 AND "standard_minutes" <= 1440));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- A standard time nothing can look up is a column nobody reads.
DO $$ BEGIN
  ALTER TABLE "canned_jobs" ADD CONSTRAINT "canned_jobs_standard_needs_service_chk"
    CHECK ("standard_minutes" IS NULL OR "service" IS NOT NULL);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- One standard job time per service per organization, so the prefill resolves
-- one number. Partial on both columns: a package may tag a service without
-- claiming to be the standard for it.
CREATE UNIQUE INDEX IF NOT EXISTS "canned_jobs_standard_service_idx" ON "canned_jobs" ("org_id","service")
  WHERE "service" IS NOT NULL AND "standard_minutes" IS NOT NULL AND "deleted_at" IS NULL;
