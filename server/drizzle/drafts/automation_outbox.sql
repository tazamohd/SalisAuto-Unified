-- DRAFT — not in meta/_journal.json, so `drizzle-kit migrate` does not run it.
--
-- Held back from the 2026-11-21 merge for two reasons, both recorded rather
-- than worked around:
--   1. It was numbered 0167 on a branch where the remote had already taken
--      0166 and 0167 (fleet_portal_scope, user_login_phones). Renumbering the
--      SQL is trivial; producing a correct drizzle snapshot chained onto the
--      remote's 0167 state is not something to hand-write, so promotion should
--      run `drizzle-kit generate` against the merged schema.
--   2. The worker it exists for, `recoverPending` in src/ai/automation.ts, is
--      not in the tree yet. The tables would be created and unused.
--
-- Promote by running drizzle-kit generate, then re-add the
-- `revoke delete on automation_events` grant line to scripts/migrate.ts; it
-- was removed from that file in the same merge, because revoking on a table no
-- migration creates would fail the deploy.
--
-- The automation outbox (AI3 durability).
--
-- Until now an automation event existed only in memory: the `onSend` hook
-- queued `automation.emit` fire-and-forget after the response, a crash
-- between response and evaluation lost the event with no run record, and
-- nothing ever revisited it. This migration gives every event a durable row
-- committed before the response that acknowledges the triggering write, plus
-- a lease-based recovery worker (src/ai/automation.ts `recoverPending`)
-- started beside the other interval jobs in src/app.ts.
--
-- `automation_events` is the outbox itself: one row per triggering write,
-- claimed with `FOR UPDATE SKIP LOCKED` and a `claimed_until` lease so two
-- API replicas cannot evaluate the same event and a crashed claim expires on
-- its own. `automation_runs.event_id` + the unique `(event_id, rule_id)`
-- index make redelivery idempotent per rule: a rule that already ran for an
-- event cannot run again, so a crash between a rule's action and the outbox
-- mark re-delivers the event and the unique index refuses the duplicate —
-- the action is not repeated.
--
-- RLS is the 0148/0150 set in the InitPlan-safe form (tests/rls-initplan):
-- `p_tenant` permissive; `r_branch`, `r_self`, `r_external` restrictive. The
-- table is org-keyed with no branch column, so `r_branch` passes on
-- `branch_id IS NULL` exactly as it does on every other org-level table.
-- DELETE is revoked from the application role in scripts/migrate.ts: an
-- outbox row is the record that an event was due, and re-queueing is a new
-- row, not the erasure of an old one.

CREATE TABLE "automation_events" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL,
  "branch_id" varchar(26),
  "event" varchar(48) NOT NULL,
  "subject_id" varchar(64) NOT NULL,
  "status" varchar(12) DEFAULT 'pending' NOT NULL,
  "attempts" integer DEFAULT 0 NOT NULL,
  "claimed_until" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "automation_events_status_check" CHECK (status in ('pending', 'done'))
);
--> statement-breakpoint
CREATE INDEX "automation_events_due_idx" ON "automation_events" ("status", "created_at");
--> statement-breakpoint
CREATE INDEX "automation_events_org_created_idx" ON "automation_events" ("org_id", "created_at");
--> statement-breakpoint
CREATE FUNCTION automation_events_touch_updated_at() RETURNS trigger
  LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER automation_events_touch BEFORE UPDATE ON "automation_events"
  FOR EACH ROW EXECUTE FUNCTION automation_events_touch_updated_at();
--> statement-breakpoint
ALTER TABLE "automation_events" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "automation_events" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "automation_events" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "automation_events" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "automation_events" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "automation_events" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
-- The dedupe key for redelivery: one run per (event, rule). Rows written
-- before the outbox (manual evaluations, dry runs) carry NULL and never
-- collide — Postgres unique indexes admit multiple NULLs.
ALTER TABLE "automation_runs" ADD COLUMN "event_id" varchar(26);
--> statement-breakpoint
CREATE UNIQUE INDEX "automation_runs_event_rule_idx" ON "automation_runs" ("event_id", "rule_id")
  WHERE "event_id" IS NOT NULL;
