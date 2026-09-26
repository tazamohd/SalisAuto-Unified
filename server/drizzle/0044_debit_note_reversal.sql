-- A debit note is reversed by a credit note that references it.
--
-- A debit note (0042) is its own receivable, so its reversal is too: a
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

ALTER TABLE "credit_notes" ALTER COLUMN "invoice_id" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "credit_notes" ALTER COLUMN "invoice_code" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "credit_notes" ALTER COLUMN "invoice_issued_at" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "credit_notes"
  ADD COLUMN IF NOT EXISTS "debit_note_id" varchar(26) REFERENCES "debit_notes"("id") ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS "debit_note_code" varchar(32),
  ADD COLUMN IF NOT EXISTS "debit_note_issued_at" timestamp with time zone;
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
  ADD COLUMN IF NOT EXISTS "debit_note_line_id" varchar(26) REFERENCES "debit_note_lines"("id") ON DELETE RESTRICT;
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
  ADD COLUMN IF NOT EXISTS "debit_note_id" varchar(26) REFERENCES "debit_notes"("id") ON DELETE RESTRICT;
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
