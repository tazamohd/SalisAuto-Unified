-- Which book a journal entry belongs in.
--
-- Odoo makes the journal a record in its own right and a required choice on
-- every form. This product takes the half of that which is useful — an entry
-- can be grouped by book on a report — and drops the half that is not: nobody
-- is asked to pick one, because for a given source the answer is never in
-- doubt. `journalForSource` in packages/contract/src/entities/ledger.ts is the
-- single map from the `source` a posting already carries to one of five books,
-- and the posting gateway writes the column from it.
--
-- The default is `misc` and that is deliberate on two counts. It makes the
-- column addable to a table with rows in it without a rewrite pass, and it is
-- the right answer for an entry whose source this map has not been taught yet:
-- such an entry is grouped as "other" rather than silently as a sale.
--
-- The backfill below is the same map, in SQL, applied once to the entries that
-- predate the column. It is written as a CASE rather than a join against a
-- lookup table because there is no lookup table: the map lives in the contract
-- where both sides read it, and a second copy in the database would be a
-- second thing to keep in step. The copy here runs once and is then history.
--
--                              why the backfill turns a trigger off and on
--
-- `drizzle/0106` makes a posted entry immutable: `journal_entries_no_update_posted`
-- refuses ANY update to a row whose status is `posted`, which is almost every
-- row this backfill is for. That trigger is doing exactly its job — an entry's
-- figures must never move after it is posted — and this statement is the one
-- kind of update it should not be guarding: it writes a column that did not
-- exist when those entries were posted, and it touches no amount, no account,
-- no date and no status.
--
-- So the trigger is disabled for the length of the backfill and enabled again
-- immediately, inside the same migration and therefore the same transaction:
-- if anything here fails, the rollback restores the trigger with the rows
-- untouched, and there is no window in which another session sees the ledger
-- unguarded. `ALTER TABLE … DISABLE TRIGGER` needs the table's owner, which is
-- who migrations run as (`DATABASE_ADMIN_URL`); the application role cannot do
-- this, which is the point.
--
-- `bump_version` also fires, taking each backfilled entry to its next version.
-- That is accurate — the database did write to the row — and no caller reads a
-- journal entry's version.
--
-- No CHECK on the vocabulary. The five words are the contract's, the posting
-- gateway is the only writer, and a CHECK would mean this migration has to be
-- edited — a shipped migration, already applied — the first time a sixth book
-- is justified. `misc` absorbs anything unrecognised instead, which is the
-- behaviour the default already gives.

ALTER TABLE "journal_entries" ADD COLUMN IF NOT EXISTS "journal" varchar(16) DEFAULT 'misc' NOT NULL;
--> statement-breakpoint
ALTER TABLE "journal_entries" DISABLE TRIGGER "journal_entries_no_update_posted";
--> statement-breakpoint
UPDATE "journal_entries" SET "journal" = CASE "source"
    WHEN 'invoice' THEN 'sales'
    WHEN 'credit_note' THEN 'sales'
    WHEN 'debit_note' THEN 'sales'
    WHEN 'receipt' THEN 'bank'
    WHEN 'payment' THEN 'bank'
    WHEN 'gateway_payment' THEN 'bank'
    WHEN 'card_refund' THEN 'bank'
    WHEN 'supplier_bill' THEN 'purchase'
    WHEN 'supplier_bill_payment' THEN 'bank'
    WHEN 'supplier_bill_void' THEN 'purchase'
    WHEN 'goods_receipt' THEN 'purchase'
    WHEN 'expense' THEN 'purchase'
    WHEN 'expense_payment' THEN 'cash'
    ELSE 'misc'
  END
 WHERE "journal" = 'misc';
--> statement-breakpoint
ALTER TABLE "journal_entries" ENABLE TRIGGER "journal_entries_no_update_posted";
--> statement-breakpoint
-- The journal-by-book read: one book over a date range, in date order.
CREATE INDEX IF NOT EXISTS "journal_entries_journal_idx"
  ON "journal_entries" ("org_id","journal","entry_date");
