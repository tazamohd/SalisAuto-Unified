-- Service reminders (kilometre-based) — what a vehicle will need next, due at
-- a mileage or on a date, whichever arrives first.
--
-- One table. A reminder names the vehicle, the service it expects, and up to
-- two independent due bounds: `due_km` ("next oil change at 85,000 km") and
-- `due_date`. The odometer bound rides the capture machinery CC-04 already
-- runs — check-in, walkaround and delivery each write an `odometer_readings`
-- row and move `vehicles.mileage_km` — so a reminder comes due by kilometres
-- only when a real reading crosses its threshold, never by a schedule's guess.
-- The date bound is evaluated when the reminder list is read: this deployment
-- has no scheduler (the appointment-reminders table made the same honest
-- choice in 0044), so a passed date is observed at the next look, and the
-- sweep that observes it files the staff notification after its own commit.
--
-- `created_from` names the surface that raised the reminder — a completed
-- job's follow-up, an invoice, or manual entry — and everything except
-- `manual` must name the row it grew out of (`source_id`), so a reminder can
-- always be traced back to the work that suggested it. `source_id` carries no
-- foreign key for the same reason 0125's `subject_id` carries none: it points
-- at `job_cards` or `invoices` depending on `created_from`, and PostgreSQL has
-- no polymorphic reference. The route resolves the source under the caller's
-- RLS before inserting, so a missing source is a 4xx at the boundary, not an
-- orphan row.
--
-- `status` moves pending → due → sent → done, with `dismissed` as the other
-- ending; the vocabulary is pinned here and the transitions are pinned in the
-- contract (`SERVICE_REMINDER_STATUS_TRANSITIONS`), which the route enforces.
--
--                                                            row security
--
-- The table carries the discipline since 0001/0010/0014 in the wrapped call
-- form 0078 settled and 0086 applied everywhere: ENABLE + FORCE, `p_tenant`
-- permissive, `r_branch` restrictive, `r_self` denying a self-scoped login
-- outright (reminders are a workshop record — a customer login reads the
-- vehicle, not the workshop's plans for it, the same line
-- `routes/appointment-reminders.ts` holds at its own boundary), and
-- `r_external` denying supplier logins. `tests/rls-initplan.test.ts` fails on
-- a bare `app_*()` call in a policy body.
CREATE TABLE IF NOT EXISTS "service_reminders" (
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
	"service_type" varchar(80) NOT NULL,
	"due_km" integer,
	"due_date" date,
	"created_from" varchar(16) DEFAULT 'manual' NOT NULL,
	"source_id" varchar(26),
	"status" varchar(16) DEFAULT 'pending' NOT NULL,
	"notes" text,
	"sent_at" timestamp with time zone,
	-- A reminder due on neither a mileage nor a date is a reminder due never:
	-- nothing would ever surface it, so the database refuses the row rather
	-- than filing one nothing can act on.
	CONSTRAINT "service_reminders_due_bound_check"
	  CHECK (num_nonnulls("due_km", "due_date") >= 1),
	CONSTRAINT "service_reminders_due_km_check"
	  CHECK ("due_km" IS NULL OR ("due_km" BETWEEN 0 AND 10000000)),
	CONSTRAINT "service_reminders_created_from_check"
	  CHECK ("created_from" IN ('job','invoice','manual')),
	-- A reminder created from a job or an invoice names the row it came from;
	-- a manual one names none, because it has none.
	CONSTRAINT "service_reminders_source_check"
	  CHECK (
	    ("created_from" = 'manual' AND "source_id" IS NULL)
	    OR ("created_from" IN ('job','invoice') AND "source_id" IS NOT NULL)
	  ),
	CONSTRAINT "service_reminders_status_check"
	  CHECK ("status" IN ('pending','due','sent','dismissed','done'))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "service_reminders" ADD CONSTRAINT "service_reminders_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "service_reminders" ADD CONSTRAINT "service_reminders_vehicle_id_vehicles_id_fk"
    FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The vehicle detail screen's panel: this vehicle's reminders, live ones first.
CREATE INDEX IF NOT EXISTS "service_reminders_vehicle_idx"
  ON "service_reminders" ("org_id","vehicle_id","status");
--> statement-breakpoint
-- The sweep's read: what is pending and when its date bound falls, so the
-- evaluation pass finds its work in one ordered scan.
CREATE INDEX IF NOT EXISTS "service_reminders_status_idx"
  ON "service_reminders" ("org_id","status","due_date");
--> statement-breakpoint
CREATE TRIGGER service_reminders_bump_version BEFORE UPDATE ON "service_reminders"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "service_reminders" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "service_reminders" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "service_reminders" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "service_reminders" AS RESTRICTIVE FOR ALL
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
-- A self-scoped login (a customer reading their own record) gets none of the
-- workshop's plans: reminders are staff-facing, and the routes refuse a
-- self-scoped principal just as the appointment-reminders routes do.
CREATE POLICY r_self ON "service_reminders" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "service_reminders" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
