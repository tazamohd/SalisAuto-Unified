-- 0174 — the job card a diagnostic record is about: `job_card_id` on the five
-- `diag_*` tables.
--
-- The Diagnostic Report (D-DiagnosticReport) reads five collections — the
-- routing chain (`diag_stages`), findings, parts, labour and the report copies
-- sent out — and none of them said which job card it belonged to. The screen
-- fetched every row the organization holds and filtered them in the browser,
-- which could only ever filter page one, and the "filter" had nothing to
-- filter on: with no link, a report for card A and a report for card B showed
-- the same rows.
--
-- A nullable `job_card_id` on each table, and nothing else:
--
--   * nullable, because the rows that exist predate the link. They stay NULL —
--     "unlinked" — and are never back-filled: a diagnostic row's job cannot be
--     recovered from a date, a description or a customer name without guessing,
--     and a guessed link would put one car's fault codes on another's report.
--     An unlinked row is on file, shows in an unscoped listing, and is never
--     presented as any card's record.
--   * FOREIGN KEY (org_id, job_card_id) → job_cards(org_id, id), the composite
--     form 0138/0142 introduced for the card's own links (ADR-009 Tier 2): the
--     database itself refuses a diagnostic row that names another tenant's
--     card, whatever scope the writer ran under. RESTRICT, so a card with
--     diagnostic records on file cannot be removed out from under them.
--     job_cards had no unique index on (org_id, id) to aim at — users, fleets,
--     customers, vehicles, estimates and canned_jobs each got theirs as "a
--     legal composite FK target" (0040, 0138) — so `job_cards_org_id_key` is
--     created first. `id` is already the primary key, so it enforces nothing
--     new; it is what makes the composite reference possible.
--   * one index on (org_id, job_card_id) per table: the scoped read
--     (`?filter[jobCardId]=…`) is the report's, on every opening.
--
-- Row-level security is unchanged and needs nothing re-applied: a column
-- inherits its table's policies, and all five tables already carry the full
-- set — `p_tenant` and `r_branch` (0001), `r_self` (0014, which names the
-- `diag_*` tables explicitly), `r_external` (0085) — each in the wrapped
-- `(SELECT app_*())` form (0078, 0086). The application role's table-level
-- grants (scripts/migrate.ts) cover the new column.
--
-- No writer changes here. Nothing in the product creates a `diag_*` row today
-- (the collections are read-only through the generic router; only the seed
-- inserts them), so there is no write path to link yet. When one arrives it
-- must send `jobCardId`, and the composite foreign key is what makes a wrong
-- tenant's id fail rather than link.

ALTER TABLE "diag_stages" ADD COLUMN "job_card_id" varchar(26);--> statement-breakpoint
ALTER TABLE "diag_findings" ADD COLUMN "job_card_id" varchar(26);--> statement-breakpoint
ALTER TABLE "diag_parts" ADD COLUMN "job_card_id" varchar(26);--> statement-breakpoint
ALTER TABLE "diag_labour" ADD COLUMN "job_card_id" varchar(26);--> statement-breakpoint
ALTER TABLE "diag_copies" ADD COLUMN "job_card_id" varchar(26);--> statement-breakpoint

CREATE UNIQUE INDEX "job_cards_org_id_key" ON "job_cards" USING btree ("org_id","id");--> statement-breakpoint

ALTER TABLE "diag_stages" ADD CONSTRAINT "diag_stages_job_card_fk"
  FOREIGN KEY ("org_id","job_card_id") REFERENCES "public"."job_cards"("org_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "diag_findings" ADD CONSTRAINT "diag_findings_job_card_fk"
  FOREIGN KEY ("org_id","job_card_id") REFERENCES "public"."job_cards"("org_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "diag_parts" ADD CONSTRAINT "diag_parts_job_card_fk"
  FOREIGN KEY ("org_id","job_card_id") REFERENCES "public"."job_cards"("org_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "diag_labour" ADD CONSTRAINT "diag_labour_job_card_fk"
  FOREIGN KEY ("org_id","job_card_id") REFERENCES "public"."job_cards"("org_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "diag_copies" ADD CONSTRAINT "diag_copies_job_card_fk"
  FOREIGN KEY ("org_id","job_card_id") REFERENCES "public"."job_cards"("org_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint

CREATE INDEX "diag_stages_job_card_idx" ON "diag_stages" USING btree ("org_id","job_card_id");--> statement-breakpoint
CREATE INDEX "diag_findings_job_card_idx" ON "diag_findings" USING btree ("org_id","job_card_id");--> statement-breakpoint
CREATE INDEX "diag_parts_job_card_idx" ON "diag_parts" USING btree ("org_id","job_card_id");--> statement-breakpoint
CREATE INDEX "diag_labour_job_card_idx" ON "diag_labour" USING btree ("org_id","job_card_id");--> statement-breakpoint
CREATE INDEX "diag_copies_job_card_idx" ON "diag_copies" USING btree ("org_id","job_card_id");
