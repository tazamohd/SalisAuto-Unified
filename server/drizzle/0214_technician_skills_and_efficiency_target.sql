-- 0214 — a technician's skills with levels, and the workshop's efficiency
-- target (BOARD-050, owner's decisions of 2026-12-26).
--
--   - `technicians.skills` is [{name, nameAr, level}] in the order written.
--     `level` is 1 to 3, or null for a skill recorded without one. `specialty`
--     stays: it is the one line the roster shows and the job recommender reads.
--   - `org_settings.technician_efficiency_target_pct` is billed hours over
--     clocked hours, in whole percent. Null is "no target set", and then no
--     target is shown. Above 100 is allowed: a job done under its billed time
--     bills more than it clocks.
--   - The target belongs to the organization, so `org_settings_org_only_fields_chk`
--     covers it, as 0175 did for the odometer tolerance. The constraint is
--     replaced because a CHECK cannot be altered in place. The column is new,
--     so no row can break it.
--
-- Both tables keep the policies they have; no policy changes here.

ALTER TABLE "technicians" ADD COLUMN "skills" jsonb DEFAULT '[]'::jsonb NOT NULL;
--> statement-breakpoint
ALTER TABLE "technicians" ADD CONSTRAINT "technicians_skills_is_array" CHECK (jsonb_typeof("skills") = 'array');
--> statement-breakpoint
ALTER TABLE "org_settings" ADD COLUMN "technician_efficiency_target_pct" integer;
--> statement-breakpoint
ALTER TABLE "org_settings" ADD CONSTRAINT "org_settings_efficiency_target_chk"
  CHECK ("technician_efficiency_target_pct" IS NULL OR "technician_efficiency_target_pct" BETWEEN 1 AND 200);
--> statement-breakpoint
ALTER TABLE "org_settings" DROP CONSTRAINT IF EXISTS "org_settings_org_only_fields_chk";
--> statement-breakpoint
ALTER TABLE "org_settings" ADD CONSTRAINT "org_settings_org_only_fields_chk" CHECK (branch_id IS NULL OR (
  invoice_terms IS NULL AND invoice_terms_ar IS NULL AND invoice_footer IS NULL AND invoice_footer_ar IS NULL
  AND default_language IS NULL AND timezone IS NULL AND calendar IS NULL AND display_prefixes IS NULL
  AND odometer_rollback_tolerance_km IS NULL AND technician_efficiency_target_pct IS NULL));
