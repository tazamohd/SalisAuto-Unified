-- 0175 — Fleet payer flow C5 (HANDOFF §5; owner decisions #06, #15):
-- the fleet as a payer account.
--
-- * fleets.partner_id: the partner the fleet is billed as (B2B invoices,
--   credit limit, hold, exposure are billing's, on that partner). Linked on
--   first use by the server.
-- * fleets.auto_approval_enabled (+ set_by): auto-approval is OFF by default
--   and only the fleet manager turns it on (the limit stays
--   auto_approval_limit_halalas, compared incl. VAT; a supplement never
--   auto-approves — job core's shouldAutoApprove).
-- * fleets.po_required, release_mode (on_account | pay_at_release).
-- * fleets.pickup_code_hash (+ rotated_at): the six-digit pickup code, stored
--   as a salted hash only; it is never read back.
-- * fleets.terms_updated_by/at: who last changed the fleet's own terms.
--
-- No new table here; fleets keeps its 0164 policies.

ALTER TABLE "fleets" ADD COLUMN IF NOT EXISTS "partner_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "fleets" ADD COLUMN IF NOT EXISTS "auto_approval_enabled" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "fleets" ADD COLUMN IF NOT EXISTS "auto_approval_set_by" varchar(26);
--> statement-breakpoint
ALTER TABLE "fleets" ADD COLUMN IF NOT EXISTS "po_required" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "fleets" ADD COLUMN IF NOT EXISTS "release_mode" varchar(16) DEFAULT 'on_account' NOT NULL;
--> statement-breakpoint
ALTER TABLE "fleets" ADD COLUMN IF NOT EXISTS "pickup_code_hash" text;
--> statement-breakpoint
ALTER TABLE "fleets" ADD COLUMN IF NOT EXISTS "pickup_code_rotated_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "fleets" ADD COLUMN IF NOT EXISTS "terms_updated_by" varchar(26);
--> statement-breakpoint
ALTER TABLE "fleets" ADD COLUMN IF NOT EXISTS "terms_updated_at" timestamp with time zone;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleets" ADD CONSTRAINT "fleets_release_mode_check" CHECK ("release_mode" IN ('on_account','pay_at_release'));
  -- Auto-approval on needs a limit above zero, and names who set it.
  ALTER TABLE "fleets" ADD CONSTRAINT "fleets_auto_approval_check"
    CHECK (NOT "auto_approval_enabled" OR ("auto_approval_limit_halalas" > 0 AND "auto_approval_set_by" IS NOT NULL));
  ALTER TABLE "fleets" ADD CONSTRAINT "fleets_partner_fk"
    FOREIGN KEY ("org_id","partner_id") REFERENCES "public"."partners"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- One fleet per partner.
CREATE UNIQUE INDEX IF NOT EXISTS "fleets_partner_idx" ON "fleets" USING btree ("org_id","partner_id") WHERE "partner_id" IS NOT NULL;
