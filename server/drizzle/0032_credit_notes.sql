-- Credit notes and customer refunds (S3-T4).
--
-- An issued invoice is immutable, and `PATCH /invoices/:id` has long told the
-- caller to "raise a credit note instead" — but no credit note existed, and
-- `checkRefund` in the contract had no caller. This adds the three tables that
-- make the sentence true, and the two invoice columns that let an invoice
-- know it has been credited.
--
-- ─────────────────────────────────────────────────────── invoices: two columns
--
-- Before this the invoice's balance was `total − paid`. A credit against an
-- UNPAID portion reduces what the customer owes without any money moving, so
-- the balance has to become `total − paid − credit_applied`:
--
--   credited_halalas        Σ issued credit-note totals against the invoice.
--   credit_applied_halalas  the part of that which reduced the receivable. The
--                           rest was already paid and is refundable, carried
--                           on the credit note (`refundable_halalas`).
--
-- Without the second column a customer could still pay the full original
-- amount after a credit (driving receivables negative), the invoice could
-- never read as settled, and nothing could hold `paid + credit ≤ total`. The
-- CHECKs below hold it in the database, alongside 0031's `paid ≤ total`.
-- Existing rows default to 0 and pass every CHECK, so there is no report DO
-- block (see 0031 for why one would need to raise app.scope first).
--
-- ─────────────────────────────────────────────────────── the three new tables
--
-- credit_notes         the document. `code` is CN-YYYY-NNNN from the per-org
--                      document sequence. The ZATCA fields Batch 6 needs are
--                      stored now: type code 381 (pinned by CHECK), the
--                      billing reference (original invoice number and issue
--                      date, BG-3), the reason code and mandatory reason text
--                      (KSA-10), seller and buyer VAT numbers. `hash_prev` and
--                      `hash_self` are reserved and always NULL: whether credit
--                      notes join the invoice PIH chain is Batch 6's decision,
--                      and extending the Phase-1 chain now would change what
--                      the document-chain tests pin.
-- credit_note_lines    which original invoice lines, and how much quantity.
--                      Price, description and kind are copied from the invoice
--                      line so the note reads on its own. qty is numeric(12,3)
--                      like every money-multiplying quantity since 0030.
-- credit_note_refunds  money paid back against a note's refundable part.
--
-- Money is bigint halalas throughout. The note's totals CHECK mirrors the
-- invoice identity (total = subtotal − discount + tax); an issued note's total
-- is exactly split between applied and refundable; refunded never exceeds
-- refundable. The quantity cap (Σ credited ≤ invoiced per line) is enforced by
-- the route under the invoice row lock; its money consequence is held here by
-- `invoices_credited_within_total`.
--
-- Tenancy is the discipline of every tenant table since 0001 (text as 0015):
-- ENABLE + FORCE RLS, permissive p_tenant, restrictive r_branch, restrictive
-- r_self deny (a customer must not read credit notes through the generic
-- plane; `customer-self-scope.test.ts` asserts every RLS table carries it),
-- and a bump_version trigger. Grants come from scripts/migrate.ts.
--
-- No chart-of-accounts row is inserted. The chart exists only because the
-- seed writes it, after migrations run, so an INSERT here would reach no
-- organisation in tests and none created later. Account 2300 Customer Refunds
-- Payable is provisioned lazily by the issuing route instead
-- (`INSERT … ON CONFLICT (org_id, code) DO NOTHING`, branch_id NULL).

ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "credited_halalas" bigint DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "credit_applied_halalas" bigint DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_credited_within_total"
  CHECK (credited_halalas >= 0 AND credited_halalas <= total_halalas);
--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_credit_applied_within_credited"
  CHECK (credit_applied_halalas >= 0 AND credit_applied_halalas <= credited_halalas);
--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_settled_within_total"
  CHECK (paid_halalas + credit_applied_halalas <= total_halalas);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "credit_notes" (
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
	"invoice_id" varchar(26) NOT NULL REFERENCES "invoices"("id") ON DELETE RESTRICT,
	"invoice_code" varchar(32) NOT NULL,
	"invoice_issued_at" timestamp with time zone NOT NULL,
	"customer_id" varchar(26),
	"customer_name" varchar(200) NOT NULL,
	"status" varchar(16) DEFAULT 'draft' NOT NULL,
	"reason_code" varchar(32) NOT NULL,
	"reason" text NOT NULL,
	"zatca_type_code" smallint DEFAULT 381 NOT NULL,
	"subtotal_halalas" bigint DEFAULT 0 NOT NULL,
	"discount_halalas" bigint DEFAULT 0 NOT NULL,
	"tax_halalas" bigint DEFAULT 0 NOT NULL,
	"total_halalas" bigint DEFAULT 0 NOT NULL,
	"applied_to_receivable_halalas" bigint DEFAULT 0 NOT NULL,
	"refundable_halalas" bigint DEFAULT 0 NOT NULL,
	"refunded_halalas" bigint DEFAULT 0 NOT NULL,
	"seller_vat_number" varchar(20),
	"buyer_vat_number" varchar(20),
	"issued_at" timestamp with time zone,
	"issued_by" varchar(26),
	"hash_prev" varchar(64),
	"hash_self" varchar(64),
	"notes" text,
	CONSTRAINT "credit_notes_status_known" CHECK (status IN ('draft', 'issued', 'cancelled')),
	CONSTRAINT "credit_notes_reason_present" CHECK (length(btrim(reason)) > 0),
	CONSTRAINT "credit_notes_zatca_type" CHECK (zatca_type_code = 381),
	CONSTRAINT "credit_notes_money_non_negative" CHECK (
		subtotal_halalas >= 0 AND discount_halalas >= 0 AND tax_halalas >= 0
		AND total_halalas >= 0 AND applied_to_receivable_halalas >= 0
		AND refundable_halalas >= 0 AND refunded_halalas >= 0
	),
	CONSTRAINT "credit_notes_total_identity" CHECK (total_halalas = subtotal_halalas - discount_halalas + tax_halalas),
	CONSTRAINT "credit_notes_issued_split" CHECK (
		status <> 'issued' OR applied_to_receivable_halalas + refundable_halalas = total_halalas
	),
	CONSTRAINT "credit_notes_refunded_within_refundable" CHECK (refunded_halalas <= refundable_halalas)
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "credit_notes_org_code_idx" ON "credit_notes" ("org_id","code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "credit_notes_invoice_idx" ON "credit_notes" ("org_id","invoice_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "credit_note_lines" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"credit_note_id" varchar(26) NOT NULL REFERENCES "credit_notes"("id") ON DELETE RESTRICT,
	"invoice_line_id" varchar(26) NOT NULL REFERENCES "invoice_lines"("id") ON DELETE RESTRICT,
	"description" varchar(300) NOT NULL,
	"description_ar" varchar(300),
	"kind" varchar(16) NOT NULL,
	"qty" numeric(12, 3) NOT NULL,
	"unit_price_halalas" bigint NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "credit_note_lines_qty_positive" CHECK (qty > 0),
	CONSTRAINT "credit_note_lines_price_non_negative" CHECK (unit_price_halalas >= 0)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "credit_note_lines_note_idx" ON "credit_note_lines" ("org_id","credit_note_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "credit_note_lines_invoice_line_idx" ON "credit_note_lines" ("org_id","invoice_line_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "credit_note_lines_once_per_note_idx"
  ON "credit_note_lines" ("credit_note_id","invoice_line_id") WHERE deleted_at IS NULL;
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "credit_note_refunds" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"credit_note_id" varchar(26) NOT NULL REFERENCES "credit_notes"("id") ON DELETE RESTRICT,
	"invoice_id" varchar(26) NOT NULL,
	"paid_on" date NOT NULL,
	"method" varchar(40) NOT NULL,
	"reference" varchar(64),
	"amount_halalas" bigint NOT NULL,
	"note" text,
	CONSTRAINT "credit_note_refunds_amount_positive" CHECK (amount_halalas > 0)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "credit_note_refunds_note_idx" ON "credit_note_refunds" ("org_id","credit_note_id");
--> statement-breakpoint

-- ─────────────────────────────────────────────── RLS, identical on all three

ALTER TABLE "credit_notes" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "credit_notes" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "credit_notes" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "credit_notes" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "credit_notes" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER credit_notes_bump_version BEFORE UPDATE ON "credit_notes"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "credit_note_lines" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "credit_note_lines" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "credit_note_lines" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "credit_note_lines" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "credit_note_lines" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER credit_note_lines_bump_version BEFORE UPDATE ON "credit_note_lines"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "credit_note_refunds" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "credit_note_refunds" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "credit_note_refunds" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "credit_note_refunds" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "credit_note_refunds" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER credit_note_refunds_bump_version BEFORE UPDATE ON "credit_note_refunds"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
