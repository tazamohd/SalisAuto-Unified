-- What kind of business a tenant is.
--
-- The registration form now asks whether the registrant is a garage, a fleet
-- operator, an insurance company, a spare-parts store or a supplier, and the
-- answer is kept on the organization row. Every row that predates the column
-- is a garage, which is what every one of them was registered as.
--
-- Presentation, not authority: a fleet operator's owner holds exactly what a
-- garage's owner holds. The kind changes what the form asks for, where a new
-- owner lands and what the organization is listed as. No RLS change: the
-- column is read through the same `GET /organization` the tenant already has.

ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "kind" varchar(16) NOT NULL DEFAULT 'garage';
--> statement-breakpoint
ALTER TABLE "organizations" DROP CONSTRAINT IF EXISTS "organizations_kind_check";
--> statement-breakpoint
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_kind_check"
  CHECK ("kind" IN ('garage', 'fleet', 'insurer', 'parts_store', 'supplier'));
