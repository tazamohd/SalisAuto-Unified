-- Partner Portals · supplier — the invoices a supplier issues for a purchase
-- order, and the payments it records against them.
--
-- Rows belong to the WORKSHOP (`org_id`) and name the supplier, like
-- 0157/0158, so the workshop reads what it is being billed with its own
-- `p_tenant`. The workshop's accounts-payable side is its own
-- `supplier_bills`; nothing here posts to anyone's ledger. An invoice's
-- amounts are copied by the server from the purchase order it bills (never
-- sent by the browser) and money is bigint halalas throughout.
--
-- `zatca_status` records only what has really happened. Submitting a
-- supplier's invoice to the tax authority is a boundary (a port that refuses
-- with GovAccessNotConfigured), so every row stays `not_submitted` until an
-- adapter exists.

CREATE TABLE IF NOT EXISTS "supplier_invoices" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"supplier_partner_id" varchar(26) NOT NULL,
	"purchase_order_id" varchar(26) NOT NULL,
	"purchase_order_code" varchar(32) NOT NULL,
	"number" varchar(32) NOT NULL,
	"status" varchar(16) DEFAULT 'draft' NOT NULL,
	"issue_date" date,
	"due_date" date,
	"subtotal_halalas" bigint NOT NULL,
	"tax_halalas" bigint NOT NULL,
	"total_halalas" bigint NOT NULL,
	"paid_halalas" bigint DEFAULT 0 NOT NULL,
	"zatca_status" varchar(16) DEFAULT 'not_submitted' NOT NULL,
	"voided_at" timestamp with time zone,
	"void_reason" varchar(300),
	CONSTRAINT "supplier_invoices_status_check" CHECK ("status" IN ('draft', 'issued', 'partially_paid', 'paid', 'void')),
	CONSTRAINT "supplier_invoices_zatca_check" CHECK ("zatca_status" IN ('not_submitted', 'pending', 'cleared', 'reported', 'rejected')),
	CONSTRAINT "supplier_invoices_amounts_check" CHECK ("subtotal_halalas" >= 0 AND "tax_halalas" >= 0 AND "total_halalas" = "subtotal_halalas" + "tax_halalas"),
	CONSTRAINT "supplier_invoices_paid_check" CHECK ("paid_halalas" >= 0 AND "paid_halalas" <= "total_halalas"),
	CONSTRAINT "supplier_invoices_issue_check" CHECK ("status" = 'draft' OR "status" = 'void' OR ("issue_date" IS NOT NULL AND "due_date" IS NOT NULL))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "supplier_invoices" ADD CONSTRAINT "supplier_invoices_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "supplier_invoices" ADD CONSTRAINT "supplier_invoices_supplier_partner_id_fk"
    FOREIGN KEY ("supplier_partner_id") REFERENCES "public"."partner_organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "supplier_invoices" ADD CONSTRAINT "supplier_invoices_po_fk"
    FOREIGN KEY ("org_id","purchase_order_id") REFERENCES "public"."purchase_orders"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "supplier_invoices_number_idx"
  ON "supplier_invoices" USING btree ("supplier_partner_id","number") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "supplier_invoices_po_idx"
  ON "supplier_invoices" USING btree ("purchase_order_id") WHERE "status" <> 'void' AND "deleted_at" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "supplier_invoices_org_id_key" ON "supplier_invoices" USING btree ("org_id","id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "supplier_invoices_partner_idx" ON "supplier_invoices" USING btree ("supplier_partner_id","status","due_date");
--> statement-breakpoint
ALTER TABLE "supplier_invoices" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "supplier_invoices" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "supplier_invoices" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY p_partner ON "supplier_invoices" AS PERMISSIVE FOR ALL
  USING (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND supplier_partner_id = (SELECT app_partner_org())
  )
  WITH CHECK (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND supplier_partner_id = (SELECT app_partner_org())
    AND purchase_order_id IN (SELECT id FROM purchase_orders)
  );
--> statement-breakpoint
CREATE POLICY r_branch ON "supplier_invoices" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_own ON "supplier_invoices" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "supplier_invoices" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "supplier_invoices" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER supplier_invoices_bump_version BEFORE UPDATE ON "supplier_invoices"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "supplier_invoice_payments" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"supplier_partner_id" varchar(26) NOT NULL,
	"invoice_id" varchar(26) NOT NULL,
	"amount_halalas" bigint NOT NULL,
	"received_on" date NOT NULL,
	"method" varchar(16) NOT NULL,
	"reference" varchar(64),
	CONSTRAINT "supplier_invoice_payments_method_check" CHECK ("method" IN ('bank_transfer', 'cash', 'mada', 'cheque')),
	CONSTRAINT "supplier_invoice_payments_amount_check" CHECK ("amount_halalas" > 0)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "supplier_invoice_payments" ADD CONSTRAINT "supplier_invoice_payments_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "supplier_invoice_payments" ADD CONSTRAINT "supplier_invoice_payments_supplier_partner_id_fk"
    FOREIGN KEY ("supplier_partner_id") REFERENCES "public"."partner_organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "supplier_invoice_payments" ADD CONSTRAINT "supplier_invoice_payments_invoice_fk"
    FOREIGN KEY ("org_id","invoice_id") REFERENCES "public"."supplier_invoices"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "supplier_invoice_payments_invoice_idx" ON "supplier_invoice_payments" USING btree ("invoice_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "supplier_invoice_payments_partner_idx" ON "supplier_invoice_payments" USING btree ("supplier_partner_id","received_on");
--> statement-breakpoint
ALTER TABLE "supplier_invoice_payments" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "supplier_invoice_payments" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "supplier_invoice_payments" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY p_partner ON "supplier_invoice_payments" AS PERMISSIVE FOR ALL
  USING (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND supplier_partner_id = (SELECT app_partner_org())
  )
  WITH CHECK (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND supplier_partner_id = (SELECT app_partner_org())
    AND invoice_id IN (SELECT id FROM supplier_invoices)
  );
--> statement-breakpoint
CREATE POLICY r_branch ON "supplier_invoice_payments" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_own ON "supplier_invoice_payments" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "supplier_invoice_payments" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "supplier_invoice_payments" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER supplier_invoice_payments_bump_version BEFORE UPDATE ON "supplier_invoice_payments"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
