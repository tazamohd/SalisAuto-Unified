-- Customer-approval link: review fixes (PR #72 follow-up).
--
-- Two narrow grants, both on the restrictive `r_external` policy that 0065
-- put on every RLS table (deny-by-default for scope `external`) and 0068
-- opened for the public approval principals. Nothing else changes: `p_tenant`,
-- `r_branch` and `r_self` still apply on both tables.
--
-- 1. `approval_links` — the reminder worker's discovery read.
--    The worker has to find due links across every tenant before it knows any
--    org, and forced RLS returned nothing to it (it ran with no context at
--    all). It now discovers under a dedicated principal: scope `external`,
--    user id `approval-reminder-job`, set only by
--    `jobs/approval-link-reminders.ts`. Like the 0068 principals it cannot be
--    carried by a request — `app.user_id` comes from the principal, and a
--    signed-in principal's user id is a ULID. The grant is USING only: the
--    WITH CHECK keeps 0068's predicate, so the discovery context can read link
--    rows and write none. It reads no other table — every other `r_external`
--    still denies it — and each candidate is then processed under its own
--    org's tenant context.
--
-- 2. `declined_jobs` — lines a customer deselects on the approval page.
--    A customer `approve` with a partial line selection now records each
--    deselected line in `declined_jobs`, the same record a staff per-line
--    decline writes, so the follow-up workflow sees it. That insert runs under
--    the public approval principal (`public-approval`), which 0065 denied on
--    this table. `p_tenant` and `r_branch` still pin it to the link's own org
--    and branch.

DROP POLICY IF EXISTS r_external ON "approval_links";
--> statement-breakpoint
CREATE POLICY r_external ON "approval_links" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external' OR app_user() IN ('public-approval', 'public-approval-lookup', 'approval-reminder-job'))
  WITH CHECK (app_scope() <> 'external' OR app_user() = 'public-approval');
--> statement-breakpoint
DROP POLICY IF EXISTS r_external ON "declined_jobs";
--> statement-breakpoint
CREATE POLICY r_external ON "declined_jobs" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external' OR app_user() = 'public-approval')
  WITH CHECK (app_scope() <> 'external' OR app_user() = 'public-approval');
