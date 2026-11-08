-- The chart of accounts becomes writable — and the two columns a posting has
-- already read become permanently not.
--
-- Until now `accounting/coa` was read-only through the generic router, so an
-- organization's chart was whatever the seed left it. An accountant could not
-- open an account, which meant the five accounts `PROVISIONED_ACCOUNTS`
-- creates on first use were the only ones that had ever been added to a live
-- chart. Phase 1 of docs/plans/FINANCE_ODOO_PARITY_PLAN.md makes the
-- collection writable; this migration is the half of that which belongs in the
-- database rather than in the writer.
--
--                                              why code and type are frozen
--
-- `journal_lines` stores `account_code` beside `account_id`, denormalised, so
-- the ledger reads without a join. Re-coding an account therefore leaves every
-- historical line carrying a code that now means a different account. And
-- `chart_of_accounts.balance_halalas` holds a POSITIVE natural balance, placed
-- on the account's normal side by its class: the trial balance in
-- `routes/finance-reports.ts` and `DEBIT_POSITIVE` in
-- `accounting/posting.ts` both decide that side from `type`. Re-classing an
-- account from Assets to Liabilities moves its balance across the trial
-- balance without moving a single posting — the report changes, the ledger does
-- not, and the result still balances. That is the worst shape an accounting
-- error can take, so it is refused here and not only in the zod schema: the
-- schema guards one route, the trigger guards every path, including a hand-run
-- UPDATE in psql.
--
-- An account coded or classed by mistake is retired (soft-deleted) and
-- replaced. The route refuses to retire one that still carries a balance or
-- still has lines against it, so nothing is orphaned by that.
--
-- A soft delete is an UPDATE and must still pass, so the trigger compares the
-- two columns rather than refusing updates outright.

-- The class vocabulary, pinned — and pinned `NOT VALID`.
--
-- `accountType` in packages/contract says the same five words; this is the copy
-- the database holds, so a write that never passed through the contract still
-- cannot invent a sixth class that every report would then silently place on
-- the debit side. This one earns a constraint where a format rule would not: a
-- wrong class does not fail anything, it moves the account's balance to the
-- other side of the trial balance, which still balances.
--
-- `NOT VALID` because this migration runs against charts this code did not
-- create. A plain ADD CONSTRAINT scans the existing rows and aborts the whole
-- migration if any one of them disagrees — so a single tenant carrying an
-- oddly-cased class would block the deployment for everyone, and the operator
-- would get a bare 23514 naming a table rather than anything actionable.
-- NOT VALID checks every INSERT and UPDATE from here on and leaves the rows
-- already there alone. A grandfathered row is not hidden by this: it shows up
-- as an account the trial balance places oddly, which is the symptom it already
-- had. Validating it later is one `ALTER TABLE … VALIDATE CONSTRAINT` once the
-- data has been looked at.
DO $$ BEGIN
  ALTER TABLE "chart_of_accounts" ADD CONSTRAINT "chart_of_accounts_type_check"
    CHECK ("type" IN ('Assets','Liabilities','Equity','Revenue','Expense')) NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- There is deliberately NO constraint on the shape of `code`.
--
-- An earlier draft of this migration required `^[0-9]{3,8}$`, on the reasoning
-- that a bookkeeper works in numeric codes. That is a convention of the form,
-- not an invariant of the ledger, and asserting it here was wrong twice over:
--
--   · it rejected codes this repository's own fixtures already use
--     (`IMM-0A1B2C3D`, `T9-00000001`), which is how it was caught; and
--   · more seriously, ADD CONSTRAINT validates existing rows, so any live chart
--     using a sub-ledger code such as `1100-A` or `4000.01` — a convention real
--     charts genuinely use — would have failed this migration and blocked the
--     deployment.
--
-- What the ledger actually requires of a code is that it be unique within the
-- organization (`coa_org_code_idx`, since 0034) and that it never change once
-- written (the freeze trigger below, because `journal_lines.account_code`
-- denormalises it). Both of those are here. The format is left to
-- `accountCode` in packages/contract, which governs accounts opened through the
-- form: tighten what is new, grandfather what is already there.
--> statement-breakpoint
-- `SET search_path = pg_catalog`, as `drizzle/0106`'s ledger triggers do: a
-- trigger that enforces a ledger invariant must not resolve its own names
-- through whatever search_path the calling session happens to carry.
--
-- The message deliberately does NOT count the lines against the account.
-- `journal_lines` is FORCE RLS, so a count taken inside this trigger is
-- filtered by the caller's own context and could read zero while lines exist —
-- a refusal whose explanation contradicts itself. The rule does not depend on
-- the count anyway: the code is frozen whether or not anything has been posted
-- yet, because the next posting will reference it.
CREATE OR REPLACE FUNCTION chart_of_accounts_freeze_identity() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog
AS $$
BEGIN
  IF NEW.code IS DISTINCT FROM OLD.code THEN
    RAISE EXCEPTION 'An account code cannot be changed (%): journal lines reference an account by its code. Retire the account and open a new one.',
      OLD.code
      USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.type IS DISTINCT FROM OLD.type THEN
    RAISE EXCEPTION 'An account class cannot be changed from % to %: the balance would move across the trial balance without a posting. Retire the account and open a new one.',
      OLD.type, NEW.type
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS chart_of_accounts_freeze_identity ON "chart_of_accounts";
--> statement-breakpoint
CREATE TRIGGER chart_of_accounts_freeze_identity BEFORE UPDATE ON "chart_of_accounts"
  FOR EACH ROW EXECUTE FUNCTION chart_of_accounts_freeze_identity();
--> statement-breakpoint
-- The parent lookup the writer does on every create and re-parent, and the
-- cycle walk it runs to refuse an account becoming its own ancestor.
CREATE INDEX IF NOT EXISTS "chart_of_accounts_parent_idx"
  ON "chart_of_accounts" ("org_id","parent_id");
