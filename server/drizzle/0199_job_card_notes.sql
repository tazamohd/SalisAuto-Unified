-- 0199 — notes on a job card (BOARD-007).
--
-- The job card board has a box to write a note in. Until now the only note a
-- card could hold was the one a technician left while marking a work line done
-- (`job_line_progress.note`, 0143), so nothing could be written before repair,
-- after it, or about anything that is not a line of approved work.
--
--   - These are the workshop's own words to each other. A customer (`self`) and
--     a supplier or link principal (`external`) read none, as with
--     `job_line_progress`: a customer holds `jobcards:v` on their own card, so
--     the policy, not the screen, is what keeps a staff note from them.
--   - Add-only. No route updates or deletes a note, so what a colleague read is
--     what was written.
--   - `author_id` is who wrote it, `created_at` when.
--
-- RLS is otherwise the `job_line_progress` shape: tenant, branch, and a
-- technician (`own`/`assigned`) narrowed through `job_cards`' own policies.

CREATE TABLE "job_card_notes" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"job_card_id" varchar(26) NOT NULL,
	"author_id" varchar(26) NOT NULL,
	"body" text NOT NULL,
	CONSTRAINT "job_card_notes_body_length" CHECK (char_length(btrim("body")) BETWEEN 1 AND 2000)
);
--> statement-breakpoint
ALTER TABLE "job_card_notes" ADD CONSTRAINT "job_card_notes_org_id_organizations_id_fk"
  FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "job_card_notes" ADD CONSTRAINT "job_card_notes_job_card_fk"
  FOREIGN KEY ("org_id","job_card_id") REFERENCES "public"."job_cards"("org_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "job_card_notes_job_idx" ON "job_card_notes" ("org_id","job_card_id","created_at");
--> statement-breakpoint
ALTER TABLE "job_card_notes" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "job_card_notes" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "job_card_notes" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "job_card_notes" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_own ON "job_card_notes" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned') OR job_card_id IN (SELECT id FROM job_cards))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned') OR job_card_id IN (SELECT id FROM job_cards));
--> statement-breakpoint
CREATE POLICY r_self ON "job_card_notes" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "job_card_notes" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER job_card_notes_bump_version BEFORE UPDATE ON "job_card_notes"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
