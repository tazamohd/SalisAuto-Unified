-- Payment terms on the invoice — Phase 2 of
-- docs/plans/FINANCE_ODOO_PARITY_PLAN.md.
--
--                                        what this migration does NOT add
--
-- It does not add `invoices.due_date`. The plan says Phase 2 adds it; the plan
-- is wrong. `due_date date NOT NULL` has been on the table since
-- `0000_init.sql`, and `supplier_bills.due_date` since pack S. Every invoice in
-- every tenant already has a due date, and the aging report that reads it works
-- today. What has never existed is the *reason* for the date: a term somebody
-- chose, recorded, and derived the date from. That is what this adds.
--
--                                              why the column is nullable
--
-- NULL means "the due date on this row was entered directly, not derived".
-- That is true of every invoice raised before this migration, and it is the
-- honest value for them. A `DEFAULT 'net_30'` would write a fact about history
-- that nobody recorded: it would claim the person who typed 28 July had chosen
-- thirty days, which may be false by a fortnight, and the screens would then
-- show a term beside a due date that does not match it. So old rows say
-- nothing, new rows say which of the three terms produced the date, and
-- `AccountsReceivable` renders the difference.
--
--                                             why there is no CHECK linking
--                                                   due_date to the term
--
-- The obvious constraint — "when a term is set, due_date must equal the
-- invoice's date plus the term's days" — is deliberately absent, and this is
-- the second time this phase has had to say so. A CHECK added to a populated
-- column is validated against every existing row at ALTER time, so a single
-- historical invoice that disagrees aborts the migration, and the deployment
-- with it, for that tenant. Phase 1 shipped exactly that mistake and had to
-- remove it; the top of `0146_chart_of_accounts_writable.sql` records it. The
-- derivation is therefore enforced where it can be enforced without claiming
-- anything about the past: in `dueDateFor` (packages/contract), called by the
-- one route that stamps the two columns together.
--
-- There is also no date column to anchor such a CHECK to. An invoice carries
-- `created_at` and `issued_at`, not an "invoice date", and a draft raised on
-- Monday and issued on Friday would satisfy or fail the constraint depending
-- on which of the two the constraint named — which is a product question, not
-- a database one. The route anchors the derivation on the day the term is
-- applied (the workshop's Riyadh calendar date) and says so.
--
-- The vocabulary IS pinned, because that costs nothing: three words, and a
-- fourth would be a silent product decision made by whoever wrote the UPDATE.
-- `NOT VALID` so the check applies to every write from now on without reading
-- 0 existing non-null rows (there are none — the column is new — but the form
-- matches 0146 and stays correct if this file is ever re-run against a
-- partially migrated database).
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "payment_term" varchar(16);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "invoices" ADD CONSTRAINT "invoices_payment_term_check"
    CHECK ("payment_term" IS NULL OR "payment_term" IN ('on_receipt','net_15','net_30')) NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- "Which invoices are on 30-day terms, and which were dated by hand?" is the
-- one question the column is read by on its own; everything else reads it
-- alongside a row already found by code or customer. Partial, because a NULL
-- term is the historical majority and indexing it would index most of the
-- table to answer nothing.
CREATE INDEX IF NOT EXISTS "invoices_payment_term_idx"
  ON "invoices" ("org_id","payment_term")
  WHERE "payment_term" IS NOT NULL;
