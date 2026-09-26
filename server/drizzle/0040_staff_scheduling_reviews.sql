-- Staff scheduling and performance reviews (BLK-013, pack U).
--
-- `app/src/screens/hr/StaffGap.tsx` rendered two honest gap shells naming
-- `staffSchedules` and `performanceReviews` — collections nothing served. These
-- are the tables behind them, plus the one missing link that makes the second
-- one meaningful: which login *is* which employee.
--
-- ─── employees.user_id: the person behind a login ────────────────────────────
--
-- Nothing joined an `employees` row to a `users` row. Without that link neither
-- "a reviewer may not review themselves" nor "an employee reads their own
-- reviews" can be said at all — the database cannot tell that the technician
-- signed in as `tech@…` is the Saeed Al-Zahrani on the payroll. The column is
-- nullable (most employees have no login, and an owner's login may have no
-- employee row), unique per organisation when set, and references
-- `users (org_id, id)` so a link is same-tenant by construction: an employee in
-- one organisation can never be linked to another organisation's login, whatever
-- a writer does. `ON DELETE SET NULL (user_id)` — deleting a login unlinks the
-- person; it does not delete their employment record.
--
-- ─── staff_schedules: one shift ──────────────────────────────────────────────
--
-- A shift is a `work_date` plus `start_minute`/`end_minute`, minutes from that
-- day's midnight. An overnight shift runs `end_minute` past 1440 (never more
-- than 24 hours after its start), so 22:00 → 06:00 is (1320, 1800) on the day it
-- starts — no second row, and no shift that belongs to two dates.
--
-- Two shifts for one employee may touch (one ends 16:00, the next starts 16:00);
-- they may not overlap. The writer checks this under the caller's RLS and names
-- the conflicting shift, but a branch manager cannot see another branch's rows,
-- so the writer alone cannot promise it. The database does, with an exclusion
-- constraint over the half-open range `[starts_at, ends_at)` — which is why
-- touching shifts pass — keyed on `(org_id, employee_id)`. Constraints are not
-- subject to row-level security, so the exclusion sees every branch's shifts.
-- It needs `btree_gist` for the `=` on varchar columns; that is a trusted
-- extension, creatable by any role holding CREATE on the database.
--
-- `branch_id` is required here (a CHECK), unlike most tenant tables: a NULL
-- branch reads as "every branch" to `r_branch`, and a shift is always worked
-- somewhere. The writer sets it from the employee's branch, never the body.
--
-- `published` is a flag, not a lifecycle: a draft roster is being planned, a
-- published one is what staff work to. `r_published` below hides drafts from
-- the `own`/`assigned` scopes (a technician), so nobody plans around a shift
-- that has not been announced. `published_at` is derived from the flag by the
-- writer and the CHECK keeps the two in step.
--
-- ─── performance_criteria: what a review rates ───────────────────────────────
--
-- The criteria are organisation configuration, not a list in the source: a
-- workshop decides it rates quality and attendance, another adds diagnostics.
-- Nothing is provisioned by this migration; a tenant with no criteria cannot
-- submit a review (the submit route refuses it) rather than be handed four
-- invented ones. The demo seed adds four for the demo tenant only.
--
-- ─── performance_reviews: one review of one employee for one period ──────────
--
-- `ratings` is `{criterionCode: 1..5}` as jsonb. `performance_ratings_valid`
-- makes the "integer from 1 to 5" rule the database's, not only the API's: a
-- 6, a 2.5 and a string "3" are all refused by the CHECK. Which codes are
-- allowed is the writer's check against the organisation's active criteria —
-- a CHECK cannot read another table.
--
-- Lifecycle: draft → submitted → acknowledged (declared in
-- `packages/contract/src/rules/transitions.ts`). The two moves are actions
-- (`routes/performance-reviews.ts`), not edits. `employee_user_id` copies the
-- employee's login at creation, and is what the self-review CHECK and the
-- subject's visibility read. The `employees_user_link_to_reviews` trigger at
-- the end of this file keeps the copy in step on every open review when the
-- link changes — a draft written before the employee had a login must not stay
-- readable by them once they do.
--
-- `r_subject_draft` below: nobody reads a *draft* about themselves, whatever
-- role they hold — an HR officer being reviewed does not see the reviewer's
-- working notes. Once submitted the subject sees it (through
-- `GET /performance-reviews/mine`) and alone may acknowledge it.
--
-- RLS is written out literally per table, as 0026 does and for the same reason:
-- `tools/docs/check.mjs` reads these statements as text.

CREATE EXTENSION IF NOT EXISTS btree_gist;
--> statement-breakpoint
ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "user_id" varchar(26);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "employees_org_user_idx" ON "employees" ("org_id","user_id")
  WHERE "user_id" IS NOT NULL AND "deleted_at" IS NULL;
--> statement-breakpoint
-- `users.id` is already the primary key, so this adds no uniqueness; it exists
-- to be a legal composite foreign-key target, exactly as `employees_org_id_key`
-- does in 0026.
DO $$ BEGIN
  ALTER TABLE "users" ADD CONSTRAINT "users_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_table THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "employees" ADD CONSTRAINT "employees_user_id_fk"
    FOREIGN KEY ("org_id","user_id") REFERENCES "public"."users"("org_id","id") ON DELETE SET NULL ("user_id") ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "staff_schedules" (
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
	"work_date" date NOT NULL,
	"start_minute" integer NOT NULL,
	"end_minute" integer NOT NULL,
	"role_label" varchar(80),
	"bay" varchar(32),
	"published" boolean DEFAULT false NOT NULL,
	"published_at" timestamp with time zone,
	"published_by" varchar(26),
	"notes" text,
	-- Wall-clock bounds of the shift, derived and never written. `timestamp`
	-- without a zone on purpose: a roster is local workshop time, and the only
	-- thing these are for is comparing one shift with another of the same org.
	"starts_at" timestamp GENERATED ALWAYS AS ("work_date" + "start_minute" * interval '1 minute') STORED,
	"ends_at" timestamp GENERATED ALWAYS AS ("work_date" + "end_minute" * interval '1 minute') STORED,
	CONSTRAINT "staff_schedules_branch_required" CHECK ("branch_id" IS NOT NULL),
	CONSTRAINT "staff_schedules_start_in_day" CHECK ("start_minute" BETWEEN 0 AND 1439),
	CONSTRAINT "staff_schedules_end_after_start" CHECK ("end_minute" > "start_minute" AND "end_minute" <= "start_minute" + 1440),
	CONSTRAINT "staff_schedules_published_at" CHECK ("published" = ("published_at" IS NOT NULL))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "staff_schedules" ADD CONSTRAINT "staff_schedules_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Same-tenant by construction, through 0026's `employees_org_id_key`. Restrict:
-- a person with a roster history is not deleted from under it.
DO $$ BEGIN
  ALTER TABLE "staff_schedules" ADD CONSTRAINT "staff_schedules_employee_id_fk"
    FOREIGN KEY ("org_id","employee_id") REFERENCES "public"."employees"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The rule the writer cannot promise across branches. Half-open `[)` ranges,
-- so a shift ending at 16:00 and one starting at 16:00 do not conflict. Partial
-- on `deleted_at`, so a soft-deleted shift frees its slot.
DO $$ BEGIN
  ALTER TABLE "staff_schedules" ADD CONSTRAINT "staff_schedules_no_overlap"
    EXCLUDE USING gist ("org_id" WITH =, "employee_id" WITH =, tsrange("starts_at", "ends_at") WITH &&)
    WHERE ("deleted_at" IS NULL);
EXCEPTION WHEN duplicate_object THEN null; WHEN duplicate_table THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "staff_schedules_org_day_idx" ON "staff_schedules" ("org_id","branch_id","work_date");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "staff_schedules_employee_idx" ON "staff_schedules" ("org_id","employee_id","work_date");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "performance_criteria" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(24) NOT NULL,
	"label" varchar(120) NOT NULL,
	"label_ar" varchar(120),
	"description" text,
	"sort" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	-- The code is the jsonb key a rating is stored under, so it is kept to a
	-- shape that is safe as one and stable to compare: upper-case, no spaces.
	CONSTRAINT "performance_criteria_code_shape" CHECK ("code" ~ '^[A-Z][A-Z0-9_]{0,23}$'),
	CONSTRAINT "performance_criteria_label_present" CHECK (length(btrim("label")) > 0)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "performance_criteria" ADD CONSTRAINT "performance_criteria_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Not partial on `deleted_at`: a code that has rated a review keeps meaning that
-- criterion, so it is retired (`active = false`) rather than deleted and reused.
CREATE UNIQUE INDEX IF NOT EXISTS "performance_criteria_org_code_idx" ON "performance_criteria" ("org_id","code");
--> statement-breakpoint
-- Every value an integer from 1 to 5. `jsonb_typeof = 'number'` refuses the
-- string "3"; the text regex on the scalar refuses 2.5, 6, 0 and 3.0e0 alike.
-- IMMUTABLE and a pinned search_path, so it is legal in a CHECK and cannot be
-- redirected by a caller's search_path.
CREATE OR REPLACE FUNCTION performance_ratings_valid(r jsonb) RETURNS boolean
  LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = pg_catalog AS
$$ SELECT jsonb_typeof(r) = 'object' AND NOT EXISTS (
     SELECT 1 FROM jsonb_each(r) e
     WHERE jsonb_typeof(e.value) <> 'number' OR (e.value #>> '{}') !~ '^[1-5]$') $$;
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
	"employee_id" varchar(26) NOT NULL,
	"employee_name" varchar(200) NOT NULL,
	"employee_user_id" varchar(26),
	"reviewer_id" varchar(26) NOT NULL,
	"reviewer_name" varchar(200) NOT NULL,
	"period_start" date NOT NULL,
	"period_end" date NOT NULL,
	"ratings" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"comments" text,
	"employee_comment" text,
	"status" varchar(16) DEFAULT 'draft' NOT NULL,
	"submitted_at" timestamp with time zone,
	"submitted_by" varchar(26),
	"acknowledged_at" timestamp with time zone,
	CONSTRAINT "performance_reviews_status_known" CHECK ("status" IN ('draft','submitted','acknowledged')),
	CONSTRAINT "performance_reviews_period" CHECK ("period_end" >= "period_start"),
	CONSTRAINT "performance_reviews_ratings_1_to_5" CHECK (performance_ratings_valid("ratings")),
	CONSTRAINT "performance_reviews_no_self_review" CHECK ("employee_user_id" IS NULL OR "employee_user_id" <> "reviewer_id"),
	CONSTRAINT "performance_reviews_submitted_stamp" CHECK ("status" = 'draft' OR "submitted_at" IS NOT NULL),
	CONSTRAINT "performance_reviews_acknowledged_stamp" CHECK ("status" <> 'acknowledged' OR "acknowledged_at" IS NOT NULL)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "performance_reviews" ADD CONSTRAINT "performance_reviews_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "performance_reviews" ADD CONSTRAINT "performance_reviews_employee_id_fk"
    FOREIGN KEY ("org_id","employee_id") REFERENCES "public"."employees"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- One live review per employee per period: two reviews of the same months are
-- a duplicate, not a second opinion. Partial, so a deleted draft frees it.
CREATE UNIQUE INDEX IF NOT EXISTS "performance_reviews_once_per_period_idx"
  ON "performance_reviews" ("org_id","employee_id","period_start","period_end") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "performance_reviews_org_idx" ON "performance_reviews" ("org_id","branch_id","status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "performance_reviews_subject_idx" ON "performance_reviews" ("org_id","employee_user_id");
--> statement-breakpoint
ALTER TABLE "staff_schedules" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "staff_schedules" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "staff_schedules" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "staff_schedules" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "staff_schedules" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
-- A technician (scope `own`) sees the published roster only: a draft shift is
-- a plan still being made, not something to turn up for.
CREATE POLICY r_published ON "staff_schedules" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('own','assigned') OR published)
  WITH CHECK (app_scope() NOT IN ('own','assigned') OR published);
--> statement-breakpoint
CREATE TRIGGER staff_schedules_bump_version BEFORE UPDATE ON "staff_schedules"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "performance_criteria" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "performance_criteria" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "performance_criteria" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "performance_criteria" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "performance_criteria" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER performance_criteria_bump_version BEFORE UPDATE ON "performance_criteria"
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
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
-- Nobody reads, or writes, a draft about themselves — whatever their role.
-- `platform` passes, as it passes p_tenant: it is the scope the
-- `employees_user_link_to_reviews` trigger below runs its re-copy under, and
-- without the exemption an HR officer linking their own employee record while
-- a draft about them exists would have the re-copy refused by this policy's
-- WITH CHECK (the new copy is their own login). No request principal holds
-- platform scope for this table: superadmin has no `performance` grant.
CREATE POLICY r_subject_draft ON "performance_reviews" AS RESTRICTIVE FOR ALL
  USING (app_scope() = 'platform' OR status <> 'draft' OR employee_user_id IS NULL OR employee_user_id <> app_user())
  WITH CHECK (app_scope() = 'platform' OR status <> 'draft' OR employee_user_id IS NULL OR employee_user_id <> app_user());
--> statement-breakpoint
CREATE TRIGGER performance_reviews_bump_version BEFORE UPDATE ON "performance_reviews"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
-- ─── keeping `employee_user_id` in step with `employees.user_id` ─────────────
--
-- `employee_user_id` is a copy, and `r_subject_draft` and the self-review CHECK
-- are only as good as the copy. The link is made after the fact
-- (`PATCH /employees/:id {userId}`), so a draft written before it carries
-- NULL — and NULL is the branch of `r_subject_draft` that admits everyone,
-- the person reviewed included. Left alone, the subject of a draft linked
-- after the fact could read it and PATCH their own ratings before it was
-- submitted. This trigger re-copies the link onto the employee's open reviews
-- (`draft` and `submitted`) whenever it changes, in the same statement, so no
-- code path that moves `employees.user_id` — the employees writer, the auth
-- plane, a support fix-up — can leave the copy stale. `acknowledged` rows are
-- the record of who acknowledged and are left as they were.
--
-- An unlink is NOT copied. NULL is the branch of `r_subject_draft` that admits
-- everyone, so copying it would let an unlink switch the draft secrecy off:
-- the subject (or anyone) unlinks, reads and edits the draft, and re-links.
-- The open reviews keep the last known subject instead — a login that was once
-- this employee stays shut out of the drafts about them, which is the safe
-- direction to be wrong in. A re-link to a different login does replace it:
-- that is HR correcting who the employee is, and the new login is the subject
-- from then on.
--
-- Who may move the link is fenced by `employees_no_self_link` below: nobody
-- links, unlinks or re-links the employee record tied to their own login, so
-- the subject cannot move their own link out from under their draft.
--
-- A link that would make an open review's reviewer its own subject is refused
-- by `performance_reviews_no_self_review` on this UPDATE, and so is the
-- employees write that caused it (`app.ts` maps that constraint to a 422).
--
-- Why `SET app.scope = 'platform'`, as `journal_entry_balanced` (0031) does and
-- for the same reason: a trigger runs under the invoker's RLS, and a
-- branch-scoped HR officer who links a login cannot see the employee's reviews
-- held in another branch (a transfer) — which an org-scoped subject can. The
-- raised scope is confined to this function's body (a function-level SET is
-- restored on return or raise), it hands no row back to the caller, it writes
-- one column, and `org_id = NEW.org_id AND employee_id = NEW.id` fences the
-- write to the one employee the caller was already allowed to update. It is a
-- trigger function, so it cannot be called directly.
CREATE OR REPLACE FUNCTION performance_reviews_follow_employee_link() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog
  SET app.scope = 'platform'
AS $$
BEGIN
  UPDATE public.performance_reviews
     SET employee_user_id = NEW.user_id
   WHERE org_id = NEW.org_id
     AND employee_id = NEW.id
     AND status IN ('draft', 'submitted')
     AND NEW.user_id IS NOT NULL
     AND employee_user_id IS DISTINCT FROM NEW.user_id;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER employees_user_link_to_reviews
  AFTER UPDATE OF user_id ON "employees"
  FOR EACH ROW
  WHEN (OLD.user_id IS DISTINCT FROM NEW.user_id)
  EXECUTE FUNCTION performance_reviews_follow_employee_link();
--> statement-breakpoint
-- ─── nobody moves their own employee link ────────────────────────────────────
--
-- `employees.user_id` says which login *is* this employee, and every
-- subject-of-review rule above keys off it. A caller who could move the link on
-- their own record could step out from under a draft about them (re-link it to
-- another login, which the re-copy above then makes the subject) or step into
-- a record that is not theirs. So a request whose login is the old or the new
-- value of the link is refused, whatever its grants: an HR officer's own
-- record is linked by another HR officer or the owner, and the owner's by HR.
-- Separation of duties, as a leave request is not approved by its requester.
--
-- It is a trigger rather than a writer rule so that no code path — the
-- employees writer, a future bulk import, a support fix-up under a request
-- principal — can skip it. `platform` scope and a session with no user
-- (migrations, the seed, an operator at psql) pass: they are not a person
-- acting on their own record. The raise names a constraint so `app.ts` can
-- answer the 422 on `userId` the caller can act on, not a 500.
CREATE OR REPLACE FUNCTION employees_no_self_link() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog
AS $$
BEGIN
  IF public.app_scope() IS DISTINCT FROM 'platform'
     AND public.app_user() IS NOT NULL
     AND (OLD.user_id = public.app_user() OR NEW.user_id = public.app_user()) THEN
    RAISE EXCEPTION 'nobody links or unlinks the employee record tied to their own login'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'employees_no_self_link',
            TABLE = 'employees', COLUMN = 'user_id';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER employees_no_self_link
  BEFORE UPDATE OF user_id ON "employees"
  FOR EACH ROW
  WHEN (OLD.user_id IS DISTINCT FROM NEW.user_id)
  EXECUTE FUNCTION employees_no_self_link();
