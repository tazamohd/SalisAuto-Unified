-- 0002_journal_balanced_constraint
--
-- Enforces ADR-0002 invariant #1: every transaction posts journal lines
-- that sum to zero per currency. A DEFERRABLE INITIALLY DEFERRED constraint
-- trigger fires at COMMIT, so the service layer is free to build the lines
-- of a transaction across multiple statements within a single DB tx; the
-- check runs once at commit and rejects the whole tx if the invariant
-- doesn't hold.
--
-- For each tx_id touched in the transaction, asserts:
--   • count(lines) >= 2
--   • count(distinct currency) = 1   (ADR-0002 single-currency-per-tx)
--   • sum(±amount_minor) = 0          (debit positive, credit negative)
--
-- Second of the security-hardening triggers tracked in
-- `platform/docs/program-plan.md` plan DB-S1.5 (CRITICAL finding C-2).
-- Without this, "double-entry" is convention, not a property: a crash
-- mid-write, a buggy service, or a second writer can post an imbalanced
-- transaction and the DB will accept it.

CREATE OR REPLACE FUNCTION wallet_journal_balanced_check()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_count             integer;
  v_distinct_currency integer;
  v_signed_sum        bigint;
BEGIN
  SELECT COUNT(*),
         COUNT(DISTINCT currency),
         SUM(CASE direction WHEN 'debit' THEN amount_minor ELSE -amount_minor END)
    INTO v_count, v_distinct_currency, v_signed_sum
    FROM wallet_journal_lines
   WHERE tx_id = NEW.tx_id;

  IF v_count < 2 THEN
    RAISE EXCEPTION
      'wallet_journal_lines tx % must post at least 2 lines (found %)',
      NEW.tx_id, v_count
      USING ERRCODE = 'check_violation';
  END IF;

  IF v_distinct_currency <> 1 THEN
    RAISE EXCEPTION
      'wallet_journal_lines tx % must use a single currency (found % distinct)',
      NEW.tx_id, v_distinct_currency
      USING ERRCODE = 'check_violation';
  END IF;

  IF v_signed_sum <> 0 THEN
    RAISE EXCEPTION
      'wallet_journal_lines tx % is not balanced (signed sum = %)',
      NEW.tx_id, v_signed_sum
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER wallet_journal_balanced
  AFTER INSERT ON wallet_journal_lines
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION wallet_journal_balanced_check();
