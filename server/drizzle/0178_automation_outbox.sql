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
-- its own. A row is `pending` until its evaluation finishes, then `done`. An
-- event whose evaluation keeps throwing is given up on after a bounded number
-- of recovery attempts and left `failed` with the reason in `last_error`, so
-- one poison event is not re-claimed on every tick forever. A `failed` row is
-- never deleted: it stays as the record that the event was due and what went
-- wrong — an operator-visible failure, not a silent loss.
--
-- `automation_runs.event_id` and the unique `(event_id, rule_id)` index make
-- redelivery idempotent per rule: a rule that already ran for an event cannot
-- run again, so a crash between a rule's action and the outbox mark
-- re-delivers the event and the index refuses the duplicate — the action is
-- not repeated.
--
-- RLS is the 0148/0150/0163 set in the InitPlan-safe form
-- (tests/rls-initplan.test.ts): `p_tenant` permissive; `r_branch`, `r_self`,
-- `r_external` restrictive. The table is org-keyed with a nullable branch
-- taken from the triggering principal, so `r_branch` passes on
-- `branch_id IS NULL` exactly as it does on every other org-level table.
-- DELETE is revoked from the application role in scripts/migrate.ts: an
-- outbox row is the record that an event was due, and re-queueing is a new
-- row, not the erasure of an old one.

CREATE TABLE "automation_events" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL,
  "branch_id" varchar(26),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamp with time zone,
  "version" integer DEFAULT 1 NOT NULL,
  "event" varchar(48) NOT NULL,
  "subject_id" varchar(64) NOT NULL,
  "status" varchar(12) DEFAULT 'pending' NOT NULL,
  "attempts" integer DEFAULT 0 NOT NULL,
  "claimed_until" timestamp with time zone,
  "last_error" text,
  CONSTRAINT "automation_events_status_check" CHECK (status in ('pending', 'done', 'failed'))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "automation_events" ADD CONSTRAINT "automation_events_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX "automation_events_due_idx" ON "automation_events" ("status", "created_at");
--> statement-breakpoint
CREATE INDEX "automation_events_org_created_idx" ON "automation_events" ("org_id", "created_at");
--> statement-breakpoint
-- The database bumps the version and stamps the update, as on every other
-- tenant table (0001): a claim, a close and a give-up each move the row, and
-- a hand-written UPDATE must not be able to leave a stale version behind.
CREATE TRIGGER automation_events_bump_version BEFORE UPDATE ON "automation_events"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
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
