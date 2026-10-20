-- A posted journal entry cannot be edited or erased (OC-01).
--
-- What was already here, and what was not. `drizzle/0031` added the half of
-- this that is about *arithmetic*: `journal_lines_balanced`, a deferred
-- constraint trigger that refuses a commit where an entry's debit lines do not
-- sum to its credit lines. `drizzle/0048` added `journal_entries_source_uniq`,
-- so one business event cannot be posted twice. Neither of them refuses a
-- change that keeps the books balanced:
--
--   update journal_lines set account_code = '6000', account_id = …
--    where journal_entry_id = …;
--
-- moves revenue into expenses on a posted entry and balances perfectly, and
--
--   delete from journal_lines where journal_entry_id = …;
--   delete from journal_entries where id = …;
--
-- removes a posted entry and its lines together, leaving every remaining entry
-- balanced and every uniqueness rule satisfied. The seeded chart of accounts
-- keeps the balances the deleted entry moved, so the trial balance still foots
-- and no longer has the entry that explains it. Nothing in the application does
-- either of these — `src/accounting/posting.ts` is the only writer of these two
-- tables and it only INSERTs, and `grep` finds no UPDATE or DELETE of them in
-- `src/`, `scripts/` or the routes — which is exactly the position the audit
-- log was in before `drizzle/0011`: true of today's code, and true only because
-- of today's code.
--
-- So the rule the ledger is supposed to have is now the database's: a *posted*
-- entry and its lines are append-only, and a correction is a new, reversing
-- entry. That is already how the application corrects the ledger —
-- `accounting/credit-effects.ts` posts Dr revenue / Dr VAT against Cr
-- receivables for a credit note rather than touching the invoice's original
-- entry — so this freezes the practice rather than changing it.
--
-- INSERT is refused too, not only UPDATE and DELETE. A balanced pair of *new*
-- lines added to a posted entry — Dr 100 to one account, Cr 100 to another —
-- changes the accounts and amounts that entry reports while leaving
-- `journal_lines_balanced` perfectly satisfied, because the deferred check sees
-- only the balanced final state. Freezing UPDATE and DELETE while leaving that
-- open would make "a posted entry is final" untrue in the one way that is
-- hardest to spot on a report. So all three are refused, which means the
-- posting path has to write its lines before the entry is posted: see
-- `postJournalEntry` in src/accounting/posting.ts, which now inserts the header
-- as a draft, inserts the lines, and marks it posted last. That ordering is
-- load-bearing, and `ledger-immutability.test.ts` pins it.
--
-- Scoped to `status = 'posted'`, not to every row. A draft entry is work in
-- progress: it is edited, and `journal_lines_balanced` is the rule that governs
-- it. Only the exact string `'posted'` is frozen, so an entry at `'draft'`
-- (the column default) or `'unposted'` (what the seed fixtures carry) stays
-- editable, and the draft → posted transition itself is still permitted — it is
-- an UPDATE whose OLD row is not yet posted.
--
-- Row-level, not statement-level. `drizzle/0011` moved the audit log's refusal
-- to FOR EACH STATEMENT because a row trigger cannot fire for rows RLS hides,
-- so a tamper attempt outside a tenant context looked like a success. The
-- answer cannot be the same here: these tables have rows that may legitimately
-- change, so the refusal has to read the row to decide, and only a row trigger
-- gets one. The gap 0011 closed does not open here either — a row the caller
-- cannot see is a row the caller cannot change, because RLS filters it out
-- before the UPDATE or DELETE reaches it; the statement affects nothing and
-- alters nothing. TRUNCATE is the real hole in a row-level rule, and it is
-- closed separately below.
--
-- `SET app.scope = 'platform'` on `journal_line_is_immutable`, for the same
-- reason and with the same safety argument as `journal_entry_balanced` in 0031:
-- a trigger function runs under the invoker's RLS view, and the line's parent
-- entry is a different row in a different table. `r_branch` on journal_entries
-- hides an entry in another branch, so a branch-scoped caller's lookup would
-- find no parent, conclude "not posted", and be allowed to delete a line of a
-- posted entry it cannot see. The function raises the scope for its own body
-- only (PostgreSQL restores a function-level SET when the function returns,
-- whether it returns or raises), reads one row's status, and hands nothing to
-- the caller. `org_id` stays in the predicate as a second fence.
-- `journal_entry_is_immutable` needs no such raise: it reads OLD.status, which
-- PostgreSQL hands it.
--
-- What this closes off, deliberately. `drizzle/0048` reads a soft-deleted entry
-- as "no longer posted" — `journal_entries_source_uniq` and `alreadyPosted` in
-- accounting/posting.ts both filter `deleted_at IS NULL` — so on paper a
-- business event could be re-posted after its first entry was reversed out by
-- setting `deleted_at`. No code does that (`postOnce` returns null and the
-- document's status machine refuses the second transition), and after this
-- migration no code can: soft-deleting a posted entry is an UPDATE of a posted
-- entry. That branch of 0048's predicate is now unreachable for a posted entry,
-- and a future task that wants to re-post a corrected event has to post a
-- reversing entry and then a fresh one under a new source id, rather than
-- blanking the first. Said here so it reads as a decision rather than as
-- something nobody noticed.
--
-- No report over existing data, unlike 0031 and 0048. This migration adds no
-- constraint that history could already violate — it only refuses future
-- statements.
--
-- Error code `42501` (insufficient_privilege) and the wording follow
-- `audit_log_is_immutable` from 0001: this is a refusal of permission, not a
-- failed check. `app.ts` maps only 23505 and 23503 to an HTTP status, so on the
-- (impossible) API path this surfaces as a 500, which is the right answer for
-- "no caller does this".

-- ──────────────────────────────────────────── journal_entries: posted is final
CREATE OR REPLACE FUNCTION journal_entry_is_immutable() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog
AS $$
BEGIN
  IF OLD.status = 'posted' THEN
    RAISE EXCEPTION
      'journal entry % is posted: % is not permitted. Correct it by posting a reversing entry.',
      OLD.code, TG_OP
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  -- A draft entry is ordinary data: hand it back and let the rest of the
  -- triggers on this table (bump_version) run.
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
-- Two triggers rather than one `BEFORE UPDATE OR DELETE`, so `pg_trigger` names
-- which operation is refused and the pair reads like 0011's.
CREATE TRIGGER journal_entries_no_update_posted BEFORE UPDATE ON "journal_entries"
  FOR EACH ROW EXECUTE FUNCTION journal_entry_is_immutable();
--> statement-breakpoint
CREATE TRIGGER journal_entries_no_delete_posted BEFORE DELETE ON "journal_entries"
  FOR EACH ROW EXECUTE FUNCTION journal_entry_is_immutable();
--> statement-breakpoint

-- ──────────────────────────────── journal_lines: a posted entry's lines, too
--
-- Both ends of a write are checked. Freezing the line's current entry is the
-- obvious half; the other half is that a line must not arrive *in* a posted
-- entry either — by being inserted there, or by being moved there — because
-- that changes what a posted entry says just as much.
-- `journal_lines_balanced` would catch a move in most cases, since it
-- unbalances both entries, but not one that happens to balance, and it never
-- catches an inserted balanced pair at all. "It would usually fail anyway" is
-- not the rule.
--
-- A line whose `journal_entry_id` names no row is permitted: there is no posted
-- entry to protect, and `journal_lines_balanced` still governs its arithmetic.
-- (The test suites write such orphan lines deliberately, to exercise the
-- balance rule without a header.)
CREATE OR REPLACE FUNCTION journal_line_is_immutable() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog
  SET app.scope = 'platform'
AS $$
DECLARE
  posted_code text;
BEGIN
  -- The entry the line is leaving: its own, on UPDATE and DELETE. `OLD` is
  -- unassigned on INSERT, so it is only read where PostgreSQL assigns it.
  IF TG_OP <> 'INSERT' THEN
    SELECT code INTO posted_code
      FROM public.journal_entries
     WHERE org_id = OLD.org_id AND id = OLD.journal_entry_id AND status = 'posted';
  END IF;

  -- The entry the line is arriving in: on INSERT always, and on an UPDATE that
  -- moves it. Nested rather than one `AND` chain, because `NEW` is unassigned
  -- in a DELETE trigger and SQL does not promise to stop evaluating a
  -- conjunction once a term is false.
  IF posted_code IS NULL AND TG_OP <> 'DELETE' THEN
    IF TG_OP = 'INSERT'
       OR OLD.org_id IS DISTINCT FROM NEW.org_id
       OR OLD.journal_entry_id IS DISTINCT FROM NEW.journal_entry_id THEN
      SELECT code INTO posted_code
        FROM public.journal_entries
       WHERE org_id = NEW.org_id AND id = NEW.journal_entry_id AND status = 'posted';
    END IF;
  END IF;

  IF posted_code IS NOT NULL THEN
    RAISE EXCEPTION
      'journal entry % is posted: % of its lines is not permitted. Correct it by posting a reversing entry.',
      posted_code, TG_OP
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER journal_lines_no_insert_posted BEFORE INSERT ON "journal_lines"
  FOR EACH ROW EXECUTE FUNCTION journal_line_is_immutable();
--> statement-breakpoint
CREATE TRIGGER journal_lines_no_update_posted BEFORE UPDATE ON "journal_lines"
  FOR EACH ROW EXECUTE FUNCTION journal_line_is_immutable();
--> statement-breakpoint
CREATE TRIGGER journal_lines_no_delete_posted BEFORE DELETE ON "journal_lines"
  FOR EACH ROW EXECUTE FUNCTION journal_line_is_immutable();
--> statement-breakpoint

-- ────────────────────────────────────────────────────────────── TRUNCATE
--
-- TRUNCATE is neither an UPDATE nor a DELETE and produces no row for a row
-- trigger to see, so it would empty both tables past everything above — the
-- same hole 0011 closed on the audit log. It cannot be narrowed to drafts
-- either: TRUNCATE takes the whole table or nothing. So it is refused outright
-- on both tables. Nothing truncates them (`drop database` is how the test
-- harness and the restore drill start over, and `pg_restore` recreates rather
-- than truncates), so there is no caller to break.
CREATE OR REPLACE FUNCTION ledger_truncate_is_refused() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog
AS $$
BEGIN
  RAISE EXCEPTION
    '% holds posted accounting entries: TRUNCATE is not permitted.', TG_TABLE_NAME
    USING ERRCODE = 'insufficient_privilege';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER journal_entries_no_truncate BEFORE TRUNCATE ON "journal_entries"
  FOR EACH STATEMENT EXECUTE FUNCTION ledger_truncate_is_refused();
--> statement-breakpoint
CREATE TRIGGER journal_lines_no_truncate BEFORE TRUNCATE ON "journal_lines"
  FOR EACH STATEMENT EXECUTE FUNCTION ledger_truncate_is_refused();
