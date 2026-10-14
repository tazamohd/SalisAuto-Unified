-- Technician time & attendance (BLK-013, pack T). The raw punch ledger behind
-- the technician portal's Time Clock and Attendance screens and the technician
-- app's Clock screen, the org's attendance policy, and the few profile fields a
-- technician maintains about themselves.
--
-- All five screens (`Technician-Portal-Time-Clock`, `Technician-App-Clock`,
-- `Technician-Portal-Attendance`, `Technician-Portal-Profile`,
-- `Technician-App-Profile`) were honest gap states: their mocks had carried a
-- hardcoded `clockedIn = true`, "6h 30m today", "18 present days" — invented
-- hours, internally inconsistent with the rows beside them. These tables are
-- what they read instead.
--
-- ─── Why not the existing `timesheets` table ──────────────────────────────
--
-- `timesheets` (0009) already exists and Productivity reads it, so feeding it
-- was the first thing considered. It is the wrong home for punches:
--
--   (a) `timesheets.employee_id` references `employees`, and nothing links an
--       employee to a user or to a technician. A punch by a technician user has
--       no truthful employee id to write. `technicians.user_id` does exist, and
--       it is what own-scope RLS already resolves through (0002).
--   (b) it stores `clock_in`/`clock_out` as 'HH:MM' varchar on a `work_date` —
--       one row per day. It cannot hold a server timestamp, an open shift, a
--       shift crossing midnight, two shifts in one day, or a break.
--   (c) it carries an HR approval lifecycle editable by PATCH. A raw punch must
--       never be client-editable.
--   (d) it is gated `hr` and has no own-scope policy (p_tenant + r_branch only),
--       so granting a technician `hr` to punch would hand them every
--       colleague's timesheet, plus `employees`, payroll lines and leave.
--
-- So `time_clock_entries` is the punch ledger and `timesheets` stays HR's
-- approved record. A future HR "roll up punches into timesheets" action is
-- possible once an employee <-> technician link exists; it is not built here.
--
-- ─── The server clock is the only clock ───────────────────────────────────
--
-- `clock_in_at`, `clock_out_at` and `break_started_at` are written from the
-- database's `now()` by `server/src/routes/time-clock.ts`, never from a
-- request body: the punch contract (`timeClockPunch`) is `.strict()`, so a
-- client that sends its own `clockInAt` gets a 400. Only a manager correction
-- (`POST /time-clock/entries/:id/correct`) writes a time that did not come
-- from `now()`, and every correction stamps who, when and why, and keeps the
-- first-recorded times in `original_*`.
--
-- ─── One open shift per technician ────────────────────────────────────────
--
-- A partial unique index over `(org_id, technician_id)` for the open states is
-- the rule, not a SELECT-then-INSERT in the route: two simultaneous clock-ins
-- race, and only the index makes exactly one of them win. The route maps the
-- 23505 to the same 409 its own pre-check gives.
--
-- ─── Own scope ────────────────────────────────────────────────────────────
--
-- `r_own` narrows the own/self/assigned scopes to `user_id = app_user()`.
-- `user_id` is the principal who actually punched, recorded on the row, rather
-- than 0002's `technician_id IN (SELECT … WHERE user_id = app_user())`
-- subquery: re-linking `technicians.user_id` to another person later must not
-- move attendance history between people, and a direct column is index-backed.
-- `r_self` denies customers outright: staff attendance and staff contact
-- numbers are none of a portal customer's business.
--
-- No seed rows: attendance that nobody punched would be fabrication. The demo
-- technician (Saeed, `SEED.techUserId`) is already linked to a technician row,
-- so a live demo can punch for real.

CREATE TABLE IF NOT EXISTS "time_clock_entries" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"technician_id" varchar(26) NOT NULL,
	"technician_name" varchar(200) NOT NULL,
	"user_id" varchar(26) NOT NULL,
	"work_date" date NOT NULL,
	"clock_in_at" timestamp with time zone NOT NULL,
	"clock_out_at" timestamp with time zone,
	"break_started_at" timestamp with time zone,
	"break_minutes" integer DEFAULT 0 NOT NULL,
	"worked_minutes" integer,
	"status" varchar(16) DEFAULT 'open' NOT NULL,
	"note" text,
	"corrected_at" timestamp with time zone,
	"corrected_by" varchar(26),
	"correction_reason" text,
	"correction_count" integer DEFAULT 0 NOT NULL,
	"original_clock_in_at" timestamp with time zone,
	"original_clock_out_at" timestamp with time zone,
	CONSTRAINT "time_clock_entries_status_chk" CHECK (status IN ('open','on_break','closed','voided')),
	CONSTRAINT "time_clock_entries_out_after_in_chk" CHECK (clock_out_at IS NULL OR clock_out_at > clock_in_at),
	-- An open or on-break shift has no clock-out; a closed one has one. A voided
	-- entry may be either, because an open shift clocked in by mistake is voided
	-- without inventing a clock-out time for it.
	CONSTRAINT "time_clock_entries_open_has_no_out_chk" CHECK (
		status = 'voided' OR ((status IN ('open','on_break')) = (clock_out_at IS NULL))
	),
	CONSTRAINT "time_clock_entries_break_state_chk" CHECK ((status = 'on_break') = (break_started_at IS NOT NULL)),
	CONSTRAINT "time_clock_entries_minutes_chk" CHECK (
		break_minutes >= 0 AND (worked_minutes IS NULL OR worked_minutes >= 0) AND correction_count >= 0
	),
	-- A correction is never anonymous and never silent: who and why travel with
	-- the when.
	CONSTRAINT "time_clock_entries_correction_chk" CHECK (
		corrected_at IS NULL
		OR (corrected_by IS NOT NULL AND length(btrim(coalesce(correction_reason, ''))) > 0)
	)
);
--> statement-breakpoint
-- The org's attendance policy. Every business number the attendance summary
-- uses lives here, not in code: no labour-law 8h/48h and no Ramadan hours are
-- hardcoded, and lateness and overtime are simply not computed (reported as
-- "not configured") until an org sets a shift start or a standard day. No row
-- means the defaults in `packages/contract/src/rules/time-clock.ts` apply.
-- Org-level only for now (`branch_id IS NULL`); per-branch or per-technician
-- rosters are future work.
CREATE TABLE IF NOT EXISTS "time_clock_policies" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"time_zone" varchar(64) DEFAULT 'Asia/Riyadh' NOT NULL,
	"week_starts_on" smallint DEFAULT 0 NOT NULL,
	"shift_start_minute" integer,
	"late_grace_minutes" integer DEFAULT 0 NOT NULL,
	"standard_day_minutes" integer,
	"paid_breaks" boolean DEFAULT false NOT NULL,
	"max_shift_minutes" integer DEFAULT 960 NOT NULL,
	CONSTRAINT "time_clock_policies_week_start_chk" CHECK (week_starts_on BETWEEN 0 AND 6),
	CONSTRAINT "time_clock_policies_shift_start_chk" CHECK (shift_start_minute IS NULL OR shift_start_minute BETWEEN 0 AND 1439),
	CONSTRAINT "time_clock_policies_grace_chk" CHECK (late_grace_minutes BETWEEN 0 AND 240),
	CONSTRAINT "time_clock_policies_standard_day_chk" CHECK (standard_day_minutes IS NULL OR standard_day_minutes BETWEEN 1 AND 1440),
	CONSTRAINT "time_clock_policies_max_shift_chk" CHECK (max_shift_minutes BETWEEN 60 AND 2880),
	CONSTRAINT "time_clock_policies_org_level_chk" CHECK (branch_id IS NULL)
);
--> statement-breakpoint
-- The fields a technician maintains about themselves, and only those: a phone
-- and an emergency contact. Name, specialty, rating and branch stay on
-- `technicians`, which the technician may read but not write; a display name
-- is edited through `PATCH /auth/me` on `users.name`.
CREATE TABLE IF NOT EXISTS "technician_profiles" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"technician_id" varchar(26) NOT NULL,
	"user_id" varchar(26) NOT NULL,
	"phone" varchar(32),
	"emergency_contact_name" varchar(200),
	"emergency_contact_phone" varchar(32)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "time_clock_entries" ADD CONSTRAINT "time_clock_entries_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "time_clock_policies" ADD CONSTRAINT "time_clock_policies_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "technician_profiles" ADD CONSTRAINT "technician_profiles_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The 0026 technique, applied to `technicians`: `technicians.id` is already the
-- primary key, so this adds no uniqueness; it exists to be a legal foreign-key
-- target for `(org_id, technician_id)`, which makes every reference below
-- same-tenant by construction. Declared here only — `schema.ts`'s
-- `technicians` table is not edited for it.
DO $$ BEGIN
  ALTER TABLE "technicians" ADD CONSTRAINT "technicians_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_table THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- `ON DELETE restrict`: a technician who has punched is part of the payroll
-- history; they are soft-deleted, never removed from underneath it.
DO $$ BEGIN
  ALTER TABLE "time_clock_entries" ADD CONSTRAINT "time_clock_entries_technician_fk"
    FOREIGN KEY ("org_id","technician_id") REFERENCES "public"."technicians"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "technician_profiles" ADD CONSTRAINT "technician_profiles_technician_fk"
    FOREIGN KEY ("org_id","technician_id") REFERENCES "public"."technicians"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- No foreign key on `user_id` (either table): it is the JWT principal's id,
-- which the API trusts from a verified token, and the test harness mints tokens
-- for subjects that have no `users` row.
--
-- The "one open shift per technician" rule. Partial on the open states and on
-- `deleted_at`, so closed, voided and deleted history never blocks a new shift.
CREATE UNIQUE INDEX IF NOT EXISTS "time_clock_entries_one_open_idx"
  ON "time_clock_entries" ("org_id","technician_id")
  WHERE status IN ('open','on_break') AND deleted_at IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "time_clock_entries_org_idx" ON "time_clock_entries" ("org_id","branch_id","work_date");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "time_clock_entries_tech_idx" ON "time_clock_entries" ("org_id","technician_id","clock_in_at");
--> statement-breakpoint
-- The r_own predicate's column.
CREATE INDEX IF NOT EXISTS "time_clock_entries_user_idx" ON "time_clock_entries" ("org_id","user_id");
--> statement-breakpoint
-- One live policy per organization.
CREATE UNIQUE INDEX IF NOT EXISTS "time_clock_policies_org_idx"
  ON "time_clock_policies" ("org_id") WHERE deleted_at IS NULL;
--> statement-breakpoint
-- One live profile per technician.
CREATE UNIQUE INDEX IF NOT EXISTS "technician_profiles_org_technician_idx"
  ON "technician_profiles" ("org_id","technician_id") WHERE deleted_at IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "technician_profiles_user_idx" ON "technician_profiles" ("org_id","user_id");
--> statement-breakpoint
-- RLS, written out literally per table rather than in a `DO $$ ... EXECUTE
-- format(...)` loop: `tools/docs/check.mjs`'s coverage check reads these
-- statements as text. Same discipline as 0017/0022-0026: tenant isolation
-- permissive, branch narrowing restrictive, `self` (a portal customer) denied
-- outright, and — on the two per-person tables — `r_own` narrowing the
-- own/self/assigned scopes to the person on the row.
--> statement-breakpoint
ALTER TABLE "time_clock_entries" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "time_clock_entries" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "time_clock_entries" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "time_clock_entries" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "time_clock_entries" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE POLICY r_own ON "time_clock_entries" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('own','self','assigned') OR user_id = app_user())
  WITH CHECK (app_scope() NOT IN ('own','self','assigned') OR user_id = app_user());
--> statement-breakpoint
CREATE TRIGGER time_clock_entries_bump_version BEFORE UPDATE ON "time_clock_entries"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "time_clock_policies" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "time_clock_policies" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "time_clock_policies" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "time_clock_policies" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "time_clock_policies" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER time_clock_policies_bump_version BEFORE UPDATE ON "time_clock_policies"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "technician_profiles" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "technician_profiles" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "technician_profiles" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "technician_profiles" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "technician_profiles" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE POLICY r_own ON "technician_profiles" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('own','self','assigned') OR user_id = app_user())
  WITH CHECK (app_scope() NOT IN ('own','self','assigned') OR user_id = app_user());
--> statement-breakpoint
CREATE TRIGGER technician_profiles_bump_version BEFORE UPDATE ON "technician_profiles"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
