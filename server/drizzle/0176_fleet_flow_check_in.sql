-- 0176 — Fleet payer flow C5: service requests (F1) and check-in (G1).
--
-- * fleet_service_requests: REQ-YYYY-NNNN, requested → checked_in |
--   cancelled, forward only; cancelled only before check-in.
-- * fleet_job_details: one row per fleet job card — the check-in record (PO,
--   odometer, fuel, drop-off driver, the six photos) and, for a walk-in, the
--   fleet's answer (awaiting_fleet_confirmation → confirmed | declined).
--
-- RLS in the 0085/0086/0173 style. Neither table is readable by a self or
-- external principal: the portal resolves the caller's fleet through
-- app_fleet() and reads them on the server's behalf, filtered to that fleet.

CREATE TABLE IF NOT EXISTS "fleet_service_requests" (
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
	"fleet_id" varchar(26) NOT NULL,
	"vehicle_id" varchar(26) NOT NULL,
	"service_type" varchar(16) NOT NULL,
	"complaint" text NOT NULL,
	"preferred_date" date NOT NULL,
	"po_number" varchar(40),
	"driver_name" varchar(120) NOT NULL,
	"status" varchar(16) DEFAULT 'requested' NOT NULL,
	"job_card_id" varchar(26),
	"cancelled_at" timestamp with time zone,
	"cancel_reason" varchar(500),
	CONSTRAINT "fleet_service_requests_type_check" CHECK ("service_type" IN ('periodic','repair')),
	CONSTRAINT "fleet_service_requests_status_check" CHECK ("status" IN ('requested','checked_in','cancelled')),
	CONSTRAINT "fleet_service_requests_checked_in_job" CHECK ("status" <> 'checked_in' OR "job_card_id" IS NOT NULL),
	CONSTRAINT "fleet_service_requests_cancelled_at" CHECK (("status" = 'cancelled') = ("cancelled_at" IS NOT NULL))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_service_requests" ADD CONSTRAINT "fleet_service_requests_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "fleet_service_requests" ADD CONSTRAINT "fleet_service_requests_fleet_fk"
    FOREIGN KEY ("org_id","fleet_id") REFERENCES "public"."fleets"("org_id","id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "fleet_service_requests" ADD CONSTRAINT "fleet_service_requests_vehicle_fk"
    FOREIGN KEY ("org_id","vehicle_id") REFERENCES "public"."vehicles"("org_id","id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "fleet_service_requests" ADD CONSTRAINT "fleet_service_requests_job_card_fk"
    FOREIGN KEY ("org_id","job_card_id") REFERENCES "public"."job_cards"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "fleet_service_requests_org_code_idx" ON "fleet_service_requests" USING btree ("org_id","code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "fleet_service_requests_fleet_idx" ON "fleet_service_requests" USING btree ("org_id","fleet_id","status");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "fleet_service_requests_org_id_key" ON "fleet_service_requests" USING btree ("org_id","id");
--> statement-breakpoint
CREATE OR REPLACE FUNCTION fleet_service_requests_forward_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'fleet_service_requests is never deleted' USING ERRCODE = '42501';
  END IF;
  IF NEW.code IS DISTINCT FROM OLD.code THEN
    RAISE EXCEPTION 'fleet_service_requests: % — code is fixed once written', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.fleet_id IS DISTINCT FROM OLD.fleet_id THEN
    RAISE EXCEPTION 'fleet_service_requests: % — fleet_id is fixed once written', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.vehicle_id IS DISTINCT FROM OLD.vehicle_id THEN
    RAISE EXCEPTION 'fleet_service_requests: % — vehicle_id is fixed once written', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.service_type IS DISTINCT FROM OLD.service_type THEN
    RAISE EXCEPTION 'fleet_service_requests: % — service_type is fixed once written', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.complaint IS DISTINCT FROM OLD.complaint THEN
    RAISE EXCEPTION 'fleet_service_requests: % — complaint is fixed once written', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.preferred_date IS DISTINCT FROM OLD.preferred_date THEN
    RAISE EXCEPTION 'fleet_service_requests: % — preferred_date is fixed once written', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.po_number IS DISTINCT FROM OLD.po_number THEN
    RAISE EXCEPTION 'fleet_service_requests: % — po_number is fixed once written', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.driver_name IS DISTINCT FROM OLD.driver_name THEN
    RAISE EXCEPTION 'fleet_service_requests: % — driver_name is fixed once written', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND NOT ((OLD.status = 'requested' AND NEW.status = 'checked_in') OR (OLD.status = 'requested' AND NEW.status = 'cancelled')) THEN
    RAISE EXCEPTION 'fleet_service_requests: % cannot move from % to %', OLD.id, OLD.status, NEW.status
      USING ERRCODE = 'check_violation', CONSTRAINT = 'fleet_service_requests_forward_only';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER fleet_service_requests_forward_only BEFORE UPDATE OR DELETE ON "fleet_service_requests"
  FOR EACH ROW EXECUTE FUNCTION fleet_service_requests_forward_only();
--> statement-breakpoint
CREATE TRIGGER fleet_service_requests_bump_version BEFORE UPDATE ON "fleet_service_requests"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "fleet_job_details" (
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
	"fleet_id" varchar(26) NOT NULL,
	"service_request_id" varchar(26),
	"po_number" varchar(40),
	"odometer_km" integer NOT NULL,
	"fuel_level" varchar(16) NOT NULL,
	"drop_off_driver_name" varchar(120) NOT NULL,
	"drop_off_driver_id_last4" varchar(4) NOT NULL,
	"vin" varchar(17),
	"photos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"walk_in_status" varchar(32),
	"walk_in_decided_by" varchar(26),
	"walk_in_decided_at" timestamp with time zone,
	"walk_in_note" varchar(1000),
	CONSTRAINT "fleet_job_details_fuel_check" CHECK ("fuel_level" IN ('empty','quarter','half','three_quarters','full')),
	CONSTRAINT "fleet_job_details_odometer_check" CHECK ("odometer_km" >= 0),
	CONSTRAINT "fleet_job_details_id_last4_check" CHECK ("drop_off_driver_id_last4" ~ '^[0-9]{4}$'),
	CONSTRAINT "fleet_job_details_walk_in_check" CHECK ("walk_in_status" IS NULL OR "walk_in_status" IN ('awaiting_fleet_confirmation','confirmed','declined')),
	CONSTRAINT "fleet_job_details_walk_in_request" CHECK ("walk_in_status" IS NULL OR "service_request_id" IS NULL)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_job_details" ADD CONSTRAINT "fleet_job_details_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "fleet_job_details" ADD CONSTRAINT "fleet_job_details_job_card_fk"
    FOREIGN KEY ("org_id","job_card_id") REFERENCES "public"."job_cards"("org_id","id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "fleet_job_details" ADD CONSTRAINT "fleet_job_details_fleet_fk"
    FOREIGN KEY ("org_id","fleet_id") REFERENCES "public"."fleets"("org_id","id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "fleet_job_details" ADD CONSTRAINT "fleet_job_details_service_request_fk"
    FOREIGN KEY ("org_id","service_request_id") REFERENCES "public"."fleet_service_requests"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "fleet_job_details_job_idx" ON "fleet_job_details" USING btree ("org_id","job_card_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "fleet_job_details_fleet_idx" ON "fleet_job_details" USING btree ("org_id","fleet_id");
--> statement-breakpoint
-- A walk-in is answered once: awaiting → confirmed | declined, and the
-- check-in facts are fixed once written.
CREATE OR REPLACE FUNCTION fleet_job_details_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'fleet_job_details is never deleted' USING ERRCODE = '42501';
  END IF;
  IF (to_jsonb(NEW) - ARRAY['walk_in_status','walk_in_decided_by','walk_in_decided_at','walk_in_note','po_number','updated_at','updated_by','version'])
     IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['walk_in_status','walk_in_decided_by','walk_in_decided_at','walk_in_note','po_number','updated_at','updated_by','version']) THEN
    RAISE EXCEPTION 'fleet_job_details: % — the check-in record is fixed once written', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.walk_in_status IS DISTINCT FROM OLD.walk_in_status
     AND NOT (OLD.walk_in_status = 'awaiting_fleet_confirmation' AND NEW.walk_in_status IN ('confirmed','declined')) THEN
    RAISE EXCEPTION 'fleet_job_details: % — the walk-in was already answered', OLD.id
      USING ERRCODE = 'check_violation', CONSTRAINT = 'fleet_job_details_walk_in_once';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER fleet_job_details_guard BEFORE UPDATE OR DELETE ON "fleet_job_details"
  FOR EACH ROW EXECUTE FUNCTION fleet_job_details_guard();
--> statement-breakpoint
CREATE TRIGGER fleet_job_details_bump_version BEFORE UPDATE ON "fleet_job_details"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['fleet_service_requests','fleet_job_details'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY p_tenant ON %I AS PERMISSIVE FOR ALL
      USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
      WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))$p$, t);
    EXECUTE format($p$CREATE POLICY r_branch ON %I AS RESTRICTIVE FOR ALL
      USING (
        (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
        OR branch_id IS NULL
        OR branch_id = (SELECT app_branch())
      )
      WITH CHECK (
        (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
        OR branch_id IS NULL
        OR branch_id = (SELECT app_branch())
      )$p$, t);
    EXECUTE format($p$CREATE POLICY r_self ON %I AS RESTRICTIVE FOR ALL
      USING ((SELECT app_scope()) <> 'self')
      WITH CHECK ((SELECT app_scope()) <> 'self')$p$, t);
    EXECUTE format($p$CREATE POLICY r_external ON %I AS RESTRICTIVE FOR ALL
      USING ((SELECT app_scope()) <> 'external')
      WITH CHECK ((SELECT app_scope()) <> 'external')$p$, t);
  END LOOP;
END $$;
