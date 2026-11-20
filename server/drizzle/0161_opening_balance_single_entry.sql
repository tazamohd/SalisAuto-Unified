-- One opening-balance entry per tenant (MVP-27, pilot onboarding).
--
-- A pilot workshop's books are opened once, by `POST /accounting/opening-balances`
-- (`server/src/routes/opening-balances.ts`), with a single balanced journal entry
-- whose `source` is `opening_balance`. Every later posting — an invoice, a
-- payment, a goods receipt — is a new entry against the balances that opening
-- entry set.
--
-- Nothing before this migration stopped a second one. `journal_entries_source_uniq`
-- (0048) makes a posting unique on `(org_id, source, source_id)`, which is the
-- right rule for a document posting: one entry per invoice. An opening balance
-- has no document behind it, so `source_id` is freshly generated on each request
-- and the index would admit any number of them. Two opening entries would double
-- the cash, the receivable, the stock and the equity they name, and neither the
-- trial balance nor any screen could tell the two apart afterwards.
--
-- The predicate is the one the route checks in its transaction:
--   source = 'opening_balance' and not soft-deleted.
-- A soft-deleted entry is outside it for the same reason 0048's is: deleting a
-- draft is ordinary data, and the route refuses to open the books a second time
-- on its own read anyway. This index is the guarantee that survives a concurrent
-- second request, a hand-written INSERT, or a future route that forgets the
-- check.
--
-- No RLS change: `journal_entries` already carries the tenant policies from
-- 0001 and the branch-scope policy from later migrations, and an index is not a
-- policy. No column is added, so there is nothing for `schema.ts` to disagree
-- with beyond the index declaration it now carries.

CREATE UNIQUE INDEX IF NOT EXISTS journal_entries_opening_balance_uniq
  ON journal_entries (org_id)
  WHERE source = 'opening_balance' AND deleted_at IS NULL;
