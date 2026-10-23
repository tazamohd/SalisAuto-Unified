-- V5-05: vehicle party roles.
--
-- The driver is not necessarily the owner, and the owner is not necessarily the
-- payer. Until now a vehicle carried exactly one person (`vehicles.customer_id`
-- with the denormalised `owner_name`), a driver carried exactly one vehicle
-- (`drivers.vehicle_id`, MM-01), and a company was reachable only through the
-- owner (`customers.fleet_id`). None of those could say "this company pays,
-- that employee drives, the bank is the legal owner".
--
-- `vehicle_parties` is one row per (vehicle, role, party). The roles are
-- independent: the same customer may hold several at once on the same car
-- (legal owner, authorised driver and beneficiary), and the same car may carry
-- several parties in one role (co-owners, a pool of authorised drivers). That
-- independence is the whole point, so no CHECK ties a role to a party kind.
--
-- `party_kind` names which register `party_id` points into. The brief's
-- "customer or organization" is realised by the registers that exist: a person
-- or business we bill (`customers`), a corporate account (`fleets`), an insurer
-- (`insurance_providers`) and a supplier (`suppliers`, e.g. a warranty
-- provider). `driver` is here because an MM-01 driver is a roster entry, not a
-- customer, and the existing driver links must survive this migration intact.
-- `party_id` is a soft link like `drivers.vehicle_id`: the writer resolves it
-- under the caller's RLS context (a foreign org's party and a missing one are
-- the same 404) and copies the name into `party_name`.
--
-- Same-org links are enforced in the writer, not by composite foreign keys,
-- for the reason 0102 gives: `vehicles` carries no UNIQUE (org_id, id).
--
-- **Nothing is moved, only copied.** `vehicles.customer_id`, `owner_name`,
-- `drivers.vehicle_id` and `customers.fleet_id` stay exactly as they are; the
-- customer portal's self scope and the driver roster keep reading them. This
-- migration adds rows; it drops and rewrites nothing.

CREATE TABLE IF NOT EXISTS "vehicle_parties" (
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
	"role" varchar(32) NOT NULL,
	"party_kind" varchar(24) NOT NULL,
	"party_id" varchar(26) NOT NULL,
	"party_name" varchar(200) NOT NULL,
	"starts_on" date,
	"ends_on" date,
	"is_active" boolean DEFAULT true NOT NULL,
	"notes" text
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_parties" ADD CONSTRAINT "vehicle_parties_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vehicle_parties_vehicle_idx" ON "vehicle_parties" ("org_id","vehicle_id","role");
--> statement-breakpoint
-- "Which cars does this customer pay for / drive / own?" — the reverse read a
-- customer or fleet screen makes.
CREATE INDEX IF NOT EXISTS "vehicle_parties_party_idx" ON "vehicle_parties" ("org_id","party_kind","party_id");
--> statement-breakpoint
-- One live row per (vehicle, role, party): adding the same co-owner twice is a
-- 409, not two rows that each claim half of the same fact. An ended or
-- deactivated row does not block a later re-appointment.
CREATE UNIQUE INDEX IF NOT EXISTS "vehicle_parties_live_role_party_idx"
  ON "vehicle_parties" ("org_id","vehicle_id","role","party_kind","party_id")
  WHERE "deleted_at" IS NULL AND "is_active";
--> statement-breakpoint
-- The vocabularies, pinned where the contract pins them (`VEHICLE_PARTY_ROLES`,
-- `VEHICLE_PARTY_KINDS`).
DO $$ BEGIN
  ALTER TABLE "vehicle_parties" ADD CONSTRAINT "vehicle_parties_role_check"
    CHECK (role IN ('legal_owner','registered_operator','authorized_driver','company',
                    'responsible_payer','beneficiary','approval_authority',
                    'warranty_provider','insurance_provider'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_parties" ADD CONSTRAINT "vehicle_parties_party_kind_check"
    CHECK (party_kind IN ('customer','fleet','insurance_provider','supplier','driver'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A window that ends before it starts is a row nothing can explain.
DO $$ BEGIN
  ALTER TABLE "vehicle_parties" ADD CONSTRAINT "vehicle_parties_window_check"
    CHECK (starts_on IS NULL OR ends_on IS NULL OR ends_on >= starts_on);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Row-level security, the wrapped call form 0078 settled and 0086 applied to
-- every policy, copied from 0102. `self` and `external` are denied outright,
-- like `drivers`: no portal role holds a grant on the `vehicles` module, and
-- which company pays for a car is not something a portal login should read as
-- a side effect of this table appearing.
ALTER TABLE "vehicle_parties" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "vehicle_parties" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "vehicle_parties" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "vehicle_parties" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "vehicle_parties" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "vehicle_parties" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER vehicle_parties_bump_version BEFORE UPDATE ON "vehicle_parties"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

-- ─────────────────────────────────────── carry the existing links over
--
-- The migrator runs as the admin role, which in CI is not a superuser, so
-- FORCE RLS applies to these reads; the backfill needs the platform scope to
-- see every tenant, and the scope is reset afterwards (as 0074 does).
--
-- Ids: `'0' || 25 upper-case hex digits` is inside the contract's ULID
-- alphabet and leading-digit rule, so a backfilled row is addressable by every
-- route that validates `ulid` (bulk delete included). It is not time-ordered;
-- nothing sorts these rows by id.
--
-- Each copy keeps the source row's branch and soft-delete state, so a link on
-- a deleted vehicle is carried over as deleted rather than dropped or
-- resurrected. No dates are invented: `starts_on` is unknown for a link that
-- predates this table, and NULL says exactly that.
--
-- Every insert is guarded by NOT EXISTS, so re-running the file adds nothing.
SELECT set_config('app.scope', 'platform', true);
--> statement-breakpoint
-- 1. The vehicle's customer is its legal owner. The name is the customer's
--    when the row resolves, otherwise the vehicle's own `owner_name` — a
--    dangling `customer_id` is still a link, and its name is not lost.
INSERT INTO "vehicle_parties"
  ("id","org_id","branch_id","created_at","updated_at","deleted_at",
   "vehicle_id","role","party_kind","party_id","party_name","is_active")
SELECT '0' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 25)),
       v.org_id, v.branch_id, v.created_at, now(), v.deleted_at,
       v.id, 'legal_owner', 'customer', v.customer_id,
       left(coalesce(nullif(c.name, ''), nullif(v.owner_name, ''), v.customer_id), 200),
       true
  FROM "vehicles" v
  LEFT JOIN "customers" c ON c.id = v.customer_id AND c.org_id = v.org_id
 WHERE v.customer_id IS NOT NULL
   AND NOT EXISTS (
     SELECT 1 FROM "vehicle_parties" p
      WHERE p.org_id = v.org_id AND p.vehicle_id = v.id AND p.role = 'legal_owner'
        AND p.party_kind = 'customer' AND p.party_id = v.customer_id
   );
--> statement-breakpoint
-- 2. An MM-01 driver assigned to a vehicle is an authorised driver of it. The
--    roster keeps `drivers.vehicle_id`; this is the vehicle's side of the
--    same fact.
INSERT INTO "vehicle_parties"
  ("id","org_id","branch_id","created_at","updated_at","deleted_at",
   "vehicle_id","role","party_kind","party_id","party_name","is_active")
SELECT '0' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 25)),
       d.org_id, d.branch_id, d.created_at, now(), d.deleted_at,
       d.vehicle_id, 'authorized_driver', 'driver', d.id, left(d.name, 200),
       true
  FROM "drivers" d
 WHERE d.vehicle_id IS NOT NULL
   AND NOT EXISTS (
     SELECT 1 FROM "vehicle_parties" p
      WHERE p.org_id = d.org_id AND p.vehicle_id = d.vehicle_id AND p.role = 'authorized_driver'
        AND p.party_kind = 'driver' AND p.party_id = d.id
   );
--> statement-breakpoint
-- 3. An owner who belongs to a fleet puts the car under that company. Until now
--    the fleet screen reached its vehicles only through this join
--    (`customers.fleet_id → vehicles.customer_id`, F-027); the row makes it a
--    stated fact on the vehicle. Only resolved fleets are copied — a fleet id
--    with no fleet row has no name to carry.
INSERT INTO "vehicle_parties"
  ("id","org_id","branch_id","created_at","updated_at","deleted_at",
   "vehicle_id","role","party_kind","party_id","party_name","is_active")
SELECT '0' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 25)),
       v.org_id, v.branch_id, v.created_at, now(), coalesce(v.deleted_at, c.deleted_at),
       v.id, 'company', 'fleet', f.id, left(f.name, 200),
       true
  FROM "vehicles" v
  JOIN "customers" c ON c.id = v.customer_id AND c.org_id = v.org_id
  JOIN "fleets" f ON f.id = c.fleet_id AND f.org_id = v.org_id
 WHERE NOT EXISTS (
     SELECT 1 FROM "vehicle_parties" p
      WHERE p.org_id = v.org_id AND p.vehicle_id = v.id AND p.role = 'company'
        AND p.party_kind = 'fleet' AND p.party_id = f.id
   );
--> statement-breakpoint
SELECT set_config('app.scope', '', true);
