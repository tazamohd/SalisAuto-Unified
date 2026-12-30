-- Training sessions: a dated sitting of a course, with a place, a trainer and
-- seats. An enrolment is booked on a session and attendance is recorded on the
-- enrolment. A session carries its course's branch (NULL for an
-- organization-wide course), and is also read by whoever is booked on it.
--
-- Two changes to `training_enrolments`:
--   * `r_own` — a technician now reads only their own enrolments, where 0026
--     let them read every one in their branch, and writes none.
--   * `r_branch` also admits the caller's own enrolments, which HR may have
--     entered from another branch.

CREATE TABLE IF NOT EXISTS "training_sessions" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"course_code" varchar(16) NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"location" varchar(200) NOT NULL,
	"trainer_name" varchar(200) NOT NULL,
	"capacity" integer,
	"status" varchar(12) DEFAULT 'scheduled' NOT NULL,
	"notes" text,
	CONSTRAINT "training_sessions_times_check" CHECK ("ends_at" > "starts_at"),
	CONSTRAINT "training_sessions_capacity_check" CHECK ("capacity" IS NULL OR "capacity" BETWEEN 1 AND 500),
	CONSTRAINT "training_sessions_status_check" CHECK ("status" IN ('scheduled','held','cancelled'))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "training_sessions" ADD CONSTRAINT "training_sessions_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_table THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "training_sessions" ADD CONSTRAINT "training_sessions_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "training_sessions" ADD CONSTRAINT "training_sessions_course_fk"
    FOREIGN KEY ("org_id","course_code") REFERENCES "public"."training_courses"("org_id","code") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
ALTER TABLE "training_enrolments" ADD COLUMN IF NOT EXISTS "session_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "training_enrolments" ADD COLUMN IF NOT EXISTS "attendance" varchar(12) DEFAULT 'pending' NOT NULL;
--> statement-breakpoint
ALTER TABLE "training_enrolments" ADD CONSTRAINT "training_enrolments_attendance_check" CHECK (
  "attendance" IN ('pending','attended','absent','excused')
  AND ("attendance" = 'pending' OR "session_id" IS NOT NULL)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "training_enrolments" ADD CONSTRAINT "training_enrolments_session_fk"
    FOREIGN KEY ("org_id","session_id") REFERENCES "public"."training_sessions"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "training_sessions_org_idx" ON "training_sessions" ("org_id","starts_at") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "training_enrolments_session_idx" ON "training_enrolments" ("org_id","session_id")
  WHERE "session_id" IS NOT NULL AND "deleted_at" IS NULL;
--> statement-breakpoint
CREATE TRIGGER training_sessions_bump_version BEFORE UPDATE ON "training_sessions"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "training_sessions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "training_sessions" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "training_sessions" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_self ON "training_sessions" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "training_sessions" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE POLICY r_own ON "training_sessions" AS RESTRICTIVE FOR ALL
  USING (true)
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_own_delete ON "training_sessions" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_branch ON "training_sessions" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
    OR id IN (SELECT e.session_id FROM training_enrolments e
               WHERE e.employee_id IN (SELECT id FROM employees WHERE user_id = (SELECT app_user()) AND deleted_at IS NULL))
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
-- `r_branch`'s "booked on it" clause is for reading. Restrictive policies AND
-- together, so these hold an update or a delete to the branch alone (an insert
-- is already held by `r_branch`'s WITH CHECK).
CREATE POLICY r_branch_update ON "training_sessions" AS RESTRICTIVE FOR UPDATE
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_branch_delete ON "training_sessions" AS RESTRICTIVE FOR DELETE
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
DROP POLICY IF EXISTS r_branch ON "training_enrolments";
--> statement-breakpoint
CREATE POLICY r_branch ON "training_enrolments" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
    OR employee_id IN (SELECT id FROM employees WHERE user_id = (SELECT app_user()) AND deleted_at IS NULL)
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
    OR employee_id IN (SELECT id FROM employees WHERE user_id = (SELECT app_user()) AND deleted_at IS NULL)
  );
--> statement-breakpoint
CREATE POLICY r_own ON "training_enrolments" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned')
    OR employee_id IN (SELECT id FROM employees WHERE user_id = (SELECT app_user()) AND deleted_at IS NULL))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_own_delete ON "training_enrolments" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
-- backfill:branch. Enrolments were filed under whoever entered them; they
-- belong to the employee's branch, as new ones are filed. Under `platform`,
-- because row-level security binds the migration's owner too.
SELECT set_config('app.scope', 'platform', true);
--> statement-breakpoint
-- backfill:branch
UPDATE "training_enrolments" t SET "branch_id" = e."branch_id"
  FROM "employees" e
 WHERE e."org_id" = t."org_id" AND e."id" = t."employee_id"
   AND t."branch_id" IS DISTINCT FROM e."branch_id";
--> statement-breakpoint
-- backfill:branch
SELECT set_config('app.scope', '', true);
