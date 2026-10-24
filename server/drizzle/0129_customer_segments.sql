-- V5-SEG: saved customer segments become real.
--
-- `segments` already exists, tenant-owned with row-level security (0000/0001),
-- but it was a design fixture: a name, a free-text rule and a member count that
-- somebody typed. Nothing computed membership. This adds the structured filter
-- the server evaluates against the organization's own customers, and the time
-- a count was last taken, so a stored count is never mistaken for a live one.
--
-- No new table, so no new policy: the existing p_tenant / r_branch / r_self /
-- r_external policies on `segments` keep governing every read and write.
--
-- A legacy row keeps working untouched: `criteria` is NULL, its typed `rules`
-- and `member_count` still show, and the API labels it as not computed. Saving
-- it with criteria is what converts it.
ALTER TABLE "segments" ADD COLUMN IF NOT EXISTS "criteria" jsonb;
--> statement-breakpoint
ALTER TABLE "segments" ADD COLUMN IF NOT EXISTS "counted_at" timestamp with time zone;
--> statement-breakpoint
-- `criteria` is an object, never a scalar or an array; the writer validates its
-- keys against the contract's strict schema, and this holds the shape at the
-- database too.
DO $$ BEGIN
  ALTER TABLE "segments" ADD CONSTRAINT "segments_criteria_check"
    CHECK (criteria IS NULL OR (jsonb_typeof(criteria) = 'object' AND criteria <> '{}'::jsonb));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The "invoiced for…" and spend criteria walk one customer's live invoices. The
-- table had no index on the customer (only on branch/status, estimate and
-- code), so each candidate customer would scan the organization's invoices.
CREATE INDEX IF NOT EXISTS "invoices_customer_idx" ON "invoices" ("org_id","customer_id") WHERE "deleted_at" IS NULL;
