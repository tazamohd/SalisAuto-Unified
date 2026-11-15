-- Persist automation events before acknowledging their triggering writes.
-- A leased worker recovers pending and expired in-progress rows after restart.
-- The per-event/rule run key makes action delivery idempotent: if a worker
-- crashes after committing an action but before completing its event, the
-- retry's duplicate run insert rolls back the repeated action.

ALTER TABLE "automation_runs" ADD COLUMN IF NOT EXISTS "event_id" varchar(26);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "automation_runs_event_rule_uniq"
  ON "automation_runs" ("org_id", "event_id", "rule_id")
  WHERE "event_id" IS NOT NULL;
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "automation_events" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL,
  "branch_id" varchar(26),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamp with time zone,
  "version" integer DEFAULT 1 NOT NULL,
  "request_id" varchar(100) NOT NULL,
  "event" varchar(48) NOT NULL,
  "subject_id" varchar(26) NOT NULL,
  "trigger" jsonb NOT NULL,
  "status" varchar(16) DEFAULT 'pending' NOT NULL,
  "attempts" integer DEFAULT 0 NOT NULL,
  "available_at" timestamp with time zone DEFAULT now() NOT NULL,
  "leased_at" timestamp with time zone,
  "lease_id" varchar(26),
  "completed_at" timestamp with time zone,
  CONSTRAINT "automation_events_status_check" CHECK ("status" IN ('pending','processing','done')),
  CONSTRAINT "automation_events_attempts_check" CHECK ("attempts" >= 0)
);
--> statement-breakpoint
ALTER TABLE "automation_events" ADD CONSTRAINT "automation_events_org_id_organizations_id_fk"
  FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "automation_events_request_event_uniq"
  ON "automation_events" ("org_id", "request_id", "event", "subject_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "automation_events_ready_idx"
  ON "automation_events" ("status", "available_at", "created_at");
--> statement-breakpoint

ALTER TABLE "automation_events" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "automation_events" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "automation_events" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "automation_events" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch())
  WITH CHECK (app_scope() NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = app_branch());
--> statement-breakpoint
CREATE POLICY r_self ON "automation_events" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER automation_events_bump_version BEFORE UPDATE ON "automation_events"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
