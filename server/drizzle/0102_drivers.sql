-- MM-01 (N03): the driver master record.
--
-- A person who drives one of the workshop's vehicles: who they are, the
-- driving licence they hold and the day it runs out, and the vehicle they are
-- assigned to. This is the roster the workshop reads when it needs to know
-- whether the person behind the wheel is allowed to be behind the wheel.
--
-- **No credential lives here.** A driver is not an account: this table has no
-- password, no email, no token and no sign-in state, and it must never grow
-- one. A member of staff who also drives has a row in `users` — which does
-- hold credentials — and a row here; the two are separate records, and
-- merging them would turn a roster entry into a way into the system.
--
-- `licence_number` / `licence_expires_on` are what the workshop read off the
-- card. Recording them is not a claim that the card is genuine: checking a
-- licence against the authority is a separate concern with its own boundary
-- (`docs/gov-access/REGISTER.md`, G-01 and G-03) and is not performed here.
-- `iqama_number` / `iqama_expires_on` are the residence permit, which expires
-- on a different day from the licence, so MM-02 tracks the two as separate
-- kinds.
--
-- `vehicle_id` is a soft link and `vehicle_label` / `vehicle_plate` are a
-- snapshot read from the linked row, never from the body — the same shape
-- `job_cards.customer_name` already carries, so the roster and the vehicle
-- register cannot disagree about who is on which car.
--
-- Same-org links are enforced in the writer, not by composite foreign keys:
-- `vehicles` carries no UNIQUE (org_id, id) to reference, and adding one is a
-- change to that core table's definition that belongs in a coordinated
-- migration, not in this one. The writer resolves the vehicle with an
-- RLS-scoped lookup, so a foreign org's vehicle and a missing one get the
-- same 404.

CREATE TABLE IF NOT EXISTS "drivers" (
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
	"licence_number" varchar(40) NOT NULL,
	"licence_expires_on" date NOT NULL,
	"iqama_number" varchar(40),
	"iqama_expires_on" date,
	"vehicle_id" varchar(26),
	"vehicle_label" varchar(160),
	"vehicle_plate" varchar(16),
	"phone" varchar(32),
	"status" varchar(16) DEFAULT 'active' NOT NULL,
	"notes" text
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "drivers" ADD CONSTRAINT "drivers_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "drivers_org_idx" ON "drivers" ("org_id","branch_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "drivers_vehicle_idx" ON "drivers" ("org_id","vehicle_id");
--> statement-breakpoint
-- One licence per tenant: the same card cannot sit on two drivers, so a
-- duplicated roster entry is a 409 on the licence number rather than two
-- people who answer to one licence.
CREATE UNIQUE INDEX IF NOT EXISTS "drivers_org_licence_idx" ON "drivers" ("org_id","licence_number");
--> statement-breakpoint
-- The vocabulary, pinned where the contract pins it (`DRIVER_STATUS_TRANSITIONS`).
-- A status no screen renders is a row nothing can explain.
DO $$ BEGIN
  ALTER TABLE "drivers" ADD CONSTRAINT "drivers_status_check"
    CHECK (status IN ('active','on_leave','suspended','inactive'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- An expiry date with no document behind it is a row nothing can explain:
-- an iqama that expires on a day but carries no number cannot be checked
-- against anything, and MM-02 would warn about a date it could not name.
DO $$ BEGIN
  ALTER TABLE "drivers" ADD CONSTRAINT "drivers_iqama_number_check"
    CHECK (iqama_expires_on IS NULL OR iqama_number IS NOT NULL);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Row-level security, the wrapped call form 0078 settled and 0086 applied to
-- every policy: each app_*() is wrapped so PostgreSQL evaluates it once per
-- statement instead of once per row, which tests/rls-initplan.test.ts checks.
--
-- `self` and `external` are denied outright. No customer portal role holds a
-- grant on the `vehicles` module, so a customer portal login reads no driver
-- rows and a supplier login reads none either. Opening that is a deliberate
-- change with its own access question, not a side effect of this table
-- appearing.
ALTER TABLE "drivers" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "drivers" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "drivers" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "drivers" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "drivers" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "drivers" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER drivers_bump_version BEFORE UPDATE ON "drivers"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
