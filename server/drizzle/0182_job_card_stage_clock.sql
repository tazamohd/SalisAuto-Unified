-- 0182 — the stage clock on a job card: when it entered the stage it is at,
-- and when the escalation for that stay was raised.
--
-- Until now nothing on `job_cards` said how long a card had been at its
-- stage. `updated_at` moves on every edit (an assignment, a bay, an ETA
-- tick), so it cannot answer "how long has this car been waiting for QC?".
-- The stuck-job escalation (MVP fix list item 8) needs exactly that.
--
-- Two columns:
--
--   * `stage_entered_at` — when the card entered its current stage. Written
--     by `moveJobStage` (`server/src/routes/stage-gates.ts`), the one writer
--     of `stage`, in the same statement as the move; a new card takes the
--     default, which is the moment it opened at check-in.
--   * `stage_escalated_at` — when managers were told this stay is stuck.
--     NULL until then; `moveJobStage` clears it on every move, so a card that
--     goes back to repair from QC and sticks again is escalated again. It is
--     what makes the worker raise one notification per stay, not one per
--     tick.
--
-- The backfill reads the card's latest `transition` row in `audit_log` (the
-- move `moveJobStage` has always audited); a card with none has not moved
-- since it opened, so its creation time is right. Cards that are already past
-- their stage's default threshold (STUCK_JOB_DEFAULT_MINUTES in the contract)
-- when this runs are not notified about in a burst on deploy: the backfill
-- marks them escalated. A card still under its threshold stays unescalated, so
-- the worker tells managers when it does go over. A garage that has set its
-- own thresholds has not done so before this column exists, so the defaults
-- are the right yardstick here. Skipped cards still show on
-- `GET /workshop/stuck-jobs`; only the notification is skipped.
--
-- `job_cards` and `audit_log` force row-level security, so the backfill runs
-- under the platform scope and resets it straight after (as 0147 and 0151
-- do); without it the updates would see no rows when the migrating role does
-- not bypass RLS. The policies are unchanged: no policy reads these columns.

ALTER TABLE "job_cards" ADD COLUMN IF NOT EXISTS "stage_entered_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "job_cards" ADD COLUMN IF NOT EXISTS "stage_escalated_at" timestamp with time zone;--> statement-breakpoint

SELECT set_config('app.scope', 'platform', true);--> statement-breakpoint

UPDATE "job_cards" j
   SET "stage_entered_at" = coalesce(
         (SELECT max(a."ts")
            FROM "audit_log" a
           WHERE a."org_id" = j."org_id"
             AND a."entity" = 'job_card'
             AND a."entity_id" = j."id"
             AND a."action" = 'transition'),
         j."created_at");--> statement-breakpoint

UPDATE "job_cards"
   SET "stage_escalated_at" = now()
 WHERE "deleted_at" IS NULL
   AND "stage_entered_at" < now() - make_interval(mins => CASE "stage"
         WHEN 'checkin'    THEN 60
         WHEN 'inspection' THEN 240
         WHEN 'estimate'   THEN 480
         WHEN 'repair'     THEN 1440
         WHEN 'qc'         THEN 240
         WHEN 'delivery'   THEN 1440
         WHEN 'invoiced'   THEN 2880
       END);--> statement-breakpoint

SELECT set_config('app.scope', '', true);--> statement-breakpoint

-- The worker's read: live cards at a stage that can be stuck, not yet
-- escalated, oldest first. Partial, so it holds only the cards still waiting
-- for an escalation and stays small however many cards a garage closes.
CREATE INDEX IF NOT EXISTS "job_cards_stage_clock_idx"
  ON "job_cards" ("org_id", "stage_entered_at")
  WHERE "deleted_at" IS NULL AND "stage" <> 'closed' AND "stage_escalated_at" IS NULL;
