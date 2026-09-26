-- ── BLK-013 wave 2 · pack AD — workshop ops B ──
--
-- Five new tenant tables and five nullable columns on an existing one, for the
-- VIN Decoder, Towing (Assistance + Services), Routing Optimizer, Video
-- Estimates and OEM Software Subscriptions screens. Vehicle Health Monitoring
-- and the Diagnostics & OBD Hub need no table of their own: they read
-- inspection_findings, obd_devices and obd_dtc_readings, which already hold
-- what they show.
--
-- Every new table gets the universal columns and the RLS discipline 0001/0028
-- established: ENABLE + FORCE, tenant isolation permissive (platform sees all,
-- everyone else their own org), branch narrowing restrictive, and the `self`
-- scope denied outright — no customer-portal screen reads any of these, so
-- there is no customer predicate to write (0014's deny-by-default). Enumerated
-- varchar statuses carry CHECK constraints; money is bigint halalas and may
-- not be negative; coordinates are integer micro-degrees, range-checked and
-- paired.

-- ── vin_decodes — the decode log (VIN Decoder) ─────────────────────────────
-- One row per decode a user ran. `vin` is the normalised input and may be
-- structurally invalid (that is what an unmatched / invalid decode records),
-- hence varchar(40) rather than 17. `vehicle_id` / `saved_at` are set when the
-- decoded VIN is written onto a vehicle.
CREATE TABLE IF NOT EXISTS "vin_decodes" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"vin" varchar(40) NOT NULL,
	"wmi" varchar(3) NOT NULL,
	"valid" boolean NOT NULL,
	"matched" boolean NOT NULL,
	"manufacturer" varchar(120),
	"make" varchar(60),
	"country" varchar(80),
	"model_year" integer,
	"check_digit" varchar(16) NOT NULL,
	"vehicle_id" varchar(26),
	"saved_at" timestamp with time zone,
	"decoded_by" varchar(26),
	CONSTRAINT "vin_decodes_check_digit_chk" CHECK ("check_digit" IN ('valid','invalid','not_applicable')),
	CONSTRAINT "vin_decodes_model_year_chk" CHECK ("model_year" IS NULL OR "model_year" BETWEEN 1980 AND 2100),
	CONSTRAINT "vin_decodes_saved_pair_chk" CHECK (("vehicle_id" IS NULL) = ("saved_at" IS NULL))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vin_decodes" ADD CONSTRAINT "vin_decodes_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vin_decodes_org_idx" ON "vin_decodes" ("org_id","branch_id","created_at");
--> statement-breakpoint

-- ── tow_providers — partner tow operators (Towing) ─────────────────────────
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
	"phone" varchar(24),
	"status" varchar(16) DEFAULT 'active' NOT NULL,
	"notes" text,
	CONSTRAINT "tow_providers_status_chk" CHECK ("status" IN ('active','inactive'))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tow_providers" ADD CONSTRAINT "tow_providers_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tow_providers_org_idx" ON "tow_providers" ("org_id","branch_id","status");
--> statement-breakpoint

-- ── tow_trucks — a provider's trucks (Towing) ──────────────────────────────
CREATE TABLE IF NOT EXISTS "tow_trucks" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"provider_id" varchar(26) NOT NULL,
	"plate" varchar(16) NOT NULL,
	"kind" varchar(16) DEFAULT 'flatbed' NOT NULL,
	"status" varchar(16) DEFAULT 'available' NOT NULL,
	"driver_name" varchar(200),
	CONSTRAINT "tow_trucks_kind_chk" CHECK ("kind" IN ('flatbed','wheel_lift','heavy_duty')),
	CONSTRAINT "tow_trucks_status_chk" CHECK ("status" IN ('available','busy','out_of_service'))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tow_trucks" ADD CONSTRAINT "tow_trucks_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tow_trucks_provider_idx" ON "tow_trucks" ("org_id","provider_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "tow_trucks_org_plate_idx" ON "tow_trucks" ("org_id","plate") WHERE "deleted_at" IS NULL;
--> statement-breakpoint

-- ── tow_requests — recovery jobs (Towing, Routing Optimizer) ───────────────
-- Status timestamps are stamped by the server on the transition that sets
-- them (server/src/writers.ts), never typed — so request-to-arrival time is
-- measured from clocks nobody entered.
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
	"code" varchar(32) NOT NULL,
	"customer_id" varchar(26),
	"vehicle_id" varchar(26),
	"vehicle_label" varchar(160),
	"contact_name" varchar(200),
	"contact_phone" varchar(24),
	"pickup_location" varchar(300) NOT NULL,
	"pickup_lat_micro" integer,
	"pickup_lng_micro" integer,
	"drop_location" varchar(300) NOT NULL,
	"drop_lat_micro" integer,
	"drop_lng_micro" integer,
	"status" varchar(16) DEFAULT 'requested' NOT NULL,
	"provider_id" varchar(26),
	"truck_id" varchar(26),
	"fee_halalas" bigint,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"eta_at" timestamp with time zone,
	"dispatched_at" timestamp with time zone,
	"arrived_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"cancelled_at" timestamp with time zone,
	"notes" text,
	CONSTRAINT "tow_requests_status_chk" CHECK ("status" IN ('requested','dispatched','en_route','arrived','towing','delivered','cancelled')),
	CONSTRAINT "tow_requests_fee_chk" CHECK ("fee_halalas" IS NULL OR "fee_halalas" >= 0),
	CONSTRAINT "tow_requests_pickup_lat_chk" CHECK ("pickup_lat_micro" IS NULL OR "pickup_lat_micro" BETWEEN -90000000 AND 90000000),
	CONSTRAINT "tow_requests_pickup_lng_chk" CHECK ("pickup_lng_micro" IS NULL OR "pickup_lng_micro" BETWEEN -180000000 AND 180000000),
	CONSTRAINT "tow_requests_drop_lat_chk" CHECK ("drop_lat_micro" IS NULL OR "drop_lat_micro" BETWEEN -90000000 AND 90000000),
	CONSTRAINT "tow_requests_drop_lng_chk" CHECK ("drop_lng_micro" IS NULL OR "drop_lng_micro" BETWEEN -180000000 AND 180000000),
	CONSTRAINT "tow_requests_pickup_pair_chk" CHECK (("pickup_lat_micro" IS NULL) = ("pickup_lng_micro" IS NULL)),
	CONSTRAINT "tow_requests_drop_pair_chk" CHECK (("drop_lat_micro" IS NULL) = ("drop_lng_micro" IS NULL))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tow_requests" ADD CONSTRAINT "tow_requests_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "tow_requests_org_code_idx" ON "tow_requests" ("org_id","code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tow_requests_org_idx" ON "tow_requests" ("org_id","branch_id","status");
--> statement-breakpoint

-- ── estimate_videos — walkthrough clips on an estimate (Video Estimates) ───
-- Bytes on disk through the A1 media store; `storage_key` is never served.
CREATE TABLE IF NOT EXISTS "estimate_videos" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"estimate_id" varchar(26) NOT NULL,
	"storage_key" varchar(255) NOT NULL,
	"mime_type" varchar(100) NOT NULL,
	"size_bytes" integer NOT NULL,
	"caption" varchar(300),
	"uploaded_by" varchar(26),
	CONSTRAINT "estimate_videos_mime_chk" CHECK ("mime_type" IN ('video/mp4','video/quicktime','video/webm')),
	CONSTRAINT "estimate_videos_size_chk" CHECK ("size_bytes" > 0)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "estimate_videos" ADD CONSTRAINT "estimate_videos_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "estimate_videos_estimate_idx" ON "estimate_videos" ("org_id","estimate_id");
--> statement-breakpoint

-- ── oem_tools — subscription terms (OEM Software Subscriptions) ────────────
-- Extends the existing table rather than duplicating it: a subscription is the
-- tool's commercial terms. All nullable — null is "not recorded", never zero.
-- `expires_on` already is the renewal date and is reused, not doubled.
ALTER TABLE "oem_tools" ADD COLUMN IF NOT EXISTS "seats" integer;
--> statement-breakpoint
ALTER TABLE "oem_tools" ADD COLUMN IF NOT EXISTS "seats_in_use" integer;
--> statement-breakpoint
ALTER TABLE "oem_tools" ADD COLUMN IF NOT EXISTS "annual_cost_halalas" bigint;
--> statement-breakpoint
ALTER TABLE "oem_tools" ADD COLUMN IF NOT EXISTS "subscription_status" varchar(16);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "oem_tools" ADD CONSTRAINT "oem_tools_seats_chk" CHECK ("seats" IS NULL OR "seats" >= 0);
  ALTER TABLE "oem_tools" ADD CONSTRAINT "oem_tools_seats_in_use_chk" CHECK ("seats_in_use" IS NULL OR "seats_in_use" >= 0);
  ALTER TABLE "oem_tools" ADD CONSTRAINT "oem_tools_seats_fit_chk" CHECK ("seats" IS NULL OR "seats_in_use" IS NULL OR "seats_in_use" <= "seats");
  ALTER TABLE "oem_tools" ADD CONSTRAINT "oem_tools_annual_cost_chk" CHECK ("annual_cost_halalas" IS NULL OR "annual_cost_halalas" >= 0);
  ALTER TABLE "oem_tools" ADD CONSTRAINT "oem_tools_subscription_status_chk" CHECK ("subscription_status" IS NULL OR "subscription_status" IN ('active','trial','expired','cancelled'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- ── RLS for the five new tables ────────────────────────────────────────────
-- Written out per table rather than generated in a DO loop, so each table's
-- policies are readable here and visible to the docs extractor.
-- Customer `self` scope is denied outright: no portal screen reads these.
ALTER TABLE "vin_decodes" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "vin_decodes" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "vin_decodes" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "vin_decodes" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "vin_decodes" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER vin_decodes_bump_version BEFORE UPDATE ON "vin_decodes"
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
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER tow_providers_bump_version BEFORE UPDATE ON "tow_providers"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "tow_trucks" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "tow_trucks" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "tow_trucks" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "tow_trucks" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "tow_trucks" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER tow_trucks_bump_version BEFORE UPDATE ON "tow_trucks"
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
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER tow_requests_bump_version BEFORE UPDATE ON "tow_requests"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "estimate_videos" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "estimate_videos" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "estimate_videos" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "estimate_videos" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "estimate_videos" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER estimate_videos_bump_version BEFORE UPDATE ON "estimate_videos"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
