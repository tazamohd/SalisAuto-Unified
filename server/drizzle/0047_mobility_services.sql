-- Vehicle & mobility services (BLK-013 wave 2, pack AD). Seven screens rendered
-- an honest GAP state — Loaner Vehicles, Towing Assistance, Towing Services,
-- Vehicle Storage, Tire Management, Vehicle Health Monitoring and VIN Decoder —
-- because nothing recorded what they describe. These seven tables are what the
-- first five read and write; Vehicle Health Monitoring and VIN Decoder read
-- existing records (job cards, inspection findings, OBD readings, vehicles)
-- plus the tire register below, and add no table of their own.
--
-- ─── What is recorded, and what is derived ─────────────────────────────────
--
-- Recorded: what a person knows or reads off the car — a loaner's plate, the
-- odometer and the fuel gauge (in eighths) at each hand-over, where a broken-
-- down car is and which operator was sent, the day a car went into storage and
-- the slot it is in, a tire's size and DOT week-year, a tread depth on a gauge.
--
-- Derived, and therefore *not columns*: a loaner's availability (from its
-- loans), a loan being overdue (out, and its due-back date passed), a stored
-- vehicle's days in storage and its chargeable days and accrued fee (from the
-- dates and two ORG_DECISIONS keys, D-120/D-121), a tire's age (from its DOT
-- week-year) and its tread state (latest reading against D-122/D-123). No
-- status CHECK below admits any of them.
--
-- Server-derived from the lifecycle transition, never accepted as input
-- (`server/src/mobility-writers.ts`): `out_at`/`returned_at`/`cancelled_at`
-- and who recorded each hand-over; `dispatched_at`/`en_route_at`/
-- `delivered_at`/`cancelled_at`; `released_on`/`released_at`; `removed_on`.
-- Names and labels are read from the row they describe (a customer, a vehicle,
-- a branch, a provider), never posted.
--
-- Not recorded, and so not reported anywhere: a tow ETA, a GPS position, a tow
-- price, a tire-rotation interval, a vehicle "health score".
--
-- ─── Constraints that hold whatever a writer does ───────────────────────────
--
--   * one active loan per loaner: a partial unique index over
--     (org_id, loaner_vehicle_id) while `reserved` or `out`;
--   * a returned loan's odometer is not below its hand-over odometer, and a
--     loan that is out or returned carries the readings of each hand-over;
--   * one open storage record per vehicle, and one stored vehicle per slot
--     within a branch;
--   * one fitted tire per wheel position per vehicle (`other` excepted);
--   * fuel 0–8, tread 0–300 tenths of a millimetre, odometers non-negative.
--
-- Branch: every row takes the creating principal's branch (the generic router
-- writes it from the access token) and `r_branch` narrows a branch-scoped role
-- to its own branch.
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
	"code" varchar(16) NOT NULL,
	"plate" varchar(16) NOT NULL,
	"make_model" varchar(160) NOT NULL,
	"vin" varchar(17),
	"color" varchar(40),
	"status" varchar(16) DEFAULT 'active' NOT NULL,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "loaner_loans" (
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
	"loaner_vehicle_id" varchar(26) NOT NULL,
	"loaner_plate" varchar(16) NOT NULL,
	"customer_id" varchar(26) NOT NULL,
	"customer_name" varchar(200) NOT NULL,
	"job_card_id" varchar(26),
	"job_card_code" varchar(32),
	"status" varchar(16) DEFAULT 'reserved' NOT NULL,
	"due_back_on" date,
	"out_at" timestamp with time zone,
	"out_odometer_km" integer,
	"out_fuel_eighths" integer,
	"out_recorded_by" varchar(26),
	"out_recorded_by_name" varchar(200),
	"returned_at" timestamp with time zone,
	"return_odometer_km" integer,
	"return_fuel_eighths" integer,
	"return_recorded_by" varchar(26),
	"return_recorded_by_name" varchar(200),
	"cancelled_at" timestamp with time zone,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "tow_providers" (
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
	"service_area" varchar(200),
	"active" boolean DEFAULT true NOT NULL,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "tow_requests" (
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
	"customer_id" varchar(26),
	"customer_name" varchar(200) NOT NULL,
	"contact_phone" varchar(32),
	"vehicle_id" varchar(26),
	"vehicle_label" varchar(160) NOT NULL,
	"plate" varchar(16),
	"pickup_location" varchar(500) NOT NULL,
	"destination_branch_id" varchar(26) NOT NULL,
	"destination_branch_name" varchar(200) NOT NULL,
	"provider_id" varchar(26),
	"provider_name" varchar(200),
	"provider_ref" varchar(120),
	"status" varchar(16) DEFAULT 'requested' NOT NULL,
	"dispatched_at" timestamp with time zone,
	"en_route_at" timestamp with time zone,
	"delivered_at" timestamp with time zone,
	"cancelled_at" timestamp with time zone,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "vehicle_storage_records" (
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
	"vehicle_id" varchar(26) NOT NULL,
	"plate" varchar(16) NOT NULL,
	"vehicle_label" varchar(160) NOT NULL,
	"owner_name" varchar(200),
	"slot_code" varchar(32),
	"reason" varchar(24) NOT NULL,
	"status" varchar(16) DEFAULT 'stored' NOT NULL,
	"stored_on" date NOT NULL,
	"released_on" date,
	"released_at" timestamp with time zone,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "tire_records" (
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
	"plate" varchar(16) NOT NULL,
	"position" varchar(16) NOT NULL,
	"brand" varchar(80) NOT NULL,
	"size" varchar(32) NOT NULL,
	"dot_code" varchar(24),
	"dot_week_year" varchar(4),
	"fitted_on" date NOT NULL,
	"fitted_odometer_km" integer,
	"status" varchar(16) DEFAULT 'fitted' NOT NULL,
	"removed_on" date,
	"removal_reason" varchar(200),
	"notes" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "tire_tread_readings" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"tire_id" varchar(26) NOT NULL,
	"measured_on" date NOT NULL,
	"depth_tenths_mm" integer NOT NULL,
	"odometer_km" integer,
	"measured_by_name" varchar(200),
	"notes" text
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loaner_vehicles" ADD CONSTRAINT "loaner_vehicles_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loaner_loans" ADD CONSTRAINT "loaner_loans_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tow_providers" ADD CONSTRAINT "tow_providers_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tow_requests" ADD CONSTRAINT "tow_requests_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_storage_records" ADD CONSTRAINT "vehicle_storage_records_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tire_records" ADD CONSTRAINT "tire_records_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tire_tread_readings" ADD CONSTRAINT "tire_tread_readings_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "loaner_vehicles_org_code_idx" ON "loaner_vehicles" ("org_id","code");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "loaner_vehicles_org_plate_idx" ON "loaner_vehicles" ("org_id","plate");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "loaner_loans_org_code_idx" ON "loaner_loans" ("org_id","code");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "tow_providers_org_name_idx" ON "tow_providers" ("org_id","name");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "tow_requests_org_code_idx" ON "tow_requests" ("org_id","code");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "vehicle_storage_records_org_code_idx" ON "vehicle_storage_records" ("org_id","code");
--> statement-breakpoint
-- One active loan per loaner. The name follows `<table>_org_<column>_idx`, so
-- a second reservation of a held loaner answers 409 on `loanerVehicleId`.
CREATE UNIQUE INDEX IF NOT EXISTS "loaner_loans_org_loaner_vehicle_id_idx" ON "loaner_loans" ("org_id","loaner_vehicle_id")
  WHERE status IN ('reserved','out') AND deleted_at IS NULL;
--> statement-breakpoint
-- One open storage record per vehicle, and one stored vehicle per slot within
-- a branch (a slot name is the yard's own, so two branches may both have "A1").
CREATE UNIQUE INDEX IF NOT EXISTS "vehicle_storage_records_org_vehicle_id_idx" ON "vehicle_storage_records" ("org_id","vehicle_id")
  WHERE status = 'stored' AND deleted_at IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "vehicle_storage_records_org_slot_code_idx" ON "vehicle_storage_records" ("org_id","branch_id","slot_code")
  WHERE status = 'stored' AND slot_code IS NOT NULL AND deleted_at IS NULL;
--> statement-breakpoint
-- One fitted tire per wheel position per vehicle. `other` (a dually, a trailer
-- axle) is exempt because it names no single position.
CREATE UNIQUE INDEX IF NOT EXISTS "tire_records_org_position_idx" ON "tire_records" ("org_id","vehicle_id","position")
  WHERE status = 'fitted' AND position <> 'other' AND deleted_at IS NULL;
--> statement-breakpoint
-- A loan names its loaner, a reading its tire and a tow its operator by
-- `(org_id, id)` — same-tenant by construction, the technique 0033 uses for
-- calibration records. The unique constraints add no uniqueness (`id` is the
-- key); they exist to be legal foreign-key targets. `ON DELETE restrict`: a
-- loaner with loans is retired, a tire with readings removed, an operator with
-- tows deactivated — never deleted from under their history.
DO $$ BEGIN
  ALTER TABLE "loaner_vehicles" ADD CONSTRAINT "loaner_vehicles_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_table THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loaner_loans" ADD CONSTRAINT "loaner_loans_loaner_vehicle_fk"
    FOREIGN KEY ("org_id","loaner_vehicle_id") REFERENCES "public"."loaner_vehicles"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tire_records" ADD CONSTRAINT "tire_records_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_table THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tire_tread_readings" ADD CONSTRAINT "tire_tread_readings_tire_fk"
    FOREIGN KEY ("org_id","tire_id") REFERENCES "public"."tire_records"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tow_providers" ADD CONSTRAINT "tow_providers_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_table THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tow_requests" ADD CONSTRAINT "tow_requests_provider_fk"
    FOREIGN KEY ("org_id","provider_id") REFERENCES "public"."tow_providers"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The customer, vehicle, job-card and branch links. Plain references to the
-- key: each writer resolves the id inside the request's RLS-scoped transaction,
-- so a foreign or unknown id is refused as `not_found` before it reaches here.
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loaner_loans" ADD CONSTRAINT "loaner_loans_customer_id_fk"
    FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loaner_loans" ADD CONSTRAINT "loaner_loans_job_card_id_fk"
    FOREIGN KEY ("job_card_id") REFERENCES "public"."job_cards"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tow_requests" ADD CONSTRAINT "tow_requests_customer_id_fk"
    FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tow_requests" ADD CONSTRAINT "tow_requests_vehicle_id_fk"
    FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tow_requests" ADD CONSTRAINT "tow_requests_destination_branch_id_fk"
    FOREIGN KEY ("destination_branch_id") REFERENCES "public"."branches"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_storage_records" ADD CONSTRAINT "vehicle_storage_records_vehicle_id_fk"
    FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tire_records" ADD CONSTRAINT "tire_records_vehicle_id_fk"
    FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The invariants. The status CHECKs keep "available", "overdue" and
-- "chargeable" out of the stored columns for good: they are derived.
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loaner_vehicles" ADD CONSTRAINT "loaner_vehicles_status_known" CHECK (status IN ('active','out_of_service','retired'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loaner_loans" ADD CONSTRAINT "loaner_loans_status_known" CHECK (status IN ('reserved','out','returned','cancelled'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loaner_loans" ADD CONSTRAINT "loaner_loans_odometers_non_negative" CHECK ((out_odometer_km IS NULL OR out_odometer_km >= 0) AND (return_odometer_km IS NULL OR return_odometer_km >= 0));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loaner_loans" ADD CONSTRAINT "loaner_loans_fuel_in_eighths" CHECK ((out_fuel_eighths IS NULL OR out_fuel_eighths BETWEEN 0 AND 8) AND (return_fuel_eighths IS NULL OR return_fuel_eighths BETWEEN 0 AND 8));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loaner_loans" ADD CONSTRAINT "loaner_loans_return_odometer_not_below_out" CHECK (return_odometer_km IS NULL OR out_odometer_km IS NULL OR return_odometer_km >= out_odometer_km);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loaner_loans" ADD CONSTRAINT "loaner_loans_out_readings_recorded" CHECK (status NOT IN ('out','returned') OR (out_at IS NOT NULL AND out_odometer_km IS NOT NULL AND out_fuel_eighths IS NOT NULL));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loaner_loans" ADD CONSTRAINT "loaner_loans_return_readings_recorded" CHECK (status <> 'returned' OR (returned_at IS NOT NULL AND return_odometer_km IS NOT NULL AND return_fuel_eighths IS NOT NULL));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tow_requests" ADD CONSTRAINT "tow_requests_status_known" CHECK (status IN ('requested','dispatched','en_route','delivered','cancelled'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tow_requests" ADD CONSTRAINT "tow_requests_dispatch_names_operator" CHECK (status NOT IN ('dispatched','en_route','delivered') OR provider_name IS NOT NULL);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_storage_records" ADD CONSTRAINT "vehicle_storage_records_status_known" CHECK (status IN ('stored','released'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_storage_records" ADD CONSTRAINT "vehicle_storage_records_reason_known" CHECK (reason IN ('awaiting_parts','awaiting_approval','awaiting_collection','insurance_hold','customer_request','other'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_storage_records" ADD CONSTRAINT "vehicle_storage_records_released_after_stored" CHECK (released_on IS NULL OR released_on >= stored_on);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_storage_records" ADD CONSTRAINT "vehicle_storage_records_released_dated" CHECK (status <> 'released' OR released_on IS NOT NULL);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tire_records" ADD CONSTRAINT "tire_records_status_known" CHECK (status IN ('fitted','stored','removed'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tire_records" ADD CONSTRAINT "tire_records_position_known" CHECK (position IN ('front_left','front_right','rear_left','rear_right','spare','other'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tire_records" ADD CONSTRAINT "tire_records_dot_week_year_shape" CHECK (dot_week_year IS NULL OR dot_week_year ~ '^(0[1-9]|[1-4][0-9]|5[0-3])[0-9]{2}$');
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tire_records" ADD CONSTRAINT "tire_records_fitted_odometer_non_negative" CHECK (fitted_odometer_km IS NULL OR fitted_odometer_km >= 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tire_records" ADD CONSTRAINT "tire_records_removed_dated" CHECK (status <> 'removed' OR removed_on IS NOT NULL);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tire_tread_readings" ADD CONSTRAINT "tire_tread_readings_depth_in_range" CHECK (depth_tenths_mm BETWEEN 0 AND 300);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tire_tread_readings" ADD CONSTRAINT "tire_tread_readings_odometer_non_negative" CHECK (odometer_km IS NULL OR odometer_km >= 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "loaner_vehicles_org_idx" ON "loaner_vehicles" ("org_id","branch_id","status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "loaner_loans_org_idx" ON "loaner_loans" ("org_id","branch_id","status","due_back_on");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "loaner_loans_loaner_idx" ON "loaner_loans" ("org_id","loaner_vehicle_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tow_providers_org_idx" ON "tow_providers" ("org_id","active");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tow_requests_org_idx" ON "tow_requests" ("org_id","branch_id","status","created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vehicle_storage_records_org_idx" ON "vehicle_storage_records" ("org_id","branch_id","status","stored_on");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tire_records_vehicle_idx" ON "tire_records" ("org_id","vehicle_id","status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tire_tread_readings_tire_idx" ON "tire_tread_readings" ("org_id","tire_id","measured_on");
--> statement-breakpoint
-- RLS, written out literally per table (see 0025/0026/0033): `tools/docs/check.mjs`
-- reads these statements as text. Tenant isolation permissive; branch
-- narrowing restrictive; `r_self` denies both external scopes — a customer on
-- the portal holds `vehicles:v` and `appointments:vc` for their own records,
-- and nothing in these registers is theirs to read through that grant (a
-- workshop's loaner fleet, its tow operators, its yard); a supplier holds
-- neither module.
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
  USING (app_scope() NOT IN ('self','external'))
  WITH CHECK (app_scope() NOT IN ('self','external'));
--> statement-breakpoint
CREATE TRIGGER loaner_vehicles_bump_version BEFORE UPDATE ON "loaner_vehicles"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "loaner_loans" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "loaner_loans" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "loaner_loans" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "loaner_loans" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "loaner_loans" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('self','external'))
  WITH CHECK (app_scope() NOT IN ('self','external'));
--> statement-breakpoint
CREATE TRIGGER loaner_loans_bump_version BEFORE UPDATE ON "loaner_loans"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "tow_providers" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "tow_providers" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "tow_providers" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "tow_providers" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "tow_providers" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('self','external'))
  WITH CHECK (app_scope() NOT IN ('self','external'));
--> statement-breakpoint
CREATE TRIGGER tow_providers_bump_version BEFORE UPDATE ON "tow_providers"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "tow_requests" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "tow_requests" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "tow_requests" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "tow_requests" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "tow_requests" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('self','external'))
  WITH CHECK (app_scope() NOT IN ('self','external'));
--> statement-breakpoint
CREATE TRIGGER tow_requests_bump_version BEFORE UPDATE ON "tow_requests"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "vehicle_storage_records" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "vehicle_storage_records" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "vehicle_storage_records" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "vehicle_storage_records" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "vehicle_storage_records" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('self','external'))
  WITH CHECK (app_scope() NOT IN ('self','external'));
--> statement-breakpoint
CREATE TRIGGER vehicle_storage_records_bump_version BEFORE UPDATE ON "vehicle_storage_records"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "tire_records" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "tire_records" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "tire_records" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "tire_records" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "tire_records" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('self','external'))
  WITH CHECK (app_scope() NOT IN ('self','external'));
--> statement-breakpoint
CREATE TRIGGER tire_records_bump_version BEFORE UPDATE ON "tire_records"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "tire_tread_readings" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "tire_tread_readings" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "tire_tread_readings" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "tire_tread_readings" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "tire_tread_readings" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('self','external'))
  WITH CHECK (app_scope() NOT IN ('self','external'));
--> statement-breakpoint
CREATE TRIGGER tire_tread_readings_bump_version BEFORE UPDATE ON "tire_tread_readings"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
-- r_external (0044_portal_scopes.sql): every RLS table carries a supplier
-- policy, deny-by-default. r_self above already refuses the external scope;
-- this names it the way portal-supplier.test.ts's structural check requires.
--> statement-breakpoint
CREATE POLICY r_external ON "loaner_vehicles" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
--> statement-breakpoint
CREATE POLICY r_external ON "loaner_loans" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
--> statement-breakpoint
CREATE POLICY r_external ON "tow_providers" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
--> statement-breakpoint
CREATE POLICY r_external ON "tow_requests" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
--> statement-breakpoint
CREATE POLICY r_external ON "vehicle_storage_records" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
--> statement-breakpoint
CREATE POLICY r_external ON "tire_records" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
--> statement-breakpoint
CREATE POLICY r_external ON "tire_tread_readings" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
