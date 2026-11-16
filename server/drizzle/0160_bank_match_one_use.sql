-- One book entry settles at most one statement line, enforced by the database
-- (finance F2-10, review follow-up).
--
--                                                             what was missing
--
-- `0159` gave `bank_statements` two more book-side columns and the route
-- checked, inside the transaction that holds the statement line `FOR UPDATE`,
-- that the entry being named was not already reconciled somewhere else. That
-- check is correct for the case it was written for — two requests racing to
-- match **the same line** — and blind to the one that matters more: two
-- requests matching **two different lines** to the same payment. Each holds
-- its own line, neither can see the other's uncommitted row under READ
-- COMMITTED, and both commit. One booked movement then settles two bank
-- movements, which is exactly the arithmetic reconciliation exists to refuse.
--
-- The route now takes an advisory lock on the target id before it reads, which
-- serializes the two. This migration is the backstop underneath it, because an
-- advisory lock is a convention between writers: it holds only while every
-- writer remembers to take it, and the next route to touch these columns would
-- not know it had to.
--
--                                                                  why partial
--
-- Both columns arrived in `0159`, in this same release, so no deployed row
-- carries either value and the index cannot meet pre-existing data it would
-- have to reject. They are null on every line that is not reconciled to that
-- kind — the overwhelming majority — so the index is partial and costs
-- essentially nothing to maintain.
--
-- `deleted_at IS NULL` is part of the predicate so that the rule the database
-- enforces is the same rule the route reads: a soft-deleted statement line
-- releases the entry it had named, which is what the route's own check already
-- says by reading only live rows. The non-partial-on-delete indexes `0159`
-- created stay as they are: those serve the `restrict` foreign keys, which
-- have to look at deleted rows too.
--
--                                                   and not the receipt column
--
-- `matched_receipt_id` has existed since `0005` and carries values in deployed
-- tenants, where a pre-existing pair of lines pointing at one receipt would
-- abort this migration on upgrade — the same reasoning `0159` gives for not
-- putting a unique index behind the importer's duplicate check. That column
-- keeps the advisory lock and the route's read check, which is what it has
-- always had.
CREATE UNIQUE INDEX IF NOT EXISTS "bank_statements_matched_account_payment_uidx"
  ON "bank_statements" ("org_id","matched_account_payment_id")
  WHERE "matched_account_payment_id" IS NOT NULL AND "deleted_at" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "bank_statements_matched_journal_entry_uidx"
  ON "bank_statements" ("org_id","matched_journal_entry_id")
  WHERE "matched_journal_entry_id" IS NOT NULL AND "deleted_at" IS NULL;
