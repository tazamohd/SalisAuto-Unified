-- 0218 — which ZATCA warnings were already given (WF13, ZATCA-6).
--
-- `zatca_submissions.deadline_at` and `zatca_egs_units.certificate_expires_at`
-- were stored and nothing warned anyone about either. The worker in
-- `server/src/jobs/zatca-warnings.ts` now does, once per stage, and these
-- columns are how it remembers across a restart:
--
--   * `zatca_submissions.deadline_warned_at` — when the workshop was told that
--     this waiting document has under six hours left;
--   * `zatca_submissions.overdue_warned_at` — when it was told that the limit
--     has passed with the document still waiting;
--   * `zatca_egs_units.certificate_warned_at` — when it was told that this
--     unit's certificate has under thirty days left. Written back to NULL with
--     a new certificate, so each certificate is warned about once.
--
-- NULL means not told. There is no backfill: a document already past its limit
-- when this runs has never been warned about, and should be.
--
-- Columns on two existing tables, so their row-level security applies to them
-- as it stands. The status guard on `zatca_submissions` and the key guard on
-- `zatca_egs_units` (0047) are unchanged and do not read them.

ALTER TABLE "zatca_submissions" ADD COLUMN IF NOT EXISTS "deadline_warned_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "zatca_submissions" ADD COLUMN IF NOT EXISTS "overdue_warned_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "zatca_egs_units" ADD COLUMN IF NOT EXISTS "certificate_warned_at" timestamp with time zone;
