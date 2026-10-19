-- CC-01: per-job timer with pause reasons (checklist W12).
--
-- A technician runs one timer at a time on an assigned job card, pauses it with
-- a reason, resumes and stops it. Net time is clocked time minus approved (or
-- automatic) pauses; a rejected pause counts as working time.
--
-- ─── The server clock is the only clock ───────────────────────────────────
--
-- `started_at`, `ended_at` and every pause timestamp are written from the
-- database's `now()` by `server/src/routes/job-timer.ts`, never from a request
-- body. The start body carries a `jobCardId` and nothing else; pause, resume
-- and stop carry no time at all. Same discipline as `time_clock_entries`
-- (0039).
--
-- ─── One live timer per technician ────────────────────────────────────────
--
-- A partial unique index over `(org_id, technician_id)` for the live states is
-- the rule, not a SELECT-then-INSERT in the route: two simultaneous starts
-- race, and only the index makes exactly one of them win.
--
-- ─── Pauses and approval ──────────────────────────────────────────────────
--
-- A pause reason either is automatic (`needs_approval = false`, counted
-- immediately), or needs a supervisor (`needs_approval = true`, counted only
-- once approved). A rejected pause is not in the pause sum, so its time counts
-- as working time. The reason's code and both labels are echoed onto the pause
-- row at pause time, so a decision reads without a join even if the catalog row
-- is later edited or retired.
--
-- ─── Own scope ────────────────────────────────────────────────────────────
--
-- `r_own` narrows the own/self/assigned scopes to `user_id = app_user()`, the
-- punching principal, on the two per-person tables — the same shape 0039 gives
-- `time_clock_entries`. `job_pause_reasons` and `job_timer_settings` are
-- org-level (`branch_id IS NULL`), like `time_clock_policies`.
--
-- Every `app_*()` call is a scalar subquery, per 0078 / DEF-012, and every RLS
-- table carries `r_external` (the deny-by-default rule), per 0069 / 0085.

CREATE TABLE "job_time_entries" (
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
	"job_card_id" varchar(26) NOT NULL,
	"job_code" varchar(32) NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	"status" varchar(16) DEFAULT 'running' NOT NULL,
	"paused_minutes" integer DEFAULT 0 NOT NULL,
	"net_minutes" integer,
	CONSTRAINT "job_time_entries_status_chk" CHECK (status IN ('running','paused','stopped')),
	CONSTRAINT "job_time_entries_stopped_has_end_chk" CHECK ((status = 'stopped') = (ended_at IS NOT NULL)),
	CONSTRAINT "job_time_entries_end_after_start_chk" CHECK (ended_at IS NULL OR ended_at > started_at),
	CONSTRAINT "job_time_entries_minutes_chk" CHECK (paused_minutes >= 0 AND (net_minutes IS NULL OR net_minutes >= 0))
);
--> statement-breakpoint
CREATE TABLE "job_pauses" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"job_time_entry_id" varchar(26) NOT NULL,
	"technician_id" varchar(26) NOT NULL,
	"user_id" varchar(26) NOT NULL,
	"reason_id" varchar(26),
	"reason_code" varchar(64) NOT NULL,
	"reason_label_en" varchar(200) NOT NULL,
	"reason_label_ar" varchar(200) NOT NULL,
	"note" text,
	"status" varchar(16) DEFAULT 'pending' NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	"minutes" integer,
	"approval_requested_at" timestamp with time zone,
	"approved_by" varchar(26),
	"approved_at" timestamp with time zone,
	"rejected_by" varchar(26),
	"rejected_at" timestamp with time zone,
	"rejection_note" text,
	CONSTRAINT "job_pauses_status_chk" CHECK (status IN ('auto','pending','approved','rejected')),
	CONSTRAINT "job_pauses_end_after_start_chk" CHECK (ended_at IS NULL OR ended_at > started_at),
	CONSTRAINT "job_pauses_minutes_chk" CHECK (minutes IS NULL OR minutes >= 0),
	CONSTRAINT "job_pauses_approved_chk" CHECK ((status = 'approved') = (approved_by IS NOT NULL AND approved_at IS NOT NULL)),
	CONSTRAINT "job_pauses_rejected_chk" CHECK ((status = 'rejected') = (rejected_by IS NOT NULL AND rejected_at IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "job_pause_reasons" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(64) NOT NULL,
	"label_en" varchar(200) NOT NULL,
	"label_ar" varchar(200) NOT NULL,
	"needs_approval" boolean DEFAULT false NOT NULL,
	"requires_note" boolean DEFAULT false NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "job_pause_reasons_org_level_chk" CHECK (branch_id IS NULL),
	CONSTRAINT "job_pause_reasons_sort_chk" CHECK (sort >= 0)
);
--> statement-breakpoint
CREATE TABLE "job_timer_settings" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"require_open_shift" boolean DEFAULT true NOT NULL,
	CONSTRAINT "job_timer_settings_org_level_chk" CHECK (branch_id IS NULL)
);
--> statement-breakpoint
ALTER TABLE "job_time_entries" ADD CONSTRAINT "job_time_entries_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_pauses" ADD CONSTRAINT "job_pauses_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_pause_reasons" ADD CONSTRAINT "job_pause_reasons_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_timer_settings" ADD CONSTRAINT "job_timer_settings_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_pauses" ADD CONSTRAINT "job_pauses_job_time_entry_id_job_time_entries_id_fk" FOREIGN KEY ("job_time_entry_id") REFERENCES "public"."job_time_entries"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "job_time_entries_one_live_idx" ON "job_time_entries" USING btree ("org_id","technician_id") WHERE "job_time_entries"."status" in ('running','paused') AND "job_time_entries"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX "job_time_entries_org_idx" ON "job_time_entries" USING btree ("org_id","branch_id","started_at");--> statement-breakpoint
CREATE INDEX "job_time_entries_tech_idx" ON "job_time_entries" USING btree ("org_id","technician_id","started_at");--> statement-breakpoint
CREATE INDEX "job_time_entries_job_idx" ON "job_time_entries" USING btree ("org_id","job_card_id");--> statement-breakpoint
CREATE INDEX "job_time_entries_user_idx" ON "job_time_entries" USING btree ("org_id","user_id");--> statement-breakpoint
CREATE INDEX "job_pauses_entry_idx" ON "job_pauses" USING btree ("org_id","job_time_entry_id");--> statement-breakpoint
CREATE INDEX "job_pauses_pending_idx" ON "job_pauses" USING btree ("org_id","status") WHERE "job_pauses"."status" = 'pending' AND "job_pauses"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX "job_pauses_user_idx" ON "job_pauses" USING btree ("org_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "job_pause_reasons_org_code_idx" ON "job_pause_reasons" USING btree ("org_id","code") WHERE "job_pause_reasons"."deleted_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "job_timer_settings_org_idx" ON "job_timer_settings" USING btree ("org_id") WHERE "job_timer_settings"."deleted_at" is null;--> statement-breakpoint
ALTER TABLE "job_time_entries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "job_time_entries" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY p_tenant ON "job_time_entries" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));--> statement-breakpoint
CREATE POLICY r_branch ON "job_time_entries" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "job_time_entries" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');--> statement-breakpoint
CREATE POLICY r_own ON "job_time_entries" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','self','assigned') OR user_id = (SELECT app_user()))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','self','assigned') OR user_id = (SELECT app_user()));--> statement-breakpoint
CREATE POLICY r_external ON "job_time_entries" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');--> statement-breakpoint
CREATE TRIGGER job_time_entries_bump_version BEFORE UPDATE ON "job_time_entries"
  FOR EACH ROW EXECUTE FUNCTION bump_version();--> statement-breakpoint
ALTER TABLE "job_pauses" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "job_pauses" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY p_tenant ON "job_pauses" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));--> statement-breakpoint
CREATE POLICY r_branch ON "job_pauses" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "job_pauses" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');--> statement-breakpoint
CREATE POLICY r_own ON "job_pauses" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','self','assigned') OR user_id = (SELECT app_user()))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','self','assigned') OR user_id = (SELECT app_user()));--> statement-breakpoint
CREATE POLICY r_external ON "job_pauses" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');--> statement-breakpoint
CREATE TRIGGER job_pauses_bump_version BEFORE UPDATE ON "job_pauses"
  FOR EACH ROW EXECUTE FUNCTION bump_version();--> statement-breakpoint
ALTER TABLE "job_pause_reasons" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "job_pause_reasons" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY p_tenant ON "job_pause_reasons" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));--> statement-breakpoint
CREATE POLICY r_branch ON "job_pause_reasons" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "job_pause_reasons" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');--> statement-breakpoint
CREATE POLICY r_external ON "job_pause_reasons" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');--> statement-breakpoint
CREATE TRIGGER job_pause_reasons_bump_version BEFORE UPDATE ON "job_pause_reasons"
  FOR EACH ROW EXECUTE FUNCTION bump_version();--> statement-breakpoint
ALTER TABLE "job_timer_settings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "job_timer_settings" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY p_tenant ON "job_timer_settings" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));--> statement-breakpoint
CREATE POLICY r_branch ON "job_timer_settings" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "job_timer_settings" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');--> statement-breakpoint
CREATE POLICY r_external ON "job_timer_settings" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');--> statement-breakpoint
CREATE TRIGGER job_timer_settings_bump_version BEFORE UPDATE ON "job_timer_settings"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
