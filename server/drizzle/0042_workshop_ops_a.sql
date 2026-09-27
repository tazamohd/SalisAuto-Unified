-- BLK-013 wave 2 · pack AC — workshop operations A.
--
-- Nine feature-map screens showed a zero-stat kit or an honest GapCard naming a
-- collection that did not exist. This migration gives seven of them somewhere
-- real to read from. The other two needed no table, and saying why is part of
-- the migration's record:
--
--   * Service-Templates reads `canned_jobs` (0020). A canned job IS a reusable,
--     priced service template; a second table would be two answers to one
--     question.
--   * Live-Service-Tracking reads `job_cards.stage`, the stage machine the
--     workshop already runs. There is no GPS or telematics source here, and
--     none is invented.
--   * Computer-Vision-QC reads the QC gate decisions already recorded in the
--     append-only audit trail (`qc -> delivery` is a pass, `qc -> repair` a
--     return — the same reading `/reports/workshop` makes). Only its photos are
--     new, in `workshop_photos`. No vision model exists in this deployment, so
--     no defect score is stored anywhere.
--
-- ─── Recorded vs derived ───────────────────────────────────────────────────
--
-- * `service_bays.status` is whether the bay is in service (active/blocked).
--   Whether it is OCCUPIED is derived: the live job card whose `bay_id` names
--   it. `job_cards_live_bay_idx` makes that at most one job per bay while the
--   job is in a stage that physically holds the car (checkin..qc). From
--   `delivery` on the stage machine only moves forward, so the bay frees
--   itself — nothing has to remember to clear the column.
-- * `loaner_vehicles.status` is the car's own state. Whether it is ON LOAN is
--   derived from its open agreement; `loaner_agreements_one_out_idx` makes two
--   open agreements for one car impossible, whatever two counters do at once.
-- * A storage slot is occupied while an un-released `stored_items` row names
--   it; `stored_items_one_per_slot_idx` makes that at most one.
-- * `tyres.latest_tread_tenths_mm` is the current reading of the append-only
--   `tyre_measurements` ledger, written in the same transaction that appends.
--
-- Money is bigint halalas. Tread depth is an integer count of tenths of a
-- millimetre and fuel an integer count of eighths of a tank, so neither picks up
-- float noise. Every timestamp is timestamptz.
--
-- RLS on every new table, written out literally (tools/docs/check.mjs reads the
-- statements as text): tenant isolation permissive, branch narrowing
-- restrictive, and `self` denied outright — no customer screen reads any of
-- these, and a portal login has no business seeing a workshop's bays, racks or
-- courtesy fleet.
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "service_bays" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(16) NOT NULL,
	"name" varchar(120) NOT NULL,
	"name_ar" varchar(120),
	"kind" varchar(16) DEFAULT 'general' NOT NULL,
	"status" varchar(16) DEFAULT 'active' NOT NULL,
	"blocked_reason" varchar(300),
	"blocked_since" timestamp with time zone,
	"notes" text
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "service_bays" ADD CONSTRAINT "service_bays_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "service_bays" ADD CONSTRAINT "service_bays_kind_check" CHECK ("kind" IN ('general','lift','alignment','diagnostic','wash'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "service_bays" ADD CONSTRAINT "service_bays_status_check" CHECK ("status" IN ('active','blocked'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "service_bays_org_code_idx" ON "service_bays" ("org_id","code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "service_bays_org_idx" ON "service_bays" ("org_id","branch_id","status");
--> statement-breakpoint
-- The bay a job card's car is in. Nullable: most job cards never name one,
-- and a car at the counter is in no bay. `ON DELETE restrict` because bays are
-- soft-deleted; a hard delete of a bay a job still names is refused.
ALTER TABLE "job_cards" ADD COLUMN IF NOT EXISTS "bay_id" varchar(26);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "job_cards" ADD CONSTRAINT "job_cards_bay_id_service_bays_id_fk"
    FOREIGN KEY ("bay_id") REFERENCES "public"."service_bays"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- One live job per bay. Partial on the stages that hold a car, so a delivered
-- job keeps its bay as history without blocking the next car.
CREATE UNIQUE INDEX IF NOT EXISTS "job_cards_live_bay_idx" ON "job_cards" ("org_id","bay_id")
  WHERE "bay_id" IS NOT NULL AND "deleted_at" IS NULL
    AND "stage" IN ('checkin','inspection','estimate','repair','qc');
--> statement-breakpoint
ALTER TABLE "service_bays" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "service_bays" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "service_bays" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "service_bays" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_self ON "service_bays" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER service_bays_bump_version BEFORE UPDATE ON "service_bays"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "vehicle_walkarounds" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"job_card_id" varchar(26),
	"vehicle_id" varchar(26),
	"vehicle_label" varchar(160) NOT NULL,
	"kind" varchar(16) DEFAULT 'checkin' NOT NULL,
	"odometer_km" integer,
	"fuel_eighths" integer,
	"damage" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"damage_count" integer DEFAULT 0 NOT NULL,
	"notes" text,
	"recorded_by" varchar(26)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_walkarounds" ADD CONSTRAINT "vehicle_walkarounds_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_walkarounds" ADD CONSTRAINT "vehicle_walkarounds_job_card_id_job_cards_id_fk"
    FOREIGN KEY ("job_card_id") REFERENCES "public"."job_cards"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_walkarounds" ADD CONSTRAINT "vehicle_walkarounds_vehicle_id_vehicles_id_fk"
    FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_walkarounds" ADD CONSTRAINT "vehicle_walkarounds_kind_check" CHECK ("kind" IN ('checkin','checkout'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_walkarounds" ADD CONSTRAINT "vehicle_walkarounds_subject_check" CHECK ("job_card_id" IS NOT NULL OR "vehicle_id" IS NOT NULL);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_walkarounds" ADD CONSTRAINT "vehicle_walkarounds_odometer_check" CHECK ("odometer_km" IS NULL OR "odometer_km" >= 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_walkarounds" ADD CONSTRAINT "vehicle_walkarounds_fuel_check" CHECK ("fuel_eighths" IS NULL OR "fuel_eighths" BETWEEN 0 AND 8);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_walkarounds" ADD CONSTRAINT "vehicle_walkarounds_damage_check" CHECK (jsonb_typeof("damage") = 'array' AND "damage_count" = jsonb_array_length("damage"));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vehicle_walkarounds_org_idx" ON "vehicle_walkarounds" ("org_id","branch_id","created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vehicle_walkarounds_job_idx" ON "vehicle_walkarounds" ("org_id","job_card_id");
--> statement-breakpoint
ALTER TABLE "vehicle_walkarounds" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "vehicle_walkarounds" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "vehicle_walkarounds" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "vehicle_walkarounds" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_self ON "vehicle_walkarounds" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER vehicle_walkarounds_bump_version BEFORE UPDATE ON "vehicle_walkarounds"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "workshop_photos" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"purpose" varchar(16) NOT NULL,
	"job_card_id" varchar(26),
	"walkaround_id" varchar(26),
	"caption" varchar(200),
	"storage_key" varchar(255) NOT NULL,
	"mime_type" varchar(100) NOT NULL,
	"size_bytes" integer NOT NULL,
	"uploaded_by" varchar(26)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "workshop_photos" ADD CONSTRAINT "workshop_photos_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "workshop_photos" ADD CONSTRAINT "workshop_photos_job_card_id_job_cards_id_fk"
    FOREIGN KEY ("job_card_id") REFERENCES "public"."job_cards"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "workshop_photos" ADD CONSTRAINT "workshop_photos_walkaround_id_vehicle_walkarounds_id_fk"
    FOREIGN KEY ("walkaround_id") REFERENCES "public"."vehicle_walkarounds"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A photo always evidences something: a QC photo its job card, a walkaround
-- photo its walkaround.
DO $$ BEGIN
  ALTER TABLE "workshop_photos" ADD CONSTRAINT "workshop_photos_parent_check" CHECK (("purpose" = 'qc' AND "job_card_id" IS NOT NULL) OR ("purpose" = 'walkaround' AND "walkaround_id" IS NOT NULL));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "workshop_photos" ADD CONSTRAINT "workshop_photos_mime_check" CHECK ("mime_type" IN ('image/jpeg','image/png','image/webp'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "workshop_photos" ADD CONSTRAINT "workshop_photos_size_check" CHECK ("size_bytes" > 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "workshop_photos_job_idx" ON "workshop_photos" ("org_id","job_card_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "workshop_photos_walkaround_idx" ON "workshop_photos" ("org_id","walkaround_id");
--> statement-breakpoint
ALTER TABLE "workshop_photos" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "workshop_photos" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "workshop_photos" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "workshop_photos" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_self ON "workshop_photos" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER workshop_photos_bump_version BEFORE UPDATE ON "workshop_photos"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "checklist_templates" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"name" varchar(160) NOT NULL,
	"name_ar" varchar(160),
	"items" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"item_count" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "checklist_templates" ADD CONSTRAINT "checklist_templates_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "checklist_templates" ADD CONSTRAINT "checklist_templates_items_check" CHECK (jsonb_typeof("items") = 'array' AND "item_count" = jsonb_array_length("items"));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "checklist_templates_org_idx" ON "checklist_templates" ("org_id","branch_id","active");
--> statement-breakpoint
ALTER TABLE "checklist_templates" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "checklist_templates" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "checklist_templates" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "checklist_templates" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_self ON "checklist_templates" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER checklist_templates_bump_version BEFORE UPDATE ON "checklist_templates"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "vehicle_checklists" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"template_id" varchar(26) NOT NULL,
	"template_name" varchar(160) NOT NULL,
	"job_card_id" varchar(26),
	"vehicle_id" varchar(26),
	"vehicle_label" varchar(160) NOT NULL,
	"items" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"answers" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" varchar(16) DEFAULT 'in_progress' NOT NULL,
	"pass_count" integer DEFAULT 0 NOT NULL,
	"fail_count" integer DEFAULT 0 NOT NULL,
	"na_count" integer DEFAULT 0 NOT NULL,
	"completed_at" timestamp with time zone,
	"completed_by" varchar(26)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_checklists" ADD CONSTRAINT "vehicle_checklists_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_checklists" ADD CONSTRAINT "vehicle_checklists_template_id_checklist_templates_id_fk"
    FOREIGN KEY ("template_id") REFERENCES "public"."checklist_templates"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_checklists" ADD CONSTRAINT "vehicle_checklists_job_card_id_job_cards_id_fk"
    FOREIGN KEY ("job_card_id") REFERENCES "public"."job_cards"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_checklists" ADD CONSTRAINT "vehicle_checklists_vehicle_id_vehicles_id_fk"
    FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_checklists" ADD CONSTRAINT "vehicle_checklists_status_check" CHECK ("status" IN ('in_progress','completed'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_checklists" ADD CONSTRAINT "vehicle_checklists_subject_check" CHECK ("job_card_id" IS NOT NULL OR "vehicle_id" IS NOT NULL);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The tallies never exceed the points walked, and a completed checklist has
-- an answer for every point and a completion time.
DO $$ BEGIN
  ALTER TABLE "vehicle_checklists" ADD CONSTRAINT "vehicle_checklists_tally_check" CHECK ("pass_count" >= 0 AND "fail_count" >= 0 AND "na_count" >= 0 AND "pass_count" + "fail_count" + "na_count" <= jsonb_array_length("items"));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_checklists" ADD CONSTRAINT "vehicle_checklists_completed_check" CHECK ("status" <> 'completed' OR ("completed_at" IS NOT NULL AND "pass_count" + "fail_count" + "na_count" = jsonb_array_length("items")));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vehicle_checklists_org_idx" ON "vehicle_checklists" ("org_id","branch_id","status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vehicle_checklists_job_idx" ON "vehicle_checklists" ("org_id","job_card_id");
--> statement-breakpoint
ALTER TABLE "vehicle_checklists" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "vehicle_checklists" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "vehicle_checklists" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "vehicle_checklists" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_self ON "vehicle_checklists" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER vehicle_checklists_bump_version BEFORE UPDATE ON "vehicle_checklists"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "tyre_sets" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"vehicle_id" varchar(26) NOT NULL,
	"vehicle_label" varchar(160) NOT NULL,
	"label" varchar(80) NOT NULL,
	"season" varchar(16) DEFAULT 'all_season' NOT NULL,
	"status" varchar(16) DEFAULT 'fitted' NOT NULL,
	"notes" text
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tyre_sets" ADD CONSTRAINT "tyre_sets_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tyre_sets" ADD CONSTRAINT "tyre_sets_vehicle_id_vehicles_id_fk"
    FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tyre_sets" ADD CONSTRAINT "tyre_sets_season_check" CHECK ("season" IN ('summer','winter','all_season'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tyre_sets" ADD CONSTRAINT "tyre_sets_status_check" CHECK ("status" IN ('fitted','stored','disposed'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tyre_sets_vehicle_idx" ON "tyre_sets" ("org_id","vehicle_id");
--> statement-breakpoint
ALTER TABLE "tyre_sets" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "tyre_sets" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "tyre_sets" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "tyre_sets" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_self ON "tyre_sets" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER tyre_sets_bump_version BEFORE UPDATE ON "tyre_sets"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "tyres" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"tyre_set_id" varchar(26) NOT NULL,
	"vehicle_id" varchar(26) NOT NULL,
	"position" varchar(8) NOT NULL,
	"brand" varchar(60) NOT NULL,
	"size" varchar(24) NOT NULL,
	"dot_code" varchar(4),
	"latest_tread_tenths_mm" integer,
	"last_measured_at" timestamp with time zone
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tyres" ADD CONSTRAINT "tyres_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tyres" ADD CONSTRAINT "tyres_tyre_set_id_tyre_sets_id_fk"
    FOREIGN KEY ("tyre_set_id") REFERENCES "public"."tyre_sets"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tyres" ADD CONSTRAINT "tyres_vehicle_id_vehicles_id_fk"
    FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tyres" ADD CONSTRAINT "tyres_position_check" CHECK ("position" IN ('fl','fr','rl','rr','spare'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tyres" ADD CONSTRAINT "tyres_dot_check" CHECK ("dot_code" IS NULL OR ("dot_code" ~ '^[0-9]{4}$' AND substring("dot_code", 1, 2)::int BETWEEN 1 AND 53));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tyres" ADD CONSTRAINT "tyres_tread_check" CHECK ("latest_tread_tenths_mm" IS NULL OR "latest_tread_tenths_mm" BETWEEN 0 AND 300);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- One tyre per position per set.
CREATE UNIQUE INDEX IF NOT EXISTS "tyres_set_position_idx" ON "tyres" ("org_id","tyre_set_id","position")
  WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tyres_set_idx" ON "tyres" ("org_id","tyre_set_id");
--> statement-breakpoint
ALTER TABLE "tyres" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "tyres" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "tyres" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "tyres" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_self ON "tyres" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER tyres_bump_version BEFORE UPDATE ON "tyres"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "tyre_measurements" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"tyre_id" varchar(26) NOT NULL,
	"tyre_set_id" varchar(26) NOT NULL,
	"tread_tenths_mm" integer NOT NULL,
	"pressure_kpa" integer,
	"job_card_id" varchar(26),
	"note" varchar(300),
	"measured_at" timestamp with time zone DEFAULT now() NOT NULL,
	"measured_by" varchar(26)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tyre_measurements" ADD CONSTRAINT "tyre_measurements_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tyre_measurements" ADD CONSTRAINT "tyre_measurements_tyre_id_tyres_id_fk"
    FOREIGN KEY ("tyre_id") REFERENCES "public"."tyres"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tyre_measurements" ADD CONSTRAINT "tyre_measurements_tyre_set_id_tyre_sets_id_fk"
    FOREIGN KEY ("tyre_set_id") REFERENCES "public"."tyre_sets"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tyre_measurements" ADD CONSTRAINT "tyre_measurements_job_card_id_job_cards_id_fk"
    FOREIGN KEY ("job_card_id") REFERENCES "public"."job_cards"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tyre_measurements" ADD CONSTRAINT "tyre_measurements_tread_check" CHECK ("tread_tenths_mm" BETWEEN 0 AND 300);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tyre_measurements" ADD CONSTRAINT "tyre_measurements_pressure_check" CHECK ("pressure_kpa" IS NULL OR "pressure_kpa" BETWEEN 0 AND 1000);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tyre_measurements_tyre_idx" ON "tyre_measurements" ("org_id","tyre_id","measured_at");
--> statement-breakpoint
ALTER TABLE "tyre_measurements" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "tyre_measurements" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "tyre_measurements" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "tyre_measurements" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_self ON "tyre_measurements" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER tyre_measurements_bump_version BEFORE UPDATE ON "tyre_measurements"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
-- Append-only, the audit log's discipline (0001): a tread depth once recorded
-- is history. A correction is a new measurement, never an edit — so the
-- version-bump trigger above never fires, because no UPDATE is let through.
CREATE OR REPLACE FUNCTION tyre_measurements_is_immutable() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'tyre_measurements is append-only: % is not permitted', TG_OP;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER tyre_measurements_no_update BEFORE UPDATE ON "tyre_measurements"
  FOR EACH ROW EXECUTE FUNCTION tyre_measurements_is_immutable();
--> statement-breakpoint
CREATE TRIGGER tyre_measurements_no_delete BEFORE DELETE ON "tyre_measurements"
  FOR EACH ROW EXECUTE FUNCTION tyre_measurements_is_immutable();
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "storage_slots" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(16) NOT NULL,
	"name" varchar(120) NOT NULL,
	"kind" varchar(16) DEFAULT 'mixed' NOT NULL,
	"status" varchar(16) DEFAULT 'active' NOT NULL,
	"daily_rate_halalas" bigint DEFAULT 0 NOT NULL,
	"notes" text
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "storage_slots" ADD CONSTRAINT "storage_slots_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "storage_slots" ADD CONSTRAINT "storage_slots_kind_check" CHECK ("kind" IN ('vehicle','tyre','mixed'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "storage_slots" ADD CONSTRAINT "storage_slots_status_check" CHECK ("status" IN ('active','closed'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "storage_slots" ADD CONSTRAINT "storage_slots_rate_check" CHECK ("daily_rate_halalas" >= 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "storage_slots_org_code_idx" ON "storage_slots" ("org_id","code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "storage_slots_org_idx" ON "storage_slots" ("org_id","branch_id","status");
--> statement-breakpoint
ALTER TABLE "storage_slots" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "storage_slots" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "storage_slots" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "storage_slots" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_self ON "storage_slots" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER storage_slots_bump_version BEFORE UPDATE ON "storage_slots"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "stored_items" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"slot_id" varchar(26) NOT NULL,
	"kind" varchar(16) NOT NULL,
	"vehicle_id" varchar(26),
	"tyre_set_id" varchar(26),
	"customer_id" varchar(26),
	"label" varchar(200) NOT NULL,
	"status" varchar(16) DEFAULT 'stored' NOT NULL,
	"checked_in_at" timestamp with time zone DEFAULT now() NOT NULL,
	"checked_out_at" timestamp with time zone,
	"daily_rate_halalas" bigint DEFAULT 0 NOT NULL,
	"fee_halalas" bigint,
	"notes" text
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "stored_items" ADD CONSTRAINT "stored_items_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "stored_items" ADD CONSTRAINT "stored_items_slot_id_storage_slots_id_fk"
    FOREIGN KEY ("slot_id") REFERENCES "public"."storage_slots"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "stored_items" ADD CONSTRAINT "stored_items_vehicle_id_vehicles_id_fk"
    FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "stored_items" ADD CONSTRAINT "stored_items_tyre_set_id_tyre_sets_id_fk"
    FOREIGN KEY ("tyre_set_id") REFERENCES "public"."tyre_sets"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "stored_items" ADD CONSTRAINT "stored_items_customer_id_customers_id_fk"
    FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "stored_items" ADD CONSTRAINT "stored_items_kind_check" CHECK (("kind" = 'vehicle' AND "vehicle_id" IS NOT NULL) OR ("kind" = 'tyre_set' AND "tyre_set_id" IS NOT NULL));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "stored_items" ADD CONSTRAINT "stored_items_status_check" CHECK ("status" IN ('stored','released'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "stored_items" ADD CONSTRAINT "stored_items_money_check" CHECK ("daily_rate_halalas" >= 0 AND ("fee_halalas" IS NULL OR "fee_halalas" >= 0));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A released stay has an out time no earlier than its in time and a fee; a
-- stay still in storage has neither.
DO $$ BEGIN
  ALTER TABLE "stored_items" ADD CONSTRAINT "stored_items_out_after_in" CHECK (("status" = 'stored' AND "checked_out_at" IS NULL AND "fee_halalas" IS NULL)
    OR ("status" = 'released' AND "checked_out_at" IS NOT NULL AND "checked_out_at" >= "checked_in_at" AND "fee_halalas" IS NOT NULL));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "stored_items_one_per_slot_idx" ON "stored_items" ("org_id","slot_id")
  WHERE "status" = 'stored' AND "deleted_at" IS NULL;
--> statement-breakpoint
-- And one item is in storage once: the same car or tyre set cannot occupy two
-- slots at the same time.
CREATE UNIQUE INDEX IF NOT EXISTS "stored_items_vehicle_once_idx" ON "stored_items" ("org_id","vehicle_id")
  WHERE "status" = 'stored' AND "deleted_at" IS NULL AND "vehicle_id" IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "stored_items_tyre_set_once_idx" ON "stored_items" ("org_id","tyre_set_id")
  WHERE "status" = 'stored' AND "deleted_at" IS NULL AND "tyre_set_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "stored_items_slot_idx" ON "stored_items" ("org_id","slot_id","status");
--> statement-breakpoint
ALTER TABLE "stored_items" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "stored_items" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "stored_items" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "stored_items" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_self ON "stored_items" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER stored_items_bump_version BEFORE UPDATE ON "stored_items"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "loaner_vehicles" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"plate" varchar(16) NOT NULL,
	"make_model" varchar(160) NOT NULL,
	"vin" varchar(17),
	"status" varchar(16) DEFAULT 'available' NOT NULL,
	"mileage_km" integer DEFAULT 0 NOT NULL,
	"fuel_eighths" integer DEFAULT 8 NOT NULL,
	"notes" text
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loaner_vehicles" ADD CONSTRAINT "loaner_vehicles_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loaner_vehicles" ADD CONSTRAINT "loaner_vehicles_status_check" CHECK ("status" IN ('available','maintenance','retired'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loaner_vehicles" ADD CONSTRAINT "loaner_vehicles_mileage_check" CHECK ("mileage_km" >= 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loaner_vehicles" ADD CONSTRAINT "loaner_vehicles_fuel_check" CHECK ("fuel_eighths" BETWEEN 0 AND 8);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "loaner_vehicles_org_plate_idx" ON "loaner_vehicles" ("org_id","plate");
--> statement-breakpoint
ALTER TABLE "loaner_vehicles" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "loaner_vehicles" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "loaner_vehicles" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "loaner_vehicles" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_self ON "loaner_vehicles" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER loaner_vehicles_bump_version BEFORE UPDATE ON "loaner_vehicles"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "loaner_agreements" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"loaner_id" varchar(26) NOT NULL,
	"loaner_label" varchar(200) NOT NULL,
	"customer_id" varchar(26),
	"customer_name" varchar(200) NOT NULL,
	"job_card_id" varchar(26),
	"status" varchar(16) DEFAULT 'out' NOT NULL,
	"out_at" timestamp with time zone DEFAULT now() NOT NULL,
	"due_at" timestamp with time zone NOT NULL,
	"returned_at" timestamp with time zone,
	"out_mileage_km" integer NOT NULL,
	"in_mileage_km" integer,
	"out_fuel_eighths" integer NOT NULL,
	"in_fuel_eighths" integer,
	"notes" text,
	"issued_by" varchar(26),
	"returned_by" varchar(26)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loaner_agreements" ADD CONSTRAINT "loaner_agreements_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loaner_agreements" ADD CONSTRAINT "loaner_agreements_loaner_id_loaner_vehicles_id_fk"
    FOREIGN KEY ("loaner_id") REFERENCES "public"."loaner_vehicles"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loaner_agreements" ADD CONSTRAINT "loaner_agreements_customer_id_customers_id_fk"
    FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loaner_agreements" ADD CONSTRAINT "loaner_agreements_job_card_id_job_cards_id_fk"
    FOREIGN KEY ("job_card_id") REFERENCES "public"."job_cards"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loaner_agreements" ADD CONSTRAINT "loaner_agreements_status_check" CHECK ("status" IN ('out','returned','cancelled'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loaner_agreements" ADD CONSTRAINT "loaner_agreements_due_check" CHECK ("due_at" > "out_at");
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loaner_agreements" ADD CONSTRAINT "loaner_agreements_fuel_check" CHECK ("out_fuel_eighths" BETWEEN 0 AND 8 AND ("in_fuel_eighths" IS NULL OR "in_fuel_eighths" BETWEEN 0 AND 8));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- An odometer does not run backwards, and a returned loan records when and at
-- what mileage it came back.
DO $$ BEGIN
  ALTER TABLE "loaner_agreements" ADD CONSTRAINT "loaner_agreements_mileage_check" CHECK ("out_mileage_km" >= 0 AND ("in_mileage_km" IS NULL OR "in_mileage_km" >= "out_mileage_km"));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loaner_agreements" ADD CONSTRAINT "loaner_agreements_returned_check" CHECK ("status" <> 'returned' OR ("returned_at" IS NOT NULL AND "returned_at" >= "out_at" AND "in_mileage_km" IS NOT NULL AND "in_fuel_eighths" IS NOT NULL));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- No double-booking: a car has at most one open agreement. Enforced here, not
-- only in the issue route's locked check, so two concurrent issues cannot both
-- land whatever the application does.
CREATE UNIQUE INDEX IF NOT EXISTS "loaner_agreements_one_out_idx" ON "loaner_agreements" ("org_id","loaner_id")
  WHERE "status" = 'out' AND "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "loaner_agreements_loaner_idx" ON "loaner_agreements" ("org_id","loaner_id","status");
--> statement-breakpoint
ALTER TABLE "loaner_agreements" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "loaner_agreements" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "loaner_agreements" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "loaner_agreements" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_self ON "loaner_agreements" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER loaner_agreements_bump_version BEFORE UPDATE ON "loaner_agreements"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
