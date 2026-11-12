-- Partner Portals · fleet — what a fleet may READ of a workshop's own paperwork.
--
-- Four narrow SELECT policies, `p_partner_fleet`, on tables the workshop owns.
-- Each opens a row only when ALL of these hold:
--
--   1. the caller's scope is `partner`;
--   2. the row's workshop is one this partner has an ACTIVE link to
--      (`app_partner_tenants()`; revoke the link and it closes on the next
--      statement);
--   3. the row belongs to the customer account the workshop tied to THIS
--      partner in `fleet_account_links` (0160). The subquery is itself filtered
--      by that table's `p_partner`, so a partner can only ever name its own
--      account, and a second fleet at the same workshop sees none of it.
--
-- Read-only: there is no write policy, so a partner cannot edit a workshop's
-- invoices, vehicles or job cards by any path.
--
--   invoices   a document the workshop has issued: not a draft, cancelled,
--              rejected, or awaiting ZATCA clearance (the same list
--              `customer-work.ts` hides from the customer).
--   vehicles   the account's cars, so the fleet's plate can be matched to the
--              workshop's record of it.
--   job_cards  the account's work in progress, which is how "in the workshop"
--              is known without the fleet typing it.
--   fleets     the one contract record the account names (terms, dates, status).
--
-- Not opened: `customers` (names, phones and notes of people), invoice lines,
-- payments, the ledger. The fleet billing screen needs none of them. Estimates
-- and their lines open in 0163, only for those sent to the partner.

CREATE POLICY p_partner_fleet ON "invoices" AS PERMISSIVE FOR SELECT
  USING (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND status NOT IN ('draft', 'cancelled', 'rejected', 'pending_clearance')
    AND customer_id IN (SELECT customer_id FROM fleet_account_links WHERE partner_org_id = (SELECT app_partner_org()))
  );
--> statement-breakpoint
CREATE POLICY p_partner_fleet ON "vehicles" AS PERMISSIVE FOR SELECT
  USING (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND customer_id IN (SELECT customer_id FROM fleet_account_links WHERE partner_org_id = (SELECT app_partner_org()))
  );
--> statement-breakpoint
CREATE POLICY p_partner_fleet ON "job_cards" AS PERMISSIVE FOR SELECT
  USING (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND customer_id IN (SELECT customer_id FROM fleet_account_links WHERE partner_org_id = (SELECT app_partner_org()))
  );
--> statement-breakpoint
CREATE POLICY p_partner_fleet ON "fleets" AS PERMISSIVE FOR SELECT
  USING (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND id IN (SELECT fleet_id FROM fleet_account_links WHERE partner_org_id = (SELECT app_partner_org()))
  );
