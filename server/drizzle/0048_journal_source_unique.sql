-- One ledger posting per business event, enforced by PostgreSQL (DEF-009).
--
-- Replay protection for GL postings was application-level only: the source
-- document is taken FOR UPDATE, its status machine refuses a second
-- transition, and `alreadyPosted` / `postOnce` look for an existing entry
-- before writing. All three live in route code. A hand-written correction, a
-- repair script, or a future posting route that forgets the check could write
-- a second entry for the same invoice, payment or receipt — silently, and
-- permanently doubling its effect on every balance it touches.
--
-- Every writer posts at most once per (source, source_id): invoice, payment,
-- goods_receipt, credit_note, credit_note_refund, payroll_run, the two expense
-- events and the two insurance-claim events each name a distinct `source`, and
-- the id is that event's own row. So the rule is exact, not an approximation:
--
--   * Partial on `source IS NOT NULL` — manual journal entries (and the seeded
--     demo ledger) carry no source and are unconstrained.
--   * Partial on `deleted_at IS NULL` — a soft-deleted (reversed-out) entry no
--     longer counts, which is the same predicate `alreadyPosted` uses, so the
--     database and the application agree on what "already posted" means.
--   * Keyed on org_id first — ids are ULIDs and cannot collide across tenants,
--     but tenancy is part of every other uniqueness rule in this schema and
--     the planner can serve `alreadyPosted` from it.
--
-- Existing data is verified before the index is built, so a violation names the
-- rows instead of failing CREATE INDEX with a bare 23505. As in 0031, FORCE RLS
-- applies to a non-superuser migration owner, so the report raises app.scope to
-- 'platform' locally for its one aggregate and resets it straight after — a
-- report run under an unset scope would see zero rows and pass having checked
-- nothing. CREATE UNIQUE INDEX itself reads the heap directly; RLS does not
-- apply to it, so it is the real guard either way.
DO $$
DECLARE
  dup_count integer;
  sample text;
BEGIN
  PERFORM set_config('app.scope', 'platform', true);
  SELECT count(*),
         string_agg(org_id || '/' || source || '/' || source_id || ' x' || n, '; '
                    ORDER BY org_id, source, source_id)
    INTO dup_count, sample
    FROM (
      SELECT org_id, source, source_id, count(*) AS n
        FROM journal_entries
       WHERE source IS NOT NULL AND deleted_at IS NULL
       GROUP BY org_id, source, source_id
      HAVING count(*) > 1
    ) d;
  PERFORM set_config('app.scope', '', true);
  IF dup_count > 0 THEN
    RAISE EXCEPTION '0048: % business event(s) are posted to the ledger more than once and must be reversed first: %',
      dup_count, left(sample, 2000)
      USING ERRCODE = 'unique_violation';
  END IF;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX "journal_entries_source_uniq"
  ON "journal_entries" USING btree ("org_id", "source", "source_id")
  WHERE "source" IS NOT NULL AND "deleted_at" IS NULL;
