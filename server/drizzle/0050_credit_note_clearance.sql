-- A standard (B2B) credit note posts at clearance, not at issue.
--
-- 0032 held every issued note to `applied_to_receivable + refundable = total`:
-- the split was decided in the issue transaction. Under ZATCA Phase 2 a
-- standard note of an onboarded org is signed and chained at issue but is not
-- a tax document until ZATCA clears it, so its effects on the invoice and the
-- ledger — and therefore its split — are applied by the clearance
-- (`server/src/accounting/credit-effects.ts`). Until then the split is 0/0; a
-- note ZATCA rejects never applies and stays 0/0.
--
-- The CHECK keeps its full force everywhere else: an issued note that is not
-- awaiting clearance and was not rejected must be split exactly.
ALTER TABLE "credit_notes" DROP CONSTRAINT IF EXISTS "credit_notes_issued_split";
--> statement-breakpoint
ALTER TABLE "credit_notes" ADD CONSTRAINT "credit_notes_issued_split" CHECK (
  status <> 'issued'
  OR applied_to_receivable_halalas + refundable_halalas = total_halalas
  OR (zatca_status IN ('pending_clearance', 'rejected')
      AND applied_to_receivable_halalas = 0 AND refundable_halalas = 0)
);
