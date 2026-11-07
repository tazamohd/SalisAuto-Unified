-- MVP-10 §5.1: a technician still cannot reject an assignment. `0116` widened
-- the wrong half of `job_cards.r_own`, and the half it widened is not the one
-- PostgreSQL consults.
--
-- ─── What 0116 got wrong ─────────────────────────────────────────────────
--
-- `POST /jobs/:id/assignment/respond` with `action: 'reject'` returns the job
-- to the unassigned pool by clearing `job_cards.assigned_tech_id` in the same
-- transaction as the rejection. 0116 saw that the NEW row then names no
-- technician, and added `OR assigned_tech_id IS NULL` to `r_own`'s WITH CHECK
-- so the clearing write would be accepted. It left USING untouched, and wrote
-- down that this grants nothing broader than it reads.
--
-- The reasoning was right and the placement was wrong. For a policy declared
-- `FOR ALL`, PostgreSQL applies the USING expression to the new row of an
-- UPDATE as well as to the existing one, and reports the refusal as *"new row
-- violates row-level security policy"* — which is why the error named the
-- clause 0116 had just widened and the fix looked as though it had landed. The
-- NEW row names no technician, so it matches no branch of USING unless the
-- caller created the card, and the write is refused `42501` while the route
-- answers 403. (In production every insert site sets `created_by`, so the
-- refusal there is `created_by <> app_user()`; the test fixture leaves it NULL,
-- which is the harder shape and the one the regression keeps.) Measured on this
-- schema, with the live policy, before changing anything:
--
--     real USING, WITH CHECK (true)   ->  ERROR  new row violates ... "r_own"
--     USING (true), real WITH CHECK   ->  UPDATE 1
--
-- ─── Why the recorded shape does not work either ─────────────────────────
--
-- MVP-10 §10.2 proposed splitting `r_own` into per-command policies — a SELECT
-- policy keeping unassigned work invisible, and an UPDATE policy whose USING
-- admits the assigned row and whose WITH CHECK admits the NULL. That was
-- written out here and measured, and it fails for the same reason one step
-- further along: an UPDATE needs read access to the row it is writing, so the
-- SELECT policy is applied to the new row too, and refuses it with
-- *"new row violates row-level security policy r_own_select"*. No arrangement
-- of per-command policies lets a narrow-scope caller produce a row that its own
-- read policy hides. The split is abandoned, not deferred.
--
-- ─── The clause that does work ───────────────────────────────────────────
--
-- The new row has to remain readable by the technician who made it, without the
-- rest of the pool becoming readable. One clause, in both halves of one policy:
--
--     OR (assigned_tech_id IS NULL AND updated_by = (SELECT app_user()))
--
-- A job card that names no technician belongs, for reading and writing, to
-- whoever last touched it. The release route sets `updated_by` to the caller in
-- the same UPDATE, so the row it produces satisfies the policy and comes back
-- through RETURNING; every other unassigned card carries somebody else's
-- `updated_by`, or none.
--
-- What it does not grant, each measured against this policy on this schema:
--
--   * The pool stays invisible. A card released by one technician is not
--     readable by another narrow-scope technician, and an UPDATE naming it
--     touches 0 rows -- they cannot grab work they never held.
--   * A card that was never assigned is invisible to every own-scope caller,
--     so a technician cannot take one from the pool by assigning it to
--     themselves.
--   * The clause is closed under legitimate access. The only way to hold
--     `updated_by = app_user()` on an unassigned card is to have written it,
--     which required passing USING on the row as it stood -- created by the
--     caller, assigned to the caller, or already released by the caller. There
--     is no first step that does not start from a row they could already see.
--   * A release that does not claim authorship is still refused: clearing
--     `assigned_tech_id` without setting `updated_by` raises the same `42501`
--     it does today. The route's write is the only shape that passes.
--   * Only one route can produce a NULL at all, which is what bounds the set of
--     rows the clause can ever admit. The generic `PATCH /jobs/:id` cannot:
--     `jobCardUpdate` is `jobCardCreate.partial()` and
--     `jobCardCreate.assignedTechId` is `ulid.optional()`, with no
--     `.nullable()` (`packages/contract/src/entities/jobCard.ts:131, 144`), so
--     a PATCH can reassign and never unassign. 0116 recorded this; it is
--     re-checked here because the clause now turns a NULL into read access, so
--     who may write one stopped being incidental.
--
-- ─── Two limits on that closure, stated rather than left to be inferred ──
--
-- **It is closed per scope, not per user.** `updated_by` records who wrote the
-- row, not the scope they held when they wrote it. Someone who touched an
-- unassigned card as an advisor, a front-desk clerk or a manager, and is later
-- moved to `technician`, keeps read and write on the cards still carrying their
-- id -- same organization, same branch, cards they personally handled, so
-- nothing new is disclosed, but it is outside the induction above. Fixtures are
-- the same shape: `scripts/seed.ts` and `scripts/uat-tenant.ts` stamp one
-- system id on every demo card and none is assigned, which is harmless only
-- because that id is not a login. A later task that wants closure independent
-- of scope history should give the release its own column (`released_by`,
-- written only by `/assignment/respond`) and key this clause on that instead.
--
-- **It reopens one write, and it is not a read.** A released card is visible to
-- the technician who released it, so `POST /jobs/:id/assign` now reaches it and
-- they can assign it back to themselves: `jobcards` for `technician` is `ve`,
-- which is what that route requires, and the per-garage role gate
-- (`workshop.expectedDurationRoles`) is unset in a stock garage. The sequence
-- reject-with-a-reason -> assign to self -> accept own offer is reachable with
-- no manager involved, and the history then reads "offered by Khalid to Khalid,
-- accepted" on top of a decline. That is the answer-authority question already
-- recorded open as MVP-10 §5.4 and §10 item 3 -- the same class as "the
-- technician who raised a change request can answer it themselves", which is
-- reachable today without this migration. This clause gives it a second route;
-- it does not create the class, and one owner decision closes both. Not guessed
-- at here: the narrowest fix, if the answer is to forbid it, is to refuse a
-- self-assignment in `POST /jobs/:id/assign` under the `own` / `assigned`
-- scopes, which leaves a manager who is also a technician alone.
--
-- Handing a released card to a *colleague* instead fails WITH CHECK and surfaces
-- as the generic 403 rather than a business sentence. Correct, and worth knowing
-- before reading it as a bug.
--
-- Unlike 0116's clause this one goes in USING as well as WITH CHECK, so the two
-- halves state the same rule -- which is what let the mistake hide for 30
-- migrations. It replaces 0116's bare `OR assigned_tech_id IS NULL` on the WITH
-- CHECK side. That is a narrowing, and INSERT is the only command it can reach:
-- 0116 recorded that the bare clause "adds nothing in practice" on INSERT,
-- because a narrow-scope creator already passes through
-- `created_by = (SELECT app_user())`, which the writer sets. An own-scope
-- INSERT that sets neither `created_by` nor `updated_by` and names no
-- technician was accepted before and is refused now; nothing in the server
-- writes one.
--
-- Every `app_*()` call is a scalar subquery, per 0078 / DEF-012 and
-- `tests/rls-initplan.test.ts`. `r_branch`, `r_self`, `r_external` and
-- `r_external_delete` are untouched, so the tenant, branch, portal and
-- deny-by-default answers are exactly what they were: each was dropped in turn
-- against the failing write and none of them was the refuser.
--
-- The regressions are in `tests/job-assignment-response.test.ts`: "returns the
-- job to the unassigned pool in the same transaction", which carried `it.fails`
-- while this defect stood and is a plain `it` again as of this migration, and a
-- `release clause` block that asserts the four properties above -- the three
-- reachable through the API as 404s for a second technician, and the refusal of
-- an unclaimed release as direct SQL under an own-scope context, because no
-- route can produce that statement. An argument in a migration comment is not
-- evidence; this file's own history is the reason to say so.

--> statement-breakpoint
DO $$ BEGIN
  DROP POLICY IF EXISTS r_own ON "job_cards";
EXCEPTION WHEN undefined_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  CREATE POLICY r_own ON "job_cards" AS RESTRICTIVE FOR ALL
    USING (
      (SELECT app_scope()) NOT IN ('own','assigned')
      OR created_by = (SELECT app_user())
      OR assigned_tech_id IN (SELECT id FROM technicians WHERE user_id = (SELECT app_user()))
      OR (assigned_tech_id IS NULL AND updated_by = (SELECT app_user()))
    )
    WITH CHECK (
      (SELECT app_scope()) NOT IN ('own','assigned')
      OR created_by = (SELECT app_user())
      OR assigned_tech_id IN (SELECT id FROM technicians WHERE user_id = (SELECT app_user()))
      OR (assigned_tech_id IS NULL AND updated_by = (SELECT app_user()))
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;
