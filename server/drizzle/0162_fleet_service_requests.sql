-- Partner Portals · fleet — a service request from a fleet to a linked workshop.
--
-- The row belongs to the WORKSHOP (`org_id` = the workshop), because the
-- workshop is the tenant that will do the work and answer the request; the
-- fleet is a column (`fleet_partner_id`), exactly the shape of
-- ARCHITECTURE.md §3.1. `p_partner` names the partner on the row as well as the
-- link, so a second fleet linked to the same workshop cannot read this one's
-- requests.
--
-- `vehicles` is a jsonb SNAPSHOT of the registry rows the request names
-- (id, plate, VIN, make and model, odometer). The workshop reads it without any
-- access to the fleet's registry; and what was asked stays what was asked if the
-- fleet edits the vehicle afterwards.
--
-- `budget_halalas` is what the requester pre-authorises the workshop to spend
-- without coming back; the route holds it to the member's request limit. Money
-- is bigint halalas.
--
-- Who may change a row, held by `fleet_requests_guard` and not only by the
-- routes (the same two-fence arrangement as `partner_links_guard`):
--   * a partner may only withdraw its own `submitted` request (-> `cancelled`)
--     and may change nothing else on it;
--   * a workshop may only answer a `submitted` request (-> `accepted` or
--     `declined`), setting the response fields, and change nothing the fleet
--     wrote.
-- An answered or withdrawn request is final.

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
	"fleet_partner_id" varchar(26) NOT NULL,
	"code" varchar(32) NOT NULL,
	"service_kind" varchar(16) NOT NULL,
	"logistics" varchar(16) NOT NULL,
	"vehicles" jsonb NOT NULL,
	"preferred_at" timestamp with time zone,
	"notes" text,
	"budget_halalas" bigint,
	"requester_name" varchar(200) NOT NULL,
	"status" varchar(16) DEFAULT 'submitted' NOT NULL,
	"response_note" text,
	"responded_at" timestamp with time zone,
	"responded_by" varchar(26),
	CONSTRAINT "fleet_service_requests_kind_check" CHECK ("service_kind" IN ('maintenance', 'inspection', 'repair', 'tyres')),
	CONSTRAINT "fleet_service_requests_logistics_check" CHECK ("logistics" IN ('driver', 'tow', 'pickup')),
	CONSTRAINT "fleet_service_requests_status_check" CHECK ("status" IN ('submitted', 'accepted', 'declined', 'cancelled')),
	CONSTRAINT "fleet_service_requests_vehicles_check" CHECK (jsonb_typeof("vehicles") = 'array' AND jsonb_array_length("vehicles") BETWEEN 1 AND 25),
	CONSTRAINT "fleet_service_requests_budget_check" CHECK ("budget_halalas" IS NULL OR "budget_halalas" >= 0),
	CONSTRAINT "fleet_service_requests_response_check" CHECK ("status" NOT IN ('accepted', 'declined') OR "responded_at" IS NOT NULL)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_service_requests" ADD CONSTRAINT "fleet_service_requests_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_service_requests" ADD CONSTRAINT "fleet_service_requests_partner_fk"
    FOREIGN KEY ("fleet_partner_id") REFERENCES "public"."partner_organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "fleet_service_requests_code_idx" ON "fleet_service_requests" USING btree ("org_id","code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "fleet_service_requests_partner_idx" ON "fleet_service_requests" USING btree ("fleet_partner_id","created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "fleet_service_requests_workshop_idx" ON "fleet_service_requests" USING btree ("org_id","status","created_at");
--> statement-breakpoint
ALTER TABLE "fleet_service_requests" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "fleet_service_requests" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "fleet_service_requests" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY p_partner ON "fleet_service_requests" AS PERMISSIVE FOR ALL
  USING (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND fleet_partner_id = (SELECT app_partner_org())
  )
  WITH CHECK (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND fleet_partner_id = (SELECT app_partner_org())
  );
--> statement-breakpoint

CREATE OR REPLACE FUNCTION fleet_requests_guard() RETURNS trigger
  LANGUAGE plpgsql AS
$$
DECLARE
  s text := app_scope();
BEGIN
  IF s = 'platform' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF s = 'partner' AND (NEW.status <> 'submitted' OR NEW.response_note IS NOT NULL OR NEW.responded_at IS NOT NULL OR NEW.responded_by IS NOT NULL) THEN
      RAISE EXCEPTION 'a fleet can only open a request as submitted' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.org_id <> OLD.org_id OR NEW.fleet_partner_id <> OLD.fleet_partner_id OR NEW.code <> OLD.code
     OR NEW.service_kind <> OLD.service_kind OR NEW.logistics <> OLD.logistics OR NEW.vehicles <> OLD.vehicles
     OR NEW.preferred_at IS DISTINCT FROM OLD.preferred_at OR NEW.notes IS DISTINCT FROM OLD.notes
     OR NEW.budget_halalas IS DISTINCT FROM OLD.budget_halalas OR NEW.requester_name <> OLD.requester_name THEN
    RAISE EXCEPTION 'what a request asked for cannot change' USING ERRCODE = '23514';
  END IF;

  IF NEW.status = OLD.status THEN
    IF NEW.response_note IS DISTINCT FROM OLD.response_note OR NEW.responded_at IS DISTINCT FROM OLD.responded_at
       OR NEW.responded_by IS DISTINCT FROM OLD.responded_by THEN
      RAISE EXCEPTION 'a response cannot change once given' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  IF OLD.status <> 'submitted' THEN
    RAISE EXCEPTION 'a % request is final', OLD.status USING ERRCODE = '23514';
  END IF;

  IF s = 'partner' THEN
    IF NEW.status <> 'cancelled' OR NEW.response_note IS DISTINCT FROM OLD.response_note
       OR NEW.responded_at IS DISTINCT FROM OLD.responded_at OR NEW.responded_by IS DISTINCT FROM OLD.responded_by THEN
      RAISE EXCEPTION 'a fleet can only withdraw its own request' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.status NOT IN ('accepted', 'declined') THEN
    RAISE EXCEPTION 'a workshop can only accept or decline a request' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END
$$;
--> statement-breakpoint
CREATE TRIGGER fleet_requests_guard BEFORE INSERT OR UPDATE ON "fleet_service_requests"
  FOR EACH ROW EXECUTE FUNCTION fleet_requests_guard();
--> statement-breakpoint
CREATE POLICY r_branch ON "fleet_service_requests" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_own ON "fleet_service_requests" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "fleet_service_requests" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "fleet_service_requests" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER fleet_service_requests_bump_version BEFORE UPDATE ON "fleet_service_requests"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
