-- GL-05: a technician requests more parts from the job.
--
-- The technician fitting a job asks for a part with a quantity and a reason;
-- an approver decides it; the storekeeper issues it through the inventory
-- ledger:
--
--   requested ──approve──▶ approved ──issue──▶ issued
--       └──────decline──▶ declined
--
-- ─── Who decides ──────────────────────────────────────────────────────────
--
-- The approver holds a role the organization lists under the org decision
-- `inventory.partRequestApproverRoles` (D-094); unset, nobody can approve, and
-- the route says so. The requester can never decide their own request: the
-- route refuses it, and `job_part_requests_independent_chk` refuses it again
-- at the row, so a direct write under the technician's own policy cannot
-- approve itself either.
--
-- ─── Issuing ──────────────────────────────────────────────────────────────
--
-- Issue is an `out` movement booked by `routes/inventory.ts`'s
-- `bookMovement` — the same row lock, stock rule, SOD check, ledger row and
-- audit entry as a counter issue. `movement_id` is that ledger row, and the
-- issued CHECK pins it, the part and the storekeeper to the `issued` state.
-- The request row is locked FOR UPDATE before the movement, so a retried or
-- concurrent issue finds the row already `issued` and books nothing.
--
-- ─── No prices ────────────────────────────────────────────────────────────
--
-- A technician reads this table. It carries no cost, price or margin column,
-- and must not grow one.
--
-- ─── Own scope ────────────────────────────────────────────────────────────
--
-- `r_own` narrows the own/assigned scopes to the caller's own requests
-- (`requested_by = app_user()`), the shape 0094 gives `job_time_entries`. Its
-- WITH CHECK also requires the job card to be one the caller can see — under
-- `own` that is `job_cards.r_own`'s answer, the jobs assigned to them — so a
-- technician cannot raise a request against somebody else's job by writing
-- the row directly. `self` and `external` are denied outright: no customer or
-- supplier reads a workshop's stock requests.
--
-- Same-org links are enforced in the writer: the job card is resolved under
-- the caller's RLS, so another tenant's job and a missing one are the same
-- 404. Every `app_*()` call is a scalar subquery, per 0078 / DEF-012.

CREATE TABLE IF NOT EXISTS "job_part_requests" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(32) NOT NULL,
	"job_card_id" varchar(26) NOT NULL,
	"job_code" varchar(32) NOT NULL,
	"vehicle_label" varchar(200),
	"technician_name" varchar(200) NOT NULL,
	"requested_by" varchar(26) NOT NULL,
	"description" varchar(200) NOT NULL,
	"part_sku" varchar(64),
	"qty" integer NOT NULL,
	"reason" varchar(500) NOT NULL,
	"status" varchar(16) DEFAULT 'requested' NOT NULL,
	"decided_by" varchar(26),
	"decided_at" timestamp with time zone,
	"decision_note" varchar(500),
	"issued_by" varchar(26),
	"issued_at" timestamp with time zone,
	"issued_part_id" varchar(26),
	"issued_part_sku" varchar(64),
	"movement_id" varchar(26),
	CONSTRAINT "job_part_requests_status_chk" CHECK (status IN ('requested','approved','declined','issued')),
	CONSTRAINT "job_part_requests_qty_chk" CHECK (qty > 0),
	-- Decided exactly when it has left `requested`, and by somebody named.
	CONSTRAINT "job_part_requests_decided_chk" CHECK (
		(status IN ('approved','declined','issued')) = (decided_by IS NOT NULL AND decided_at IS NOT NULL)
	),
	-- A decline always says why: the technician reads it on the job.
	CONSTRAINT "job_part_requests_declined_note_chk" CHECK (status <> 'declined' OR decision_note IS NOT NULL),
	-- Issued exactly when a storekeeper booked a ledger row against a part.
	CONSTRAINT "job_part_requests_issued_chk" CHECK (
		(status = 'issued') = (
			issued_by IS NOT NULL AND issued_at IS NOT NULL
			AND issued_part_id IS NOT NULL AND movement_id IS NOT NULL
		)
	),
	-- The requester never decides their own request.
	CONSTRAINT "job_part_requests_independent_chk" CHECK (decided_by IS NULL OR decided_by <> requested_by)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "job_part_requests" ADD CONSTRAINT "job_part_requests_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "job_part_requests" ADD CONSTRAINT "job_part_requests_job_card_id_job_cards_id_fk"
    FOREIGN KEY ("job_card_id") REFERENCES "public"."job_cards"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "job_part_requests_org_code_idx" ON "job_part_requests" USING btree ("org_id","code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "job_part_requests_job_idx" ON "job_part_requests" USING btree ("org_id","job_card_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "job_part_requests_requester_idx" ON "job_part_requests" USING btree ("org_id","requested_by");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "job_part_requests_open_idx" ON "job_part_requests" USING btree ("org_id","status")
  WHERE "job_part_requests"."status" in ('requested','approved') AND "job_part_requests"."deleted_at" is null;
--> statement-breakpoint
ALTER TABLE "job_part_requests" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "job_part_requests" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "job_part_requests" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "job_part_requests" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "job_part_requests" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_own ON "job_part_requests" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned') OR requested_by = (SELECT app_user()))
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('own','assigned')
    OR (
      requested_by = (SELECT app_user())
      AND job_card_id IN (SELECT id FROM job_cards WHERE deleted_at IS NULL)
    )
  );
--> statement-breakpoint
CREATE POLICY r_external ON "job_part_requests" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER job_part_requests_bump_version BEFORE UPDATE ON "job_part_requests"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
