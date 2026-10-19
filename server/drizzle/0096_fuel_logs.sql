-- MM-04 · fuel log — what each vehicle was put in, and the reconciliation
-- view that reads it back.
--
-- One row per fill-up, keyed by nothing but its own ULID: a vehicle refuelled
-- twice is two facts, so there is no unique key here that could honestly be
-- declared (see `schema.ts`). The plate is copied onto the row at write time
-- (`vehicle_label`) the way `tyre_sets` and `loaner_agreements` copy theirs, so
-- a receipt stays readable after a re-registration.
--
-- `litres` and `vehicles.tank_capacity_litres` are `numeric(12,3)` — the same
-- three decimals every line quantity has had since 0030 — because the
-- reconciliation compares the two and a float comparison of 60.000 against
-- 60.001 is not one anybody can trust. The tank size is a property of the car,
-- recorded once and never derived from a fill; NULL means "not recorded", which
-- is a different statement from zero and is reported as unmeasured, never as a
-- pass.
--
-- `total_halalas` is stored, not derived at read time. It is the price per
-- litre times the litres, computed once in integer halalas at write
-- (`fuelTotalHalalas` in `@salis/contract`), so two readers cannot disagree
-- about what a fill cost and a later correction to the price does not rewrite
-- what was paid. It is a recorded charge, not an invoice line: nothing here
-- touches the ledger, ZATCA or any VAT document.
--
-- Deliberately NOT a CHECK here: "litres must not exceed the tank". That is the
-- reconciliation view's job (`reconcileFuelLog`), not the write path's. A
-- receipt that contradicts the tank size is exactly the receipt a garage needs
-- to have recorded, and a CHECK would refuse it at import and hide it.
--
-- RLS, the same four policies 0085 settled: `p_tenant` permissive tenant
-- isolation, `r_branch` restrictive branch narrowing, `r_self` restrictive
-- customer denial (no customer role holds a grant on `vehicles` for this, and
-- a customer reads no workshop's fuel spend), and `r_external` restrictive
-- supplier denial — a fuel log is the workshop's own spend record and a
-- supplier has no business in it (`tests/portal-supplier.test.ts` asserts every
-- RLS table carries `r_external`). Every `app_*()` call is wrapped as
-- `(SELECT app_x())` per 0078, which `tests/rls-initplan.test.ts` enforces.
ALTER TABLE "vehicles" ADD COLUMN "tank_capacity_litres" numeric(12,3);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "fuel_logs" (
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
	"litres" numeric(12,3) NOT NULL,
	"price_halalas_per_litre" bigint NOT NULL,
	"total_halalas" bigint NOT NULL,
	"odometer_km" integer,
	"driver_id" varchar(26),
	"driver_name" varchar(200),
	"station" varchar(200) NOT NULL,
	"filled_at" timestamp with time zone DEFAULT now() NOT NULL,
	"notes" text
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fuel_logs" ADD CONSTRAINT "fuel_logs_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fuel_logs" ADD CONSTRAINT "fuel_logs_vehicle_id_vehicles_id_fk"
    FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A recorded quantity is a positive number and a recorded price is a real one.
-- The bounds are the contract's (`litres`, `fuelPriceHalalas`); the CHECKs are
-- what keeps a direct SQL writer — a migration, a psql session — inside them.
DO $$ BEGIN
  ALTER TABLE "fuel_logs" ADD CONSTRAINT "fuel_logs_litres_positive_chk"
    CHECK ("litres" > 0) NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fuel_logs" ADD CONSTRAINT "fuel_logs_price_chk"
    CHECK ("price_halalas_per_litre" >= 0 AND "total_halalas" >= 0) NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Same bounds on the vehicle's own tank size: null, or a real tank.
DO $$ BEGIN
  ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_tank_capacity_positive_chk"
    CHECK ("tank_capacity_litres" IS NULL OR "tank_capacity_litres" > 0) NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "fuel_logs_org_idx" ON "fuel_logs" ("org_id","branch_id");
--> statement-breakpoint
-- Reconciliation reads one vehicle's fills in time order; the org leads so a
-- tenant's page of one car is an index walk and never a cross-tenant scan.
CREATE INDEX IF NOT EXISTS "fuel_logs_vehicle_filled_idx" ON "fuel_logs" ("org_id","vehicle_id","filled_at");
--> statement-breakpoint
ALTER TABLE "fuel_logs" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "fuel_logs" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "fuel_logs" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "fuel_logs" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "fuel_logs" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "fuel_logs" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER fuel_logs_bump_version BEFORE UPDATE ON "fuel_logs"
  FOR EACH ROW EXECUTE FUNCTION bump_version();