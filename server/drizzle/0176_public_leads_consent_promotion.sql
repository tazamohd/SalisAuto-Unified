-- CAP-WEBSITE (Area 4): consent and promotion for the public marketing intake.
--
-- Two things a public lead needs and did not have:
--
--   1. **Consent.** A marketing contact may only be worked once the visitor's
--      agreement is on the record, so the agreement is stored with the row
--      rather than inferred from the fact that a form was filled in.
--      `consent_given` is the flag, `consent_at` the moment it was given and
--      `consent_policy` the policy the form showed. Rows that predate this
--      migration keep `false`: a submission from before it carries no recorded
--      agreement, and the promotion into the CRM pipeline refuses those rows
--      rather than assuming one.
--
--   2. **Promotion.** A triaged public lead becomes a CRM `leads` row.
--      `promoted_lead_id` is the link, and its presence is what makes a
--      replayed promotion a no-op that returns the same lead instead of
--      creating a second one — the same anchor
--      `leads.converted_opportunity_id` provides for the lead→opportunity
--      conversion.
--
-- Additive only: no column is dropped, renamed or retyped, so the
-- drop-and-rebuild harness and the seed-fidelity proof stay green.

ALTER TABLE "public_leads" ADD COLUMN IF NOT EXISTS "consent_given" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "public_leads" ADD COLUMN IF NOT EXISTS "consent_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "public_leads" ADD COLUMN IF NOT EXISTS "consent_policy" varchar(64);
--> statement-breakpoint
ALTER TABLE "public_leads" ADD COLUMN IF NOT EXISTS "promoted_lead_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "public_leads" ADD COLUMN IF NOT EXISTS "promoted_at" timestamp with time zone;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "public_leads_promoted_lead_idx" ON "public_leads" ("promoted_lead_id");
