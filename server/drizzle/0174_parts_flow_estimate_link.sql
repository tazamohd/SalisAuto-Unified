-- 0174 — Spare parts flow (C4) review fixes: a parts request line knows the
-- estimate line it became, and a request can be rework.
--
-- * `job_part_requests.estimate_line_id`: the estimate line (a supplement line,
--   or a line of a new undecided version) the customer-approved part was
--   written to. Purchase and issue read that line's payer decision: on a fleet
--   or insurance card the customer's approval of the part alone is not enough.
-- * `parts_requests.rework`: parts for rework. Rework is never billed: its lines
--   go on the estimate as `is_rework` at 0 and no supplement is raised.
--
-- No new table, so no new policy: both tables keep their 0172 / GL-05 RLS.
-- Down: drop the FK and the two columns, then the index (additive only).

CREATE UNIQUE INDEX IF NOT EXISTS "estimate_lines_org_id_key" ON "estimate_lines" USING btree ("org_id","id");
--> statement-breakpoint
ALTER TABLE "job_part_requests" ADD COLUMN IF NOT EXISTS "estimate_line_id" varchar(26);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "job_part_requests" ADD CONSTRAINT "job_part_requests_estimate_line_fk"
    FOREIGN KEY ("org_id","estimate_line_id") REFERENCES "public"."estimate_lines"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "job_part_requests_estimate_line_idx" ON "job_part_requests" USING btree ("org_id","estimate_line_id");
--> statement-breakpoint
ALTER TABLE "parts_requests" ADD COLUMN IF NOT EXISTS "rework" boolean DEFAULT false NOT NULL;
