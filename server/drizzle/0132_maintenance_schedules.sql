-- Maintenance schedules and service-due reminders (MM-03).
--
-- Three changes:
--
--   vehicles.vehicle_type           which kind of vehicle this is, so a template
--                                   can be written for one kind. Nullable: an
--                                   unclassified vehicle gets only the templates
--                                   that name no type. There is no vehicle-types
--                                   table; the closed list is
--                                   `MAINTENANCE_VEHICLE_TYPES` in the contract
--                                   and the CHECK below, because a table of six
--                                   fixed names would only be somewhere for the
--                                   name and the id to disagree.
--   maintenance_templates           "every N km, every N days, whichever comes
--                                   first", for one vehicle type or for all
--   vehicle_maintenance_schedules   a template attached to one vehicle, with the
--                                   odometer and date of the last service and the
--                                   snooze/reminder state of the current cycle
--
-- ## What is deliberately not here
--
-- No "next due" column. Next-due is a function of the last service, today's
-- odometer and today's date (`maintenanceNextDue` in the contract); a stored
-- copy would be wrong the day after it was written. Reads compute it.
--
-- `reminded_status` is the rung already reminded for the current cycle
-- (`due` or `overdue`). It is what makes a reminder fire once per rung rather
-- than on every sweep; recording a service resets it to NULL.
--
-- Intervals are CHECKed positive but not capped to a "sensible" service
-- interval: what a workshop promises its customers is the workshop's own
-- decision. At least one interval must be present, since a template with
-- neither never falls due.
--
-- Policies follow 0103 (and 0082): tenant isolation permissive, branch
-- narrowing restrictive, and a blanket denial for `self` and `external`.
-- Every `app_*()` call is a scalar subquery per DEF-012.

ALTER TABLE "vehicles" ADD COLUMN IF NOT EXISTS "vehicle_type" varchar(16);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_vehicle_type_check"
    CHECK ("vehicle_type" IS NULL OR "vehicle_type" IN ('sedan','suv','pickup','van','truck','motorcycle'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "maintenance_templates" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"name" varchar(120) NOT NULL,
	"vehicle_type" varchar(16),
	"interval_km" integer,
	"interval_days" integer,
	"active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "maintenance_templates_vehicle_type_check" CHECK ("vehicle_type" IS NULL OR "vehicle_type" IN ('sedan','suv','pickup','van','truck','motorcycle')),
	CONSTRAINT "maintenance_templates_interval_check" CHECK (
		("interval_km" IS NOT NULL OR "interval_days" IS NOT NULL)
		AND ("interval_km" IS NULL OR "interval_km" > 0)
		AND ("interval_days" IS NULL OR "interval_days" > 0)
	)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "maintenance_templates" ADD CONSTRAINT "maintenance_templates_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "maintenance_templates_org_idx" ON "maintenance_templates" USING btree ("org_id","branch_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "vehicle_maintenance_schedules" (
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
	"template_id" varchar(26) NOT NULL,
	"last_service_km" integer,
	"last_service_at" date,
	"snoozed_until" date,
	"reminded_status" varchar(16),
	"reminded_at" timestamp with time zone,
	CONSTRAINT "vehicle_maintenance_schedules_km_check" CHECK ("last_service_km" IS NULL OR "last_service_km" >= 0),
	CONSTRAINT "vehicle_maintenance_schedules_reminded_check" CHECK ("reminded_status" IS NULL OR "reminded_status" IN ('due','overdue'))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_maintenance_schedules" ADD CONSTRAINT "vehicle_maintenance_schedules_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_maintenance_schedules" ADD CONSTRAINT "vehicle_maintenance_schedules_vehicle_id_vehicles_id_fk"
    FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_maintenance_schedules" ADD CONSTRAINT "vehicle_maintenance_schedules_template_id_maintenance_templates_id_fk"
    FOREIGN KEY ("template_id") REFERENCES "public"."maintenance_templates"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- One live schedule per vehicle per template.
CREATE UNIQUE INDEX IF NOT EXISTS "vehicle_maintenance_schedules_live_idx" ON "vehicle_maintenance_schedules" USING btree ("org_id","vehicle_id","template_id") WHERE "vehicle_maintenance_schedules"."deleted_at" is null;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vehicle_maintenance_schedules_vehicle_idx" ON "vehicle_maintenance_schedules" USING btree ("org_id","vehicle_id");
--> statement-breakpoint

ALTER TABLE "maintenance_templates" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "maintenance_templates" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "maintenance_templates" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "maintenance_templates" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "maintenance_templates" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "maintenance_templates" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER maintenance_templates_bump_version BEFORE UPDATE ON "maintenance_templates"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "vehicle_maintenance_schedules" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "vehicle_maintenance_schedules" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "vehicle_maintenance_schedules" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "vehicle_maintenance_schedules" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "vehicle_maintenance_schedules" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "vehicle_maintenance_schedules" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER vehicle_maintenance_schedules_bump_version BEFORE UPDATE ON "vehicle_maintenance_schedules"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
