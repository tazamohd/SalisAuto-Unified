-- 0226 — calls about a review, and the request for a rating (BOARD-029).
--
--   - `crm_tasks.feedback_id`: the review a call task is about. Null on every
--     other task, existing ones included. The key names the organization, so a
--     task cannot point at another tenant's review, and the unique index gives
--     a review one live task: two people pressing at once make one call.
--   - `job_service_moves`: one more kind of notice, `rate_visit`, for
--     the one request to rate a finished and paid visit. The table's unique
--     index is what keeps it to one.
--
-- Both tables are already under forced row-level security and keep the
-- policies they have. The column is nullable without a default, and the wider
-- CHECK is satisfied by every existing row.

ALTER TABLE "crm_tasks" ADD COLUMN "feedback_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "crm_tasks" ADD CONSTRAINT "crm_tasks_org_feedback_fk"
  FOREIGN KEY ("org_id","feedback_id") REFERENCES "public"."customer_feedback"("org_id","id") ON DELETE RESTRICT;
--> statement-breakpoint
CREATE UNIQUE INDEX "crm_tasks_feedback_idx" ON "crm_tasks" USING btree ("org_id","feedback_id")
  WHERE "feedback_id" is not null and "deleted_at" is null;
--> statement-breakpoint
ALTER TABLE "job_service_moves" DROP CONSTRAINT "job_service_moves_event_chk";
--> statement-breakpoint
ALTER TABLE "job_service_moves" ADD CONSTRAINT "job_service_moves_event_chk"
  CHECK ("event" IN ('started','paused','waiting_parts','waiting_approval','work_finished','ready_for_delivery','rate_visit'));
