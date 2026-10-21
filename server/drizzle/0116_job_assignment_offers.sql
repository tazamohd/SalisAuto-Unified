-- CC-03: the technician accepts, rejects or asks for a change on an assigned
-- job (checklist W9 · N20).
--
-- Assigning a job becomes an offer. `POST /jobs/:id/assign` still writes
-- `job_cards.assigned_tech_id` — the board, the `assigned` data scope and the
-- technician's job list all key off that column, and none of them change — and
-- it now also files a row here in `offered`. The technician answers:
--
--   accepted           the work is theirs
--   rejected           with a reason; the job returns to the unassigned pool
--   change_requested   with what needs to change; the assigner answers or
--                      reassigns
--
-- ─── One live offer per job ──────────────────────────────────────────────
--
-- `job_assignment_offers_live_idx` is UNIQUE over `(org_id, job_card_id)`
-- where `superseded_at IS NULL`, so a reassignment cannot leave two offers
-- racing to be answered. Reassigning stamps `superseded_at` on the outgoing
-- offer; nothing is deleted, because "offered to Khalid, who could not take
-- it, then to Omar" is the history a supervisor asking why the car is still
-- here actually needs. That is also why this is a table and not two columns on
-- `job_cards`: columns hold the latest answer and lose the one before it.
--
-- ─── The reason is not optional ──────────────────────────────────────────
--
-- `job_assignment_offers_reason_chk` requires a non-blank reason for
-- `rejected` and `change_requested`. The contract rule
-- (`checkAssignmentResponse`) and the route refuse an empty one first, with a
-- sentence a technician can read; the CHECK is here so no path that skips them
-- can store a refusal nobody can act on. An acceptance needs no reason — the
-- acceptance is the answer.
--
-- `status = 'offered'` is the only state that may have no `responded_at`; the
-- check is one-directional on purpose, because answering a change request puts
-- the offer *back* to `offered` with the technician's `responded_at` still
-- recorded. `answer` and `answered_at` are written together or not at all.
--
-- ─── Own scope ───────────────────────────────────────────────────────────
--
-- `r_own` narrows the own/self/assigned scopes to `user_id = app_user()` — the
-- same shape 0094 gives `job_time_entries`, so a technician sees the offers
-- made to them and no one else's. `user_id` is nullable because
-- `technicians.user_id` is; a NULL never equals `app_user()`, so an offer to a
-- technician with no login is invisible to every narrow scope rather than
-- visible to all of them, and the respond route refuses it with "this account
-- is not linked to a technician record" instead of inventing an answer.
--
-- Every `app_*()` call is a scalar subquery, per 0078 / DEF-012, and every RLS
-- table carries `r_external` (deny by default), per 0069 / 0085.

CREATE TABLE "job_assignment_offers" (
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
	"job_code" varchar(32) NOT NULL,
	"technician_id" varchar(26) NOT NULL,
	"technician_name" varchar(200) NOT NULL,
	"user_id" varchar(26),
	"status" varchar(24) DEFAULT 'offered' NOT NULL,
	"reason" text,
	"responded_at" timestamp with time zone,
	"answer" text,
	"answered_at" timestamp with time zone,
	"offered_by" varchar(26) NOT NULL,
	"superseded_at" timestamp with time zone,
	CONSTRAINT "job_assignment_offers_status_chk" CHECK (status IN ('offered','accepted','rejected','change_requested')),
	CONSTRAINT "job_assignment_offers_reason_chk" CHECK (status NOT IN ('rejected','change_requested') OR btrim(COALESCE(reason, '')) <> ''),
	CONSTRAINT "job_assignment_offers_responded_chk" CHECK (status = 'offered' OR responded_at IS NOT NULL),
	CONSTRAINT "job_assignment_offers_answer_chk" CHECK ((answer IS NULL) = (answered_at IS NULL))
);--> statement-breakpoint
ALTER TABLE "job_assignment_offers" ADD CONSTRAINT "job_assignment_offers_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "job_assignment_offers_live_idx" ON "job_assignment_offers" USING btree ("org_id","job_card_id") WHERE "job_assignment_offers"."superseded_at" is null and "job_assignment_offers"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX "job_assignment_offers_job_idx" ON "job_assignment_offers" USING btree ("org_id","job_card_id");--> statement-breakpoint
CREATE INDEX "job_assignment_offers_tech_idx" ON "job_assignment_offers" USING btree ("org_id","technician_id","status");--> statement-breakpoint
CREATE INDEX "job_assignment_offers_user_idx" ON "job_assignment_offers" USING btree ("org_id","user_id");--> statement-breakpoint
CREATE INDEX "job_assignment_offers_org_idx" ON "job_assignment_offers" USING btree ("org_id","branch_id");--> statement-breakpoint
ALTER TABLE "job_assignment_offers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "job_assignment_offers" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY p_tenant ON "job_assignment_offers" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));--> statement-breakpoint
CREATE POLICY r_branch ON "job_assignment_offers" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "job_assignment_offers" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');--> statement-breakpoint
CREATE POLICY r_own ON "job_assignment_offers" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','self','assigned') OR user_id = (SELECT app_user()))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','self','assigned') OR user_id = (SELECT app_user()));--> statement-breakpoint
CREATE POLICY r_external ON "job_assignment_offers" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');--> statement-breakpoint
CREATE TRIGGER job_assignment_offers_bump_version BEFORE UPDATE ON "job_assignment_offers"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

-- ─── Why `job_cards`' own-scope policy is widened by one clause ───────────
--
-- A rejection returns the job to the unassigned pool by setting
-- `job_cards.assigned_tech_id` to NULL, and the technician doing the rejecting
-- is exactly the caller whose scope is narrowed by `r_own` (0014):
--
--     created_by = app_user()
--     OR assigned_tech_id IN (SELECT id FROM technicians WHERE user_id = app_user())
--
-- The USING half is satisfied — the row *is* theirs, which is how they could
-- load it at all — but the WITH CHECK half is evaluated against the NEW row,
-- whose `assigned_tech_id` is NULL and therefore matches neither branch. So the
-- very write the feature exists to make would have been refused by RLS, with a
-- 42501 rather than a rejected offer. Found while building this; the policy is
-- the thing that was wrong, not the feature.
--
-- One clause is added, to WITH CHECK only: a row that names *no* technician is
-- accepted. It grants nothing broader than it reads:
--
--   * USING is untouched, so a technician still only reaches rows already
--     theirs (or ones they created). They cannot unassign a job they cannot
--     see.
--   * The only path to a NULL is `POST /jobs/:id/assignment/respond` with
--     `action: 'reject'`, which requires a reason. The generic `PATCH /jobs/:id`
--     cannot reach it: `jobCardUpdate.assignedTechId` is `ulid.optional()`,
--     which has no null, so a PATCH can reassign but never unassign.
--   * On INSERT the clause adds nothing in practice: a narrow-scope creator
--     already passes through `created_by = app_user()`, which the writer sets.
--
-- Rewritten with scalar subqueries (0078 / DEF-012) while it is being replaced,
-- which is what `tests/rls-initplan.test.ts` asks of every policy.
DROP POLICY r_own ON "job_cards";
--> statement-breakpoint
CREATE POLICY r_own ON "job_cards" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('own','assigned')
    OR created_by = (SELECT app_user())
    OR assigned_tech_id IN (SELECT id FROM technicians WHERE user_id = (SELECT app_user()))
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('own','assigned')
    OR created_by = (SELECT app_user())
    OR assigned_tech_id IN (SELECT id FROM technicians WHERE user_id = (SELECT app_user()))
    OR assigned_tech_id IS NULL
  );
