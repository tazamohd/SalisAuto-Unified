-- 0203 — a cancelled or fully credited invoice releases its estimate.
--
-- `invoices_estimate_once_idx` (0016) allows one invoice per estimate, whatever
-- that invoice's status. Cancelling a draft, or crediting an issued invoice in
-- full, releases the job card (0184) but went on holding the estimate, so the
-- job could never again be billed from the estimate the customer approved.
--
-- The index now leaves out the statuses 0184 leaves out, which are the
-- contract's `INVOICE_JOB_RELEASED_STATUSES`. A draft still holds its estimate.
--
-- No row is read or changed. The new predicate covers a subset of the rows the
-- old one did, so every row already stored satisfies it.
--
-- Row security: untouched. No table, column or policy is added or altered.
DROP INDEX IF EXISTS "invoices_estimate_once_idx";
--> statement-breakpoint
CREATE UNIQUE INDEX "invoices_estimate_once_idx" ON "invoices" ("org_id","estimate_id") WHERE estimate_id IS NOT NULL AND deleted_at IS NULL AND status NOT IN ('cancelled', 'credited');
