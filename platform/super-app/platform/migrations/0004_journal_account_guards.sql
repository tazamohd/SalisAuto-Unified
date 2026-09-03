-- 0004_journal_account_guards
--
-- Closes security-lead CRITICAL finding C-4: a `wallet_journal_lines` row must
-- (a) carry the same currency as its target `wallet_accounts` row, and
-- (b) target an account that is not frozen. Both are enforced at the DB layer
-- by a BEFORE INSERT trigger that joins to the account row.
--
-- Why both checks live in the same trigger:
--   * They share the same single account-row lookup (one read, two asserts).
--   * They are both invariants between line and account state at write time;
--     neither can be expressed as a CHECK constraint because PG forbids
--     subqueries in CHECK clauses.
--
-- Why BEFORE INSERT and not deferred:
--   * Currency mismatch is detectable per-row at the moment of write; no
--     cross-line context is needed (unlike the sum-to-zero check in 0002).
--   * Frozen accounts must reject writes immediately so service code surfaces
--     the error to the operator before any other side-effects in the same tx.
--
-- Note on trigger ordering: PG fires row-level BEFORE INSERT triggers BEFORE
-- the FK constraint check, so a row with an unknown `account_id` could reach
-- this trigger and the SELECT will return NOT FOUND. We surface a clear error
-- rather than rely on the subsequent FK violation message.
--
-- Fourth and final security-hardening trigger from `platform/docs/program-plan.md`
-- plan DB-S1.5 (CRITICAL finding C-4). After this lands, the hard gate from
-- the security review fully clears.

CREATE OR REPLACE FUNCTION wallet_journal_account_guards()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_account_currency  varchar(3);
  v_account_frozen_at timestamptz;
BEGIN
  SELECT currency, frozen_at
    INTO v_account_currency, v_account_frozen_at
    FROM wallet_accounts
   WHERE id = NEW.account_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION
      'wallet_journal_lines.account_id % does not exist in wallet_accounts',
      NEW.account_id
      USING ERRCODE = 'foreign_key_violation';
  END IF;

  IF NEW.currency <> v_account_currency THEN
    RAISE EXCEPTION
      'wallet_journal_lines currency % does not match wallet_accounts.currency % for account %',
      NEW.currency, v_account_currency, NEW.account_id
      USING ERRCODE = 'check_violation';
  END IF;

  IF v_account_frozen_at IS NOT NULL THEN
    RAISE EXCEPTION
      'wallet_journal_lines may not post against frozen account % (frozen at %)',
      NEW.account_id, v_account_frozen_at
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER wallet_journal_lines_account_guards
  BEFORE INSERT ON wallet_journal_lines
  FOR EACH ROW EXECUTE FUNCTION wallet_journal_account_guards();
