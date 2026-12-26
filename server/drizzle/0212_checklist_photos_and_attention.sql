-- Checklist photos and the "attention" answer (BOARD-043, InspectionTemplates).
--
--   workshop_photos      gains `vehicle_checklist_id` and `checklist_item_key`
--                        and one purpose, `checklist`: a photo of one point of
--                        one checklist being walked
--   vehicle_checklists   gains `attention_count`, the third outcome the board
--                        draws between "sound" and "faulty"
--
-- What a template's point asks for (its section, its answer type, whether a
-- photo is required) lives in the `items` jsonb of `checklist_templates` and
-- is copied onto the checklist when it starts, so it needs no column.
--
-- That a point's required photo exists before the checklist closes is a rule
-- of `POST /vehicle-checklists/:id/answers`, as the part-photo rule is of its
-- own route (0136): it reads two tables, which a CHECK cannot. What is always
-- true of one row is held here: a checklist photo names its checklist and its
-- point, no other photo does, and the four tallies account for every point of
-- a completed checklist.
--
-- `workshop_photos` keeps its policies: the new columns are read and written
-- under the same tenant, branch, self and external rules as the rest.
--
-- Existing rows: every checklist has `attention_count` 0 and every photo has
-- the two new columns null, which satisfies the replaced CHECKs as before.
--
-- Rolling back: the replaced CHECKs can go back to 0042's and 0136's only while
-- no checklist holds an attention answer and no photo has purpose `checklist`.

ALTER TABLE "vehicle_checklists" ADD COLUMN IF NOT EXISTS "attention_count" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "vehicle_checklists" DROP CONSTRAINT IF EXISTS "vehicle_checklists_tally_check";
--> statement-breakpoint
ALTER TABLE "vehicle_checklists" ADD CONSTRAINT "vehicle_checklists_tally_check" CHECK (
	"pass_count" >= 0 AND "attention_count" >= 0 AND "fail_count" >= 0 AND "na_count" >= 0
	AND "pass_count" + "attention_count" + "fail_count" + "na_count" <= jsonb_array_length("items")
);
--> statement-breakpoint
ALTER TABLE "vehicle_checklists" DROP CONSTRAINT IF EXISTS "vehicle_checklists_completed_check";
--> statement-breakpoint
ALTER TABLE "vehicle_checklists" ADD CONSTRAINT "vehicle_checklists_completed_check" CHECK (
	"status" <> 'completed'
	OR ("completed_at" IS NOT NULL
		AND "pass_count" + "attention_count" + "fail_count" + "na_count" = jsonb_array_length("items"))
);
--> statement-breakpoint
-- The composite target a tenant-scoped key points at (ADR-009).
CREATE UNIQUE INDEX IF NOT EXISTS "vehicle_checklists_org_id_key" ON "vehicle_checklists" USING btree ("org_id","id");
--> statement-breakpoint
ALTER TABLE "workshop_photos" ADD COLUMN IF NOT EXISTS "vehicle_checklist_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "workshop_photos" ADD COLUMN IF NOT EXISTS "checklist_item_key" varchar(40);
--> statement-breakpoint
ALTER TABLE "workshop_photos" ADD CONSTRAINT "workshop_photos_vehicle_checklist_fk"
  FOREIGN KEY ("org_id","vehicle_checklist_id") REFERENCES "public"."vehicle_checklists"("org_id","id") ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE "workshop_photos" DROP CONSTRAINT IF EXISTS "workshop_photos_parent_check";
--> statement-breakpoint
ALTER TABLE "workshop_photos" ADD CONSTRAINT "workshop_photos_parent_check" CHECK (
	("purpose" = 'qc' AND "job_card_id" IS NOT NULL AND "part_warranty_id" IS NULL AND "vehicle_checklist_id" IS NULL AND "checklist_item_key" IS NULL)
	OR ("purpose" = 'walkaround' AND "walkaround_id" IS NOT NULL AND "part_warranty_id" IS NULL AND "vehicle_checklist_id" IS NULL AND "checklist_item_key" IS NULL)
	OR ("purpose" IN ('part_new','part_old') AND "job_card_id" IS NOT NULL AND "part_warranty_id" IS NOT NULL AND "vehicle_checklist_id" IS NULL AND "checklist_item_key" IS NULL)
	OR ("purpose" = 'checklist' AND "vehicle_checklist_id" IS NOT NULL AND "checklist_item_key" IS NOT NULL AND "walkaround_id" IS NULL AND "part_warranty_id" IS NULL)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "workshop_photos_checklist_idx" ON "workshop_photos" USING btree ("org_id","vehicle_checklist_id");
