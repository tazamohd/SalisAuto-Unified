-- NS7's insurance_claims columns, NOT NULL as schema.ts declares them.
--
-- 0060_ns7_insurance_cases adds these with `ADD COLUMN IF NOT EXISTS ...
-- DEFAULT ...`, which fills existing rows but leaves the column nullable,
-- while schema.ts declares each `.notNull().default(...)`. The application
-- always writes them through the defaults, so the database simply did not
-- enforce what the code assumes; tests/schema-parity.test.ts reports the
-- drift. Any NULL a direct write may have left is set to the column's default
-- first, then the constraint is added.

--> statement-breakpoint
UPDATE "insurance_claims" SET
  "incident_type" = coalesce("incident_type", 'collision'),
  "fault_status" = coalesce("fault_status", 'unknown'),
  "claimant_type" = coalesce("claimant_type", 'policyholder'),
  "report_source" = coalesce("report_source", 'manual'),
  "liability_status" = coalesce("liability_status", 'unknown'),
  "coverage_status" = coalesce("coverage_status", 'pending'),
  "total_loss_flag" = coalesce("total_loss_flag", false),
  "customer_contribution_halalas" = coalesce("customer_contribution_halalas", 0)
WHERE "incident_type" IS NULL OR "fault_status" IS NULL OR "claimant_type" IS NULL
   OR "report_source" IS NULL OR "liability_status" IS NULL OR "coverage_status" IS NULL
   OR "total_loss_flag" IS NULL OR "customer_contribution_halalas" IS NULL;
--> statement-breakpoint
ALTER TABLE "insurance_claims"
  ALTER COLUMN "incident_type" SET NOT NULL,
  ALTER COLUMN "fault_status" SET NOT NULL,
  ALTER COLUMN "claimant_type" SET NOT NULL,
  ALTER COLUMN "report_source" SET NOT NULL,
  ALTER COLUMN "liability_status" SET NOT NULL,
  ALTER COLUMN "coverage_status" SET NOT NULL,
  ALTER COLUMN "total_loss_flag" SET NOT NULL,
  ALTER COLUMN "customer_contribution_halalas" SET NOT NULL;
