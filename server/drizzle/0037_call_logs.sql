-- Call logs (BLK-013 pack R). The calls a call-center agent has handled, as
-- the agent records them — what `app/src/screens/call-center/CallCenter.tsx`
-- (the Agent Console) writes and `CallCenterLogs.tsx` lists.
--
-- Both screens were honest gap states naming `calls / callQueue / callLogs`, a
-- collection that did not exist. This is the one of those three that can exist
-- without a telephony integration: a record, entered by the agent, that a call
-- happened, who it was with, what came of it, and whether somebody owes the
-- caller a follow-up.
--
-- ─── What this table deliberately does NOT model ───────────────────────────
--
-- A live queue, an active call, CTI screen-pops, recordings, wait time, handle
-- time, service level and first-call resolution are all *telephony* facts: a
-- PBX or contact-center platform measures them, and nothing in this system is
-- connected to one. A `wait_seconds` or `recording_url` column here would be a
-- number or a link somebody typed, presented as a measurement — exactly the
-- fabricated-KPI defect BLK-004 removed from these screens. So there is no such
-- column. The console says plainly that those come from a telephony system that
-- is not integrated.
--
-- ─── Columns, and who writes them ──────────────────────────────────────────
--
--   * `code` — CALL-YYYY-NNNN, allocated by `nextDocumentCode(tx,'CALL')` in
--     the request's transaction (drizzle/0029's gapless per-org counter).
--   * `direction`, `phone`, `started_at`, `agent_*` — the facts of the call,
--     fixed at creation. The contract's update schema does not carry them, so a
--     record cannot be rewritten into a different call; a correction is a
--     delete (audited) and a re-log.
--   * `agent_id` / `agent_name` — always the signed-in principal, never input.
--     An agent cannot log a call as somebody else.
--   * `duration_seconds` — derived from `ended_at - started_at` in the writer,
--     never input. Nullable: a call logged without an end time has no known
--     duration, and a stored 0 would read as a measurement.
--   * `customer_id` / `vehicle_id` / `appointment_id` / `job_card_id` —
--     optional links, each validated by the writer with an RLS-scoped lookup
--     (a foreign org's row and a missing row get the same 404). The `*_name` /
--     `*_label` / `job_code` beside each is a snapshot read from the linked row,
--     never from the body — the denormalised shape `job_cards.customer_name`
--     already carries.
--   * `status` — `logged` → `follow_up_required` → `resolved`, the lifecycle in
--     `packages/contract/src/entities/call-log.ts`, guarded by the generic
--     writer's `checkTransition('callLog', …)`. Named `status` rather than
--     "outcome" because the generic guard reads `status`; the telephony result
--     (answered, voicemail, …) is `disposition`, a separate column.
--   * `resolved_at` / `resolved_by` — derived from the transition.
--
-- Same-org links are enforced in the writer, not by composite foreign keys:
-- `customers`, `vehicles`, `appointments` and `job_cards` carry no
-- UNIQUE (org_id, id) to reference (only `employees` does, from 0026), and
-- adding one is a change to those core tables' definitions that belongs in a
-- coordinated migration, not in this one.

CREATE TABLE IF NOT EXISTS "call_logs" (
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
	"direction" varchar(8) NOT NULL,
	"phone" varchar(32) NOT NULL,
	"disposition" varchar(16) DEFAULT 'answered' NOT NULL,
	"status" varchar(24) DEFAULT 'logged' NOT NULL,
	"customer_id" varchar(26),
	"customer_name" varchar(200),
	"vehicle_id" varchar(26),
	"vehicle_label" varchar(200),
	"appointment_id" varchar(26),
	"appointment_label" varchar(64),
	"job_card_id" varchar(26),
	"job_code" varchar(32),
	"agent_id" varchar(26) NOT NULL,
	"agent_name" varchar(200) NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	"duration_seconds" integer,
	"notes" text,
	"follow_up_due" date,
	"resolved_at" timestamp with time zone,
	"resolved_by" varchar(26)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "call_logs" ADD CONSTRAINT "call_logs_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The vocabularies, pinned in the database as well as in the contract's zod
-- enums, so a row written by anything other than the API (a script, a restore,
-- a future bespoke route) still cannot carry a value the screens have no label
-- for.
DO $$ BEGIN
  ALTER TABLE "call_logs" ADD CONSTRAINT "call_logs_direction_valid"
    CHECK ("direction" IN ('inbound','outbound'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "call_logs" ADD CONSTRAINT "call_logs_status_valid"
    CHECK ("status" IN ('logged','follow_up_required','resolved'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "call_logs" ADD CONSTRAINT "call_logs_disposition_valid"
    CHECK ("disposition" IN ('answered','no_answer','voicemail','busy','wrong_number','other'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "call_logs" ADD CONSTRAINT "call_logs_duration_non_negative"
    CHECK ("duration_seconds" IS NULL OR "duration_seconds" >= 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "call_logs" ADD CONSTRAINT "call_logs_ended_after_started"
    CHECK ("ended_at" IS NULL OR "ended_at" >= "started_at");
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A follow-up nobody is due to make is not a follow-up: the writer refuses it
-- with a field-level 422, and this is the backstop for any other writer.
DO $$ BEGIN
  ALTER TABLE "call_logs" ADD CONSTRAINT "call_logs_follow_up_has_due"
    CHECK ("status" <> 'follow_up_required' OR "follow_up_due" IS NOT NULL);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "call_logs_org_code_idx" ON "call_logs" ("org_id","code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "call_logs_org_idx" ON "call_logs" ("org_id","branch_id","status");
--> statement-breakpoint
-- The follow-up queue's read (`GET /call-center/follow-ups`): open follow-ups
-- due on or before a date, oldest due first. Partial on `deleted_at`, the same
-- predicate the query carries.
CREATE INDEX IF NOT EXISTS "call_logs_follow_up_idx" ON "call_logs" ("org_id","status","follow_up_due") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "call_logs_started_idx" ON "call_logs" ("org_id","started_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "call_logs_customer_idx" ON "call_logs" ("org_id","customer_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "call_logs_agent_idx" ON "call_logs" ("org_id","agent_id");
--> statement-breakpoint
-- RLS, written out literally rather than in a loop, because
-- `tools/docs/check.mjs` reads these statements as text. The same three
-- policies as 0026: tenant isolation permissive (platform sees all, everyone
-- else only their own org), branch narrowing restrictive, and `self` — a
-- customer on the portal — denied outright. Who rang the workshop, from which
-- number, and what the agent wrote about it is the workshop's record, not the
-- caller's.
ALTER TABLE "call_logs" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "call_logs" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "call_logs" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "call_logs" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "call_logs" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER call_logs_bump_version BEFORE UPDATE ON "call_logs"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
