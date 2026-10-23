-- CC-08: customer notification on every job move, and the live ETA.
--
-- Two additions:
--
--   job_cards.expected_minutes / eta_at / eta_paused
--       The expected working time (set by staff) and the live finish estimate
--       the job-timer routes keep (start + expected - worked; a pause stops
--       the clock on the work, so the estimate lands later by the pause).
--       They live on the job card because the customer already reads their
--       own job cards under `r_self`; no new customer-facing read path.
--
--   job_service_moves
--       One row per customer-visible move on a job. The unique index over
--       (org, job, event, source_ref) is the "one notification per event"
--       guarantee: a retry or a second server cannot file the same move twice.
--       Staff-side only: a customer (`self`) and an intake caller
--       (`external`) read none of it; they read the inbox row it points at.
--
-- Every `app_*()` call is a scalar subquery per 0078 / DEF-012.

ALTER TABLE "job_cards" ADD COLUMN "expected_minutes" integer;--> statement-breakpoint
ALTER TABLE "job_cards" ADD COLUMN "eta_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "job_cards" ADD COLUMN "eta_paused" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "job_cards" ADD CONSTRAINT "job_cards_expected_minutes_chk" CHECK ("expected_minutes" IS NULL OR ("expected_minutes" >= 1 AND "expected_minutes" <= 14400));--> statement-breakpoint

CREATE TABLE "job_service_moves" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"job_card_id" varchar(26) NOT NULL,
	"customer_id" varchar(26) NOT NULL,
	"event" varchar(24) NOT NULL,
	"source_ref" varchar(64) NOT NULL,
	"notification_id" varchar(26),
	"external_channel" varchar(16),
	"external_outcome" varchar(16),
	CONSTRAINT "job_service_moves_event_chk" CHECK ("event" IN ('started','paused','waiting_parts','waiting_approval','work_finished','ready_for_delivery')),
	CONSTRAINT "job_service_moves_channel_chk" CHECK ("external_channel" IS NULL OR "external_channel" IN ('sms','whatsapp')),
	CONSTRAINT "job_service_moves_outcome_chk" CHECK ("external_outcome" IS NULL OR "external_outcome" IN ('sent_mock','accepted','unavailable','opted_out','no_channel','no_phone','failed'))
);
--> statement-breakpoint
ALTER TABLE "job_service_moves" ADD CONSTRAINT "job_service_moves_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "job_service_moves_once_idx" ON "job_service_moves" USING btree ("org_id","job_card_id","event","source_ref");--> statement-breakpoint
CREATE INDEX "job_service_moves_job_idx" ON "job_service_moves" USING btree ("org_id","job_card_id");--> statement-breakpoint

ALTER TABLE "job_service_moves" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "job_service_moves" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY p_tenant ON "job_service_moves" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));--> statement-breakpoint
CREATE POLICY r_branch ON "job_service_moves" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "job_service_moves" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');--> statement-breakpoint
CREATE POLICY r_external ON "job_service_moves" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');--> statement-breakpoint
CREATE TRIGGER job_service_moves_bump_version BEFORE UPDATE ON "job_service_moves"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
