-- 0006_audit_log_immutability
--
-- Enforces immutability on identity_audit_log, same pattern as
-- 0001_journal_immutability_trigger (wallet_journal_lines).
-- Audit rows are append-only; corrections must add a new event row.
-- Closes security-review-s2 recommendation #6.

CREATE OR REPLACE FUNCTION identity_audit_log_immutable()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'identity_audit_log rows are immutable — append a new event instead';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER identity_audit_log_no_mutate
  BEFORE UPDATE OR DELETE ON identity_audit_log
  FOR EACH ROW EXECUTE FUNCTION identity_audit_log_immutable();
