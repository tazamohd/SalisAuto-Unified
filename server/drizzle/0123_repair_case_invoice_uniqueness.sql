-- A settlement document settles one case: without these, one cleared insurer
-- invoice could satisfy the ZATCA close gate on every open case at once. The
-- link-invoices route refuses the reuse with a 409 first; these indexes hold
-- the rule under concurrency. Partial, so soft-deleted cases and cases that
-- have not reached settlement (null ids) never collide.
CREATE UNIQUE INDEX IF NOT EXISTS "repair_cases_insurer_invoice_idx"
  ON "repair_cases" ("insurer_invoice_id")
  WHERE "insurer_invoice_id" is not null and "deleted_at" is null;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "repair_cases_customer_invoice_idx"
  ON "repair_cases" ("customer_invoice_id")
  WHERE "customer_invoice_id" is not null and "deleted_at" is null;
--> statement-breakpoint
-- The audited void (intake/verify -> closed) is a third way a file closes:
-- same shape as the original check, with 'void' among the outcomes a closed
-- file may carry.
ALTER TABLE "repair_cases" DROP CONSTRAINT IF EXISTS "repair_cases_closed_check";
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "repair_cases" ADD CONSTRAINT "repair_cases_closed_check"
    CHECK (
      (stage = 'closed' AND outcome IN ('completed','rejected','void') AND closed_at IS NOT NULL)
      OR (stage <> 'closed' AND outcome IS NULL AND closed_at IS NULL)
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;
