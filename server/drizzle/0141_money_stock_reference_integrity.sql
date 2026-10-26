-- Tier 1 reference integrity: money and stock (ADR-009, MVP-09 / C027).
--
-- Every money document's lines, every payment, every ledger line and the
-- stock ledger itself were held together by application code alone: the
-- registry reported each of these references as INFERRED — a naming
-- convention with no constraint behind it. A line could outlive its
-- invoice, a payment could name an invoice that was never written, and a
-- movement could name a part that does not exist, and the database would
-- accept all three.
--
-- This migration gives each of them the composite, tenant-scoped foreign
-- key ADR-009 decided on:
--
--   FOREIGN KEY ("org_id", <ref>) REFERENCES <target> ("org_id", "id")
--     ON DELETE RESTRICT
--
-- `org_id` inside the key makes the reference same-tenant by construction:
-- a row in one organization can never point at another organization's row,
-- whatever a writer does, and the check can never confirm the existence of
-- a foreign tenant's id — the fact a cross-tenant 404 exists to hide. A
-- single-column key cannot promise either (foreign-key checks run as the
-- table owner and ignore row-level security). `ON DELETE RESTRICT` because
-- nothing is hard-deleted; it fires only on a purge, which is exactly when
-- it should.
--
-- It also converts the two single-column keys `drizzle/0024` left behind
-- (`parts_network_members.supplier_id`, `parts_network_quotations.request_id`)
-- to the composite shape, for the same reason.
--
-- ## NOT VALID, then VALIDATE
--
-- Every constraint is added NOT VALID: it binds new writes immediately but
-- does not walk the existing rows, because seed data and older writers were
-- never checked and a migration that VALIDATEs in the same breath as it
-- adds fails on the first orphan it meets. The validation step belongs to
-- the operator, once the orphan report is clean:
--
--   -- Orphan report: one row per (table, reference) that fails the new key.
--   select 'invoice_lines' as tbl, l.id
--     from invoice_lines l
--     left join invoices t on t.org_id = l.org_id and t.id = l.invoice_id
--    where t.id is null;
--   -- … the same left-join shape for every reference below; the full list
--   -- is in tests/fk-tenant-references.test.ts, which walks pg_constraint.
--
--   -- Once every report is empty:
--   alter table invoice_lines validate constraint invoice_lines_invoice_fk;
--   -- … and so on for each constraint this file adds.
--
-- A fresh database (the test harness, CI) applies these before any data
-- exists, so nothing is ever invalid there; NOT VALID costs it nothing.
--
-- ## The unique targets
--
-- Postgres accepts only a unique *constraint* as a foreign-key target, so
-- each target table first gets `UNIQUE (org_id, id)`. `id` is already the
-- primary key, so this adds an index and no new uniqueness.

--> statement-breakpoint

-- ── Unique targets (money & stock) ────────────────────────────────────────

ALTER TABLE "invoices" ADD CONSTRAINT "invoices_org_id_key" UNIQUE ("org_id","id");
--> statement-breakpoint
ALTER TABLE "estimates" ADD CONSTRAINT "estimates_org_id_key" UNIQUE ("org_id","id");
--> statement-breakpoint
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_org_id_key" UNIQUE ("org_id","id");
--> statement-breakpoint
ALTER TABLE "chart_of_accounts" ADD CONSTRAINT "chart_of_accounts_org_id_key" UNIQUE ("org_id","id");
--> statement-breakpoint
ALTER TABLE "payroll_runs" ADD CONSTRAINT "payroll_runs_org_id_key" UNIQUE ("org_id","id");
--> statement-breakpoint
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_org_id_key" UNIQUE ("org_id","id");
--> statement-breakpoint
ALTER TABLE "requisitions" ADD CONSTRAINT "requisitions_org_id_key" UNIQUE ("org_id","id");
--> statement-breakpoint
ALTER TABLE "loan_contracts" ADD CONSTRAINT "loan_contracts_org_id_key" UNIQUE ("org_id","id");
--> statement-breakpoint
ALTER TABLE "insurance_policies" ADD CONSTRAINT "insurance_policies_org_id_key" UNIQUE ("org_id","id");
--> statement-breakpoint
ALTER TABLE "parts" ADD CONSTRAINT "parts_org_id_key" UNIQUE ("org_id","id");
--> statement-breakpoint
ALTER TABLE "receipts" ADD CONSTRAINT "receipts_org_id_key" UNIQUE ("org_id","id");
--> statement-breakpoint
ALTER TABLE "canned_jobs" ADD CONSTRAINT "canned_jobs_org_id_key" UNIQUE ("org_id","id");
--> statement-breakpoint
ALTER TABLE "parts_network_quotations" ADD CONSTRAINT "parts_network_quotations_org_id_key" UNIQUE ("org_id","id");
--> statement-breakpoint
ALTER TABLE "parts_network_requests" ADD CONSTRAINT "parts_network_requests_org_id_key" UNIQUE ("org_id","id");
--> statement-breakpoint
ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_org_id_key" UNIQUE ("org_id","id");
--> statement-breakpoint

-- ── Billing documents: the invoice, its lines and its payments ────────────

-- An invoice's total is the sum of its lines; an orphan line is money in no
-- document. NOT NULL reference — a line without its invoice is nothing.
DO $$ BEGIN
  ALTER TABLE "invoice_lines" ADD CONSTRAINT "invoice_lines_invoice_fk"
    FOREIGN KEY ("org_id","invoice_id") REFERENCES "public"."invoices"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A payment against no invoice cannot be reconciled. Nullable in the model
-- (an unallocated payment), so MATCH SIMPLE skips the check only where
-- invoice_id itself is null.
DO $$ BEGIN
  ALTER TABLE "payments" ADD CONSTRAINT "payments_invoice_fk"
    FOREIGN KEY ("org_id","invoice_id") REFERENCES "public"."invoices"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The approved estimate is the invoice's authority to charge.
DO $$ BEGIN
  ALTER TABLE "invoices" ADD CONSTRAINT "invoices_estimate_fk"
    FOREIGN KEY ("org_id","estimate_id") REFERENCES "public"."estimates"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The approved total is the sum of the estimate's lines.
DO $$ BEGIN
  ALTER TABLE "estimate_lines" ADD CONSTRAINT "estimate_lines_estimate_fk"
    FOREIGN KEY ("org_id","estimate_id") REFERENCES "public"."estimates"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The declined value is taken from the estimate the customer said no to.
DO $$ BEGIN
  ALTER TABLE "declined_jobs" ADD CONSTRAINT "declined_jobs_estimate_fk"
    FOREIGN KEY ("org_id","estimate_id") REFERENCES "public"."estimates"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- ── The ledger ────────────────────────────────────────────────────────────

-- A ledger line outside its entry unbalances the books: the entry header's
-- debit/credit totals are the column sums of these lines, and
-- `journal_lines_balanced` (0031) is evaluated per entry.
DO $$ BEGIN
  ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_entry_fk"
    FOREIGN KEY ("org_id","journal_entry_id") REFERENCES "public"."journal_entries"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A line against no account posts money nowhere.
DO $$ BEGIN
  ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_account_fk"
    FOREIGN KEY ("org_id","account_id") REFERENCES "public"."chart_of_accounts"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- ── Payroll, procurement, lending, insurance ──────────────────────────────

-- A posted run's totals are frozen from its lines.
DO $$ BEGIN
  ALTER TABLE "payroll_lines" ADD CONSTRAINT "payroll_lines_run_fk"
    FOREIGN KEY ("org_id","payroll_run_id") REFERENCES "public"."payroll_runs"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- And each line pays one of this organization's employees (the employees
-- target constraint has existed since 0026).
DO $$ BEGIN
  ALTER TABLE "payroll_lines" ADD CONSTRAINT "payroll_lines_employee_fk"
    FOREIGN KEY ("org_id","employee_id") REFERENCES "public"."employees"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Committed spend: an order's lines are what was promised.
DO $$ BEGIN
  ALTER TABLE "purchase_order_lines" ADD CONSTRAINT "purchase_order_lines_po_fk"
    FOREIGN KEY ("org_id","purchase_order_id") REFERENCES "public"."purchase_orders"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "requisition_lines" ADD CONSTRAINT "requisition_lines_requisition_fk"
    FOREIGN KEY ("org_id","requisition_id") REFERENCES "public"."requisitions"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A repayment or a claim with no contract behind it is money owed to nobody.
DO $$ BEGIN
  ALTER TABLE "loan_repayments" ADD CONSTRAINT "loan_repayments_contract_fk"
    FOREIGN KEY ("org_id","loan_contract_id") REFERENCES "public"."loan_contracts"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurance_claims" ADD CONSTRAINT "insurance_claims_policy_fk"
    FOREIGN KEY ("org_id","policy_id") REFERENCES "public"."insurance_policies"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- ── Stock and catalogues ──────────────────────────────────────────────────

-- Stock on hand is the sum of movements; a movement naming no part breaks
-- the reconstruction.
DO $$ BEGIN
  ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_part_fk"
    FOREIGN KEY ("org_id","part_id") REFERENCES "public"."parts"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A template's lines price every job opened from it.
DO $$ BEGIN
  ALTER TABLE "canned_job_lines" ADD CONSTRAINT "canned_job_lines_canned_job_fk"
    FOREIGN KEY ("org_id","canned_job_id") REFERENCES "public"."canned_jobs"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- ── Bank reconciliation ───────────────────────────────────────────────────

-- A statement line matched to a receipt that does not exist is a
-- reconciliation of nothing (bank-match regression, DEF-088).
DO $$ BEGIN
  ALTER TABLE "bank_statements" ADD CONSTRAINT "bank_statements_receipt_fk"
    FOREIGN KEY ("org_id","matched_receipt_id") REFERENCES "public"."receipts"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- ── Parts network: composite conversions of the 0024 single-column keys ───

-- An order's price comes from the accepted quotation, and a quotation
-- belongs to its request; both were single-column keys in 0024, which
-- accept a foreign tenant's id. The quotation→request key is replaced
-- outright; the member→supplier key's ON DELETE SET NULL cannot survive
-- the conversion (a composite SET NULL would null `org_id` too), so it
-- becomes RESTRICT like everything here — with soft delete, that fires
-- only on a purge.
ALTER TABLE "parts_network_quotations" DROP CONSTRAINT IF EXISTS "parts_network_quotations_request_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "parts_network_quotations" ADD CONSTRAINT "parts_network_quotations_request_fk"
    FOREIGN KEY ("org_id","request_id") REFERENCES "public"."parts_network_requests"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
ALTER TABLE "parts_network_members" DROP CONSTRAINT IF EXISTS "parts_network_members_supplier_id_suppliers_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "parts_network_members" ADD CONSTRAINT "parts_network_members_supplier_fk"
    FOREIGN KEY ("org_id","supplier_id") REFERENCES "public"."suppliers"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "parts_network_orders" ADD CONSTRAINT "parts_network_orders_quotation_fk"
    FOREIGN KEY ("org_id","quotation_id") REFERENCES "public"."parts_network_quotations"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "parts_network_orders" ADD CONSTRAINT "parts_network_orders_request_fk"
    FOREIGN KEY ("org_id","request_id") REFERENCES "public"."parts_network_requests"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
