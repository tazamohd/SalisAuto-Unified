-- Supplier bills and supplier-bill payments: accounts payable (BLK-013,
-- Batch 4 pack S).
--
-- Nothing in the schema recorded a supplier's tax invoice. A goods receipt
-- posts its net value to 2000 Accounts Payable and mints an id used only as
-- the journal source; an expense carries one gross figure and no VAT split.
-- So there was no bill to age, nothing to pay against, and the VAT return
-- reported input VAT as "not recorded". These two tables are that record.
--
-- ─────────────────────────────────────────────────────────── supplier_bills
--
-- code                     BILL-YYYY-NNNN from the per-org document sequence,
--                          allocated at draft creation like INV and CN (a
--                          voided draft leaves a gap in the series; the
--                          sequence never reuses a number).
-- supplier_bill_number     the SUPPLIER's own tax-invoice number. The partial
--                          unique index below is the duplicate-bill control:
--                          one live, non-void bill per (supplier, number),
--                          case-insensitive. Voiding a bill frees its number,
--                          so a mistaken entry can be re-recorded. The index
--                          name ends `_org_supplier_bill_number_idx`, which
--                          app.ts `uniqueViolationField` turns into a 409
--                          with field `supplierBillNumber`.
-- bill_date                the supplier tax invoice's date — the input-VAT
--                          tax point the VAT return sums by.
-- purchase_order_id        optional link to the order whose goods receipts
--                          already credited 2000 with the received net value.
-- accrual_cleared_halalas  how much of this bill's net was already in 2000
--                          through those receipts, decided at posting under
--                          the purchase-order row lock. Posting credits 2000
--                          only for VAT + (net − cleared), so a PO-linked bill
--                          never credits payables twice for the same goods.
--
-- Money is bigint halalas. The CHECKs hold the document's own arithmetic
-- (gross = net + vat; paid ≤ gross; cleared ≤ net and only with a PO), tie
-- `paid` to `status` so a payment cannot exist on a draft and a paid bill is
-- exactly settled, require a posting stamp on every posted state and a reason
-- on every void, and refuse VAT without the supplier's VAT number (ZATCA
-- allows an input-tax claim only against a valid tax invoice).
--
-- ─────────────────────────────────────────────────── supplier_bill_payments
--
-- Money out against one bill. Each row is posted Dr 2000 / Cr 1000 with the
-- payment's own id as the journal source; the route requires an
-- Idempotency-Key, so a retry replays rather than paying twice.
--
-- Tenancy is the discipline of every tenant table since 0001 (text as 0032):
-- ENABLE + FORCE RLS, permissive p_tenant, restrictive r_branch, restrictive
-- r_self deny (a customer has no business reading payables;
-- `customer-self-scope.test.ts` asserts every RLS table carries it), and a
-- bump_version trigger. Grants come from scripts/migrate.ts.
--
-- No chart-of-accounts row is inserted, for 0032's reason: the chart exists
-- only because the seed writes it, after migrations run. Account 1400 Input
-- VAT Recoverable is a PROVISIONED account (`accounting/posting.ts`), created
-- on first posting at branch_id NULL.

CREATE TABLE IF NOT EXISTS "supplier_bills" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(32) NOT NULL,
	"supplier_id" varchar(26) NOT NULL REFERENCES "suppliers"("id") ON DELETE RESTRICT,
	"supplier_name" varchar(200) NOT NULL,
	"supplier_vat_number" varchar(20),
	"supplier_bill_number" varchar(64) NOT NULL,
	"bill_date" date NOT NULL,
	"due_date" date NOT NULL,
	"purchase_order_id" varchar(26) REFERENCES "purchase_orders"("id") ON DELETE RESTRICT,
	"purchase_order_code" varchar(32),
	"expense_account_code" varchar(16) DEFAULT '6000' NOT NULL,
	"status" varchar(16) DEFAULT 'draft' NOT NULL,
	"net_halalas" bigint DEFAULT 0 NOT NULL,
	"vat_halalas" bigint DEFAULT 0 NOT NULL,
	"gross_halalas" bigint DEFAULT 0 NOT NULL,
	"paid_halalas" bigint DEFAULT 0 NOT NULL,
	"accrual_cleared_halalas" bigint DEFAULT 0 NOT NULL,
	"posted_at" timestamp with time zone,
	"posted_by" varchar(26),
	"voided_at" timestamp with time zone,
	"voided_by" varchar(26),
	"void_reason" text,
	"notes" text,
	CONSTRAINT "supplier_bills_status_known" CHECK (status IN ('draft', 'posted', 'partially_paid', 'paid', 'void')),
	CONSTRAINT "supplier_bills_money_non_negative" CHECK (
		net_halalas >= 0 AND vat_halalas >= 0 AND gross_halalas >= 0
		AND paid_halalas >= 0 AND accrual_cleared_halalas >= 0
	),
	CONSTRAINT "supplier_bills_gross_identity" CHECK (gross_halalas = net_halalas + vat_halalas),
	CONSTRAINT "supplier_bills_paid_within_gross" CHECK (paid_halalas <= gross_halalas),
	CONSTRAINT "supplier_bills_accrual_within_net" CHECK (
		accrual_cleared_halalas <= net_halalas
		AND (accrual_cleared_halalas = 0 OR purchase_order_id IS NOT NULL)
	),
	CONSTRAINT "supplier_bills_due_after_bill" CHECK (due_date >= bill_date),
	CONSTRAINT "supplier_bills_vat_needs_supplier_vat_number" CHECK (
		vat_halalas = 0 OR supplier_vat_number IS NOT NULL
	),
	CONSTRAINT "supplier_bills_paid_matches_status" CHECK (
		(status IN ('draft', 'posted', 'void') AND paid_halalas = 0)
		OR (status = 'partially_paid' AND paid_halalas > 0 AND paid_halalas < gross_halalas)
		OR (status = 'paid' AND paid_halalas = gross_halalas)
	),
	CONSTRAINT "supplier_bills_posted_stamped" CHECK (
		status NOT IN ('posted', 'partially_paid', 'paid') OR posted_at IS NOT NULL
	),
	CONSTRAINT "supplier_bills_void_reason_present" CHECK (
		status <> 'void' OR length(btrim(coalesce(void_reason, ''))) > 0
	)
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "supplier_bills_org_code_idx" ON "supplier_bills" ("org_id","code");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "supplier_bills_org_supplier_bill_number_idx"
  ON "supplier_bills" ("org_id","supplier_id",lower("supplier_bill_number"))
  WHERE deleted_at IS NULL AND status <> 'void';
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "supplier_bills_org_idx" ON "supplier_bills" ("org_id","branch_id","status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "supplier_bills_open_due_idx" ON "supplier_bills" ("org_id","due_date")
  WHERE status IN ('posted', 'partially_paid') AND deleted_at IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "supplier_bills_po_idx" ON "supplier_bills" ("org_id","purchase_order_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "supplier_bill_payments" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"supplier_bill_id" varchar(26) NOT NULL REFERENCES "supplier_bills"("id") ON DELETE RESTRICT,
	"paid_on" date NOT NULL,
	"method" varchar(40) NOT NULL,
	"reference" varchar(64),
	"amount_halalas" bigint NOT NULL,
	"note" text,
	CONSTRAINT "supplier_bill_payments_amount_positive" CHECK (amount_halalas > 0)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "supplier_bill_payments_bill_idx" ON "supplier_bill_payments" ("org_id","supplier_bill_id");
--> statement-breakpoint

-- ─────────────────────────────────────────────────── RLS, identical on both

ALTER TABLE "supplier_bills" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "supplier_bills" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "supplier_bills" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "supplier_bills" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_self ON "supplier_bills" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER supplier_bills_bump_version BEFORE UPDATE ON "supplier_bills"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "supplier_bill_payments" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "supplier_bill_payments" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "supplier_bill_payments" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "supplier_bill_payments" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_self ON "supplier_bill_payments" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER supplier_bill_payments_bump_version BEFORE UPDATE ON "supplier_bill_payments"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
