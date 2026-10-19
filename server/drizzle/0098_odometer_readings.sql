-- Odometer history and rollback check (CC-04).
--
-- One row per odometer reading captured at the three existing points — job
-- card check-in, a digital walkaround, and delivery sign-off. The vehicle's
-- `mileage_km` stays the car's latest known reading; this table is the history
-- the vehicle screen lists. A reading lower than the vehicle's highest earlier
-- reading is `flagged` and must carry the supervisor override (`override_by`,
-- `override_reason`, `override_at`) that let it through; the rule is enforced
-- by the writer, not by a CHECK, because it also reads `org_settings`.
--
-- `odometer_rollback_tolerance_km` on `org_settings` widens the band a reading
-- may fall below the peak before it is treated as a rollback; NULL means zero.

CREATE TABLE IF NOT EXISTS "odometer_readings" (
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
	"job_card_id" varchar(26),
	"source" varchar(16) NOT NULL,
	"km" integer NOT NULL,
	"recorded_by" varchar(26) NOT NULL,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"flagged" boolean DEFAULT false NOT NULL,
	"override_by" varchar(26),
	"override_reason" text,
	"override_at" timestamp with time zone
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "odometer_readings" ADD CONSTRAINT "odometer_readings_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "odometer_readings_vehicle_idx" ON "odometer_readings" ("org_id","vehicle_id","recorded_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "odometer_readings_job_idx" ON "odometer_readings" ("org_id","job_card_id");
--> statement-breakpoint
ALTER TABLE "org_settings" ADD COLUMN IF NOT EXISTS "odometer_rollback_tolerance_km" integer;
--> statement-breakpoint
-- RLS: the same four policies every new tenant table carries since 0087 —
-- permissive tenant isolation, branch narrowing, and `self`/`external` denied
-- outright. Every `app_*()` call is a scalar subquery (0078 / DEF-012), and
-- `tests/rls-initplan.test.ts` fails any policy that calls one bare.
ALTER TABLE "odometer_readings" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "odometer_readings" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "odometer_readings" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "odometer_readings" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "odometer_readings" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "odometer_readings" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER odometer_readings_bump_version BEFORE UPDATE ON "odometer_readings"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
