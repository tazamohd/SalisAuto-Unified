-- Ledger invariants the database did not know about (S2-T9).
--
-- Two rules existed only in application code:
--
--   * An invoice is never paid beyond its total. `checkPayment` enforces it in
--     POST /invoices/:id/payments, after taking the invoice FOR UPDATE so two
--     concurrent payments cannot both pass against the same balance. A repair
--     query, a seed, or a future route that forgets either step writes
--     straight past it.
--   * A journal entry balances: its debit lines sum to its credit lines.
--     `checkJournalBalanced` runs in accounting/posting.ts before the lines are
--     inserted. A hand-written ledger correction does not run it.
--
-- Both are now also enforced by PostgreSQL. The application checks stay — they
-- are what turns a bad request into a 422 with a message; these fire only on a
-- bug or a hand-written statement, and on the API path a violation surfaces as
-- a 500 (app.ts maps 23505/23503 only), which is correct for "cannot happen".
--
-- A note on FORCE RLS and the reports below. Every tenant table is FORCE RLS,
-- so a migration owner that is not a superuser, running with app.scope unset,
-- SELECTs zero rows: a naive "check existing data" DO block would pass having
-- checked nothing. Each report therefore raises app.scope to 'platform' with
-- set_config(…, true) — local to the migration's transaction — and resets it
-- immediately after its one aggregate. The ADD CONSTRAINT … CHECK validation
-- is the real guard for invoices either way: it scans every heap row and RLS
-- does not apply to it. The reports exist so a failure names the rows.

-- ─────────────────────────────────────────────────── invoices: 0 ≤ paid ≤ total
--
-- No deleted_at filter: the CHECK covers every row, so the report does too.
-- The seed satisfies this (paid = total or 0; INV-2026-0142 carries 1,300 SAR
-- paid of 1,840 SAR). A fully paid invoice (paid = total) is allowed.
-- `invoices_paid_non_negative` is the other half of the same invariant: 0027
-- constrained payments but not the running total on the invoice.
DO $$
DECLARE
  bad_count integer;
  sample text;
BEGIN
  PERFORM set_config('app.scope', 'platform', true);
  SELECT count(*),
         string_agg(org_id || '/' || code || ' paid ' || paid_halalas || ' of ' || total_halalas,
                    '; ' ORDER BY org_id, code)
    INTO bad_count, sample
    FROM invoices
   WHERE paid_halalas > total_halalas OR paid_halalas < 0;
  PERFORM set_config('app.scope', '', true);
  IF bad_count > 0 THEN
    RAISE EXCEPTION '0031: % invoice(s) record paid outside 0..total and must be repaired first: %',
      bad_count, left(sample, 2000)
      USING ERRCODE = 'check_violation';
  END IF;
END $$;
--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_paid_non_negative" CHECK (paid_halalas >= 0);
--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_paid_within_total" CHECK (paid_halalas <= total_halalas);
--> statement-breakpoint

-- ─────────────────────────────────────────── journal entries: debits = credits
--
-- Existing data first. A constraint trigger does not validate rows that are
-- already there, so this report is the only check history gets. The seed
-- writes no journal_lines (only accounting/posting.ts does, after
-- checkJournalBalanced), so a fresh database passes trivially.
DO $$
DECLARE
  bad_count integer;
  sample text;
BEGIN
  PERFORM set_config('app.scope', 'platform', true);
  SELECT count(*), string_agg(org_id || '/' || journal_entry_id || ' D' || d || ' C' || c, '; ')
    INTO bad_count, sample
    FROM (
      SELECT org_id, journal_entry_id,
             sum(debit_halalas) AS d, sum(credit_halalas) AS c
        FROM journal_lines
       WHERE deleted_at IS NULL
       GROUP BY org_id, journal_entry_id
      HAVING sum(debit_halalas) <> sum(credit_halalas)
    ) unbalanced;
  PERFORM set_config('app.scope', '', true);
  IF bad_count > 0 THEN
    RAISE EXCEPTION '0031: % journal entr(y/ies) do not balance and must be repaired first: %',
      bad_count, left(sample, 2000)
      USING ERRCODE = 'check_violation';
  END IF;
END $$;
--> statement-breakpoint
-- Why a CONSTRAINT TRIGGER: a CHECK sees one row, and balance is a property of
-- the sibling rows together.
--
-- Why DEFERRABLE INITIALLY DEFERRED: a balanced entry is written as several
-- rows. posting.ts inserts them in one multi-row statement, but a hand-written
-- correction inserts one line per statement, and every intermediate state is
-- unbalanced. Deferred, the check runs at COMMIT against the finished entry.
-- `SET CONSTRAINTS journal_lines_balanced IMMEDIATE` still makes it per
-- statement for anyone who wants that.
--
-- Why `SET app.scope = 'platform'` on the function: a trigger function runs as
-- the invoker, under the invoker's RLS view. journal_lines carries r_branch,
-- which admits branch_id IS NULL rows to every branch — so a branch-scoped
-- writer could add a NULL-branch line to an entry whose other lines belong to
-- a branch it cannot see. Entry E holds D100 (branch NULL) and C100 (branch
-- B1); a caller scoped to B2 inserts C100 (branch NULL). What that caller can
-- see balances (D100 = C100); the ledger does not (D100 against C200).
-- SECURITY DEFINER would not reliably fix this — FORCE RLS applies to the
-- table owner unless it is a superuser — so the function raises the scope
-- itself, for its own body only: a function-level SET is restored by
-- PostgreSQL when the function returns, whether it returns or raises. This is
-- the one place on the request path the scope is raised, and it is safe for
-- the reason the rule against it exists to protect: the function reads one
-- aggregate, raises or returns NULL, and hands no row to the caller. It is a
-- trigger function, so it cannot be called directly. `org_id = …` is kept in
-- the predicate as a second fence, and it is what lets the aggregate use
-- journal_lines_entry_idx (org_id, journal_entry_id).
--
-- Why `deleted_at IS NULL`: reports (finance-reports.ts) sum only live lines,
-- so a soft-deleted line must not be able to unbalance what they read — and
-- soft-deleting every line of an entry together remains a balanced removal.
--
-- Concurrency needs no lock. Each committing transaction proves that the
-- committed base plus its own changes balance; the base was balanced, so its
-- own delta balances; a sum of balanced deltas balances. Two individually
-- unbalanced, complementary transactions cannot both pass: whichever checks
-- first cannot yet see the other.
--
-- Not constrained: journal_entries.debit_halalas / credit_halalas (the header
-- totals). 0015 notes the seed carries draft headers with no lines, and their
-- header figures have never been verified against anything.
CREATE OR REPLACE FUNCTION journal_entry_balanced() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog
  SET app.scope = 'platform'
AS $$
DECLARE
  -- The entries this row event can have unbalanced: the one a row left (a
  -- DELETE, or an UPDATE that moved it to another entry or org) and the one it
  -- is in now (INSERT/UPDATE). OLD and NEW are only read in the branch where
  -- PostgreSQL assigns them.
  orgs text[] := ARRAY[]::text[];
  entries text[] := ARRAY[]::text[];
  d numeric;
  c numeric;
BEGIN
  IF TG_OP = 'DELETE' THEN
    orgs := ARRAY[OLD.org_id];
    entries := ARRAY[OLD.journal_entry_id];
  ELSIF TG_OP = 'INSERT' THEN
    orgs := ARRAY[NEW.org_id];
    entries := ARRAY[NEW.journal_entry_id];
  ELSE
    orgs := ARRAY[NEW.org_id];
    entries := ARRAY[NEW.journal_entry_id];
    IF OLD.org_id IS DISTINCT FROM NEW.org_id
       OR OLD.journal_entry_id IS DISTINCT FROM NEW.journal_entry_id THEN
      orgs := orgs || OLD.org_id;
      entries := entries || OLD.journal_entry_id;
    END IF;
  END IF;

  FOR i IN 1..array_length(entries, 1) LOOP
    SELECT coalesce(sum(debit_halalas), 0), coalesce(sum(credit_halalas), 0)
      INTO d, c
      FROM public.journal_lines
     WHERE org_id = orgs[i]
       AND journal_entry_id = entries[i]
       AND deleted_at IS NULL;

    IF d <> c THEN
      RAISE EXCEPTION 'journal entry % does not balance: debits % <> credits %', entries[i], d, c
        USING ERRCODE = 'check_violation',
              CONSTRAINT = 'journal_lines_balanced',
              TABLE = 'journal_lines',
              SCHEMA = 'public';
    END IF;
  END LOOP;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER journal_lines_balanced
  AFTER INSERT OR UPDATE OR DELETE ON "journal_lines"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION journal_entry_balanced();
