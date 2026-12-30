-- 0214 — repair guides hold their steps, and a job card holds the ones ticked
-- (BOARD-044).
--
-- `kb_procedures` held a step COUNT and one free-text torque value, so the
-- repair guide board's step list, warning, values and tools had nowhere to be
-- kept, and nothing could write a guide at all.
--
--   - `step_items` is [{key, text, textAr}] in order. `steps` stays the count:
--     a guide imported with only a count keeps it.
--   - `value_rows` is [{label, labelAr, value, unit}].
--   - `job_guide_steps` is one row per tick: which step, on which card, by whom
--     (`created_by`), when (`created_at`) and in which words. The words are kept
--     so a later edit of the guide cannot change what was confirmed on a car.
--   - Taking a tick back sets `deleted_at`, so the card keeps the history.
--
-- RLS is the `job_card_notes` shape (0201): tenant, branch, a technician
-- narrowed through `job_cards`' own policies, and nothing for a customer or an
-- outside party.

ALTER TABLE "kb_procedures" ADD COLUMN "step_items" jsonb DEFAULT '[]'::jsonb NOT NULL;
--> statement-breakpoint
ALTER TABLE "kb_procedures" ADD COLUMN "warning" text;
--> statement-breakpoint
ALTER TABLE "kb_procedures" ADD COLUMN "warning_ar" text;
--> statement-breakpoint
ALTER TABLE "kb_procedures" ADD COLUMN "value_rows" jsonb DEFAULT '[]'::jsonb NOT NULL;
--> statement-breakpoint
ALTER TABLE "kb_procedures" ADD COLUMN "tools" text;
--> statement-breakpoint
ALTER TABLE "kb_procedures" ADD COLUMN "tools_ar" text;
--> statement-breakpoint
ALTER TABLE "kb_procedures" ADD COLUMN "part_number" varchar(64);
--> statement-breakpoint
ALTER TABLE "kb_procedures" ADD CONSTRAINT "kb_procedures_lists_are_arrays"
  CHECK (jsonb_typeof("step_items") = 'array' AND jsonb_typeof("value_rows") = 'array');
--> statement-breakpoint
CREATE UNIQUE INDEX "kb_procedures_org_id_id_idx" ON "kb_procedures" ("org_id","id");
--> statement-breakpoint
CREATE TABLE "job_guide_steps" (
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
	"procedure_id" varchar(26) NOT NULL,
	"step_key" varchar(26) NOT NULL,
	"step_text" text NOT NULL,
	"step_text_ar" text
);
--> statement-breakpoint
ALTER TABLE "job_guide_steps" ADD CONSTRAINT "job_guide_steps_org_id_organizations_id_fk"
  FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "job_guide_steps" ADD CONSTRAINT "job_guide_steps_job_card_fk"
  FOREIGN KEY ("org_id","job_card_id") REFERENCES "public"."job_cards"("org_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "job_guide_steps" ADD CONSTRAINT "job_guide_steps_procedure_fk"
  FOREIGN KEY ("org_id","procedure_id") REFERENCES "public"."kb_procedures"("org_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "job_guide_steps_live_idx" ON "job_guide_steps" ("org_id","job_card_id","procedure_id","step_key") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX "job_guide_steps_procedure_idx" ON "job_guide_steps" ("org_id","procedure_id","created_at");
--> statement-breakpoint
ALTER TABLE "job_guide_steps" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "job_guide_steps" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "job_guide_steps" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "job_guide_steps" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_own ON "job_guide_steps" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned') OR job_card_id IN (SELECT id FROM job_cards))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned') OR job_card_id IN (SELECT id FROM job_cards));
--> statement-breakpoint
CREATE POLICY r_self ON "job_guide_steps" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "job_guide_steps" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER job_guide_steps_bump_version BEFORE UPDATE ON "job_guide_steps"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
