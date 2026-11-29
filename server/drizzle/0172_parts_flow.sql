-- 0172 — Spare parts flow (C4, HANDOFF §7, screens P1–P3).
--
-- A parts request (PR-YYYY-NNNN) for a job card groups its lines; each line is
-- the existing `job_part_requests` row (GL-05), which gains the flow's state.
-- In stock at request ⇒ reserved, straight to issue. Otherwise an RFQ
-- (RFQ-YYYY-NNNN) goes to suppliers, their quotes are recorded, the storekeeper
-- picks one, and the request is sent to the customer at SALE prices, valid to
-- the end of that local day. Approved non-stock lines go on a purchase order
-- (existing `purchase_orders`); a goods receipt (GRN-YYYY-NNNN) books what
-- arrived with its ok / damaged split; the supplier invoice's lines are
-- recorded once against the existing `supplier_bills` row and never edited;
-- damaged on arrival is a supplier return (RTN-YYYY-NNNN) with an EXPECTED
-- supplier credit note. The 3-way match PO ↔ GRN ↔ invoice is computed by the
-- service, not stored.
--
-- Every new table: tenant columns, RLS in the 0085/0086/0171 style
-- (p_tenant, r_branch, r_self and r_external restrictive, initplan form).
-- Supplier cost lives only in `supplier_quotes`, `purchase_order_lines`,
-- `goods_receipt_lines` and `supplier_invoice_lines`; the customer-facing sale
-- price is `parts_line_prices.sale_unit_halalas`. `job_part_requests` stays
-- price-free (0135). The goods receipt is written by the existing
-- `POST /procurement/purchase-orders/:id/receive`, which gains the damaged
-- split, bin location and photo references.

-- ───────────────────────────────────────── composite keys this file points at
CREATE UNIQUE INDEX IF NOT EXISTS "job_part_requests_org_id_key" ON "job_part_requests" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "purchase_order_lines_org_id_key" ON "purchase_order_lines" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "supplier_bills_org_id_key" ON "supplier_bills" USING btree ("org_id","id");

--> statement-breakpoint
-- ───────────────────────────────────────────────────────────── parts_requests
CREATE TABLE IF NOT EXISTS "parts_requests" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(32) NOT NULL,
	"job_card_id" varchar(26) NOT NULL,
	"job_code" varchar(32) NOT NULL,
	"vehicle_label" varchar(200),
	"reason" varchar(500) NOT NULL,
	"requested_by" varchar(26) NOT NULL,
	"status" varchar(24) DEFAULT 'open' NOT NULL,
	"markup_bps" integer,
	"sent_at" timestamp with time zone,
	"sent_by" varchar(26),
	"price_valid_until" timestamp with time zone,
	"keep_old_parts" boolean DEFAULT false NOT NULL,
	"decided_at" timestamp with time zone,
	"decided_by" varchar(26),
	"subtotal_halalas" bigint,
	"vat_halalas" bigint,
	"total_halalas" bigint,
	CONSTRAINT "parts_requests_status_check"
	  CHECK ("status" IN ('open','sent_to_customer','customer_approved','customer_rejected')),
	-- Sent means priced: the markup used, when, and until when the price holds.
	CONSTRAINT "parts_requests_sent_check"
	  CHECK ("status" = 'open' OR ("sent_at" IS NOT NULL AND "price_valid_until" IS NOT NULL AND "markup_bps" IS NOT NULL
	         AND "total_halalas" IS NOT NULL)),
	CONSTRAINT "parts_requests_decided_check"
	  CHECK (("status" IN ('customer_approved','customer_rejected')) = ("decided_at" IS NOT NULL AND "decided_by" IS NOT NULL)),
	CONSTRAINT "parts_requests_markup_check" CHECK ("markup_bps" IS NULL OR "markup_bps" >= 0)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "parts_requests" ADD CONSTRAINT "parts_requests_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "parts_requests" ADD CONSTRAINT "parts_requests_job_fk"
    FOREIGN KEY ("org_id","job_card_id") REFERENCES "public"."job_cards"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "parts_requests_org_id_key" ON "parts_requests" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "parts_requests_org_code_idx" ON "parts_requests" USING btree ("org_id","code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "parts_requests_job_idx" ON "parts_requests" USING btree ("org_id","job_card_id");
--> statement-breakpoint
CREATE TRIGGER parts_requests_bump_version BEFORE UPDATE ON "parts_requests"
  FOR EACH ROW EXECUTE FUNCTION bump_version();

--> statement-breakpoint
-- ─────────────────────────────────────── job_part_requests: the flow's lines
ALTER TABLE "job_part_requests" ADD COLUMN IF NOT EXISTS "parts_request_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "job_part_requests" ADD COLUMN IF NOT EXISTS "part_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "job_part_requests" ADD COLUMN IF NOT EXISTS "on_hand_at_request" integer;
--> statement-breakpoint
ALTER TABLE "job_part_requests" ADD COLUMN IF NOT EXISTS "flow_state" varchar(24);
--> statement-breakpoint
ALTER TABLE "job_part_requests" ADD COLUMN IF NOT EXISTS "reserved_qty" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "job_part_requests" ADD COLUMN IF NOT EXISTS "purchase_order_line_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "job_part_requests" ADD COLUMN IF NOT EXISTS "issue_source" varchar(24);
--> statement-breakpoint
ALTER TABLE "job_part_requests" ADD COLUMN IF NOT EXISTS "issued_to_technician_id" varchar(26);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "job_part_requests" ADD CONSTRAINT "job_part_requests_flow_state_check"
    CHECK ("flow_state" IS NULL OR "flow_state" IN ('reserved','rfq','picked','ordered','received','waiting_replacement',
                                                    'issued','declined','returned_to_stock','returned_to_supplier'));
  -- A line belongs to a parts request exactly when it carries the flow's state.
  ALTER TABLE "job_part_requests" ADD CONSTRAINT "job_part_requests_flow_member_check"
    CHECK (("parts_request_id" IS NULL) = ("flow_state" IS NULL));
  ALTER TABLE "job_part_requests" ADD CONSTRAINT "job_part_requests_reserved_qty_check"
    CHECK ("reserved_qty" >= 0 AND "reserved_qty" <= "qty");
  ALTER TABLE "job_part_requests" ADD CONSTRAINT "job_part_requests_issue_source_check"
    CHECK ("issue_source" IS NULL OR "issue_source" IN ('reserved','receipt'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "job_part_requests" ADD CONSTRAINT "job_part_requests_parts_request_fk"
    FOREIGN KEY ("org_id","parts_request_id") REFERENCES "public"."parts_requests"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "job_part_requests" ADD CONSTRAINT "job_part_requests_part_fk"
    FOREIGN KEY ("org_id","part_id") REFERENCES "public"."parts"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "job_part_requests" ADD CONSTRAINT "job_part_requests_po_line_fk"
    FOREIGN KEY ("org_id","purchase_order_line_id") REFERENCES "public"."purchase_order_lines"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "job_part_requests_parts_request_idx" ON "job_part_requests" USING btree ("org_id","parts_request_id");

--> statement-breakpoint
-- ──────────────────────────────────────────────────────── rfqs, rfq_suppliers
CREATE TABLE IF NOT EXISTS "rfqs" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(32) NOT NULL,
	"parts_request_id" varchar(26) NOT NULL,
	"job_part_request_id" varchar(26) NOT NULL,
	"status" varchar(16) DEFAULT 'open' NOT NULL,
	CONSTRAINT "rfqs_status_check" CHECK ("status" IN ('open','closed'))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "rfqs" ADD CONSTRAINT "rfqs_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "rfqs" ADD CONSTRAINT "rfqs_parts_request_fk"
    FOREIGN KEY ("org_id","parts_request_id") REFERENCES "public"."parts_requests"("org_id","id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "rfqs" ADD CONSTRAINT "rfqs_line_fk"
    FOREIGN KEY ("org_id","job_part_request_id") REFERENCES "public"."job_part_requests"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "rfqs_org_id_key" ON "rfqs" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "rfqs_org_code_idx" ON "rfqs" USING btree ("org_id","code");
--> statement-breakpoint
-- One live RFQ per request line.
CREATE UNIQUE INDEX IF NOT EXISTS "rfqs_line_idx" ON "rfqs" USING btree ("org_id","job_part_request_id")
  WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE TRIGGER rfqs_bump_version BEFORE UPDATE ON "rfqs"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "rfq_suppliers" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"rfq_id" varchar(26) NOT NULL,
	"supplier_id" varchar(26) NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "rfq_suppliers" ADD CONSTRAINT "rfq_suppliers_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "rfq_suppliers" ADD CONSTRAINT "rfq_suppliers_rfq_fk"
    FOREIGN KEY ("org_id","rfq_id") REFERENCES "public"."rfqs"("org_id","id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "rfq_suppliers" ADD CONSTRAINT "rfq_suppliers_supplier_fk"
    FOREIGN KEY ("org_id","supplier_id") REFERENCES "public"."suppliers"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "rfq_suppliers_pair_idx" ON "rfq_suppliers" USING btree ("org_id","rfq_id","supplier_id");
--> statement-breakpoint
CREATE TRIGGER rfq_suppliers_bump_version BEFORE UPDATE ON "rfq_suppliers"
  FOR EACH ROW EXECUTE FUNCTION bump_version();

--> statement-breakpoint
-- ─────────────────────────────────────────────────────────── supplier_quotes
CREATE TABLE IF NOT EXISTS "supplier_quotes" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"rfq_id" varchar(26) NOT NULL,
	"supplier_id" varchar(26) NOT NULL,
	"part_kind" varchar(16) NOT NULL,
	"unit_cost_halalas" bigint NOT NULL,
	"eta_days" integer NOT NULL,
	"note" varchar(500),
	CONSTRAINT "supplier_quotes_kind_check" CHECK ("part_kind" IN ('oem','aftermarket')),
	CONSTRAINT "supplier_quotes_cost_check" CHECK ("unit_cost_halalas" > 0),
	CONSTRAINT "supplier_quotes_eta_check" CHECK ("eta_days" >= 0)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "supplier_quotes" ADD CONSTRAINT "supplier_quotes_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
  -- Only a supplier the RFQ went to can quote on it.
  ALTER TABLE "supplier_quotes" ADD CONSTRAINT "supplier_quotes_invited_fk"
    FOREIGN KEY ("org_id","rfq_id","supplier_id") REFERENCES "public"."rfq_suppliers"("org_id","rfq_id","supplier_id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "supplier_quotes_org_id_key" ON "supplier_quotes" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "supplier_quotes_one_per_supplier_idx" ON "supplier_quotes" USING btree ("org_id","rfq_id","supplier_id")
  WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE TRIGGER supplier_quotes_bump_version BEFORE UPDATE ON "supplier_quotes"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
-- ───────────────────────────────────────────────────────── parts_line_prices
-- What a flow line costs and sells for, kept off `job_part_requests`: a
-- technician reads that table, and 0135 promises it never carries a price.
CREATE TABLE IF NOT EXISTS "parts_line_prices" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"parts_request_id" varchar(26) NOT NULL,
	"job_part_request_id" varchar(26) NOT NULL,
	"source" varchar(16) NOT NULL,
	"sale_unit_halalas" bigint,
	"chosen_quote_id" varchar(26),
	"chosen_by" varchar(26),
	"chosen_at" timestamp with time zone,
	CONSTRAINT "parts_line_prices_source_check" CHECK ("source" IN ('stock','supplier')),
	CONSTRAINT "parts_line_prices_sale_check" CHECK ("sale_unit_halalas" IS NULL OR "sale_unit_halalas" >= 0),
	-- A stock line sells at the catalogue price from the start.
	CONSTRAINT "parts_line_prices_stock_check" CHECK ("source" = 'supplier' OR "sale_unit_halalas" IS NOT NULL),
	-- A pick names who made it and when (HANDOFF §4 rule 7: never automatic).
	CONSTRAINT "parts_line_prices_pick_check"
	  CHECK (("chosen_quote_id" IS NULL) = ("chosen_by" IS NULL AND "chosen_at" IS NULL))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "parts_line_prices" ADD CONSTRAINT "parts_line_prices_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "parts_line_prices" ADD CONSTRAINT "parts_line_prices_request_fk"
    FOREIGN KEY ("org_id","parts_request_id") REFERENCES "public"."parts_requests"("org_id","id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "parts_line_prices" ADD CONSTRAINT "parts_line_prices_line_fk"
    FOREIGN KEY ("org_id","job_part_request_id") REFERENCES "public"."job_part_requests"("org_id","id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "parts_line_prices" ADD CONSTRAINT "parts_line_prices_quote_fk"
    FOREIGN KEY ("org_id","chosen_quote_id") REFERENCES "public"."supplier_quotes"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "parts_line_prices_line_idx" ON "parts_line_prices" USING btree ("org_id","job_part_request_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "parts_line_prices_request_idx" ON "parts_line_prices" USING btree ("org_id","parts_request_id");
--> statement-breakpoint
CREATE TRIGGER parts_line_prices_bump_version BEFORE UPDATE ON "parts_line_prices"
  FOR EACH ROW EXECUTE FUNCTION bump_version();

--> statement-breakpoint
-- ─────────────────────────────────────────────── parts_customer_approvals
CREATE TABLE IF NOT EXISTS "parts_customer_approvals" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"parts_request_id" varchar(26) NOT NULL,
	"decision" varchar(16) NOT NULL,
	"approved_line_ids" jsonb NOT NULL,
	"declined_line_ids" jsonb NOT NULL,
	"keep_old_parts" boolean NOT NULL,
	"user_id" varchar(26) NOT NULL,
	"channel" varchar(8) NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"subtotal_halalas" bigint NOT NULL,
	"vat_halalas" bigint NOT NULL,
	"total_halalas" bigint NOT NULL,
	"note" varchar(500),
	CONSTRAINT "parts_customer_approvals_decision_check" CHECK ("decision" IN ('approved','rejected')),
	CONSTRAINT "parts_customer_approvals_channel_check" CHECK ("channel" IN ('portal','app')),
	CONSTRAINT "parts_customer_approvals_lines_check"
	  CHECK (jsonb_typeof("approved_line_ids") = 'array' AND jsonb_typeof("declined_line_ids") = 'array'
	         AND ("decision" = 'rejected') = (jsonb_array_length("approved_line_ids") = 0))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "parts_customer_approvals" ADD CONSTRAINT "parts_customer_approvals_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "parts_customer_approvals" ADD CONSTRAINT "parts_customer_approvals_request_fk"
    FOREIGN KEY ("org_id","parts_request_id") REFERENCES "public"."parts_requests"("org_id","id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "parts_customer_approvals" ADD CONSTRAINT "parts_customer_approvals_user_fk"
    FOREIGN KEY ("org_id","user_id") REFERENCES "public"."users"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "parts_customer_approvals_request_idx" ON "parts_customer_approvals" USING btree ("org_id","parts_request_id","at");

--> statement-breakpoint
-- ─────────────────────────────────────────── goods_receipts, goods_receipt_lines
CREATE TABLE IF NOT EXISTS "goods_receipts" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(32) NOT NULL,
	"purchase_order_id" varchar(26) NOT NULL,
	"supplier_id" varchar(26),
	"received_by" varchar(26) NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"photo_refs" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"note" text,
	CONSTRAINT "goods_receipts_photo_refs_check" CHECK (jsonb_typeof("photo_refs") = 'array')
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_po_fk"
    FOREIGN KEY ("org_id","purchase_order_id") REFERENCES "public"."purchase_orders"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "goods_receipts_org_id_key" ON "goods_receipts" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "goods_receipts_org_code_idx" ON "goods_receipts" USING btree ("org_id","code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "goods_receipts_po_idx" ON "goods_receipts" USING btree ("org_id","purchase_order_id");
--> statement-breakpoint
CREATE TRIGGER goods_receipts_bump_version BEFORE UPDATE ON "goods_receipts"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "goods_receipt_lines" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"goods_receipt_id" varchar(26) NOT NULL,
	"purchase_order_line_id" varchar(26) NOT NULL,
	"job_part_request_id" varchar(26),
	"part_id" varchar(26),
	"received_qty" integer NOT NULL,
	"damaged_qty" integer DEFAULT 0 NOT NULL,
	"accepted_qty" integer NOT NULL,
	"bin_location" varchar(32),
	"unit_cost_halalas" bigint NOT NULL,
	CONSTRAINT "goods_receipt_lines_qty_check"
	  CHECK ("received_qty" > 0 AND "damaged_qty" >= 0 AND "accepted_qty" = "received_qty" - "damaged_qty"),
	CONSTRAINT "goods_receipt_lines_cost_check" CHECK ("unit_cost_halalas" >= 0)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "goods_receipt_lines" ADD CONSTRAINT "goods_receipt_lines_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "goods_receipt_lines" ADD CONSTRAINT "goods_receipt_lines_receipt_fk"
    FOREIGN KEY ("org_id","goods_receipt_id") REFERENCES "public"."goods_receipts"("org_id","id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "goods_receipt_lines" ADD CONSTRAINT "goods_receipt_lines_po_line_fk"
    FOREIGN KEY ("org_id","purchase_order_line_id") REFERENCES "public"."purchase_order_lines"("org_id","id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "goods_receipt_lines" ADD CONSTRAINT "goods_receipt_lines_request_line_fk"
    FOREIGN KEY ("org_id","job_part_request_id") REFERENCES "public"."job_part_requests"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "goods_receipt_lines_org_id_key" ON "goods_receipt_lines" USING btree ("org_id","id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "goods_receipt_lines_receipt_idx" ON "goods_receipt_lines" USING btree ("org_id","goods_receipt_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "goods_receipt_lines_po_line_idx" ON "goods_receipt_lines" USING btree ("org_id","purchase_order_line_id");
--> statement-breakpoint
CREATE TRIGGER goods_receipt_lines_bump_version BEFORE UPDATE ON "goods_receipt_lines"
  FOR EACH ROW EXECUTE FUNCTION bump_version();

--> statement-breakpoint
-- ───────────────────────────────────────────────────── supplier_invoice_lines
CREATE TABLE IF NOT EXISTS "supplier_invoice_lines" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"supplier_bill_id" varchar(26) NOT NULL,
	"purchase_order_line_id" varchar(26) NOT NULL,
	"qty" integer NOT NULL,
	"unit_halalas" bigint NOT NULL,
	CONSTRAINT "supplier_invoice_lines_qty_check" CHECK ("qty" > 0 AND "unit_halalas" >= 0)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "supplier_invoice_lines" ADD CONSTRAINT "supplier_invoice_lines_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "supplier_invoice_lines" ADD CONSTRAINT "supplier_invoice_lines_bill_fk"
    FOREIGN KEY ("org_id","supplier_bill_id") REFERENCES "public"."supplier_bills"("org_id","id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "supplier_invoice_lines" ADD CONSTRAINT "supplier_invoice_lines_po_line_fk"
    FOREIGN KEY ("org_id","purchase_order_line_id") REFERENCES "public"."purchase_order_lines"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "supplier_invoice_lines_pair_idx" ON "supplier_invoice_lines" USING btree ("org_id","supplier_bill_id","purchase_order_line_id");
--> statement-breakpoint
-- A supplier invoice is never edited: its lines are written once. A correction
-- is the supplier's credit note.
CREATE OR REPLACE FUNCTION supplier_invoice_lines_append_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'supplier_invoice_lines is append-only: a supplier invoice is never edited' USING ERRCODE = '42501';
END $$;
--> statement-breakpoint
CREATE TRIGGER supplier_invoice_lines_no_change BEFORE UPDATE OR DELETE ON "supplier_invoice_lines"
  FOR EACH ROW EXECUTE FUNCTION supplier_invoice_lines_append_only();
--> statement-breakpoint
CREATE TRIGGER supplier_invoice_lines_no_truncate BEFORE TRUNCATE ON "supplier_invoice_lines"
  FOR EACH STATEMENT EXECUTE FUNCTION supplier_invoice_lines_append_only();
--> statement-breakpoint
-- The customer's decision on parts is a record of what a named person said.
CREATE OR REPLACE FUNCTION parts_customer_approvals_append_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'parts_customer_approvals is append-only' USING ERRCODE = '42501';
END $$;
--> statement-breakpoint
CREATE TRIGGER parts_customer_approvals_no_change BEFORE UPDATE OR DELETE ON "parts_customer_approvals"
  FOR EACH ROW EXECUTE FUNCTION parts_customer_approvals_append_only();
--> statement-breakpoint
CREATE TRIGGER parts_customer_approvals_no_truncate BEFORE TRUNCATE ON "parts_customer_approvals"
  FOR EACH STATEMENT EXECUTE FUNCTION parts_customer_approvals_append_only();

--> statement-breakpoint
-- ─────────────────────────────── supplier_returns, supplier_credit_notes_expected
CREATE TABLE IF NOT EXISTS "supplier_returns" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(32) NOT NULL,
	"reason" varchar(24) NOT NULL,
	"supplier_id" varchar(26),
	"goods_receipt_line_id" varchar(26),
	"job_part_request_id" varchar(26),
	"qty" integer NOT NULL,
	"status" varchar(16) DEFAULT 'requested' NOT NULL,
	"note" varchar(500),
	CONSTRAINT "supplier_returns_reason_check" CHECK ("reason" IN ('damaged_on_arrival','unused')),
	CONSTRAINT "supplier_returns_status_check" CHECK ("status" IN ('requested','sent','closed')),
	CONSTRAINT "supplier_returns_qty_check" CHECK ("qty" > 0),
	-- Damaged on arrival is a fact of one receipt line; unused is a fact of an issued line.
	CONSTRAINT "supplier_returns_source_check"
	  CHECK (("reason" = 'damaged_on_arrival' AND "goods_receipt_line_id" IS NOT NULL)
	      OR ("reason" = 'unused' AND "job_part_request_id" IS NOT NULL))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "supplier_returns" ADD CONSTRAINT "supplier_returns_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "supplier_returns" ADD CONSTRAINT "supplier_returns_grn_line_fk"
    FOREIGN KEY ("org_id","goods_receipt_line_id") REFERENCES "public"."goods_receipt_lines"("org_id","id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "supplier_returns" ADD CONSTRAINT "supplier_returns_request_line_fk"
    FOREIGN KEY ("org_id","job_part_request_id") REFERENCES "public"."job_part_requests"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "supplier_returns_org_id_key" ON "supplier_returns" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "supplier_returns_org_code_idx" ON "supplier_returns" USING btree ("org_id","code");
--> statement-breakpoint
CREATE TRIGGER supplier_returns_bump_version BEFORE UPDATE ON "supplier_returns"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "supplier_credit_notes_expected" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"supplier_return_id" varchar(26) NOT NULL,
	"supplier_id" varchar(26),
	"amount_halalas" bigint NOT NULL,
	"status" varchar(16) DEFAULT 'expected' NOT NULL,
	CONSTRAINT "supplier_credit_notes_expected_amount_check" CHECK ("amount_halalas" >= 0),
	CONSTRAINT "supplier_credit_notes_expected_status_check" CHECK ("status" IN ('expected','received'))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "supplier_credit_notes_expected" ADD CONSTRAINT "supplier_credit_notes_expected_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "supplier_credit_notes_expected" ADD CONSTRAINT "supplier_credit_notes_expected_return_fk"
    FOREIGN KEY ("org_id","supplier_return_id") REFERENCES "public"."supplier_returns"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "supplier_credit_notes_expected_return_idx" ON "supplier_credit_notes_expected" USING btree ("org_id","supplier_return_id");
--> statement-breakpoint
CREATE TRIGGER supplier_credit_notes_expected_bump_version BEFORE UPDATE ON "supplier_credit_notes_expected"
  FOR EACH ROW EXECUTE FUNCTION bump_version();

--> statement-breakpoint
-- ───────────────────────────────────────────────────────────── row security
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['parts_requests','parts_line_prices','rfqs','rfq_suppliers','supplier_quotes','parts_customer_approvals',
                           'goods_receipts','goods_receipt_lines','supplier_invoice_lines','supplier_returns',
                           'supplier_credit_notes_expected'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY p_tenant ON %I AS PERMISSIVE FOR ALL
      USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
      WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))$p$, t);
    EXECUTE format($p$CREATE POLICY r_branch ON %I AS RESTRICTIVE FOR ALL
      USING (
        (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
        OR branch_id IS NULL
        OR branch_id = (SELECT app_branch())
      )
      WITH CHECK (
        (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
        OR branch_id IS NULL
        OR branch_id = (SELECT app_branch())
      )$p$, t);
    EXECUTE format($p$CREATE POLICY r_self ON %I AS RESTRICTIVE FOR ALL
      USING ((SELECT app_scope()) <> 'self')
      WITH CHECK ((SELECT app_scope()) <> 'self')$p$, t);
    EXECUTE format($p$CREATE POLICY r_external ON %I AS RESTRICTIVE FOR ALL
      USING ((SELECT app_scope()) <> 'external')
      WITH CHECK ((SELECT app_scope()) <> 'external')$p$, t);
  END LOOP;
END $$;
