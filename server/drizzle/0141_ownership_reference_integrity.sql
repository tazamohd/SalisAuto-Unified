-- Tier 2 reference integrity: ownership and scope (ADR-009, MVP-09 / C027).
--
-- The companion of 0137. These references decide who may see or act on a
-- row, so a dangling or foreign value is an authorization defect, not a
-- data-quality one: the identity a portal token narrows on, the session
-- that authorises a refresh, whose car is on the ramp, whose hours and
-- leave a row records, and who decided it (segregation of duties).
--
-- Same shape as 0137: composite, tenant-scoped, ON DELETE RESTRICT, added
-- NOT VALID so existing rows are not walked at migration time. The orphan
-- report and the VALIDATE procedure are the ones 0137's header documents;
-- the references are listed in tests/fk-tenant-references.test.ts.

--> statement-breakpoint

-- ── Unique targets (ownership) ────────────────────────────────────────────
-- `users`, `employees` and `technicians` already carry one (0026/0039/0040).

ALTER TABLE "customers" ADD CONSTRAINT "customers_org_id_key" UNIQUE ("org_id","id");
--> statement-breakpoint
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_org_id_key" UNIQUE ("org_id","id");
--> statement-breakpoint
ALTER TABLE "fleets" ADD CONSTRAINT "fleets_org_id_key" UNIQUE ("org_id","id");
--> statement-breakpoint

-- ── Identity ──────────────────────────────────────────────────────────────

-- The identity the `r_self` customer policy narrows on. A `users` row
-- claiming another organization's customer is an authorization defect, not
-- a data-quality one.
DO $$ BEGIN
  ALTER TABLE "users" ADD CONSTRAINT "users_customer_fk"
    FOREIGN KEY ("org_id","customer_id") REFERENCES "public"."customers"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A session for no user is a refresh token with no subject.
DO $$ BEGIN
  ALTER TABLE "user_sessions" ADD CONSTRAINT "user_sessions_user_fk"
    FOREIGN KEY ("org_id","user_id") REFERENCES "public"."users"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A technician for no user: the `own`/`assigned` data scope keys off this
-- column, so a foreign value narrows the wrong principal.
DO $$ BEGIN
  ALTER TABLE "technicians" ADD CONSTRAINT "technicians_user_fk"
    FOREIGN KEY ("org_id","user_id") REFERENCES "public"."users"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- ── Ownership of the directory and the ramp ───────────────────────────────

-- What a customer, or a fleet, owns.
DO $$ BEGIN
  ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_customer_fk"
    FOREIGN KEY ("org_id","customer_id") REFERENCES "public"."customers"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "customers" ADD CONSTRAINT "customers_fleet_fk"
    FOREIGN KEY ("org_id","fleet_id") REFERENCES "public"."fleets"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Whose car is on the ramp.
DO $$ BEGIN
  ALTER TABLE "job_cards" ADD CONSTRAINT "job_cards_customer_fk"
    FOREIGN KEY ("org_id","customer_id") REFERENCES "public"."customers"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "job_cards" ADD CONSTRAINT "job_cards_vehicle_fk"
    FOREIGN KEY ("org_id","vehicle_id") REFERENCES "public"."vehicles"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- ── Whose hours and leave; who decided it ─────────────────────────────────

DO $$ BEGIN
  ALTER TABLE "timesheets" ADD CONSTRAINT "timesheets_employee_fk"
    FOREIGN KEY ("org_id","employee_id") REFERENCES "public"."employees"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_employee_fk"
    FOREIGN KEY ("org_id","employee_id") REFERENCES "public"."employees"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The approver link is what makes the leave decision auditable and the
-- duties separable; a foreign `approver_id` would attribute it to a user
-- who never saw it.
DO $$ BEGIN
  ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_approver_fk"
    FOREIGN KEY ("org_id","approver_id") REFERENCES "public"."users"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
