-- Debit notes (ZATCA 383): additional charges on a supply already invoiced.
-- Contract: packages/contract/src/entities/debitNote.ts. Routes:
-- server/src/routes/debit-notes.ts. Design: ZATCA_PHASE2_DESIGN.md §4.1.
--
-- debit_notes          the document. `code` is DN-YYYY-NNNN from the per-org
--                      document sequence. It references the invoice it adds
--                      to (BG-3: number and issue date) and carries a reason
--                      code and mandatory reason text (KSA-10). Its money is
--                      its own: a debit note is a separate receivable with
--                      its own `paid_halalas`, because the invoice's paid,
--                      cancelled and credited states are final and a charge
--                      folded into a paid invoice would have to reopen it.
--                      The ZATCA Phase-2 columns mirror credit_notes (0041):
--                      an onboarded org's debit note is signed and chained.
-- debit_note_lines     the new charges, priced by the client per unit, totalled
--                      by the server. qty numeric(12,3) like every quantity
--                      since 0030.
-- debit_note_payments  money received against a note.
--
-- Tenancy is the discipline of every tenant table: ENABLE + FORCE RLS,
-- permissive p_tenant, restrictive r_branch, restrictive r_self deny, and a
-- bump_version trigger. Grants come from scripts/migrate.ts.

CREATE TABLE IF NOT EXISTS "debit_notes" (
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
	"subtotal_halalas" bigint DEFAULT 0 NOT NULL,
	"discount_halalas" bigint DEFAULT 0 NOT NULL,
	"tax_halalas" bigint DEFAULT 0 NOT NULL,
	"total_halalas" bigint DEFAULT 0 NOT NULL,
	"paid_halalas" bigint DEFAULT 0 NOT NULL,
	"seller_vat_number" varchar(20),
	"buyer_vat_number" varchar(20),
	"issued_at" timestamp with time zone,
	"issued_by" varchar(26),
	"notes" text,
	"qr_code" text,
	"hash_prev" varchar(64),
	"hash_self" varchar(64),
	"hash_scheme" varchar(8),
	"icv" bigint,
	"zatca_status" varchar(20),
	"zatca_profile" varchar(10),
	"zatca_uuid" varchar(36),
	"signed_xml" text,
	"cleared_xml" text,
	"zatca_messages" jsonb,
	"zatca_settled_at" timestamp with time zone,
	CONSTRAINT "debit_notes_status_known" CHECK (status IN ('draft', 'issued', 'cancelled')),
	CONSTRAINT "debit_notes_reason_present" CHECK (length(btrim(reason)) > 0),
	CONSTRAINT "debit_notes_money_non_negative" CHECK (
		subtotal_halalas >= 0 AND discount_halalas >= 0 AND tax_halalas >= 0
		AND total_halalas >= 0 AND paid_halalas >= 0
	),
	CONSTRAINT "debit_notes_total_identity" CHECK (total_halalas = subtotal_halalas - discount_halalas + tax_halalas),
	CONSTRAINT "debit_notes_paid_within_total" CHECK (paid_halalas <= total_halalas),
	CONSTRAINT "debit_notes_paid_only_when_issued" CHECK (paid_halalas = 0 OR status = 'issued'),
	CONSTRAINT "debit_notes_hash_scheme_known" CHECK (hash_scheme IS NULL OR hash_scheme = 'zatca'),
	CONSTRAINT "debit_notes_icv_positive" CHECK (icv IS NULL OR icv > 0),
	CONSTRAINT "debit_notes_zatca_status_known" CHECK (zatca_status IS NULL OR zatca_status IN
	  ('pending_clearance', 'cleared', 'pending_reporting', 'reported', 'rejected')),
	CONSTRAINT "debit_notes_zatca_profile_known" CHECK (zatca_profile IS NULL OR zatca_profile IN ('standard', 'simplified')),
	CONSTRAINT "debit_notes_zatca_signed" CHECK ((zatca_status IS NULL) = (signed_xml IS NULL)
	   AND (zatca_status IS NULL) = (zatca_uuid IS NULL)
	   AND (zatca_status IS NULL) = (hash_scheme IS NULL)
	   AND (hash_scheme IS NULL) = (hash_self IS NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "debit_notes_org_code_idx" ON "debit_notes" ("org_id","code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "debit_notes_invoice_idx" ON "debit_notes" ("org_id","invoice_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "debit_notes_org_icv_idx" ON "debit_notes" ("org_id","icv") WHERE icv IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "debit_notes_org_zatca_uuid_idx" ON "debit_notes" ("org_id","zatca_uuid") WHERE zatca_uuid IS NOT NULL;
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "debit_note_lines" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"debit_note_id" varchar(26) NOT NULL REFERENCES "debit_notes"("id") ON DELETE RESTRICT,
	"description" varchar(300) NOT NULL,
	"description_ar" varchar(300),
	"kind" varchar(16) NOT NULL,
	"qty" numeric(12, 3) NOT NULL,
	"unit_price_halalas" bigint NOT NULL,
	"part_sku" varchar(64),
	"sort" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "debit_note_lines_qty_positive" CHECK (qty > 0),
	CONSTRAINT "debit_note_lines_price_positive" CHECK (unit_price_halalas > 0)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "debit_note_lines_note_idx" ON "debit_note_lines" ("org_id","debit_note_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "debit_note_payments" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"debit_note_id" varchar(26) NOT NULL REFERENCES "debit_notes"("id") ON DELETE RESTRICT,
	"paid_on" date NOT NULL,
	"method" varchar(40) NOT NULL,
	"reference" varchar(64),
	"amount_halalas" bigint NOT NULL,
	"note" text,
	CONSTRAINT "debit_note_payments_amount_positive" CHECK (amount_halalas > 0)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "debit_note_payments_note_idx" ON "debit_note_payments" ("org_id","debit_note_id");
--> statement-breakpoint

-- ─────────────────────────────────────────────── RLS, identical on all three
ALTER TABLE "debit_notes" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "debit_notes" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "debit_notes" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "debit_notes" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "debit_notes" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER debit_notes_bump_version BEFORE UPDATE ON "debit_notes"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "debit_note_lines" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "debit_note_lines" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "debit_note_lines" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "debit_note_lines" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "debit_note_lines" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER debit_note_lines_bump_version BEFORE UPDATE ON "debit_note_lines"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "debit_note_payments" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "debit_note_payments" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "debit_note_payments" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "debit_note_payments" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "debit_note_payments" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER debit_note_payments_bump_version BEFORE UPDATE ON "debit_note_payments"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
-- A chained or signed debit note is as immutable as an invoice (0041).
CREATE TRIGGER debit_notes_zatca_immutable BEFORE UPDATE ON "debit_notes"
  FOR EACH ROW EXECUTE FUNCTION zatca_chained_document_immutable();
--> statement-breakpoint
-- The queue carries debit notes too.
ALTER TABLE "zatca_submissions" DROP CONSTRAINT IF EXISTS "zatca_submissions_type_known";
--> statement-breakpoint
ALTER TABLE "zatca_submissions" ADD CONSTRAINT "zatca_submissions_type_known"
  CHECK (document_type IN ('invoice', 'credit_note', 'debit_note'));
