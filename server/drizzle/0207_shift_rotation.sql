-- 0207 — shift templates and staff rotation.
--
-- A shift template is a named shift. A rotation pattern is a repeating cycle of
-- days for one branch, each day a template or rest. A rotation assignment puts
-- one employee on a pattern for a period. Generation turns assignments into
-- draft `staff_schedules` rows, which remember where they came from.
--
-- A technician (`own`/`assigned`) reads none of the four: they see the
-- published shifts that come out of them, through 0040's `r_published`.
--
-- `btree_gist` was created by 0040; the assignment exclusion reuses it.
--
-- Renumber at merge if another migration has taken 0207 by then.

CREATE TABLE "shift_templates" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(16) NOT NULL,
	"name" varchar(120) NOT NULL,
	"name_ar" varchar(120),
	"start_minute" integer NOT NULL,
	"end_minute" integer NOT NULL,
	"break_minutes" integer DEFAULT 0 NOT NULL,
	"role_label" varchar(80),
	"active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "shift_templates_code_shape" CHECK ("code" ~ '^[A-Z0-9][A-Z0-9_-]{0,15}$'),
	CONSTRAINT "shift_templates_name_present" CHECK (length(btrim("name")) > 0),
	CONSTRAINT "shift_templates_start_in_day" CHECK ("start_minute" BETWEEN 0 AND 1439),
	CONSTRAINT "shift_templates_end_after_start" CHECK ("end_minute" > "start_minute" AND "end_minute" <= "start_minute" + 1440),
	CONSTRAINT "shift_templates_break_fits" CHECK ("break_minutes" >= 0 AND "break_minutes" < "end_minute" - "start_minute")
);
--> statement-breakpoint
CREATE TABLE "rotation_patterns" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"name" varchar(120) NOT NULL,
	"name_ar" varchar(120),
	"cycle_days" integer NOT NULL,
	"anchor_date" date NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"notes" text,
	CONSTRAINT "rotation_patterns_branch_required" CHECK ("branch_id" IS NOT NULL),
	CONSTRAINT "rotation_patterns_name_present" CHECK (length(btrim("name")) > 0),
	CONSTRAINT "rotation_patterns_cycle_range" CHECK ("cycle_days" BETWEEN 1 AND 56)
);
--> statement-breakpoint
CREATE TABLE "rotation_pattern_days" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"pattern_id" varchar(26) NOT NULL,
	"day_index" integer NOT NULL,
	-- NULL is a rest day.
	"shift_template_id" varchar(26),
	CONSTRAINT "rotation_pattern_days_branch_required" CHECK ("branch_id" IS NOT NULL),
	CONSTRAINT "rotation_pattern_days_index_range" CHECK ("day_index" BETWEEN 0 AND 55)
);
--> statement-breakpoint
CREATE TABLE "rotation_assignments" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"pattern_id" varchar(26) NOT NULL,
	"employee_id" varchar(26) NOT NULL,
	"offset_days" integer DEFAULT 0 NOT NULL,
	"effective_from" date NOT NULL,
	"effective_to" date,
	CONSTRAINT "rotation_assignments_branch_required" CHECK ("branch_id" IS NOT NULL),
	CONSTRAINT "rotation_assignments_offset_range" CHECK ("offset_days" BETWEEN 0 AND 55),
	CONSTRAINT "rotation_assignments_period" CHECK ("effective_to" IS NULL OR "effective_to" >= "effective_from")
);
--> statement-breakpoint
ALTER TABLE "shift_templates" ADD CONSTRAINT "shift_templates_org_id_key" UNIQUE ("org_id","id");
--> statement-breakpoint
ALTER TABLE "shift_templates" ADD CONSTRAINT "shift_templates_org_id_organizations_id_fk"
  FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "rotation_patterns" ADD CONSTRAINT "rotation_patterns_org_id_key" UNIQUE ("org_id","id");
--> statement-breakpoint
ALTER TABLE "rotation_patterns" ADD CONSTRAINT "rotation_patterns_org_id_organizations_id_fk"
  FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "rotation_pattern_days" ADD CONSTRAINT "rotation_pattern_days_org_id_key" UNIQUE ("org_id","id");
--> statement-breakpoint
ALTER TABLE "rotation_pattern_days" ADD CONSTRAINT "rotation_pattern_days_org_id_organizations_id_fk"
  FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "rotation_assignments" ADD CONSTRAINT "rotation_assignments_org_id_key" UNIQUE ("org_id","id");
--> statement-breakpoint
ALTER TABLE "rotation_assignments" ADD CONSTRAINT "rotation_assignments_org_id_organizations_id_fk"
  FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "rotation_pattern_days" ADD CONSTRAINT "rotation_pattern_days_pattern_fk"
  FOREIGN KEY ("org_id","pattern_id") REFERENCES "public"."rotation_patterns"("org_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "rotation_pattern_days" ADD CONSTRAINT "rotation_pattern_days_template_fk"
  FOREIGN KEY ("org_id","shift_template_id") REFERENCES "public"."shift_templates"("org_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "rotation_assignments" ADD CONSTRAINT "rotation_assignments_pattern_fk"
  FOREIGN KEY ("org_id","pattern_id") REFERENCES "public"."rotation_patterns"("org_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "rotation_assignments" ADD CONSTRAINT "rotation_assignments_employee_fk"
  FOREIGN KEY ("org_id","employee_id") REFERENCES "public"."employees"("org_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
-- Two branches may each have a MORNING; two organisation-wide ones may not.
CREATE UNIQUE INDEX "shift_templates_org_code_idx"
  ON "shift_templates" ("org_id","branch_id","code") NULLS NOT DISTINCT WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX "rotation_patterns_branch_idx" ON "rotation_patterns" ("org_id","branch_id","active");
--> statement-breakpoint
CREATE UNIQUE INDEX "rotation_pattern_days_once_idx"
  ON "rotation_pattern_days" ("org_id","pattern_id","day_index") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX "rotation_assignments_pattern_idx" ON "rotation_assignments" ("org_id","pattern_id");
--> statement-breakpoint
-- One rotation at a time for one person, across branches a writer cannot see.
-- A NULL `effective_to` is an open end.
ALTER TABLE "rotation_assignments" ADD CONSTRAINT "rotation_assignments_no_overlap"
  EXCLUDE USING gist ("org_id" WITH =, "employee_id" WITH =, daterange("effective_from", "effective_to", '[]') WITH &&)
  WHERE ("deleted_at" IS NULL);
--> statement-breakpoint
ALTER TABLE "shift_templates" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "shift_templates" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "shift_templates" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "shift_templates" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_own ON "shift_templates" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "shift_templates" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "shift_templates" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER shift_templates_bump_version BEFORE UPDATE ON "shift_templates"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "rotation_patterns" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "rotation_patterns" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "rotation_patterns" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "rotation_patterns" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_own ON "rotation_patterns" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "rotation_patterns" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "rotation_patterns" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER rotation_patterns_bump_version BEFORE UPDATE ON "rotation_patterns"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "rotation_pattern_days" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "rotation_pattern_days" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "rotation_pattern_days" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "rotation_pattern_days" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_own ON "rotation_pattern_days" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "rotation_pattern_days" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "rotation_pattern_days" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER rotation_pattern_days_bump_version BEFORE UPDATE ON "rotation_pattern_days"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "rotation_assignments" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "rotation_assignments" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "rotation_assignments" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "rotation_assignments" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_own ON "rotation_assignments" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "rotation_assignments" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "rotation_assignments" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER rotation_assignments_bump_version BEFORE UPDATE ON "rotation_assignments"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
-- Where a rostered shift came from. A generated one is `rotation`; editing its
-- day, times, role, bay or notes by hand makes it `manual`, and it keeps the
-- assignment it grew from and `rotation_date`, the day of the cycle it was
-- generated for, so a later run does not roster that day a second time even
-- after the shift has moved. A person's delete also makes it `manual`.
ALTER TABLE "staff_schedules" ADD COLUMN "source" varchar(12) DEFAULT 'manual' NOT NULL;
--> statement-breakpoint
ALTER TABLE "staff_schedules" ADD COLUMN "rotation_assignment_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "staff_schedules" ADD COLUMN "shift_template_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "staff_schedules" ADD COLUMN "rotation_date" date;
--> statement-breakpoint
ALTER TABLE "staff_schedules" ADD CONSTRAINT "staff_schedules_source_known" CHECK ("source" IN ('manual','rotation'));
--> statement-breakpoint
ALTER TABLE "staff_schedules" ADD CONSTRAINT "staff_schedules_rotation_linked"
  CHECK ("source" = 'manual' OR "rotation_assignment_id" IS NOT NULL);
--> statement-breakpoint
ALTER TABLE "staff_schedules" ADD CONSTRAINT "staff_schedules_rotation_date_linked"
  CHECK (("rotation_assignment_id" IS NULL) = ("rotation_date" IS NULL));
--> statement-breakpoint
ALTER TABLE "staff_schedules" ADD CONSTRAINT "staff_schedules_rotation_assignment_fk"
  FOREIGN KEY ("org_id","rotation_assignment_id") REFERENCES "public"."rotation_assignments"("org_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "staff_schedules" ADD CONSTRAINT "staff_schedules_shift_template_fk"
  FOREIGN KEY ("org_id","shift_template_id") REFERENCES "public"."shift_templates"("org_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
-- What a run replaces: the unpublished rotation drafts of one branch and range.
CREATE INDEX "staff_schedules_rotation_draft_idx" ON "staff_schedules" ("org_id","branch_id","work_date")
  WHERE "source" = 'rotation' AND NOT "published" AND "deleted_at" IS NULL;
--> statement-breakpoint
-- One live shift per assignment per generated day.
CREATE UNIQUE INDEX "staff_schedules_rotation_day_idx"
  ON "staff_schedules" ("org_id","rotation_assignment_id","rotation_date") WHERE "deleted_at" IS NULL;
