-- Two Batch-2 defects, one migration (DEF-005, DEF-004).
--
-- ─────────────────────────────────────────── DEF-005: the chart of accounts is org-level
--
-- The seed wrote every chart_of_accounts row with the main branch's branch_id.
-- chart_of_accounts carries the restrictive r_branch policy from 0001_rls.sql,
-- which admits a branch-scoped principal only to rows whose branch_id is NULL
-- or its own branch. So a manager of the second branch saw no account 1100,
-- and postJournalEntry — which reads the accounts under the caller's RLS —
-- refused every invoice issue and every payment with "no account 1100". A
-- branch cannot run its own till.
--
-- The chart is the organisation's, not a branch's: one set of books per legal
-- entity, one balance per account, and every branch posts into it
-- (journal_lines keep the branch, which is where branch reporting belongs).
-- The fix is the data, not the policy:
--
--   * r_branch stays. It already admits `branch_id IS NULL` for every scope,
--     so NULL is exactly "visible to every branch of this org". Dropping the
--     policy instead would have left branch-stamped rows that a later policy
--     or report would treat as branch-owned again.
--   * p_tenant stays. Org isolation is untouched: a manager of another org
--     still sees none of these rows.
--   * A CHECK keeps it that way, so a future seed, import or route cannot
--     quietly re-stamp an account with a branch and bring the defect back.
--
-- Consequence, deliberate: a branch-2 manager can now read org-wide account
-- balances, exactly as a main-branch manager already could.
--
-- FORCE RLS applies to the migrator too. In CI the migration owner is not a
-- superuser (see the note in 0029), so a plain UPDATE with app.scope unset
-- would match zero rows and "succeed" having done nothing — and the CHECK
-- below would then fail on the rows it could not see. The platform scope is
-- raised locally for the one UPDATE and reset straight after, so no later
-- migration in the same transaction inherits it. ADD CONSTRAINT's validation
-- scans the heap directly; RLS does not apply to it.
SELECT set_config('app.scope', 'platform', true);
--> statement-breakpoint
UPDATE chart_of_accounts SET branch_id = NULL WHERE branch_id IS NOT NULL;
--> statement-breakpoint
SELECT set_config('app.scope', '', true);
--> statement-breakpoint
ALTER TABLE chart_of_accounts
  ADD CONSTRAINT chart_of_accounts_org_level CHECK (branch_id IS NULL);
--> statement-breakpoint

-- ──────────────────────────── DEF-004: an approval code is bound to its estimate
--
-- Estimate-approval codes were issued as ordinary `sms` challenges and
-- verified by (phone, channel 'sms'), newest first. Three consequences:
--
--   * a code sent to sign estimate A signed estimate B for the same customer;
--   * an approval code could be spent on POST /auth/verify-otp (which matched
--     any channel) and a login code could sign an estimate;
--   * requesting a login code silently superseded a pending approval code.
--
-- The approval challenge now has its own row channel, `approval` (the column
-- is varchar(8); the transport still delivers it as an SMS), and names what
-- it is for: `purpose` ('estimate_approval') and `subject_id` (the estimate's
-- id). Verification selects by challenge id AND channel AND purpose AND
-- subject AND destination, so a code proves exactly one thing.
--
-- otp_challenges has no RLS (it is auth-plane material), so no scope dance is
-- needed here. The application role's column-level UPDATE grant from
-- scripts/migrate.ts covers only (attempts, verified_at): the new columns are
-- therefore not updatable by salis_app, and a challenge cannot be rebound to
-- another estimate after it is issued.
ALTER TABLE otp_challenges ADD COLUMN purpose varchar(32);
--> statement-breakpoint
ALTER TABLE otp_challenges ADD COLUMN subject_id varchar(26);
--> statement-breakpoint
-- A binding is all or nothing, and only an approval challenge carries one: a
-- login, reset or invite row with a purpose would be a row some verifier
-- might treat as bound when it is not.
ALTER TABLE otp_challenges
  ADD CONSTRAINT otp_challenges_binding CHECK (
    (purpose IS NULL AND subject_id IS NULL)
    OR (purpose IS NOT NULL AND subject_id IS NOT NULL AND channel = 'approval')
  );
--> statement-breakpoint
-- And the converse: an approval challenge without a binding is a free-floating
-- signature code, which is the defect itself.
ALTER TABLE otp_challenges
  ADD CONSTRAINT otp_challenges_approval_bound CHECK (channel <> 'approval' OR purpose IS NOT NULL);
--> statement-breakpoint
-- Before this migration an approval code and a login code were both unbound
-- `sms` rows and cannot be told apart. Expire the ones still in flight (the
-- TTL is ten minutes) so an approval code issued just before the deploy
-- cannot be spent as a login code just after it. A customer mid-login simply
-- requests another code.
UPDATE otp_challenges
   SET expires_at = now()
 WHERE channel = 'sms' AND verified_at IS NULL AND expires_at > now();
