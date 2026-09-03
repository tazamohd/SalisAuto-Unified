-- 0001_journal_immutability_trigger
--
-- Enforces ADR-0002 invariant #2: `wallet_journal_lines` are IMMUTABLE.
-- Corrections must post a NEW reversing transaction; UPDATE and DELETE
-- on this table raise an exception at the DB layer. This closes the gap
-- where the invariant was previously enforced only by service-layer
-- convention.
--
-- First of the security-hardening triggers tracked in
-- `platform/docs/program-plan.md` plan DB-S1.5 (CRITICAL finding C-1).

CREATE OR REPLACE FUNCTION wallet_journal_lines_immutable()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'wallet_journal_lines are immutable — post a reversal transaction instead';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER wallet_journal_lines_no_mutate
  BEFORE UPDATE OR DELETE ON wallet_journal_lines
  FOR EACH ROW EXECUTE FUNCTION wallet_journal_lines_immutable();
