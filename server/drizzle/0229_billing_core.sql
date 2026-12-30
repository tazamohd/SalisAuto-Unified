-- 0229 — Billing core (C3, PLAN §2 BillingService; HANDOFF §4 rules 1, 2, 5,
-- §5 fleet rules, §6 insurance rules).
--
-- * invoices.invoice_kind: b2b (standard profile, cleared) | b2c (simplified,
--   reported). Null on a draft that has not been given one yet; set at the
--   latest when the invoice is issued. A b2b invoice carries the buyer's VAT
--   number. Issued rows are backfilled from the profile they were signed in,
--   else from whether they carry a buyer VAT number.
-- * invoices.resubmits_invoice_id: a corrected re-issue of a ZATCA-rejected
--   invoice names the rejected one (which is voided, never edited).
-- * invoices.job_card_share: null on a job card's main invoice; 'deductible' on
--   the policyholder's deductible, raised beside the insurer's invoice for the
--   same card (HANDOFF §6). The one-live-invoice-per-job rule of 0184 keeps its
--   name and holds for every main invoice exactly as before; a share gets the
--   same rule of its own. The application writes it only from the insurance
--   payer strategy; an invoice typed by hand never carries one.
-- * Cleared invoices are immutable: once zatca_status is cleared or reported,
--   no column of the invoice changes except the settlement bookkeeping listed
--   in invoices_cleared_immutable(), and none of its lines changes at all. The
--   comparison is over the whole row (to_jsonb minus the listed columns), so
--   a column added later is frozen too without editing this trigger.
-- * partners.on_hold (+ reason): a payer on hold (fleet / insurer exposure).
-- * payments.partner_id: who paid, for a payment that pays many invoices.
-- * payment_allocations: payment → many invoices. Append-only; the database
--   refuses an allocation that would take a payment past its amount. Every
--   existing single-invoice payment is backfilled as one allocation.
-- * short_pays: a payer paid less than the invoice. accept ⇒ a credit note for
--   the difference (the invoice untouched); dispute ⇒ an invoice_disputes row.
-- * invoice_disputes: reason code, note, status, resolution, optional credit
--   note.
-- * credit_note_lines: an amount line (a short-pay or dispute settlement)
--   names no source line; a line still never names both an invoice line and a
--   debit-note line.
--
-- Every new table: tenant columns, RLS in the 0085/0086/0227 style
-- (p_tenant, r_branch, r_self and r_external restrictive, initplan form).

-- ───────────────────────────────────────── composite keys this file points at
CREATE UNIQUE INDEX IF NOT EXISTS "payments_org_id_key" ON "payments" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "credit_notes_org_id_key" ON "credit_notes" USING btree ("org_id","id");

--> statement-breakpoint
-- ───────────────────────────────────────────────────────────── invoices
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "invoice_kind" varchar(3);
--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "resubmits_invoice_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "job_card_share" varchar(20);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "invoices" ADD CONSTRAINT "invoices_job_card_share_check"
    CHECK ("job_card_share" IS NULL OR ("job_card_share" = 'deductible' AND "job_card_id" IS NOT NULL));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- No row carries a share yet, so the narrowed index holds the same rows the
-- 0184 one did and cannot fail to build.
DROP INDEX IF EXISTS "invoices_org_job_card_id_idx";
--> statement-breakpoint
CREATE UNIQUE INDEX "invoices_org_job_card_id_idx" ON "invoices" USING btree ("org_id","job_card_id")
  WHERE job_card_id IS NOT NULL AND deleted_at IS NULL AND job_card_duplicate_of IS NULL AND job_card_share IS NULL AND status NOT IN ('cancelled', 'credited');
--> statement-breakpoint
CREATE UNIQUE INDEX "invoices_org_job_card_share_idx" ON "invoices" USING btree ("org_id","job_card_id","job_card_share")
  WHERE job_card_id IS NOT NULL AND deleted_at IS NULL AND job_card_share IS NOT NULL AND status NOT IN ('cancelled', 'credited');
--> statement-breakpoint
-- The backfill is metadata about issued rows, not an edit to them: as in
-- 0047, it runs under the platform scope (FORCE RLS) with the user triggers
-- off, so no row's version is bumped and the 0047 guard does not judge it.
SELECT set_config('app.scope', 'platform', true);
--> statement-breakpoint
ALTER TABLE "invoices" DISABLE TRIGGER USER;
--> statement-breakpoint
UPDATE "invoices"
   SET "invoice_kind" = CASE
         WHEN "zatca_profile" = 'standard' THEN 'b2b'
         WHEN "zatca_profile" = 'simplified' THEN 'b2c'
         WHEN "buyer_vat_number" IS NOT NULL THEN 'b2b'
         ELSE 'b2c' END
 WHERE "issued_at" IS NOT NULL AND "invoice_kind" IS NULL;
--> statement-breakpoint
ALTER TABLE "invoices" ENABLE TRIGGER USER;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "invoices" ADD CONSTRAINT "invoices_kind_check"
    CHECK ("invoice_kind" IS NULL OR "invoice_kind" IN ('b2b','b2c'));
  ALTER TABLE "invoices" ADD CONSTRAINT "invoices_kind_b2b_buyer_vat"
    CHECK ("invoice_kind" IS DISTINCT FROM 'b2b' OR "buyer_vat_number" IS NOT NULL);
  ALTER TABLE "invoices" ADD CONSTRAINT "invoices_resubmits_fk"
    FOREIGN KEY ("org_id","resubmits_invoice_id") REFERENCES "public"."invoices"("org_id","id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "invoices" ADD CONSTRAINT "invoices_resubmits_not_self" CHECK ("resubmits_invoice_id" IS DISTINCT FROM "id");
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A rejected invoice is re-issued once.
CREATE UNIQUE INDEX IF NOT EXISTS "invoices_resubmits_once_idx" ON "invoices" USING btree ("org_id","resubmits_invoice_id")
  WHERE "resubmits_invoice_id" IS NOT NULL;
--> statement-breakpoint
-- Cleared means final. Settlement bookkeeping is the only change allowed, and
-- the status may only move between payment states. This is the invoices
-- table's `invoices_zatca_immutable` trigger from 0047, re-pointed at a
-- function that keeps 0047's chain and signature checks word for word and
-- adds the cleared-row check; credit and debit notes keep the 0047 function.
CREATE OR REPLACE FUNCTION invoices_document_immutable() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  bookkeeping constant text[] := ARRAY['status','paid_halalas','credited_halalas','credit_applied_halalas',
                                       'updated_at','updated_by','version'];
BEGIN
  IF OLD.hash_self IS NOT NULL AND (
       NEW.hash_self IS DISTINCT FROM OLD.hash_self
    OR NEW.hash_prev IS DISTINCT FROM OLD.hash_prev
    OR NEW.icv IS DISTINCT FROM OLD.icv
    OR NEW.hash_scheme IS DISTINCT FROM OLD.hash_scheme) THEN
    RAISE EXCEPTION '%: % is chained; its hash, parent, ICV and recipe are immutable', TG_TABLE_NAME, OLD.id
      USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.signed_xml IS NOT NULL AND (
       NEW.signed_xml IS DISTINCT FROM OLD.signed_xml
    OR NEW.zatca_uuid IS DISTINCT FROM OLD.zatca_uuid
    OR NEW.zatca_profile IS DISTINCT FROM OLD.zatca_profile
    OR NEW.qr_code IS DISTINCT FROM OLD.qr_code) THEN
    RAISE EXCEPTION '%: % is signed; its document, UUID, profile and QR are immutable', TG_TABLE_NAME, OLD.id
      USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.zatca_status IN ('cleared','reported') THEN
    IF (to_jsonb(NEW) - bookkeeping) IS DISTINCT FROM (to_jsonb(OLD) - bookkeeping) THEN
      RAISE EXCEPTION 'invoices: % is cleared by ZATCA; only its settlement figures may change — raise a credit note', OLD.id
        USING ERRCODE = 'check_violation', CONSTRAINT = 'invoices_cleared_immutable';
    END IF;
    IF NEW.status IS DISTINCT FROM OLD.status
       AND NEW.status NOT IN ('unpaid','partial','paid','overdue','credited') THEN
      RAISE EXCEPTION 'invoices: % is cleared by ZATCA; its status moves only between payment states', OLD.id
        USING ERRCODE = 'check_violation', CONSTRAINT = 'invoices_cleared_immutable';
    END IF;
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE OR REPLACE TRIGGER invoices_zatca_immutable BEFORE UPDATE ON "invoices"
  FOR EACH ROW EXECUTE FUNCTION invoices_document_immutable();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION invoices_cleared_no_delete() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.zatca_status IN ('cleared','reported') THEN
    RAISE EXCEPTION 'invoices: % is cleared by ZATCA and is never deleted; raise a credit note', OLD.id
      USING ERRCODE = 'check_violation', CONSTRAINT = 'invoices_cleared_immutable';
  END IF;
  RETURN OLD;
END $$;
--> statement-breakpoint
CREATE TRIGGER invoices_cleared_no_delete BEFORE DELETE ON "invoices"
  FOR EACH ROW EXECUTE FUNCTION invoices_cleared_no_delete();
--> statement-breakpoint
-- The lines of a cleared invoice are never written. SECURITY DEFINER with the
-- scope raised for its own body (the 0129 pattern) so the parent's status is
-- read whatever the writer's row scope.
CREATE OR REPLACE FUNCTION invoice_lines_cleared_immutable() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public SET app.scope = 'platform' AS $$
DECLARE
  parent text;
  cleared boolean;
BEGIN
  parent := CASE WHEN TG_OP = 'DELETE' THEN OLD.invoice_id ELSE NEW.invoice_id END;
  SELECT zatca_status IN ('cleared','reported') INTO cleared FROM invoices WHERE id = parent;
  IF NOT cleared AND TG_OP = 'UPDATE' AND NEW.invoice_id IS DISTINCT FROM OLD.invoice_id THEN
    SELECT zatca_status IN ('cleared','reported') INTO cleared FROM invoices WHERE id = OLD.invoice_id;
  END IF;
  IF coalesce(cleared, false) THEN
    RAISE EXCEPTION 'invoice_lines: invoice % is cleared by ZATCA; its lines are final — raise a credit note', parent
      USING ERRCODE = 'check_violation', CONSTRAINT = 'invoice_lines_cleared_immutable';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER invoice_lines_cleared_immutable BEFORE INSERT OR UPDATE OR DELETE ON "invoice_lines"
  FOR EACH ROW EXECUTE FUNCTION invoice_lines_cleared_immutable();

--> statement-breakpoint
-- ───────────────────────────────────────────────────── partners, payments
ALTER TABLE "partners" ADD COLUMN IF NOT EXISTS "on_hold" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "partners" ADD COLUMN IF NOT EXISTS "on_hold_reason" varchar(500);
--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "partner_id" varchar(26);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "payments" ADD CONSTRAINT "payments_partner_fk"
    FOREIGN KEY ("org_id","partner_id") REFERENCES "public"."partners"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "payments_partner_idx" ON "payments" USING btree ("org_id","partner_id") WHERE "partner_id" IS NOT NULL;

--> statement-breakpoint
-- ──────────────────────────────────────────────────────── credit note lines
ALTER TABLE "credit_note_lines" DROP CONSTRAINT IF EXISTS "credit_note_lines_one_source";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "credit_note_lines" ADD CONSTRAINT "credit_note_lines_at_most_one_source"
    CHECK ("invoice_line_id" IS NULL OR "debit_note_line_id" IS NULL);
EXCEPTION WHEN duplicate_object THEN null; END $$;

--> statement-breakpoint
-- ────────────────────────────────────────────────────── payment_allocations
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
	"amount_halalas" bigint NOT NULL,
	"mode" varchar(16) NOT NULL,
	CONSTRAINT "payment_allocations_amount_positive" CHECK ("amount_halalas" > 0),
	CONSTRAINT "payment_allocations_mode_check" CHECK ("mode" IN ('oldest_first','explicit','direct'))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_payment_fk"
    FOREIGN KEY ("org_id","payment_id") REFERENCES "public"."payments"("org_id","id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_invoice_fk"
    FOREIGN KEY ("org_id","invoice_id") REFERENCES "public"."invoices"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "payment_allocations_org_id_key" ON "payment_allocations" USING btree ("org_id","id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "payment_allocations_payment_idx" ON "payment_allocations" USING btree ("org_id","payment_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "payment_allocations_invoice_idx" ON "payment_allocations" USING btree ("org_id","invoice_id");
--> statement-breakpoint
-- One allocation row for every existing single-invoice payment.
INSERT INTO "payment_allocations" ("id","org_id","branch_id","created_at","updated_at","created_by","updated_by",
                                   "payment_id","invoice_id","amount_halalas","mode")
SELECT p."id", p."org_id", p."branch_id", p."created_at", p."created_at", p."created_by", p."created_by",
       p."id", p."invoice_id", p."amount_halalas", 'direct'
  FROM "payments" p
 WHERE p."invoice_id" IS NOT NULL AND p."deleted_at" IS NULL AND p."amount_halalas" > 0
ON CONFLICT ("id") DO NOTHING;
--> statement-breakpoint
-- No payment is allocated past its amount. The payment row is locked so two
-- allocations of one payment queue here. SECURITY DEFINER with the scope
-- raised, as above, so the sum is over every allocation of the payment.
CREATE OR REPLACE FUNCTION payment_allocations_within_payment() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public SET app.scope = 'platform' AS $$
DECLARE
  paid bigint;
  taken bigint;
BEGIN
  SELECT amount_halalas INTO paid FROM payments WHERE id = NEW.payment_id AND org_id = NEW.org_id FOR UPDATE;
  SELECT coalesce(sum(amount_halalas), 0) INTO taken FROM payment_allocations
   WHERE payment_id = NEW.payment_id AND org_id = NEW.org_id AND deleted_at IS NULL;
  IF paid IS NULL OR taken + NEW.amount_halalas > paid THEN
    RAISE EXCEPTION 'payment_allocations: payment % would be allocated past its amount', NEW.payment_id
      USING ERRCODE = 'check_violation', CONSTRAINT = 'payment_allocations_within_payment';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER payment_allocations_within_payment BEFORE INSERT ON "payment_allocations"
  FOR EACH ROW EXECUTE FUNCTION payment_allocations_within_payment();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION payment_allocations_append_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'payment_allocations is append-only: an allocation is never edited' USING ERRCODE = '42501';
END $$;
--> statement-breakpoint
CREATE TRIGGER payment_allocations_no_change BEFORE UPDATE OR DELETE ON "payment_allocations"
  FOR EACH ROW EXECUTE FUNCTION payment_allocations_append_only();
--> statement-breakpoint
CREATE TRIGGER payment_allocations_no_truncate BEFORE TRUNCATE ON "payment_allocations"
  FOR EACH STATEMENT EXECUTE FUNCTION payment_allocations_append_only();

--> statement-breakpoint
-- ─────────────────────────────────────────────────────────── invoice_disputes
CREATE TABLE IF NOT EXISTS "invoice_disputes" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"invoice_id" varchar(26) NOT NULL,
	"reason_code" varchar(32) NOT NULL,
	"note" varchar(2000) NOT NULL,
	"amount_halalas" bigint,
	"status" varchar(16) DEFAULT 'open' NOT NULL,
	"outcome" varchar(16),
	"resolution_note" varchar(2000),
	"credit_note_id" varchar(26),
	"resolved_at" timestamp with time zone,
	"resolved_by" varchar(26),
	CONSTRAINT "invoice_disputes_reason_check"
	  CHECK ("reason_code" IN ('more_hours_than_approved','billed_twice','not_done','short_pay','other')),
	CONSTRAINT "invoice_disputes_status_check" CHECK ("status" IN ('open','resolved')),
	CONSTRAINT "invoice_disputes_outcome_check" CHECK ("outcome" IS NULL OR "outcome" IN ('credit_note','no_change')),
	CONSTRAINT "invoice_disputes_amount_check" CHECK ("amount_halalas" IS NULL OR "amount_halalas" > 0),
	-- Resolved means an outcome, who and when; a credit note only for that outcome.
	CONSTRAINT "invoice_disputes_resolved_check"
	  CHECK (("status" = 'resolved') = ("outcome" IS NOT NULL AND "resolved_at" IS NOT NULL AND "resolved_by" IS NOT NULL
	         AND "resolution_note" IS NOT NULL)),
	CONSTRAINT "invoice_disputes_credit_check" CHECK (("outcome" = 'credit_note') = ("credit_note_id" IS NOT NULL))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "invoice_disputes" ADD CONSTRAINT "invoice_disputes_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "invoice_disputes" ADD CONSTRAINT "invoice_disputes_invoice_fk"
    FOREIGN KEY ("org_id","invoice_id") REFERENCES "public"."invoices"("org_id","id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "invoice_disputes" ADD CONSTRAINT "invoice_disputes_credit_note_fk"
    FOREIGN KEY ("org_id","credit_note_id") REFERENCES "public"."credit_notes"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "invoice_disputes_org_id_key" ON "invoice_disputes" USING btree ("org_id","id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "invoice_disputes_invoice_idx" ON "invoice_disputes" USING btree ("org_id","invoice_id");
--> statement-breakpoint
CREATE TRIGGER invoice_disputes_bump_version BEFORE UPDATE ON "invoice_disputes"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
-- A resolved dispute is final.
CREATE OR REPLACE FUNCTION invoice_disputes_resolved_final() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' OR OLD.status = 'resolved' THEN
    RAISE EXCEPTION 'invoice_disputes: % is resolved and final', OLD.id USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER invoice_disputes_resolved_final BEFORE UPDATE OR DELETE ON "invoice_disputes"
  FOR EACH ROW EXECUTE FUNCTION invoice_disputes_resolved_final();

--> statement-breakpoint
-- ──────────────────────────────────────────────────────────────── short_pays
CREATE TABLE IF NOT EXISTS "short_pays" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"invoice_id" varchar(26) NOT NULL,
	"received_halalas" bigint NOT NULL,
	"shortfall_halalas" bigint NOT NULL,
	"reason" varchar(500) NOT NULL,
	"resolution" varchar(8) NOT NULL,
	"credit_note_id" varchar(26),
	"dispute_id" varchar(26),
	CONSTRAINT "short_pays_received_check" CHECK ("received_halalas" >= 0),
	CONSTRAINT "short_pays_shortfall_check" CHECK ("shortfall_halalas" > 0),
	CONSTRAINT "short_pays_resolution_check" CHECK ("resolution" IN ('accept','dispute')),
	-- Accepted ⇒ a credit note; disputed ⇒ a dispute. Never both.
	CONSTRAINT "short_pays_outcome_check"
	  CHECK (("resolution" = 'accept' AND "credit_note_id" IS NOT NULL AND "dispute_id" IS NULL)
	      OR ("resolution" = 'dispute' AND "dispute_id" IS NOT NULL AND "credit_note_id" IS NULL))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "short_pays" ADD CONSTRAINT "short_pays_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "short_pays" ADD CONSTRAINT "short_pays_invoice_fk"
    FOREIGN KEY ("org_id","invoice_id") REFERENCES "public"."invoices"("org_id","id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "short_pays" ADD CONSTRAINT "short_pays_credit_note_fk"
    FOREIGN KEY ("org_id","credit_note_id") REFERENCES "public"."credit_notes"("org_id","id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "short_pays" ADD CONSTRAINT "short_pays_dispute_fk"
    FOREIGN KEY ("org_id","dispute_id") REFERENCES "public"."invoice_disputes"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "short_pays_org_id_key" ON "short_pays" USING btree ("org_id","id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "short_pays_invoice_idx" ON "short_pays" USING btree ("org_id","invoice_id");
--> statement-breakpoint
CREATE OR REPLACE FUNCTION short_pays_append_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'short_pays is append-only: a recorded short pay is never edited' USING ERRCODE = '42501';
END $$;
--> statement-breakpoint
CREATE TRIGGER short_pays_no_change BEFORE UPDATE OR DELETE ON "short_pays"
  FOR EACH ROW EXECUTE FUNCTION short_pays_append_only();
--> statement-breakpoint
CREATE TRIGGER short_pays_no_truncate BEFORE TRUNCATE ON "short_pays"
  FOR EACH STATEMENT EXECUTE FUNCTION short_pays_append_only();

--> statement-breakpoint
-- ───────────────────────────────────────────────────────────── row security
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['payment_allocations','invoice_disputes','short_pays'] LOOP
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
--> statement-breakpoint
SELECT set_config('app.scope', '', true);
