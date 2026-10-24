-- Document expiry (MM-02): a tenant's lead times become a choice rather than a
-- default, the sweep learns which day it last ran, and the daily job is allowed
-- to discover the tenants it has to sweep.
--
-- 0103 created the three tables. This migration makes one of them usable by
-- the daily job, which is the whole point of the feature, and it does so with
-- the narrowest grant the repository has for a job that must see across
-- tenants — the shape 0075 built for the approval-link worker.
--
-- **1. `lead_times` becomes nullable.** 0103 gave the column a NOT NULL
-- default of `{60,30,7}`, which made "this tenant chose 60, 30 and 7" and
-- "this tenant chose nothing" the same row. Only the first can say whether
-- anybody ever made the choice, so the absence of a choice is now a real
-- value: NULL means "never configured", and the defaults live in the contract
-- rather than being copied into a row on first write. The CHECK survives the
-- change and still refuses a list longer than twelve days or a day outside
-- 0–365 — NULL is the only value it now lets through.
--
-- **2. `last_swept_on` records the day a tenant was swept.** The tick runs
-- every hour; the column says which tenants have already been swept today, so
-- a tenant is swept once a day and not once an hour. The unique index on
-- `expiry_alerts` is what makes a second sweep harmless — this column is what
-- makes it rare.
--
-- **3. The `external` scope may read this table — for one principal only.**
-- The daily job has to find the tenants to sweep before it knows any of them,
-- and a tenant that has never opened the expiry screen has no row to be found
-- by. The grant is exactly 0075's: `p_tenant` admits the `external` scope for
-- reads, `r_external` admits one named user id, and the `WITH CHECK` clauses
-- keep the write side closed. The principal is `expiry-sweep-job`, set only by
-- `jobs/document-expiry.ts`; it is not a ULID, so no signed-in request can
-- carry it, and it reads this table and nothing else — every other
-- `r_external` still denies it. What it reads is an org id, a list of day
-- counts and a date: no document, no plate, no name.
--
-- **4. `vehicle_documents.kind` narrows to the three vehicle papers.** 0103
-- allowed the driver's two kinds here as well, but the driver's licence and
-- iqama live on the driver roster, not on a vehicle. The names are still the
-- names the contract declares, and nothing is asserted about what any of
-- these documents is for.
--
-- No legal rule is encoded here. `kind` is checked against the names the
-- contract declares because a name the application cannot render is a real
-- defect, and nothing more.

ALTER TABLE "document_expiry_settings" ALTER COLUMN "lead_times" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "document_expiry_settings" ALTER COLUMN "lead_times" DROP DEFAULT;
--> statement-breakpoint
-- The CHECK 0103 wrote demanded a value ("lead_times IS NOT NULL"); it now
-- accepts NULL, and everything else it said still holds of a list that is
-- there: at most twelve days, and no day outside 0–365.
ALTER TABLE "document_expiry_settings" DROP CONSTRAINT IF EXISTS "document_expiry_settings_lead_times_check";
--> statement-breakpoint
ALTER TABLE "document_expiry_settings" ADD CONSTRAINT "document_expiry_settings_lead_times_check" CHECK (
  "lead_times" IS NULL
  OR (
    cardinality("lead_times") <= 12
    AND 365 >= ALL ("lead_times")
    AND 0 <= ALL ("lead_times")
  )
);
--> statement-breakpoint
ALTER TABLE "document_expiry_settings" ADD COLUMN IF NOT EXISTS "last_swept_on" date;
--> statement-breakpoint

-- The job's discovery read. `p_tenant` opens the `external` scope for reads
-- only; the `WITH CHECK` still demands the caller's own org, so the
-- discovery context can look across tenants and write nothing.
DROP POLICY IF EXISTS p_tenant ON "document_expiry_settings";
--> statement-breakpoint
CREATE POLICY p_tenant ON "document_expiry_settings" AS PERMISSIVE FOR ALL
  USING (
    (SELECT app_scope()) = 'platform'
    OR (SELECT app_scope()) = 'external'
    OR org_id = (SELECT app_org())
  )
  WITH CHECK (
    (SELECT app_scope()) = 'platform'
    OR org_id = (SELECT app_org())
  );
--> statement-breakpoint
-- Branch narrowing stays as 0103 wrote it, `external` included: the settings
-- row is one row per tenant and carries no branch, so the discovery read sees
-- every tenant's row and still cannot see a branch's rows.
DROP POLICY IF EXISTS r_branch ON "document_expiry_settings";
--> statement-breakpoint
CREATE POLICY r_branch ON "document_expiry_settings" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
-- The one grant: the daily job's own principal may read the list of tenants.
-- Every other external caller — a supplier session, the public intake — is
-- still denied, and the grant is USING only, so it reads and writes nothing.
DROP POLICY IF EXISTS r_external ON "document_expiry_settings";
--> statement-breakpoint
CREATE POLICY r_external ON "document_expiry_settings" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) <> 'external'
    OR (SELECT app_user()) = 'expiry-sweep-job'
  )
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

-- The driver's two kinds belong to the roster, not to a vehicle.
ALTER TABLE "vehicle_documents" DROP CONSTRAINT IF EXISTS "vehicle_documents_kind_check";
--> statement-breakpoint
ALTER TABLE "vehicle_documents" ADD CONSTRAINT "vehicle_documents_kind_check" CHECK ("kind" IN ('registration','insurance','periodic_inspection'));
