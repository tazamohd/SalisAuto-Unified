-- A payment may settle several invoices — Phase 2 of
-- docs/plans/FINANCE_ODOO_PARITY_PLAN.md.
--
-- Until now one payment settled one invoice: `POST /invoices/:id/payments`
-- took an amount and wrote one `payments` row against that invoice. A customer
-- who pays four invoices with one transfer had to be recorded as four
-- payments, each with the same bank reference, and a customer who pays SAR
-- 5,000 on account with nothing yet decided could not be recorded at all —
-- the money sat in the bank and nowhere in the books.
--
--                                              the row that already existed
--
-- `payments.invoice_id` has been NULLABLE since `0137` and its own comment in
-- `schema.ts` says why: "Nullable (an unallocated payment)". Nothing ever
-- wrote one. This migration is what makes that row writable rather than
-- inventing a parallel table for received money: a payment is a payment
-- whether or not its destination is known yet.
--
--   * `customer_id` — an unallocated payment has no invoice to read the
--     customer from, so it carries the customer itself. Nullable, because an
--     allocated payment reads it from the invoice as it always has, and
--     because a walk-in payer may not be a customer record.
--   * `allocated_halalas` — how much of this payment is applied to invoices.
--     The unallocated balance is `amount_halalas - allocated_halalas`, which
--     is one subtraction in one place (`unallocatedHalalas` in the contract)
--     rather than a sum over allocation rows that a paginated read could
--     under-count.
--
-- The CHECK below is safe to add to a populated table, which is the test this
-- phase applies to every constraint it writes: every existing `payments` row
-- has `invoice_id IS NOT NULL` and takes the new column's DEFAULT 0, so the
-- first branch holds for all of them and the ALTER validates without reading a
-- row that could fail. (An unallocated row written before this migration
-- would also pass, at allocated = 0; there are none.)
ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "customer_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "allocated_halalas" bigint DEFAULT 0 NOT NULL;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "payments" ADD CONSTRAINT "payments_allocated_check"
    CHECK (
      ("invoice_id" IS NOT NULL AND "allocated_halalas" = 0)
      OR ("invoice_id" IS NULL AND "allocated_halalas" >= 0 AND "allocated_halalas" <= "amount_halalas")
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The "money received, not yet applied" queue, which is the only list this
-- column exists to produce. Partial on the unallocated shape, so it indexes
-- the handful of rows that are open rather than every payment ever taken.
CREATE INDEX IF NOT EXISTS "payments_unallocated_idx"
  ON "payments" ("org_id","branch_id","paid_on")
  WHERE "invoice_id" IS NULL AND "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "payments_customer_idx"
  ON "payments" ("org_id","customer_id")
  WHERE "customer_id" IS NOT NULL AND "deleted_at" IS NULL;
--> statement-breakpoint
--                                                       the allocation row
--
-- One row per (received payment, invoice): this much of that money settled
-- this invoice, on this date, and the `payments` row that records the
-- settlement against the invoice is `settlement_payment_id`.
--
-- Why a settlement payment row at all, rather than this table being the
-- settlement: because `settleInvoice` in `routes/invoices.ts` is the single
-- writer of `invoices.paid_halalas`, `invoices.status`, the receipt and the
-- Dr-cash/Cr-receivables posting, and it writes a `payments` row as it does
-- so. An allocation that moved an invoice's paid total itself would be a
-- second writer of the one figure every receivables report reads. So an
-- allocation calls that function — with the counter account swapped from cash
-- to customer advances, because the cash arrived when the payment was
-- recorded and must not be recognised twice — and links the two rows here.
CREATE TABLE IF NOT EXISTS "payment_allocations" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"payment_id" varchar(26) NOT NULL,
	"invoice_id" varchar(26) NOT NULL,
	"settlement_payment_id" varchar(26) NOT NULL,
	"amount_halalas" bigint NOT NULL,
	"allocated_on" date NOT NULL,
	CONSTRAINT "payment_allocations_amount_check" CHECK ("amount_halalas" > 0),
	-- A payment cannot be allocated to itself, which is what a bug that passed
	-- the parent id where the settlement id belongs would produce — and it
	-- would read as a self-consistent row.
	CONSTRAINT "payment_allocations_distinct_check"
	  CHECK ("settlement_payment_id" <> "payment_id")
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The composite FK target on `payments`. `0137` gave `invoices` an
-- `invoices_org_id_key` so `invoice_lines` and `payments` could reference
-- (org_id, id); `payments` itself never needed one, because nothing referenced
-- a payment. An allocation does, so it gets one here. `id` is already the
-- primary key, so this index adds uniqueness that was already true and exists
-- only to be a referenceable target.
CREATE UNIQUE INDEX IF NOT EXISTS "payments_org_id_key" ON "payments" ("org_id","id");
--> statement-breakpoint
-- ADR-009 Tier 1, the composite form `0137` settled: an allocation names a
-- real payment and a real invoice in the same organization, and neither may be
-- deleted out from under it.
DO $$ BEGIN
  ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_payment_fk"
    FOREIGN KEY ("org_id","payment_id") REFERENCES "public"."payments"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_invoice_fk"
    FOREIGN KEY ("org_id","invoice_id") REFERENCES "public"."invoices"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- One allocation per (payment, invoice). A customer paying the same invoice
-- twice out of one payment is always a double allocation, never an intention:
-- the second attempt is a 409 from this index rather than a silent doubling of
-- what the invoice shows as paid. Allocating MORE later is done by raising the
-- one row's amount, which the route does not offer — a second slice of the
-- same payment to the same invoice is a correction, and corrections here are a
-- new allocation to a different invoice or a credit note.
CREATE UNIQUE INDEX IF NOT EXISTS "payment_allocations_payment_invoice_idx"
  ON "payment_allocations" ("org_id","payment_id","invoice_id")
  WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "payment_allocations_invoice_idx"
  ON "payment_allocations" ("org_id","invoice_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "payment_allocations_settlement_idx"
  ON "payment_allocations" ("org_id","settlement_payment_id");
--> statement-breakpoint
CREATE TRIGGER payment_allocations_bump_version BEFORE UPDATE ON "payment_allocations"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
--                                                            row security
--
-- The discipline since 0001/0010/0014, in the wrapped-call form 0078 settled
-- and 0086 applied everywhere: ENABLE + FORCE, `p_tenant` permissive,
-- `r_branch` restrictive, `r_self` denying a self-scoped login and
-- `r_external` denying supplier logins — how a customer's payment was split
-- across their invoices is the workshop's books, and no supplier portal has
-- business reading it. `tests/rls-initplan.test.ts` fails on a bare `app_*()`
-- call in a policy body, which is why every call is wrapped in a SELECT.
ALTER TABLE "payment_allocations" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "payment_allocations" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "payment_allocations" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "payment_allocations" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_self ON "payment_allocations" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "payment_allocations" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
