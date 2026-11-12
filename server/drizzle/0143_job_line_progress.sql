-- Workshop flow phase 4 — which approved lines of work are done.
--
-- One row per estimate line a technician has marked done on the job card it
-- belongs to. Marking a line undone soft-deletes the row (`deleted_at`), so the
-- trail of who said it was done, and when, survives an undo; the partial
-- unique index allows one live row per line.
--
-- The lines themselves are not copied: what counts as "the approved work" is
-- read at the time from the card's approved estimates and their live lines, so
-- a line the customer declined (soft-deleted on `estimate_lines` by the
-- signature) is simply not asked for. `estimate_line_id` keeps the row tied to
-- the line it closes, and `job_card_id` to the card, both checked by foreign
-- key; the route also checks the line is on an approved estimate of that card.
--
-- The repair → qc gate (D-216, `workshop.gateWorkDone`) counts the approved
-- lines with no live row here.
--
-- RLS is the `job_holds` shape (0134): a technician (`own`/`assigned`) sees the
-- progress on the job cards `job_cards`' own `r_own` already gives them, and a
-- customer (`self`) or a supplier or link principal (`external`) sees none —
-- this is the shop's working record. Every `app_*()` call is a scalar subquery
-- (0078, DEF-012), which `tests/rls-initplan.test.ts` enforces.

CREATE TABLE IF NOT EXISTS "job_line_progress" (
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
	"estimate_line_id" varchar(26) NOT NULL,
	"done_at" timestamp with time zone DEFAULT now() NOT NULL,
	"done_by" varchar(26) NOT NULL,
	"note" varchar(500)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "job_line_progress" ADD CONSTRAINT "job_line_progress_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "job_line_progress" ADD CONSTRAINT "job_line_progress_job_card_id_job_cards_id_fk"
    FOREIGN KEY ("job_card_id") REFERENCES "public"."job_cards"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "job_line_progress" ADD CONSTRAINT "job_line_progress_estimate_line_id_estimate_lines_id_fk"
    FOREIGN KEY ("estimate_line_id") REFERENCES "public"."estimate_lines"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "job_line_progress_live_idx" ON "job_line_progress" USING btree ("org_id","estimate_line_id") WHERE "job_line_progress"."deleted_at" is null;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "job_line_progress_job_idx" ON "job_line_progress" USING btree ("org_id","job_card_id");
--> statement-breakpoint

ALTER TABLE "job_line_progress" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "job_line_progress" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "job_line_progress" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "job_line_progress" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_own ON "job_line_progress" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned') OR job_card_id IN (SELECT id FROM job_cards))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned') OR job_card_id IN (SELECT id FROM job_cards));
--> statement-breakpoint
CREATE POLICY r_self ON "job_line_progress" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "job_line_progress" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

CREATE TRIGGER job_line_progress_bump_version BEFORE UPDATE ON "job_line_progress"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
