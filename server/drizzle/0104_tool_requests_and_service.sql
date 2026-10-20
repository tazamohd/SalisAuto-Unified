-- Tools: request-and-approve, expected return dates, service intervals (GL-10).
--
-- Finishes the register 0046 started. Three things land here:
--
--   1. `workshop_tool_requests` — the ask-and-approve step before a checkout.
--      A technician who cannot be handed a tool at the counter asks for it,
--      and whoever runs the crib approves or refuses. The row IS the decision's
--      record, so `decided_at` / `decided_by` / `decision_note` are columns
--      rather than an audit-log lookup.
--   2. An expected return date, on the tool (the live promise) and on each
--      `workshop_tool_checkouts` row (the promise as it stood then). The log
--      can therefore answer "was this return late?" without joining anything.
--   3. A service interval per tool, with the last service and the next due
--      date. `calibration_due` is untouched: a calibration is a certificate
--      from outside, a service is work the shop does, and collapsing them
--      would lose the distinction the register already draws.
--
-- **The expected return date is nullable on purpose, and that is the whole
-- design of the late list.** A tool handed over the counter for ten minutes
-- has no date worth typing; a loan with no date is open-ended and can never be
-- late. Defaulting it to "today" would have every historical checkout appear
-- as overdue on the day a shop starts recording return dates, which is the
-- opposite of useful. A request, by contrast, requires the date — asking for a
-- tool is promising when it comes back (`packages/contract/src/entities/
-- workshop-tool.ts`, `toolRequestCreate`).
--
-- **The one-pending-request index is the queue's integrity.** (org, tool,
-- technician) is unique while `status = 'pending'`, so a technician cannot
-- stack five requests for the same spanner and no approver has to work out
-- which of them is live. It is partial on the status, not on `deleted_at`
-- alone, because a decided request must not block a later one: the same
-- technician asking again next month is a new request.
--
-- No CHECK ties `last_serviced_on` to `maintenance_due`. A crib that books its
-- next calibration visit for a fixed date the interval does not land on is
-- right and the arithmetic is not, so the stored date wins
-- (`packages/contract/src/rules/tools.ts`, `toolMaintenanceStanding`).
--
-- Policies follow 0085 / 0086 / 0103: tenant isolation permissive, branch
-- narrowing and the two narrow-scope denials restrictive, every `app_*()` call
-- a scalar subquery per 0078 / DEF-012 (`tests/rls-initplan.test.ts`). A
-- customer (`self`) and an unauthenticated intake caller (`external`) read no
-- tool request — a tool crib is nobody's business outside the workshop.

-- ─── workshop_tools: the live promise, and the service schedule ────────────
ALTER TABLE "workshop_tools" ADD COLUMN IF NOT EXISTS "maintenance_interval_days" integer;
--> statement-breakpoint
ALTER TABLE "workshop_tools" ADD COLUMN IF NOT EXISTS "last_serviced_on" date;
--> statement-breakpoint
ALTER TABLE "workshop_tools" ADD COLUMN IF NOT EXISTS "maintenance_due" date;
--> statement-breakpoint
ALTER TABLE "workshop_tools" ADD COLUMN IF NOT EXISTS "expected_return_on" date;
--> statement-breakpoint
-- Ten years is the ceiling the contract enforces too: a longer interval is a
-- typo (days entered as months), and a tool serviced less often than that is
-- not on a schedule — leave the interval null, which is the honest answer.
DO $$ BEGIN
  ALTER TABLE "workshop_tools" ADD CONSTRAINT "workshop_tools_maintenance_interval_check"
    CHECK ("maintenance_interval_days" IS NULL
           OR ("maintenance_interval_days" >= 1 AND "maintenance_interval_days" <= 3650));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The late-return list: checked-out tools with a promised date, soonest first.
CREATE INDEX IF NOT EXISTS "workshop_tools_expected_return_idx"
  ON "workshop_tools" USING btree ("org_id","expected_return_on")
  WHERE "workshop_tools"."status" = 'checked_out' AND "workshop_tools"."expected_return_on" is not null;
--> statement-breakpoint
-- The service reminder list: everything on a schedule, soonest due first.
CREATE INDEX IF NOT EXISTS "workshop_tools_maintenance_due_idx"
  ON "workshop_tools" USING btree ("org_id","maintenance_due")
  WHERE "workshop_tools"."maintenance_interval_days" is not null;
--> statement-breakpoint

-- ─── workshop_tool_checkouts: what was promised, and which request ─────────
-- Both nullable and added with no default: the table is append-only (0046
-- refuses UPDATE, DELETE and TRUNCATE by trigger), so a backfill is not
-- possible and would be a lie anyway — nothing recorded a return date before
-- today, and null is exactly "no date was promised".
ALTER TABLE "workshop_tool_checkouts" ADD COLUMN IF NOT EXISTS "expected_return_on" date;
--> statement-breakpoint
ALTER TABLE "workshop_tool_checkouts" ADD COLUMN IF NOT EXISTS "request_id" varchar(26);
--> statement-breakpoint

-- ─── workshop_tool_requests ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "workshop_tool_requests" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"tool_id" varchar(26) NOT NULL,
	"tool_code" varchar(16) NOT NULL,
	"tool_name" varchar(200) NOT NULL,
	"technician_id" varchar(26) NOT NULL,
	"technician_name" varchar(200) NOT NULL,
	"needed_from" date,
	"expected_return_on" date NOT NULL,
	"reason" varchar(500),
	"status" varchar(16) DEFAULT 'pending' NOT NULL,
	"decided_at" timestamp with time zone,
	"decided_by" varchar(26),
	"decision_note" varchar(500),
	"checkout_id" varchar(26),
	CONSTRAINT "workshop_tool_requests_status_check"
		CHECK ("status" IN ('pending','approved','rejected','cancelled','fulfilled')),
	-- A decision is a time and a decider together, or neither. A row claiming
	-- it was approved with nobody recorded as approving it is the one thing an
	-- approval record must not be able to say.
	CONSTRAINT "workshop_tool_requests_decision_check"
		CHECK (("status" = 'pending' AND "decided_at" IS NULL)
		       OR ("status" <> 'pending' AND "decided_at" IS NOT NULL)),
	-- Needed-from before the date it comes back, when both are given.
	CONSTRAINT "workshop_tool_requests_window_check"
		CHECK ("needed_from" IS NULL OR "needed_from" <= "expected_return_on")
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "workshop_tool_requests" ADD CONSTRAINT "workshop_tool_requests_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- One live ask per tool per technician.
CREATE UNIQUE INDEX IF NOT EXISTS "workshop_tool_requests_pending_idx"
  ON "workshop_tool_requests" USING btree ("org_id","tool_id","technician_id")
  WHERE "workshop_tool_requests"."status" = 'pending' AND "workshop_tool_requests"."deleted_at" is null;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "workshop_tool_requests_tool_idx"
  ON "workshop_tool_requests" USING btree ("org_id","tool_id","status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "workshop_tool_requests_queue_idx"
  ON "workshop_tool_requests" USING btree ("org_id","status","expected_return_on");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "workshop_tool_requests_org_idx"
  ON "workshop_tool_requests" USING btree ("org_id","branch_id");
--> statement-breakpoint

ALTER TABLE "workshop_tool_requests" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "workshop_tool_requests" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "workshop_tool_requests" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "workshop_tool_requests" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "workshop_tool_requests" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "workshop_tool_requests" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER workshop_tool_requests_bump_version BEFORE UPDATE ON "workshop_tool_requests"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
