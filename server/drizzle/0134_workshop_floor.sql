-- Workshop floor (CC-10) — the blocked-work list, the reception queue and the
-- waiting-room display.
--
-- Three tables and one policy change:
--
--   job_holds                 a job waiting on parts or on an approval no other
--                             row holds, with who is chasing it and since when
--   reception_queue_entries   the counter's waiting order: a walk-in, or an
--                             arrival for a booking, with a ticket number
--   waiting_room_displays     a revocable link to a public board for one branch
--   job_cards.r_external      opened for SELECT to the board's own principal
--
-- **No job-to-parts link is invented.** A purchase order names a supplier, not
-- a job card, so "waiting on parts" is recorded here rather than derived from a
-- join that does not exist. "Waiting on the customer's approval" is derived by
-- the route from the job's `sent` estimate and is not stored at all.
--
-- **One open hold per job per reason** (partial unique index). A second "parts"
-- hold on a job already waiting for parts would count the same wait twice.
--
-- **Ticket numbers count per branch per local day** and are unique there. The
-- route takes a transaction-scoped advisory lock on (org, branch, day) before
-- reading the next number, so two counters cannot hand out the same ticket;
-- the unique index is the backstop. **One live arrival per appointment**: a
-- booking that arrived twice is a double-tap, not two visitors.
--
-- **The display token is stored as its SHA-256 hash**, like
-- `approval_links.token_hash` (0072): a lobby screen's URL is a bearer
-- credential, and a database read must not recover it. A display has no
-- expiry — a board that goes dark at midnight is the failure a waiting room
-- notices first — so `revoked_at` is the control, and the public route refuses
-- a revoked link with the same 404 as an unknown one.
--
-- ### Who reads what, under `external`
--
-- The board is served to a browser with no session, like the approval page.
-- It runs as two server-built principals that are not forgeable from a
-- request — `app.user_id` comes from the principal, a signed-in principal's
-- user id is a ULID, and these two contain lowercase letters and hyphens, which
-- no ULID does. Only `routes/public-waiting-room.ts` constructs them:
--
--   public-waiting-room-lookup   finds the display row by hash before its org
--                                is known; sees `waiting_room_displays` only
--   public-waiting-room          the display's own org and branch; reads
--                                `job_cards` and `reception_queue_entries`
--
-- Both are read-only by policy, not by convention: every `r_external` below
-- keeps `WITH CHECK (app_scope() <> 'external')`, so an INSERT or UPDATE under
-- either is refused, and a separate restrictive `FOR DELETE` policy refuses a
-- DELETE (a `FOR ALL` policy's USING leg would otherwise admit one). A
-- supplier session keeps 0069's deny-by-default on all four tables.
--
-- RLS is row-level, so the board principal could in principle read any column
-- of a job card in its branch. What leaves the server is decided by the route,
-- which selects only `code` and `stage`, and by the contract's `.strict()`
-- `waitingRoomBoard`, which the route parses its own response through.
--
-- Every `app_*()` call is a scalar subquery, per 0078 / DEF-012, which
-- `tests/rls-initplan.test.ts` enforces.

CREATE TABLE IF NOT EXISTS "job_holds" (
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
	"reason" varchar(16) NOT NULL,
	"note" varchar(500),
	"owner_user_id" varchar(26),
	"raised_at" timestamp with time zone DEFAULT now() NOT NULL,
	"released_at" timestamp with time zone,
	"released_by" varchar(26),
	"release_note" varchar(500),
	CONSTRAINT "job_holds_reason_check" CHECK ("reason" IN ('parts','approval')),
	CONSTRAINT "job_holds_release_check" CHECK ("released_at" IS NULL OR "released_at" >= "raised_at")
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "job_holds" ADD CONSTRAINT "job_holds_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "job_holds" ADD CONSTRAINT "job_holds_job_card_id_job_cards_id_fk"
    FOREIGN KEY ("job_card_id") REFERENCES "public"."job_cards"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "job_holds_open_idx" ON "job_holds" USING btree ("org_id","job_card_id","reason") WHERE "job_holds"."released_at" is null and "job_holds"."deleted_at" is null;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "job_holds_job_idx" ON "job_holds" USING btree ("org_id","job_card_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "job_holds_org_idx" ON "job_holds" USING btree ("org_id","branch_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "reception_queue_entries" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"service_date" date NOT NULL,
	"ticket_number" integer NOT NULL,
	"source" varchar(16) NOT NULL,
	"appointment_id" varchar(26),
	"customer_id" varchar(26),
	"customer_name" varchar(200) NOT NULL,
	"phone" varchar(32),
	"vehicle_id" varchar(26),
	"vehicle_label" varchar(160),
	"plate" varchar(16),
	"reason" varchar(500),
	"status" varchar(16) DEFAULT 'waiting' NOT NULL,
	"arrived_at" timestamp with time zone DEFAULT now() NOT NULL,
	"called_at" timestamp with time zone,
	"served_at" timestamp with time zone,
	"left_at" timestamp with time zone,
	"job_card_id" varchar(26),
	CONSTRAINT "reception_queue_entries_source_check" CHECK ("source" IN ('walk_in','appointment')),
	CONSTRAINT "reception_queue_entries_status_check" CHECK ("status" IN ('waiting','called','served','left')),
	CONSTRAINT "reception_queue_entries_ticket_check" CHECK ("ticket_number" > 0),
	-- An arrival for a booking names it; a walk-in names none.
	CONSTRAINT "reception_queue_entries_source_appointment_check" CHECK (("source" = 'appointment') = ("appointment_id" IS NOT NULL))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "reception_queue_entries" ADD CONSTRAINT "reception_queue_entries_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "reception_queue_entries" ADD CONSTRAINT "reception_queue_entries_appointment_id_appointments_id_fk"
    FOREIGN KEY ("appointment_id") REFERENCES "public"."appointments"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "reception_queue_entries" ADD CONSTRAINT "reception_queue_entries_job_card_id_job_cards_id_fk"
    FOREIGN KEY ("job_card_id") REFERENCES "public"."job_cards"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "reception_queue_entries_ticket_idx" ON "reception_queue_entries" USING btree ("org_id","branch_id","service_date","ticket_number");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "reception_queue_entries_appointment_idx" ON "reception_queue_entries" USING btree ("org_id","appointment_id") WHERE "reception_queue_entries"."appointment_id" is not null and "reception_queue_entries"."deleted_at" is null;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "reception_queue_entries_day_idx" ON "reception_queue_entries" USING btree ("org_id","branch_id","service_date","status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "waiting_room_displays" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"label" varchar(80) NOT NULL,
	"token_hash" varchar(64) NOT NULL,
	"revoked_at" timestamp with time zone,
	"revoked_by" varchar(26),
	"revoke_reason" varchar(500),
	CONSTRAINT "waiting_room_displays_token_hash_check" CHECK ("token_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "waiting_room_displays_revoke_check" CHECK (("revoked_at" IS NULL) = ("revoke_reason" IS NULL))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "waiting_room_displays" ADD CONSTRAINT "waiting_room_displays_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Global, not per org: the lookup finds the row by hash before it knows the org.
CREATE UNIQUE INDEX IF NOT EXISTS "waiting_room_displays_token_idx" ON "waiting_room_displays" USING btree ("token_hash");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "waiting_room_displays_org_idx" ON "waiting_room_displays" USING btree ("org_id","branch_id");
--> statement-breakpoint

-- ── job_holds ────────────────────────────────────────────────────────────────
-- The gate-pass shape (0101): a technician (`own`) sees the holds on the jobs
-- `job_cards`' own `r_own` already gives them; a customer and a supplier see
-- none — a hold is the shop's internal note about its own floor.
ALTER TABLE "job_holds" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "job_holds" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "job_holds" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "job_holds" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_own ON "job_holds" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned') OR job_card_id IN (SELECT id FROM job_cards))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned') OR job_card_id IN (SELECT id FROM job_cards));
--> statement-breakpoint
CREATE POLICY r_self ON "job_holds" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "job_holds" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

-- ── reception_queue_entries ──────────────────────────────────────────────────
-- The counter's list: branch staff read and write it; a technician has no
-- business at the counter and a customer none in another customer's place in
-- the line. The board principal reads its own branch's tickets (the route
-- selects the number and the status, nothing else) and writes nothing.
ALTER TABLE "reception_queue_entries" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "reception_queue_entries" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "reception_queue_entries" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "reception_queue_entries" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_own ON "reception_queue_entries" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "reception_queue_entries" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "reception_queue_entries" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external' OR (SELECT app_user()) = 'public-waiting-room')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE POLICY r_external_delete ON "reception_queue_entries" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

-- ── waiting_room_displays ────────────────────────────────────────────────────
-- Managed by branch staff. The lookup principal is the one cross-tenant read:
-- by SHA-256 of a 256-bit token, so there is nothing to enumerate.
ALTER TABLE "waiting_room_displays" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "waiting_room_displays" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "waiting_room_displays" AS PERMISSIVE FOR ALL
  USING (
    (SELECT app_scope()) = 'platform'
    OR org_id = (SELECT app_org())
    OR ((SELECT app_scope()) = 'external' AND (SELECT app_user()) = 'public-waiting-room-lookup')
  )
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "waiting_room_displays" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id = (SELECT app_branch())
    OR (SELECT app_user()) = 'public-waiting-room-lookup'
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_own ON "waiting_room_displays" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "waiting_room_displays" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "waiting_room_displays" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external' OR (SELECT app_user()) = 'public-waiting-room-lookup')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE POLICY r_external_delete ON "waiting_room_displays" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

-- ── job_cards: the board reads code and stage ────────────────────────────────
-- 0069 gave `job_cards` the deny-by-default `app_scope() <> 'external' OR
-- (false)`. Restated with one reader added — the board principal, whose
-- `r_branch` (0001) still narrows it to the display's branch — and with the
-- write leg unchanged, plus a DELETE refusal for the reason given above.
DROP POLICY IF EXISTS r_external ON "job_cards";
--> statement-breakpoint
CREATE POLICY r_external ON "job_cards" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external' OR (SELECT app_user()) = 'public-waiting-room')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
DROP POLICY IF EXISTS r_external_delete ON "job_cards";
--> statement-breakpoint
CREATE POLICY r_external_delete ON "job_cards" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

CREATE TRIGGER job_holds_bump_version BEFORE UPDATE ON "job_holds"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TRIGGER reception_queue_entries_bump_version BEFORE UPDATE ON "reception_queue_entries"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TRIGGER waiting_room_displays_bump_version BEFORE UPDATE ON "waiting_room_displays"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
