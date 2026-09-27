-- A debit note is reversed by a credit note that references it.
--
-- A debit note (0048) is its own receivable, so its reversal is too: a
-- credit note (ZATCA 381) whose billing reference (BG-3) is the DEBIT NOTE —
-- its code and issue date — and whose effects reduce the debit note's balance
-- (or, for the part already paid, become a refund), never the invoice's.
--
-- credit_notes      now references exactly one of an invoice or a debit note.
--                   `invoice_id`, `invoice_code` and `invoice_issued_at` become
--                   nullable; `debit_note_id`, `debit_note_code` and
--                   `debit_note_issued_at` are their twins. Every invoice-keyed
--                   query (`invoice_id = …`) therefore excludes a debit-note
--                   reversal by construction — its money is not the invoice's.
-- credit_note_lines names exactly one of an invoice line or a debit-note line.
-- credit_note_refunds names exactly one of the invoice or the debit note whose
--                   collected money it pays back.
-- debit_notes       gains `credited_halalas` and `credit_applied_halalas`, the
--                   twins of the invoice's (0032): balance is
--                   total − paid − credit_applied, held by CHECK.
--
-- The new references stay inside one tenant by construction: they are
-- composite foreign keys on (org_id, id), so a row of one org can never name
-- another org's debit note or line (an FK check bypasses RLS, and a
-- single-column FK would both allow the link and reveal whether the id
-- exists). A trigger keeps a line's source and a refund's source consistent
-- with their credit note's reference, and an issued or signed credit note's
-- reference (BG-3) is frozen, as 0047 froze its signed content.

CREATE UNIQUE INDEX IF NOT EXISTS "debit_notes_org_id_id_idx" ON "debit_notes" ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "debit_note_lines_org_id_id_idx" ON "debit_note_lines" ("org_id","id");
--> statement-breakpoint

ALTER TABLE "credit_notes" ALTER COLUMN "invoice_id" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "credit_notes" ALTER COLUMN "invoice_code" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "credit_notes" ALTER COLUMN "invoice_issued_at" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "credit_notes"
  ADD COLUMN IF NOT EXISTS "debit_note_id" varchar(26),
  ADD COLUMN IF NOT EXISTS "debit_note_code" varchar(32),
  ADD COLUMN IF NOT EXISTS "debit_note_issued_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "credit_notes" ADD CONSTRAINT "credit_notes_debit_note_fk"
  FOREIGN KEY ("org_id","debit_note_id") REFERENCES "debit_notes"("org_id","id") ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE "credit_notes" ADD CONSTRAINT "credit_notes_one_reference" CHECK (
  (invoice_id IS NULL) <> (debit_note_id IS NULL)
  AND (invoice_id IS NULL OR (invoice_code IS NOT NULL AND invoice_issued_at IS NOT NULL))
  AND (debit_note_id IS NULL OR (debit_note_code IS NOT NULL AND debit_note_issued_at IS NOT NULL))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "credit_notes_debit_note_idx" ON "credit_notes" ("org_id","debit_note_id") WHERE debit_note_id IS NOT NULL;
--> statement-breakpoint

ALTER TABLE "credit_note_lines" ALTER COLUMN "invoice_line_id" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "credit_note_lines"
  ADD COLUMN IF NOT EXISTS "debit_note_line_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "credit_note_lines" ADD CONSTRAINT "credit_note_lines_debit_note_line_fk"
  FOREIGN KEY ("org_id","debit_note_line_id") REFERENCES "debit_note_lines"("org_id","id") ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE "credit_note_lines" ADD CONSTRAINT "credit_note_lines_one_source"
  CHECK ((invoice_line_id IS NULL) <> (debit_note_line_id IS NULL));
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "credit_note_lines_once_per_debit_line_idx"
  ON "credit_note_lines" ("credit_note_id","debit_note_line_id") WHERE deleted_at IS NULL AND debit_note_line_id IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "credit_note_lines_debit_line_idx"
  ON "credit_note_lines" ("org_id","debit_note_line_id") WHERE debit_note_line_id IS NOT NULL;
--> statement-breakpoint

ALTER TABLE "credit_note_refunds" ALTER COLUMN "invoice_id" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "credit_note_refunds"
  ADD COLUMN IF NOT EXISTS "debit_note_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "credit_note_refunds" ADD CONSTRAINT "credit_note_refunds_debit_note_fk"
  FOREIGN KEY ("org_id","debit_note_id") REFERENCES "debit_notes"("org_id","id") ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE "credit_note_refunds" ADD CONSTRAINT "credit_note_refunds_one_source"
  CHECK ((invoice_id IS NULL) <> (debit_note_id IS NULL));
--> statement-breakpoint

ALTER TABLE "debit_notes"
  ADD COLUMN IF NOT EXISTS "credited_halalas" bigint DEFAULT 0 NOT NULL,
  ADD COLUMN IF NOT EXISTS "credit_applied_halalas" bigint DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "debit_notes" DROP CONSTRAINT IF EXISTS "debit_notes_paid_within_total";
--> statement-breakpoint
ALTER TABLE "debit_notes" ADD CONSTRAINT "debit_notes_settled_within_total"
  CHECK (paid_halalas + credit_applied_halalas <= total_halalas);
--> statement-breakpoint
ALTER TABLE "debit_notes" ADD CONSTRAINT "debit_notes_credited_within_total"
  CHECK (credit_applied_halalas >= 0 AND credit_applied_halalas <= credited_halalas AND credited_halalas <= total_halalas);
--> statement-breakpoint

-- An issued or signed credit note corrects one document, for good: its
-- reference (BG-3) is what it was signed and issued against, and the row may
-- not drift from it. Everything else about an issued note that legitimately
-- moves (its split at clearance, refunds, the authority's answer) is not here.
CREATE OR REPLACE FUNCTION credit_note_reference_immutable() RETURNS trigger
  LANGUAGE plpgsql AS
$$
BEGIN
  IF (OLD.status = 'issued' OR OLD.signed_xml IS NOT NULL) AND (
       NEW.invoice_id IS DISTINCT FROM OLD.invoice_id
    OR NEW.invoice_code IS DISTINCT FROM OLD.invoice_code
    OR NEW.invoice_issued_at IS DISTINCT FROM OLD.invoice_issued_at
    OR NEW.debit_note_id IS DISTINCT FROM OLD.debit_note_id
    OR NEW.debit_note_code IS DISTINCT FROM OLD.debit_note_code
    OR NEW.debit_note_issued_at IS DISTINCT FROM OLD.debit_note_issued_at) THEN
    RAISE EXCEPTION 'credit_notes: % is issued; the document it corrects is immutable', OLD.id
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER credit_notes_reference_immutable BEFORE UPDATE ON "credit_notes"
  FOR EACH ROW EXECUTE FUNCTION credit_note_reference_immutable();
--> statement-breakpoint

-- A credit-note line credits a line of the SAME document its note
-- references: an invoice line of that invoice, or a debit-note line of that
-- debit note. A refund pays back money of the document its note references.
-- Once the note is issued, a line's source is frozen with it.
CREATE OR REPLACE FUNCTION credit_note_source_consistent() RETURNS trigger
  LANGUAGE plpgsql AS
$$
DECLARE
  note record;
BEGIN
  SELECT invoice_id, debit_note_id, status INTO note FROM credit_notes WHERE id = NEW.credit_note_id;
  IF NOT FOUND THEN
    RETURN NEW; -- the credit_note_id foreign key reports it
  END IF;
  IF TG_TABLE_NAME = 'credit_note_refunds' THEN
    IF NEW.invoice_id IS DISTINCT FROM note.invoice_id OR NEW.debit_note_id IS DISTINCT FROM note.debit_note_id THEN
      RAISE EXCEPTION 'credit_note_refunds: % pays back a different document than its credit note references', NEW.id
        USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND note.status = 'issued' AND (
       NEW.invoice_line_id IS DISTINCT FROM OLD.invoice_line_id
    OR NEW.debit_note_line_id IS DISTINCT FROM OLD.debit_note_line_id) THEN
    RAISE EXCEPTION 'credit_note_lines: % belongs to an issued note; its source line is immutable', NEW.id
      USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.debit_note_line_id IS NOT NULL THEN
    IF note.debit_note_id IS NULL OR NOT EXISTS (
         SELECT 1 FROM debit_note_lines l WHERE l.id = NEW.debit_note_line_id AND l.debit_note_id = note.debit_note_id) THEN
      RAISE EXCEPTION 'credit_note_lines: % credits a line that is not on the debit note its credit note references', NEW.id
        USING ERRCODE = 'check_violation';
    END IF;
  ELSIF NEW.invoice_line_id IS NOT NULL THEN
    IF note.invoice_id IS NULL OR NOT EXISTS (
         SELECT 1 FROM invoice_lines l WHERE l.id = NEW.invoice_line_id AND l.invoice_id = note.invoice_id) THEN
      RAISE EXCEPTION 'credit_note_lines: % credits a line that is not on the invoice its credit note references', NEW.id
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER credit_note_lines_source_consistent BEFORE INSERT OR UPDATE ON "credit_note_lines"
  FOR EACH ROW EXECUTE FUNCTION credit_note_source_consistent();
--> statement-breakpoint
CREATE TRIGGER credit_note_refunds_source_consistent BEFORE INSERT OR UPDATE ON "credit_note_refunds"
  FOR EACH ROW EXECUTE FUNCTION credit_note_source_consistent();
