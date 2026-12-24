-- 0194 — a delivery signature can be erased (PDPL, `delivery_signature`).
--
-- Since 0019 the customer's signature at hand-over has been an image file, with
-- `storage_key` the only pointer to it, and `signed_by_name` beside it. No data
-- class named the table, so an erasure left both.
--
--   - `storage_key` becomes nullable: null means the image is no longer served.
--     The row, its checklist and its odometer reading stay as the workshop's
--     record that the car was handed over.
--   - `signature_purge_key` holds the key of an image still to be deleted from
--     storage. A file cannot be deleted inside the transaction (a rollback could
--     not bring it back) and storage can be down after it, so the key is parked
--     here by the erasure, and cleared only once the file is really gone. The
--     nightly retention job retries whatever is left (`retention/erased-files.ts`).
--
--   - `signature_archive_key` holds the key of an image a retention policy chose
--     to archive: kept, not served. A person's own erasure request moves it to
--     the purge key, so an archive never outlives that request.
--
-- The CHECK keeps the three apart: an image is served, archived or awaiting
-- deletion, never two at once.
--
-- Row security. No policy is added or altered: `delivery_signoffs` is already
-- ENABLE + FORCE ROW LEVEL SECURITY and its policies govern the row.
ALTER TABLE "delivery_signoffs" ALTER COLUMN "storage_key" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "delivery_signoffs" ADD COLUMN "signature_purge_key" varchar(255);
--> statement-breakpoint
ALTER TABLE "delivery_signoffs" ADD COLUMN "signature_archive_key" varchar(255);
--> statement-breakpoint
ALTER TABLE "delivery_signoffs" ADD CONSTRAINT "delivery_signoffs_one_key_check"
  CHECK (num_nonnulls("storage_key", "signature_purge_key", "signature_archive_key") <= 1);
--> statement-breakpoint
CREATE INDEX "delivery_signoffs_purge_idx" ON "delivery_signoffs" ("org_id") WHERE "signature_purge_key" IS NOT NULL;
