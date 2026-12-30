-- 0206 — the parts issued to a job follow the job (4.2.2).
--
-- `GET /jobs/:id/issued-parts` answers with the part requests that were issued
-- to one job card. `job_part_requests.r_own` (0135) let a technician read only
-- the requests they raised themselves, so when a job was reassigned after its
-- parts were handed over, the technician now doing the work was told that the
-- job had none, while the office saw the full list.
--
-- ─── What widens ──────────────────────────────────────────────────────────
--
-- Reading, by one clause: an `issued` request whose job card the caller can
-- read. The card is resolved under the caller's own row level security, so
-- "can read" is `job_cards`' answer and not a second copy of the rule. When the
-- job moves on, so does the access. A request that is still `requested` or
-- `approved`, or was `declined`, stays between its requester and the office.
--
-- ─── What does not ────────────────────────────────────────────────────────
--
-- Writing. `r_own` was one policy FOR ALL, so widening its USING would have let
-- a technician update another's request. It is split by command instead, and
-- INSERT, UPDATE and DELETE keep 0135's expressions word for word. Nothing here
-- relies on a write producing a row its author cannot read (the trap 0146
-- records): the read policy admits every row the write policies do.
--
-- `p_tenant`, `r_branch`, `r_self` and `r_external` are untouched and still
-- apply to every row. The table carries no price column.
--
-- Renumber at merge if another migration has taken 0206 by then.

DROP POLICY r_own ON "job_part_requests";
--> statement-breakpoint
CREATE POLICY r_own_select ON "job_part_requests" AS RESTRICTIVE FOR SELECT
  USING (
    (SELECT app_scope()) NOT IN ('own','assigned')
    OR requested_by = (SELECT app_user())
    OR (
      status = 'issued'
      AND job_card_id IN (SELECT id FROM job_cards WHERE deleted_at IS NULL)
    )
  );
--> statement-breakpoint
CREATE POLICY r_own_insert ON "job_part_requests" AS RESTRICTIVE FOR INSERT
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('own','assigned')
    OR (
      requested_by = (SELECT app_user())
      AND job_card_id IN (SELECT id FROM job_cards WHERE deleted_at IS NULL)
    )
  );
--> statement-breakpoint
CREATE POLICY r_own_update ON "job_part_requests" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) NOT IN ('own','assigned') OR requested_by = (SELECT app_user()))
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('own','assigned')
    OR (
      requested_by = (SELECT app_user())
      AND job_card_id IN (SELECT id FROM job_cards WHERE deleted_at IS NULL)
    )
  );
--> statement-breakpoint
CREATE POLICY r_own_delete ON "job_part_requests" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('own','assigned') OR requested_by = (SELECT app_user()));
