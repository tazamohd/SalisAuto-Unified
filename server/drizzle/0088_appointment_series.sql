-- MM-10 · recurring appointments.
--
-- A repeating booking is written as a plan (`appointment_series`) plus the real
-- bookings it made (`appointments.series_id`), not as a rule the calendar
-- evaluates on the fly. That is the whole design: a recurring booking then
-- obeys the same bay double-booking rule, sits on the same board, opens its
-- job card the same way and can be cancelled or completed like any other, so
-- there is exactly one kind of appointment in the database to reason about.
--
-- `appointment_series_exceptions` records the dates a series did NOT book —
-- skipped, or booked and then called off. It is read by the materialiser (a
-- skipped date is not booked again when a series is extended) and by the board
-- (a gap needs an explanation). A cancelled occurrence is an ordinary
-- `appointments` row in `cancelled` *and* a row here: the appointment is what a
-- counter reads, the row here is what keeps the date out of a re-materialise.
--
-- CHECKs are in SQL because drizzle-kit does not model them, and they are the
-- refusal a column type cannot make: a frequency other than the two the
-- recurrence arithmetic knows, an end date before the first booking, or a
-- series with no last date at all.
--
-- Row-level security follows 0087. These tables are workshop bookings, read by
-- the front desk and never by a customer, so `self` is refused on the write
-- side and reads nothing (the customer's own bookings are served from
-- `appointments`, whose policies already narrow by `app_customer()`). Every
-- `app_*()` call is a scalar subquery, per 0078 / DEF-012 — `tests/
-- rls-initplan.test.ts` fails any policy that calls one bare.

CREATE TABLE "appointment_series" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26) NOT NULL,
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"frequency" varchar(16) NOT NULL,
	"scheduled_date" date NOT NULL,
	"time_label" varchar(16) NOT NULL,
	"start_minute" integer NOT NULL,
	"duration_mins" integer NOT NULL,
	"customer_id" varchar(26),
	"customer_name" varchar(200) NOT NULL,
	"vehicle_id" varchar(26),
	"vehicle_label" varchar(160) NOT NULL,
	"vehicle_brand" varchar(60),
	"vehicle_series" varchar(80),
	"vehicle_model" varchar(60),
	"vehicle_year" integer,
	"vin" varchar(17),
	"plate" varchar(16) NOT NULL,
	"service_label" varchar(80) NOT NULL,
	"bay" varchar(32) NOT NULL,
	"technician_id" varchar(26),
	"technician_name" varchar(200),
	"end_date" date NOT NULL,
	"status" varchar(16) DEFAULT 'active' NOT NULL,
	"first_appointment_id" varchar(26),
	CONSTRAINT "appointment_series_frequency_check" CHECK (frequency IN ('weekly', 'monthly')),
	CONSTRAINT "appointment_series_status_check" CHECK (status IN ('active', 'ended')),
	CONSTRAINT "appointment_series_range_check" CHECK (end_date >= scheduled_date),
	CONSTRAINT "appointment_series_minutes_check" CHECK (start_minute >= 0 AND start_minute < 1440 AND duration_mins >= 5)
);
--> statement-breakpoint
CREATE TABLE "appointment_series_exceptions" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26) NOT NULL,
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"series_id" varchar(26) NOT NULL,
	"occurrence_date" date NOT NULL,
	"status" varchar(16) NOT NULL,
	"appointment_id" varchar(26),
	"reason" text,
	CONSTRAINT "appointment_series_exceptions_status_check" CHECK (status IN ('skipped', 'cancelled'))
);
--> statement-breakpoint
ALTER TABLE "appointment_series" ADD CONSTRAINT "appointment_series_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointment_series_exceptions" ADD CONSTRAINT "appointment_series_exceptions_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointment_series_exceptions" ADD CONSTRAINT "appointment_series_exceptions_series_id_appointment_series_id_fk" FOREIGN KEY ("series_id") REFERENCES "public"."appointment_series"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointments" ADD COLUMN "series_id" varchar(26);--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_series_id_appointment_series_id_fk" FOREIGN KEY ("series_id") REFERENCES "public"."appointment_series"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "appointments_series_idx" ON "appointments" USING btree ("org_id","series_id");--> statement-breakpoint
CREATE INDEX "appointment_series_org_idx" ON "appointment_series" USING btree ("org_id","status","start_minute");--> statement-breakpoint
CREATE INDEX "appointment_series_end_idx" ON "appointment_series" USING btree ("org_id","end_date");--> statement-breakpoint
CREATE UNIQUE INDEX "appointment_series_exceptions_idx" ON "appointment_series_exceptions" USING btree ("org_id","series_id","occurrence_date");--> statement-breakpoint
CREATE INDEX "appointment_series_exceptions_series_idx" ON "appointment_series_exceptions" USING btree ("org_id","series_id");

-- Row-level security for the two recurrence tables.
--
-- Same shape as 0087's, for the same reason applied to bookings: every scope
-- that owns the workshop reads its own series, `r_branch` narrows a
-- branch-scoped principal to its branch, and `self` is refused writes because
-- a customer cannot create a plan for the garage that serves them. Reads for
-- `self` are left to `p_tenant` + `r_branch`, which reduce to nothing for a
-- principal that holds no row of the organization it is asking about — and the
-- `appointments` RLS the customer's own bookings already pass is a separate
-- policy on a separate table.

ALTER TABLE "appointment_series" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "appointment_series" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY p_tenant ON "appointment_series" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));--> statement-breakpoint
CREATE POLICY r_branch ON "appointment_series" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  );--> statement-breakpoint
CREATE POLICY r_self ON "appointment_series" AS RESTRICTIVE FOR ALL
  USING (true)
  WITH CHECK ((SELECT app_scope()) <> 'self');--> statement-breakpoint
CREATE POLICY r_external ON "appointment_series" AS RESTRICTIVE FOR ALL
  USING (true)
  WITH CHECK ((SELECT app_scope()) <> 'external');

ALTER TABLE "appointment_series_exceptions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "appointment_series_exceptions" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY p_tenant ON "appointment_series_exceptions" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));--> statement-breakpoint
CREATE POLICY r_branch ON "appointment_series_exceptions" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  );--> statement-breakpoint
CREATE POLICY r_self ON "appointment_series_exceptions" AS RESTRICTIVE FOR ALL
  USING (true)
  WITH CHECK ((SELECT app_scope()) <> 'self');--> statement-breakpoint
CREATE POLICY r_external ON "appointment_series_exceptions" AS RESTRICTIVE FOR ALL
  USING (true)
  WITH CHECK ((SELECT app_scope()) <> 'external');