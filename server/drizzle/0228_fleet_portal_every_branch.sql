-- The fleet portal finished (workshop-flow board `FleetPortal`): the whole
-- fleet at every branch, its unpaid invoices and upcoming bookings, and a
-- workshop answer to a fleet manager's question.
--
-- FLEET PORTAL MODE. 0217 left a fleet's cars held to the login's branch, and
-- `invoices`, `appointments` and `job_holds` show a customer their own rows at
-- most. The portal needs the fleet's rows in all of them. Widening those
-- policies for a manager's whole session would also change every other customer
-- screen the same login opens: their own invoice list, booking list and wallet
-- would fill with other people's cars. So the widening applies only inside a
-- transaction that asked for it. The fleet portal's service sets
-- `app.fleet_portal` to 'on' (`openFleetPortal` in `db/tenant.ts`), and
-- `applyTenantContext` clears it at the start of every transaction.
--
-- `app_fleet_portal()` is `app_fleet()` in that mode and NULL otherwise. It
-- grants nothing by itself: a login with no fleet context (staff, a driver, a
-- plain customer) has `app_fleet()` NULL in either mode, and a NULL matches no
-- row. `p_tenant` still applies on top, so no other workshop's row opens.
--
-- READ ONLY. Every widening is on reading. `r_fleet_portal_update` and
-- `r_fleet_portal_delete` refuse a change under the mode on the tables whose
-- policy covers every operation at once. The one write is the fleet's own
-- decision, which is now filed under the ESTIMATE's branch: it was filed under
-- the login's, so staff at the branch doing the work could not see it. Rows
-- written before this are moved to their estimate's branch below.
--
-- THE ANSWER. A question gets at most one answer, all three columns together,
-- and only a question can have one.

CREATE OR REPLACE FUNCTION app_fleet_portal() RETURNS text
  LANGUAGE sql STABLE PARALLEL SAFE
  SET search_path = pg_catalog, public
  AS $$ SELECT CASE WHEN current_setting('app.fleet_portal', true) = 'on' THEN public.app_fleet() END $$;
--> statement-breakpoint
DROP POLICY IF EXISTS r_branch ON "customers";
--> statement-breakpoint
CREATE POLICY r_branch ON "customers" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND (id = (SELECT app_customer()) OR fleet_id = (SELECT app_fleet_portal()))));
--> statement-breakpoint
DROP POLICY IF EXISTS r_branch ON "vehicles";
--> statement-breakpoint
CREATE POLICY r_branch ON "vehicles" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND (customer_id = (SELECT app_customer()) OR customer_id IN (SELECT c.id FROM customers c WHERE c.fleet_id = (SELECT app_fleet_portal())))));
--> statement-breakpoint
DROP POLICY IF EXISTS r_branch ON "job_cards";
--> statement-breakpoint
CREATE POLICY r_branch ON "job_cards" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND (customer_id = (SELECT app_customer()) OR customer_id IN (SELECT c.id FROM customers c WHERE c.fleet_id = (SELECT app_fleet_portal())))));
--> statement-breakpoint
DROP POLICY IF EXISTS r_branch ON "estimates";
--> statement-breakpoint
CREATE POLICY r_branch ON "estimates" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND (customer_id = (SELECT app_customer()) OR customer_id IN (SELECT c.id FROM customers c WHERE c.fleet_id = (SELECT app_fleet_portal())))));
--> statement-breakpoint
DROP POLICY IF EXISTS r_branch ON "invoices";
--> statement-breakpoint
CREATE POLICY r_branch ON "invoices" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND (customer_id = (SELECT app_customer()) OR customer_id IN (SELECT c.id FROM customers c WHERE c.fleet_id = (SELECT app_fleet_portal())))));
--> statement-breakpoint
DROP POLICY IF EXISTS r_branch ON "appointments";
--> statement-breakpoint
CREATE POLICY r_branch ON "appointments" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND (customer_id = (SELECT app_customer()) OR customer_id IN (SELECT c.id FROM customers c WHERE c.fleet_id = (SELECT app_fleet_portal())))));
--> statement-breakpoint
DROP POLICY IF EXISTS r_branch ON "estimate_lines";
--> statement-breakpoint
CREATE POLICY r_branch ON "estimate_lines" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND (estimate_id IN (SELECT e.id FROM estimates e WHERE e.customer_id = (SELECT app_customer()) OR e.customer_id IN (SELECT c.id FROM customers c WHERE c.fleet_id = (SELECT app_fleet_portal()))))));
--> statement-breakpoint
DROP POLICY IF EXISTS r_branch ON "inspection_findings";
--> statement-breakpoint
CREATE POLICY r_branch ON "inspection_findings" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND (job_card_id IN (SELECT j.id FROM job_cards j WHERE j.customer_id = (SELECT app_customer()) OR j.customer_id IN (SELECT c.id FROM customers c WHERE c.fleet_id = (SELECT app_fleet_portal()))))));
--> statement-breakpoint
DROP POLICY IF EXISTS r_branch ON "inspection_media";
--> statement-breakpoint
CREATE POLICY r_branch ON "inspection_media" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND (job_card_id IN (SELECT j.id FROM job_cards j WHERE j.customer_id = (SELECT app_customer()) OR j.customer_id IN (SELECT c.id FROM customers c WHERE c.fleet_id = (SELECT app_fleet_portal()))))));
--> statement-breakpoint
DROP POLICY IF EXISTS r_branch ON "fleets";
--> statement-breakpoint
CREATE POLICY r_branch ON "fleets" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND (id = (SELECT app_fleet_portal()))))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
DROP POLICY IF EXISTS r_branch ON "job_holds";
--> statement-breakpoint
CREATE POLICY r_branch ON "job_holds" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND (job_card_id IN (SELECT j.id FROM job_cards j WHERE j.customer_id IN (SELECT c.id FROM customers c WHERE c.fleet_id = (SELECT app_fleet_portal()))))))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
DROP POLICY IF EXISTS r_branch ON "fleet_estimate_decisions";
--> statement-breakpoint
CREATE POLICY r_branch ON "fleet_estimate_decisions" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND (fleet_id = (SELECT app_fleet_portal()))))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND (fleet_id = (SELECT app_fleet_portal()))));
--> statement-breakpoint
DROP POLICY IF EXISTS r_self ON "invoices";
--> statement-breakpoint
CREATE POLICY r_self ON "invoices" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self' OR customer_id = (SELECT app_customer()) OR customer_id IN (SELECT c.id FROM customers c WHERE c.fleet_id = (SELECT app_fleet_portal())))
  WITH CHECK ((SELECT app_scope()) <> 'self' OR customer_id = (SELECT app_customer()));
--> statement-breakpoint
DROP POLICY IF EXISTS r_self ON "appointments";
--> statement-breakpoint
CREATE POLICY r_self ON "appointments" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self' OR customer_id = (SELECT app_customer()) OR customer_id IN (SELECT c.id FROM customers c WHERE c.fleet_id = (SELECT app_fleet_portal())))
  WITH CHECK ((SELECT app_scope()) <> 'self' OR customer_id = (SELECT app_customer()));
--> statement-breakpoint
DROP POLICY IF EXISTS r_self ON "job_holds";
--> statement-breakpoint
CREATE POLICY r_self ON "job_holds" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self' OR job_card_id IN (SELECT j.id FROM job_cards j WHERE j.customer_id IN (SELECT c.id FROM customers c WHERE c.fleet_id = (SELECT app_fleet_portal()))))
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
DROP POLICY IF EXISTS r_fleet_portal_update ON "fleets";
--> statement-breakpoint
CREATE POLICY r_fleet_portal_update ON "fleets" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_fleet_portal()) IS NULL);
--> statement-breakpoint
DROP POLICY IF EXISTS r_fleet_portal_delete ON "fleets";
--> statement-breakpoint
CREATE POLICY r_fleet_portal_delete ON "fleets" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_fleet_portal()) IS NULL);
--> statement-breakpoint
DROP POLICY IF EXISTS r_fleet_portal_update ON "job_holds";
--> statement-breakpoint
CREATE POLICY r_fleet_portal_update ON "job_holds" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_fleet_portal()) IS NULL);
--> statement-breakpoint
DROP POLICY IF EXISTS r_fleet_portal_delete ON "job_holds";
--> statement-breakpoint
CREATE POLICY r_fleet_portal_delete ON "job_holds" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_fleet_portal()) IS NULL);
--> statement-breakpoint
DROP POLICY IF EXISTS r_fleet_portal_update ON "invoices";
--> statement-breakpoint
CREATE POLICY r_fleet_portal_update ON "invoices" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_fleet_portal()) IS NULL);
--> statement-breakpoint
DROP POLICY IF EXISTS r_fleet_portal_delete ON "invoices";
--> statement-breakpoint
CREATE POLICY r_fleet_portal_delete ON "invoices" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_fleet_portal()) IS NULL);
--> statement-breakpoint
DROP POLICY IF EXISTS r_fleet_portal_update ON "appointments";
--> statement-breakpoint
CREATE POLICY r_fleet_portal_update ON "appointments" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_fleet_portal()) IS NULL);
--> statement-breakpoint
DROP POLICY IF EXISTS r_fleet_portal_delete ON "appointments";
--> statement-breakpoint
CREATE POLICY r_fleet_portal_delete ON "appointments" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_fleet_portal()) IS NULL);
--> statement-breakpoint
DROP POLICY IF EXISTS r_fleet_portal_update ON "fleet_estimate_decisions";
--> statement-breakpoint
CREATE POLICY r_fleet_portal_update ON "fleet_estimate_decisions" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_fleet_portal()) IS NULL);
--> statement-breakpoint
DROP POLICY IF EXISTS r_fleet_portal_delete ON "fleet_estimate_decisions";
--> statement-breakpoint
CREATE POLICY r_fleet_portal_delete ON "fleet_estimate_decisions" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_fleet_portal()) IS NULL);
--> statement-breakpoint
ALTER TABLE "fleet_estimate_decisions"
  ADD COLUMN IF NOT EXISTS "answer" text,
  ADD COLUMN IF NOT EXISTS "answered_by" varchar(26),
  ADD COLUMN IF NOT EXISTS "answered_at" timestamp with time zone;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_estimate_decisions" ADD CONSTRAINT "fleet_estimate_decisions_answer_check"
    CHECK (
      ("answer" IS NULL AND "answered_by" IS NULL AND "answered_at" IS NULL)
      OR ("decision" = 'question' AND "answer" IS NOT NULL AND length(btrim("answer")) > 0
          AND "answered_by" IS NOT NULL AND "answered_at" IS NOT NULL)
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "fleet_estimate_decisions_estimate_idx"
  ON "fleet_estimate_decisions" ("org_id", "estimate_id");
--> statement-breakpoint
SELECT set_config('app.scope', 'platform', true);
--> statement-breakpoint
UPDATE "fleet_estimate_decisions" d SET "branch_id" = e."branch_id"
  FROM "estimates" e
 WHERE e."org_id" = d."org_id" AND e."id" = d."estimate_id" AND d."branch_id" IS DISTINCT FROM e."branch_id";
--> statement-breakpoint
SELECT set_config('app.scope', '', true);
