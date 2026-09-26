-- Workshop service operations (BLK-013 wave 2, pack AC). Fourteen screens
-- rendered an honest gap state. Most of what they show was already recorded —
-- job cards and their stage trail, appointments, inspection findings and
-- media, estimates, OBD readings, OEM tools, parts, the equipment register —
-- and is derived on read by `server/src/routes/workshop-ops.ts`. What was not
-- recorded anywhere is here:
--
--   * service_bays          — the workshop's own list of bays, and whether one
--                             is out of service (Service Bay Dashboard).
--   * staff_shifts          — the rota a manager records (Staff Scheduling).
--   * performance_reviews   — review records, draft → submitted → acknowledged
--                             (Staff Performance Review).
--   * appointment_reminders — one row per reminder the messaging transport
--                             actually accepted (Appointment Reminders).
--   * oem_tools.seats / seats_in_use / annual_cost_halalas — the licence facts
--     OEM Software Subscriptions shows, entered off the subscription. Null is
--     "not recorded", never zero.
--
-- Derived, and therefore *not columns*: which bay is occupied (an open job
-- card opened from an appointment booked in it), whether a job is behind its
-- booking (its booked end has passed), a checklist's result (its findings'
-- severities), whether a reminder is due (the appointment date less the
-- organization's lead time, D-100), whether a licence is expiring (its own
-- expiry less the notice window, D-101).
--
-- Server-derived from the lifecycle transition, never accepted as input:
-- `staff_shifts.published_at`, `performance_reviews.submitted_at` and
-- `acknowledged_at`, and the reviewer from the principal. Names are read, not
-- posted (`employee_name`). Money is `bigint` halalas, non-negative by CHECK.
CREATE TABLE IF NOT EXISTS "service_bays" (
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
	"name" varchar(120),
	"status" varchar(16) DEFAULT 'active' NOT NULL,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "staff_shifts" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"employee_id" varchar(26) NOT NULL,
	"employee_name" varchar(200) NOT NULL,
	"shift_date" date NOT NULL,
	"start_minute" integer NOT NULL,
	"end_minute" integer NOT NULL,
	"assignment" varchar(120),
	"notes" text,
	"status" varchar(16) DEFAULT 'planned' NOT NULL,
	"published_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "performance_reviews" (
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
	"employee_id" varchar(26) NOT NULL,
	"employee_name" varchar(200) NOT NULL,
	"reviewer_id" varchar(26),
	"reviewer_name" varchar(200),
	"period_start" date NOT NULL,
	"period_end" date NOT NULL,
	"rating" integer,
	"rating_max" integer,
	"strengths" text,
	"improvements" text,
	"goals" text,
	"employee_comment" text,
	"status" varchar(16) DEFAULT 'draft' NOT NULL,
	"submitted_at" timestamp with time zone,
	"acknowledged_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "appointment_reminders" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"appointment_id" varchar(26) NOT NULL,
	"channel" varchar(16) NOT NULL,
	"recipient_masked" varchar(32) NOT NULL,
	"dispatched_at" timestamp with time zone NOT NULL,
	"dispatched_by" varchar(26),
	"mock" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
ALTER TABLE "oem_tools" ADD COLUMN IF NOT EXISTS "seats" integer;
--> statement-breakpoint
ALTER TABLE "oem_tools" ADD COLUMN IF NOT EXISTS "seats_in_use" integer;
--> statement-breakpoint
ALTER TABLE "oem_tools" ADD COLUMN IF NOT EXISTS "annual_cost_halalas" bigint;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "service_bays" ADD CONSTRAINT "service_bays_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "staff_shifts" ADD CONSTRAINT "staff_shifts_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "performance_reviews" ADD CONSTRAINT "performance_reviews_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "appointment_reminders" ADD CONSTRAINT "appointment_reminders_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A shift and a review name their employee by `(org_id, id)`, the target
-- `employees_org_id_key` (0026) exists to be, so neither can point at another
-- organization's employee whatever a writer does. `ON DELETE restrict`: an
-- employee with a rota or a review history is deactivated, not deleted.
DO $$ BEGIN
  ALTER TABLE "staff_shifts" ADD CONSTRAINT "staff_shifts_employee_fk"
    FOREIGN KEY ("org_id","employee_id") REFERENCES "public"."employees"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "performance_reviews" ADD CONSTRAINT "performance_reviews_employee_fk"
    FOREIGN KEY ("org_id","employee_id") REFERENCES "public"."employees"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "appointment_reminders" ADD CONSTRAINT "appointment_reminders_appointment_id_fk"
    FOREIGN KEY ("appointment_id") REFERENCES "public"."appointments"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The invariants that hold whatever a writer does.
DO $$ BEGIN
  ALTER TABLE "service_bays" ADD CONSTRAINT "service_bays_status_known" CHECK (status IN ('active','out_of_service','retired'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "staff_shifts" ADD CONSTRAINT "staff_shifts_status_known" CHECK (status IN ('planned','published','cancelled'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "staff_shifts" ADD CONSTRAINT "staff_shifts_minutes_in_day" CHECK (start_minute >= 0 AND end_minute <= 1440 AND end_minute > start_minute);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "performance_reviews" ADD CONSTRAINT "performance_reviews_status_known" CHECK (status IN ('draft','submitted','acknowledged'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "performance_reviews" ADD CONSTRAINT "performance_reviews_period_ordered" CHECK (period_end >= period_start);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A rating exists only with the scale it was given on, and within it.
DO $$ BEGIN
  ALTER TABLE "performance_reviews" ADD CONSTRAINT "performance_reviews_rating_on_scale" CHECK (
    (rating IS NULL AND rating_max IS NULL)
    OR (rating IS NOT NULL AND rating_max IS NOT NULL AND rating >= 1 AND rating <= rating_max)
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "appointment_reminders" ADD CONSTRAINT "appointment_reminders_channel_known" CHECK (channel IN ('sms','whatsapp'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "oem_tools" ADD CONSTRAINT "oem_tools_seats_non_negative" CHECK (seats IS NULL OR seats >= 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "oem_tools" ADD CONSTRAINT "oem_tools_seats_in_use_non_negative" CHECK (seats_in_use IS NULL OR seats_in_use >= 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "oem_tools" ADD CONSTRAINT "oem_tools_annual_cost_non_negative" CHECK (annual_cost_halalas IS NULL OR annual_cost_halalas >= 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- One live bay per label per branch. The label is what bookings point at, so
-- two live "Bay 3"s in one branch would make the board ambiguous. Expression
-- index: `branch_id` may be null (an organization-wide bay), and a plain
-- unique index treats every null as distinct.
CREATE UNIQUE INDEX IF NOT EXISTS "service_bays_org_branch_code_idx"
  ON "service_bays" ("org_id", COALESCE("branch_id", ''), "code") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "service_bays_org_idx" ON "service_bays" ("org_id","branch_id","status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "staff_shifts_org_date_idx" ON "staff_shifts" ("org_id","branch_id","shift_date");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "staff_shifts_employee_idx" ON "staff_shifts" ("org_id","employee_id","shift_date");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "performance_reviews_org_code_idx" ON "performance_reviews" ("org_id","code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "performance_reviews_employee_idx" ON "performance_reviews" ("org_id","employee_id","period_end");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "appointment_reminders_appointment_idx" ON "appointment_reminders" ("org_id","appointment_id");
--> statement-breakpoint
-- RLS, written out literally per table (see 0025/0026/0033): tenant isolation
-- permissive; branch narrowing restrictive; `r_self` denies the customer and
-- supplier scopes outright and `r_external` names the supplier denial the way
-- portal-supplier.test.ts's structural check requires. No portal persona owns
-- a bay, a shift, a review or a reminder row: a customer's reminders are read,
-- if ever, through a portal route that narrows by their own appointments.
--> statement-breakpoint
ALTER TABLE "service_bays" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "service_bays" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "service_bays" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "service_bays" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "service_bays" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('self','external'))
  WITH CHECK (app_scope() NOT IN ('self','external'));
--> statement-breakpoint
CREATE POLICY r_external ON "service_bays" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
--> statement-breakpoint
CREATE TRIGGER service_bays_bump_version BEFORE UPDATE ON "service_bays"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "staff_shifts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "staff_shifts" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "staff_shifts" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "staff_shifts" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "staff_shifts" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('self','external'))
  WITH CHECK (app_scope() NOT IN ('self','external'));
--> statement-breakpoint
CREATE POLICY r_external ON "staff_shifts" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
--> statement-breakpoint
CREATE TRIGGER staff_shifts_bump_version BEFORE UPDATE ON "staff_shifts"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "performance_reviews" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "performance_reviews" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "performance_reviews" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "performance_reviews" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "performance_reviews" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('self','external'))
  WITH CHECK (app_scope() NOT IN ('self','external'));
--> statement-breakpoint
CREATE POLICY r_external ON "performance_reviews" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
--> statement-breakpoint
CREATE TRIGGER performance_reviews_bump_version BEFORE UPDATE ON "performance_reviews"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "appointment_reminders" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "appointment_reminders" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "appointment_reminders" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "appointment_reminders" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "appointment_reminders" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('self','external'))
  WITH CHECK (app_scope() NOT IN ('self','external'));
--> statement-breakpoint
CREATE POLICY r_external ON "appointment_reminders" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
--> statement-breakpoint
CREATE TRIGGER appointment_reminders_bump_version BEFORE UPDATE ON "appointment_reminders"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
