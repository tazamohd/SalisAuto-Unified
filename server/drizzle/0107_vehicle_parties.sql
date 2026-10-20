-- Vehicle party roles (V5-05): who a vehicle's people and organizations are,
-- by the role each one holds, so that owner, operator, driver and payer are
-- independent of one another.
--
-- ## What this migrates
--
-- The directory link `vehicles.customer_id` / `owner_name` stays the owner of
-- record; this backfills a `legal_owner` party for every vehicle that carries
-- one, so the existing owners are not lost. There is no driver link on
-- `vehicles` to migrate (MM-01 had not landed when this was written), so only
-- owners are carried over; drivers and the other roles are added through the
-- Vehicle screen from here on.
--
-- ## The party
--
-- A party is either a `customers` row or an `organizations` row, named by
-- `party_type` + `party_id`. There is no foreign key on `party_id`: it is
-- polymorphic, and `vehicles.customer_id` carries none either — existence is
-- checked under the caller's RLS context in the writer, the way the job card's
-- `assigned_tech_id` is. `party_name` is the denormalised label kept for
-- display, like `vehicles.owner_name`.
--
-- ## Independence and the pairing index
--
-- One party may hold several roles at once (owner, employee of a company,
-- beneficiary) and one role may be held by several parties; nothing here ties
-- the owner to the driver or the payer. The only uniqueness is a partial index
-- that admits an exact (vehicle, role, party) pairing once while live, so
-- adding the same role to the same party twice is a no-op rather than a
-- duplicate. A role that ended (`active = false`) or a row retired
-- (`deleted_at`) frees the pairing to be set again.
--
-- ## Who pays
--
-- The job card and the invoice read the responsible payer from here — the live
-- `responsible_payer` party, or the `legal_owner` when none is set. The server
-- resolver picks one deterministically by recency, so several recorded payers
-- never leave the question ambiguous.
--
-- ## Tenancy
--
-- A party belongs to the organization and to the branch its vehicle belongs
-- to, so `r_branch` lets a branch-scoped advisor see the roles on a car in
-- their branch. `r_self` and `r_external` deny the customer-portal and supplier
-- scopes outright: the Vehicle screen that edits roles is staff-facing, and who
-- pays or benefits is not something a portal visitor reads.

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
	"role" varchar(24) NOT NULL,
	"party_type" varchar(16) NOT NULL,
	"party_id" varchar(26) NOT NULL,
	"party_name" varchar(200),
	"start_date" date,
	"end_date" date,
	"active" boolean DEFAULT true NOT NULL,
	"notes" text
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_parties" ADD CONSTRAINT "vehicle_parties_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_parties" ADD CONSTRAINT "vehicle_parties_vehicle_id_vehicles_id_fk"
    FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vehicle_parties_org_idx" ON "vehicle_parties" ("org_id","branch_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vehicle_parties_vehicle_idx" ON "vehicle_parties" ("org_id","vehicle_id","role");
--> statement-breakpoint
-- At most one live row per (vehicle, role, party). Partial on the soft-delete
-- and `active` flags so an ended or retired role frees the pairing again.
CREATE UNIQUE INDEX IF NOT EXISTS "vehicle_parties_pairing_idx"
  ON "vehicle_parties" ("org_id","vehicle_id","role","party_id")
  WHERE "deleted_at" IS NULL AND "active";
--> statement-breakpoint
-- The nine roles V5-05 names. A CHECK rather than an enum type so a tenth role
-- is a one-line ALTER here, not a type migration.
DO $$ BEGIN
  ALTER TABLE "vehicle_parties" ADD CONSTRAINT "vehicle_parties_role_known"
    CHECK ("role" IN (
      'legal_owner','registered_operator','authorized_driver','company',
      'responsible_payer','beneficiary','approval_authority',
      'warranty_provider','insurance_provider'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_parties" ADD CONSTRAINT "vehicle_parties_party_type_known"
    CHECK ("party_type" IN ('customer','organization'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A role cannot end before it began.
DO $$ BEGIN
  ALTER TABLE "vehicle_parties" ADD CONSTRAINT "vehicle_parties_date_order"
    CHECK ("start_date" IS NULL OR "end_date" IS NULL OR "end_date" >= "start_date");
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- ── owner backfill ──
--
-- Run before RLS is enabled below, so it needs no `app_org()` context, and
-- mint a valid ULID for each new row with a throwaway helper. A ULID here is
-- `varchar(26)`, Crockford base32, first character 0-7 — the shape the contract
-- and every reader expect of an id; `gen_random_uuid()` would not satisfy it.
CREATE OR REPLACE FUNCTION pg_temp.salis_backfill_ulid() RETURNS varchar AS $$
DECLARE
  alphabet constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  ts bigint := floor(extract(epoch from clock_timestamp()) * 1000)::bigint;
  tsrev text := '';
  rnd text := '';
  i int;
BEGIN
  -- 10-char timestamp (48 bits), least-significant group first then reversed,
  -- so the most-significant group — always 0-7 for a millisecond epoch — leads.
  FOR i IN 1..10 LOOP
    tsrev := tsrev || substr(alphabet, (ts % 32)::int + 1, 1);
    ts := ts / 32;
  END LOOP;
  -- 16 chars of randomness.
  FOR i IN 1..16 LOOP
    rnd := rnd || substr(alphabet, floor(random() * 32)::int + 1, 1);
  END LOOP;
  RETURN reverse(tsrev) || rnd;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
INSERT INTO "vehicle_parties" (
  "id","org_id","branch_id","created_at","updated_at","version",
  "vehicle_id","role","party_type","party_id","party_name","start_date","active"
)
SELECT
  pg_temp.salis_backfill_ulid(),
  v."org_id",
  v."branch_id",
  now(),
  now(),
  1,
  v."id",
  'legal_owner',
  'customer',
  v."customer_id",
  v."owner_name",
  (v."created_at")::date,
  true
FROM "vehicles" v
WHERE v."customer_id" IS NOT NULL
  AND v."deleted_at" IS NULL
  -- Idempotent: a re-apply, or a run after a legal_owner was already recorded
  -- for this car and customer, adds nothing rather than tripping the pairing
  -- index.
  AND NOT EXISTS (
    SELECT 1 FROM "vehicle_parties" vp
    WHERE vp."vehicle_id" = v."id"
      AND vp."role" = 'legal_owner'
      AND vp."party_id" = v."customer_id"
      AND vp."deleted_at" IS NULL
  );
--> statement-breakpoint
DROP FUNCTION pg_temp.salis_backfill_ulid();
--> statement-breakpoint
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
