-- ADR-009 follow-up 4: the money and stock references that were still held
-- by a single-column key.
--
-- `0141` and `0142` gave the references that had NO foreign key at all the
-- composite, tenant-scoped shape ADR-009 decided on. They did not touch the
-- references that already HAD a key — and a single-column
-- `x_id REFERENCES t (id)` is the weaker shape the ADR exists to rule out:
--
--   Foreign-key checks run as the table owner and ignore row-level security.
--   So `commission_lines.invoice_id REFERENCES invoices (id)` accepts an id
--   belonging to ANOTHER tenant, and a violation on it reveals whether that
--   id exists anywhere in the database — an existence oracle across the
--   tenant boundary, and the cross-tenant write itself.
--
-- That is not a hypothesis. Against a database migrated through `0186`, as
-- the non-owner role `salis_app` with `app.org_id` set to organization A,
-- an insert into `commission_lines` naming organization B's invoice was
-- ACCEPTED (`INSERT 0 1`). The same insert into `invoice_lines`, whose key
-- `0137` had already made composite, was REFUSED — and refused with the same
-- message a nonexistent id gets, so it leaks nothing either.
--
-- This migration converts the 29 of those references that carry MONEY or
-- STOCK: the amount owed, paid, credited, claimed or earned, or the quantity
-- of stock. Each becomes
--
--   FOREIGN KEY ("org_id", <ref>) REFERENCES <target> ("org_id", "id")
--     ON DELETE RESTRICT
--
-- which is same-tenant by construction. Every one of the 29 was already
-- ON DELETE RESTRICT, so no delete behaviour changes here; only the tenant
-- column enters the key.
--
-- The ownership references ADR-009 puts in Tier 2, and the config and
-- navigational ones below both tiers, are deliberately NOT in this file.
-- They are recorded in `SINGLE_COLUMN_TENANT_KEYS` in
-- `tests/fk-tenant-references.test.ts`, which fails on any addition.
--
-- ## NOT VALID, then VALIDATE
--
-- Every constraint is added NOT VALID, exactly as `0141` did: it binds new
-- writes immediately but does not walk the existing rows, because a
-- migration that VALIDATEs in the same breath as it adds fails on the first
-- orphan it meets — and these tables hold real money, so a migration that
-- cannot be applied is worse than one that leaves the back-fill to the
-- operator. The validation step belongs to the operator, once the orphan
-- report is clean.
--
-- An orphan here is a row naming a target row that does not exist, OR one
-- that belongs to a different organization. The second kind is new: it is
-- precisely what the old single-column key allowed, so it is what the report
-- is for. Repairing one is a decision about money and cannot be guessed at
-- by a migration — the row is either mis-tenanted (and belongs to the other
-- organization) or fabricated (and belongs to neither).
--
--   -- Orphan report: one row per (table, reference) that fails the new key.
--   select 'commission_lines.invoice_id' as ref, l.id
--     from commission_lines l
--     left join invoices t on t.org_id = l.org_id and t.id = l.invoice_id
--    where l.invoice_id is not null and t.id is null;
--   -- … the same left-join shape for each reference below. The full list is
--   -- in tests/fk-tenant-references.test.ts, which walks pg_constraint, and
--   -- that test also runs this very VALIDATE pass over seeded data.
--
--   -- Once every report is empty:
--   alter table commission_lines validate constraint commission_lines_invoice_fk;
--   -- … and so on for each constraint this file adds.
--
-- A fresh database (the test harness, CI) applies these before any data
-- exists, so nothing is ever invalid there; NOT VALID costs it nothing.
--
-- ## The unique targets
--
-- Postgres accepts only a unique constraint or index as a foreign-key
-- target, so each target table first gets `UNIQUE (org_id, id)`. `id` is
-- already the primary key, so this adds an index and no new uniqueness.
-- Seven of the eighteen targets already carry one: six from `0141`/`0142`,
-- and `debit_notes` as a plain unique index from `0051`.

--> statement-breakpoint

-- ── Unique targets ────────────────────────────────────────────────────────

DO $$ BEGIN
  ALTER TABLE "commission_rules" ADD CONSTRAINT "commission_rules_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_table THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

DO $$ BEGIN
  ALTER TABLE "credit_notes" ADD CONSTRAINT "credit_notes_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_table THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

DO $$ BEGIN
  ALTER TABLE "commission_lines" ADD CONSTRAINT "commission_lines_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_table THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

DO $$ BEGIN
  ALTER TABLE "invoice_lines" ADD CONSTRAINT "invoice_lines_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_table THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- `debit_notes` is not here: `drizzle/0051` already left it a unique index on
-- (org_id, id) (`debit_notes_org_id_id_idx`), which Postgres accepts as a
-- foreign-key target just as it accepts a constraint. Adding a second one
-- would be a redundant index on a table that takes writes.

DO $$ BEGIN
  ALTER TABLE "discount_codes" ADD CONSTRAINT "discount_codes_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_table THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

DO $$ BEGIN
  ALTER TABLE "fleet_contract_versions" ADD CONSTRAINT "fleet_contract_versions_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_table THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

DO $$ BEGIN
  ALTER TABLE "insurance_claims" ADD CONSTRAINT "insurance_claims_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_table THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

DO $$ BEGIN
  ALTER TABLE "loyalty_entries" ADD CONSTRAINT "loyalty_entries_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_table THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

DO $$ BEGIN
  ALTER TABLE "customer_part_warranties" ADD CONSTRAINT "customer_part_warranties_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_table THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

DO $$ BEGIN
  ALTER TABLE "repair_cases" ADD CONSTRAINT "repair_cases_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_table THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

DO $$ BEGIN
  ALTER TABLE "supplier_bills" ADD CONSTRAINT "supplier_bills_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_table THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- ── The conversions: drop the single-column key, add the composite ────────

-- commission_lines
-- commission_rule_id: the rule supplies the rate or fixed amount this line was computed from.
ALTER TABLE "commission_lines" DROP CONSTRAINT IF EXISTS "commission_lines_commission_rule_id_commission_rules_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "commission_lines" ADD CONSTRAINT "commission_lines_commission_rule_fk"
    FOREIGN KEY ("org_id","commission_rule_id") REFERENCES "public"."commission_rules"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- credit_note_id: the credit note a clawback line is taken from.
ALTER TABLE "commission_lines" DROP CONSTRAINT IF EXISTS "commission_lines_credit_note_id_credit_notes_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "commission_lines" ADD CONSTRAINT "commission_lines_credit_note_fk"
    FOREIGN KEY ("org_id","credit_note_id") REFERENCES "public"."credit_notes"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- employee_id: who is owed the amount.
ALTER TABLE "commission_lines" DROP CONSTRAINT IF EXISTS "commission_lines_employee_id_employees_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "commission_lines" ADD CONSTRAINT "commission_lines_employee_fk"
    FOREIGN KEY ("org_id","employee_id") REFERENCES "public"."employees"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- invoice_id: the invoice whose total is this line's base amount.
ALTER TABLE "commission_lines" DROP CONSTRAINT IF EXISTS "commission_lines_invoice_id_invoices_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "commission_lines" ADD CONSTRAINT "commission_lines_invoice_fk"
    FOREIGN KEY ("org_id","invoice_id") REFERENCES "public"."invoices"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- reverses_line_id: the line this one reverses, and whose amount it negates.
ALTER TABLE "commission_lines" DROP CONSTRAINT IF EXISTS "commission_lines_reverses_line_id_commission_lines_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "commission_lines" ADD CONSTRAINT "commission_lines_reverses_line_fk"
    FOREIGN KEY ("org_id","reverses_line_id") REFERENCES "public"."commission_lines"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- credit_note_lines
-- credit_note_id: a credit note's total is the sum of its lines; an orphan line is money in no document.
ALTER TABLE "credit_note_lines" DROP CONSTRAINT IF EXISTS "credit_note_lines_credit_note_id_fkey";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "credit_note_lines" ADD CONSTRAINT "credit_note_lines_credit_note_fk"
    FOREIGN KEY ("org_id","credit_note_id") REFERENCES "public"."credit_notes"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- invoice_line_id: the invoice line being credited, which supplies the amount.
ALTER TABLE "credit_note_lines" DROP CONSTRAINT IF EXISTS "credit_note_lines_invoice_line_id_fkey";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "credit_note_lines" ADD CONSTRAINT "credit_note_lines_invoice_line_fk"
    FOREIGN KEY ("org_id","invoice_line_id") REFERENCES "public"."invoice_lines"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- credit_note_refunds
-- credit_note_id: a refund against no credit note cannot be reconciled.
ALTER TABLE "credit_note_refunds" DROP CONSTRAINT IF EXISTS "credit_note_refunds_credit_note_id_fkey";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "credit_note_refunds" ADD CONSTRAINT "credit_note_refunds_credit_note_fk"
    FOREIGN KEY ("org_id","credit_note_id") REFERENCES "public"."credit_notes"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- credit_notes
-- invoice_id: the invoice the note reduces.
ALTER TABLE "credit_notes" DROP CONSTRAINT IF EXISTS "credit_notes_invoice_id_fkey";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "credit_notes" ADD CONSTRAINT "credit_notes_invoice_fk"
    FOREIGN KEY ("org_id","invoice_id") REFERENCES "public"."invoices"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- debit_note_lines
-- debit_note_id: a debit note's total is the sum of its lines.
ALTER TABLE "debit_note_lines" DROP CONSTRAINT IF EXISTS "debit_note_lines_debit_note_id_fkey";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "debit_note_lines" ADD CONSTRAINT "debit_note_lines_debit_note_fk"
    FOREIGN KEY ("org_id","debit_note_id") REFERENCES "public"."debit_notes"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- debit_note_payments
-- debit_note_id: a payment against no debit note cannot be reconciled.
ALTER TABLE "debit_note_payments" DROP CONSTRAINT IF EXISTS "debit_note_payments_debit_note_id_fkey";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "debit_note_payments" ADD CONSTRAINT "debit_note_payments_debit_note_fk"
    FOREIGN KEY ("org_id","debit_note_id") REFERENCES "public"."debit_notes"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- debit_notes
-- invoice_id: the invoice the note adds to.
ALTER TABLE "debit_notes" DROP CONSTRAINT IF EXISTS "debit_notes_invoice_id_fkey";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "debit_notes" ADD CONSTRAINT "debit_notes_invoice_fk"
    FOREIGN KEY ("org_id","invoice_id") REFERENCES "public"."invoices"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- discount_code_redemptions
-- discount_code_id: the code that set the discount taken off.
ALTER TABLE "discount_code_redemptions" DROP CONSTRAINT IF EXISTS "discount_code_redemptions_discount_code_id_discount_codes_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "discount_code_redemptions" ADD CONSTRAINT "discount_code_redemptions_discount_code_fk"
    FOREIGN KEY ("org_id","discount_code_id") REFERENCES "public"."discount_codes"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- estimates
-- discount_code_id: the code that set the discount in the approved total.
ALTER TABLE "estimates" DROP CONSTRAINT IF EXISTS "estimates_discount_code_id_discount_codes_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "estimates" ADD CONSTRAINT "estimates_discount_code_fk"
    FOREIGN KEY ("org_id","discount_code_id") REFERENCES "public"."discount_codes"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- fleet_contract_version_tiers
-- version_id: a contract version's pricing is the sum of its tiers.
ALTER TABLE "fleet_contract_version_tiers" DROP CONSTRAINT IF EXISTS "fleet_contract_version_tiers_version_id_fleet_contract_versions";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_contract_version_tiers" ADD CONSTRAINT "fleet_contract_version_tiers_version_fk"
    FOREIGN KEY ("org_id","version_id") REFERENCES "public"."fleet_contract_versions"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- insurance_claim_supplements
-- claim_id: a supplement's amount belongs to its claim.
ALTER TABLE "insurance_claim_supplements" DROP CONSTRAINT IF EXISTS "insurance_claim_supplements_claim_id_fkey";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurance_claim_supplements" ADD CONSTRAINT "insurance_claim_supplements_claim_fk"
    FOREIGN KEY ("org_id","claim_id") REFERENCES "public"."insurance_claims"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- insurance_repair_authorizations
-- claim_id: the authorized amount and the customer contribution belong to the claim.
ALTER TABLE "insurance_repair_authorizations" DROP CONSTRAINT IF EXISTS "insurance_repair_authorizations_claim_id_fkey";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurance_repair_authorizations" ADD CONSTRAINT "insurance_repair_authorizations_claim_fk"
    FOREIGN KEY ("org_id","claim_id") REFERENCES "public"."insurance_claims"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- invoices
-- discount_code_id: the code that set the discount charged.
ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoices_discount_code_id_discount_codes_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "invoices" ADD CONSTRAINT "invoices_discount_code_fk"
    FOREIGN KEY ("org_id","discount_code_id") REFERENCES "public"."discount_codes"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- loyalty_entries
-- customer_id: whose points balance the entry moves, which is a liability owed.
ALTER TABLE "loyalty_entries" DROP CONSTRAINT IF EXISTS "loyalty_entries_customer_id_customers_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loyalty_entries" ADD CONSTRAINT "loyalty_entries_customer_fk"
    FOREIGN KEY ("org_id","customer_id") REFERENCES "public"."customers"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- invoice_id: the invoice the points were earned on or spent against.
ALTER TABLE "loyalty_entries" DROP CONSTRAINT IF EXISTS "loyalty_entries_invoice_id_invoices_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loyalty_entries" ADD CONSTRAINT "loyalty_entries_invoice_fk"
    FOREIGN KEY ("org_id","invoice_id") REFERENCES "public"."invoices"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- reverses_entry_id: the entry this one reverses, and whose points it negates.
ALTER TABLE "loyalty_entries" DROP CONSTRAINT IF EXISTS "loyalty_entries_reverses_entry_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loyalty_entries" ADD CONSTRAINT "loyalty_entries_reverses_entry_fk"
    FOREIGN KEY ("org_id","reverses_entry_id") REFERENCES "public"."loyalty_entries"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- part_warranty_claims
-- part_warranty_id: the warranty the claimed and recovered amounts are taken against.
ALTER TABLE "part_warranty_claims" DROP CONSTRAINT IF EXISTS "part_warranty_claims_part_warranty_id_customer_part_warranties_";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "part_warranty_claims" ADD CONSTRAINT "part_warranty_claims_part_warranty_fk"
    FOREIGN KEY ("org_id","part_warranty_id") REFERENCES "public"."customer_part_warranties"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- supplier_id: who the recovery is claimed from.
ALTER TABLE "part_warranty_claims" DROP CONSTRAINT IF EXISTS "part_warranty_claims_supplier_id_suppliers_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "part_warranty_claims" ADD CONSTRAINT "part_warranty_claims_supplier_fk"
    FOREIGN KEY ("org_id","supplier_id") REFERENCES "public"."suppliers"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- reorder_rules
-- part_id: the part whose stock the reorder quantity replenishes.
ALTER TABLE "reorder_rules" DROP CONSTRAINT IF EXISTS "reorder_rules_part_id_parts_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "reorder_rules" ADD CONSTRAINT "reorder_rules_part_fk"
    FOREIGN KEY ("org_id","part_id") REFERENCES "public"."parts"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- repair_case_decisions
-- case_id: the decided amount belongs to its case.
ALTER TABLE "repair_case_decisions" DROP CONSTRAINT IF EXISTS "repair_case_decisions_case_id_repair_cases_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "repair_case_decisions" ADD CONSTRAINT "repair_case_decisions_case_fk"
    FOREIGN KEY ("org_id","case_id") REFERENCES "public"."repair_cases"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- repair_case_lines
-- case_id: a case's total is the sum of its lines.
ALTER TABLE "repair_case_lines" DROP CONSTRAINT IF EXISTS "repair_case_lines_case_id_repair_cases_id_fk";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "repair_case_lines" ADD CONSTRAINT "repair_case_lines_case_fk"
    FOREIGN KEY ("org_id","case_id") REFERENCES "public"."repair_cases"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- supplier_bill_payments
-- supplier_bill_id: a payment against no bill cannot be reconciled.
ALTER TABLE "supplier_bill_payments" DROP CONSTRAINT IF EXISTS "supplier_bill_payments_supplier_bill_id_fkey";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "supplier_bill_payments" ADD CONSTRAINT "supplier_bill_payments_supplier_bill_fk"
    FOREIGN KEY ("org_id","supplier_bill_id") REFERENCES "public"."supplier_bills"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- supplier_bills
-- purchase_order_id: the committed spend the bill draws down.
ALTER TABLE "supplier_bills" DROP CONSTRAINT IF EXISTS "supplier_bills_purchase_order_id_fkey";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "supplier_bills" ADD CONSTRAINT "supplier_bills_purchase_order_fk"
    FOREIGN KEY ("org_id","purchase_order_id") REFERENCES "public"."purchase_orders"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- supplier_id: who is being paid.
ALTER TABLE "supplier_bills" DROP CONSTRAINT IF EXISTS "supplier_bills_supplier_id_fkey";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "supplier_bills" ADD CONSTRAINT "supplier_bills_supplier_fk"
    FOREIGN KEY ("org_id","supplier_id") REFERENCES "public"."suppliers"("org_id","id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
