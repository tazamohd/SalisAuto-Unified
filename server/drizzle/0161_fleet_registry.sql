-- Partner Portals · fleet — the fleet's OWN registry: vehicles, drivers and
-- settings.
--
-- These rows belong to the partner, not to any workshop, so they live in the
-- partner's HOME organisation and carry `p_tenant` only (ARCHITECTURE.md §3.1,
-- the last bullet): no `p_partner`, no policy a workshop could match. A
-- workshop learns about a vehicle only when the fleet puts it on a service
-- request, and then it receives a snapshot (0162), never access to this table.
--
-- A vehicle scope on a member (`partner_members.scope.vehicleIds`, fleet
-- drivers) is an APPLICATION filter on these tables, not a policy predicate: the
-- registry is the fleet's own data and every member of the fleet is inside the
-- same tenant boundary. The scope narrows what a driver's screen shows; it is
-- not a promise against a colleague.
--
-- Money: `fleet_settings.monthly_budget_halalas` is bigint halalas. Odometer is
-- whole kilometres. Expiry dates are calendar `date`s, the way `vehicle_documents`
-- records them; `odometer_at` is the instant the reading was entered.
--
-- The fleet types its own odometer and service history. Nothing here claims to
-- be verified by an authority; the national vehicle registry is a separate
-- port (`server/src/gov/ports/vehicle-registry.ts`) that answers
-- GovAccessNotConfigured until an access arrangement exists.

CREATE TABLE IF NOT EXISTS "fleet_drivers" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"name" varchar(200) NOT NULL,
	"phone" varchar(32),
	"status" varchar(16) DEFAULT 'active' NOT NULL,
	CONSTRAINT "fleet_drivers_status_check" CHECK ("status" IN ('active', 'inactive'))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_drivers" ADD CONSTRAINT "fleet_drivers_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "fleet_drivers_org_id_key" ON "fleet_drivers" USING btree ("org_id","id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "fleet_drivers_org_idx" ON "fleet_drivers" USING btree ("org_id","status");
--> statement-breakpoint
ALTER TABLE "fleet_drivers" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "fleet_drivers" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "fleet_drivers" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "fleet_drivers" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_own ON "fleet_drivers" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "fleet_drivers" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "fleet_drivers" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER fleet_drivers_bump_version BEFORE UPDATE ON "fleet_drivers"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "fleet_vehicles" (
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
	"vin" varchar(17),
	"make_model" varchar(160) NOT NULL,
	"year" integer,
	"odometer_km" integer DEFAULT 0 NOT NULL,
	"odometer_at" timestamp with time zone,
	"driver_id" varchar(26),
	"cost_center" varchar(80),
	"status" varchar(16) DEFAULT 'active' NOT NULL,
	"service_interval_km" integer,
	"last_service_km" integer,
	"registration_expires_on" date,
	"insurance_expires_on" date,
	"inspection_expires_on" date,
	CONSTRAINT "fleet_vehicles_status_check" CHECK ("status" IN ('active', 'retired')),
	CONSTRAINT "fleet_vehicles_odometer_check" CHECK ("odometer_km" >= 0),
	CONSTRAINT "fleet_vehicles_year_check" CHECK ("year" IS NULL OR "year" BETWEEN 1950 AND 2100),
	CONSTRAINT "fleet_vehicles_interval_check" CHECK ("service_interval_km" IS NULL OR "service_interval_km" > 0),
	CONSTRAINT "fleet_vehicles_last_service_check" CHECK ("last_service_km" IS NULL OR "last_service_km" >= 0)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_vehicles" ADD CONSTRAINT "fleet_vehicles_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_vehicles" ADD CONSTRAINT "fleet_vehicles_driver_fk"
    FOREIGN KEY ("org_id","driver_id") REFERENCES "public"."fleet_drivers"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "fleet_vehicles_plate_idx" ON "fleet_vehicles" USING btree ("org_id","plate") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "fleet_vehicles_vin_idx" ON "fleet_vehicles" USING btree ("org_id","vin") WHERE "vin" IS NOT NULL AND "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "fleet_vehicles_org_idx" ON "fleet_vehicles" USING btree ("org_id","status");
--> statement-breakpoint
ALTER TABLE "fleet_vehicles" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "fleet_vehicles" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "fleet_vehicles" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "fleet_vehicles" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_own ON "fleet_vehicles" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "fleet_vehicles" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "fleet_vehicles" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER fleet_vehicles_bump_version BEFORE UPDATE ON "fleet_vehicles"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "fleet_settings" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"monthly_budget_halalas" bigint,
	"service_warning_km" integer DEFAULT 1000 NOT NULL,
	"document_warning_days" integer DEFAULT 30 NOT NULL,
	CONSTRAINT "fleet_settings_budget_check" CHECK ("monthly_budget_halalas" IS NULL OR "monthly_budget_halalas" >= 0),
	CONSTRAINT "fleet_settings_km_check" CHECK ("service_warning_km" BETWEEN 0 AND 50000),
	CONSTRAINT "fleet_settings_days_check" CHECK ("document_warning_days" BETWEEN 0 AND 365)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_settings" ADD CONSTRAINT "fleet_settings_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "fleet_settings_org_idx" ON "fleet_settings" USING btree ("org_id");
--> statement-breakpoint
ALTER TABLE "fleet_settings" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "fleet_settings" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "fleet_settings" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "fleet_settings" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_own ON "fleet_settings" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "fleet_settings" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "fleet_settings" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER fleet_settings_bump_version BEFORE UPDATE ON "fleet_settings"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
