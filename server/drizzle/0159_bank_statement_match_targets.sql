-- A bank statement line may be matched to a payment on account or to a journal
-- entry, not only to a receipt (finance F2-10).
--
--                                                     what was here before
--
-- `bank_statements` has had exactly one book-side column since `0005`:
-- `matched_receipt_id`, given a tenant-scoped composite foreign key to
-- `receipts (org_id, id)` by `0141`. That was enough while the only cash the
-- books recorded arrived as a receipt against an invoice. Phase 1 (`0153`,
-- `0157`) made two other things real:
--
--   * a **payment on account** (`account_payments`, `0153`) — money that
--     landed in the bank through the Register Payment wizard and has not been
--     applied to any invoice yet, so it has no receipt and never will until it
--     is reconciled against one. That is exactly the credit line an accountant
--     stares at on a statement;
--   * a **manual journal entry** (`0157`) and every other direct posting — a
--     bank fee, a standing order, a correction — which exists in the books
--     only as a `journal_entries` row.
--
-- Matching those to a statement line was impossible: the line could only be
-- flagged `matched` with no book entry named, which reads identically to "we
-- could not find it and gave up". So this migration adds the two missing
-- targets, each with the same tenant-scoped composite FK discipline the
-- receipt reference already has (ADR-009 Tier 1, the composite form `0137`
-- settled): a match names a row in the **same organization**, and that row
-- cannot be deleted out from under the reconciliation.
--
-- The FK targets both already exist and are not created here:
-- `journal_entries_org_id_key` (`0141`) and `account_payments_org_id_key`
-- (`0153`). The column is named `matched_account_payment_id`, not
-- `matched_payment_id`, because this database has a `payments` table too — the
-- payments that make up a receipt — and a reconciliation pointing at the wrong
-- one of those two would be a silent mis-statement rather than an error.
--
--                                       no `match_kind` column, on purpose
--
-- Which of the three a line was matched to is readable from which column is
-- set. A fourth column repeating it would be a second source of truth for one
-- fact, and the first bug would be a row whose `match_kind` says `payment`
-- while `matched_account_payment_id` is null. The route derives the kind on
-- read.
--
--                                            why this CHECK is safe to add
--
-- The constraint below is **validated**, not `NOT VALID`, and the reasoning
-- the top of `0147_chart_of_accounts_writable.sql` demands is this: the two
-- columns it constrains are created by THIS migration, in the two statements
-- immediately above it, with no DEFAULT. Every pre-existing row therefore has
-- `matched_account_payment_id IS NULL` and `matched_journal_entry_id IS NULL`
-- at the moment the ALTER runs, whatever else it holds, so the count of
-- non-null book-side references on an existing row is at most one — the
-- receipt — and the predicate `<= 1` holds for every row in every tenant
-- without reading anything that could fail. (A row with all three null is also
-- allowed and is the pre-existing "reconciled, no book entry" shape: a bank
-- fee a person ticked off. That shape stays legal; see the header of
-- `server/src/routes/bank.ts`.)
--
--                                                  no new RLS policies here
--
-- `bank_statements` is already a tenant table with its policies from `0001`
-- and the branch and self predicates the later migrations settled; this adds
-- columns to it and creates no table, so there is nothing new to protect and
-- no policy to copy. Every read and write below still goes through
-- `withTenant()`.
ALTER TABLE "bank_statements" ADD COLUMN IF NOT EXISTS "matched_account_payment_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "bank_statements" ADD COLUMN IF NOT EXISTS "matched_journal_entry_id" varchar(26);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "bank_statements" ADD CONSTRAINT "bank_statements_one_book_side_check"
    CHECK (
      (CASE WHEN "matched_receipt_id" IS NULL THEN 0 ELSE 1 END)
      + (CASE WHEN "matched_account_payment_id" IS NULL THEN 0 ELSE 1 END)
      + (CASE WHEN "matched_journal_entry_id" IS NULL THEN 0 ELSE 1 END)
      <= 1
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A matched line names a payment in its own organization, and that payment
-- cannot be deleted while a reconciliation points at it. `restrict`, as the
-- receipt reference has been since `0141`: a reconciliation of a row that no
-- longer exists is a reconciliation of nothing.
DO $$ BEGIN
  ALTER TABLE "bank_statements" ADD CONSTRAINT "bank_statements_account_payment_fk"
    FOREIGN KEY ("org_id","matched_account_payment_id") REFERENCES "public"."account_payments"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "bank_statements" ADD CONSTRAINT "bank_statements_journal_entry_fk"
    FOREIGN KEY ("org_id","matched_journal_entry_id") REFERENCES "public"."journal_entries"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The two indexes a `restrict` FK wants, so deleting a payment or an entry
-- does not scan every statement line the organization has ever imported.
-- Partial, because the overwhelming majority of lines reference neither.
CREATE INDEX IF NOT EXISTS "bank_statements_account_payment_idx"
  ON "bank_statements" ("org_id","matched_account_payment_id")
  WHERE "matched_account_payment_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "bank_statements_journal_entry_idx"
  ON "bank_statements" ("org_id","matched_journal_entry_id")
  WHERE "matched_journal_entry_id" IS NOT NULL;
--> statement-breakpoint
-- The match queue: the unmatched lines, oldest first, in the caller's branch.
-- `bank_statements_org_idx` is on (org_id, matched) and serves the count; this
-- one serves the ordered page the queue actually renders, and is partial on
-- the handful of rows that are still open rather than every line ever
-- imported.
CREATE INDEX IF NOT EXISTS "bank_statements_unmatched_idx"
  ON "bank_statements" ("org_id","branch_id","statement_date")
  WHERE "matched" = false AND "deleted_at" IS NULL;
--> statement-breakpoint
-- The CSV importer's duplicate check reads back the lines of the statement it
-- is about to write (same account, same date) and refuses a file that repeats
-- a line already held. There is deliberately **no unique index** to enforce
-- it: two genuinely identical lines on one day are a real thing a bank does
-- (two SAR 50 fees, two identical card settlements), and a unique index would
-- also have to be built over every row already in every tenant, where a
-- pre-existing duplicate would abort the migration. The check is the
-- importer's, row by row, with the line number in the refusal — the same
-- arrangement `routes/fuel-logs.ts` uses for a repeated fill.
CREATE INDEX IF NOT EXISTS "bank_statements_dedupe_idx"
  ON "bank_statements" ("org_id","bank_account","statement_date")
  WHERE "deleted_at" IS NULL;
