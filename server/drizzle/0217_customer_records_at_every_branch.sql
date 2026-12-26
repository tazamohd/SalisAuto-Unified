-- Let a customer reach their own cars at every branch of the workshop.
--
-- `r_branch` held the `self` scope to the branch written in the login. A
-- customer registered at Riyadh whose car is at the Jeddah branch saw no job,
-- no estimate and no invoice for it, on every screen.
--
-- WHAT OPENS. On the tables listed below, a `self` caller also passes the
-- branch rule on a row that is that customer's own. The policy says so itself
-- (`own`), by `customer_id = app_customer()` on the row or on its parent, and
-- does not lean on `r_self` for it. `r_self` and `p_tenant` still apply on top
-- of it, so another customer's row, another workshop's row and an unreleased
-- finding stay as closed as they were.
--
-- WHAT DOES NOT.
--   * Every other scope: `own` begins with `app_scope() = 'self'`, and the
--     branch rule itself is unchanged.
--   * A fleet's cars, which reach its manager through the fleet and not through
--     `app_customer()`: still held to the login's branch. One thing follows
--     from the manager's own record opening like any customer's: a manager
--     registered at another branch than the login's, who saw no fleet at all
--     because `applyFleetContext` could not find that record, now has the
--     fleet's cars at the login's branch.
--   * Tables a customer reads that are the workshop's and not theirs: parts,
--     canned jobs, settings, branches (0170 lets them read their own).
--   * `payments`, closed to the `self` scope entirely.
--   * Tables whose customer rows are written with no branch (notifications,
--     notification preferences, saved cards, marketing consent) or at the
--     login's own (contact preferences, consent records, data requests).
--   * Partner records and shared-history links, which no customer screen reads.
--
-- WRITES stay under the branch rule except where a customer's own action has
-- to reach a car at another branch:
--   * insert — a review and a message about the job, a fresh approval link,
--     and the signature evidence;
--   * update — stamping the signature on the estimate, settling its findings,
--     superseding the old approval link, and the customer's own contact
--     details.
-- No delete opens. A card payment is written by the server's own checkout
-- actor (0207), so `gateway_payments` opens for reading alone.
--
-- 0170's shape: the one FOR ALL policy becomes one policy per operation, the
-- first keeping the name `r_branch`. `approval_links` alone keeps `external`
-- out of the scopes held to a branch, because the public link is looked up
-- before its branch is known (0011).

DROP POLICY r_branch ON "customers";
--> statement-breakpoint
CREATE POLICY r_branch ON "customers" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND id = (SELECT app_customer())));
--> statement-breakpoint
CREATE POLICY r_branch_insert ON "customers" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_update ON "customers" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND id = (SELECT app_customer())))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND id = (SELECT app_customer())));
--> statement-breakpoint
CREATE POLICY r_branch_delete ON "customers" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
DROP POLICY r_branch ON "vehicles";
--> statement-breakpoint
CREATE POLICY r_branch ON "vehicles" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND customer_id = (SELECT app_customer())));
--> statement-breakpoint
CREATE POLICY r_branch_insert ON "vehicles" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_update ON "vehicles" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_delete ON "vehicles" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
DROP POLICY r_branch ON "appointments";
--> statement-breakpoint
CREATE POLICY r_branch ON "appointments" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND customer_id = (SELECT app_customer())));
--> statement-breakpoint
CREATE POLICY r_branch_insert ON "appointments" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_update ON "appointments" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_delete ON "appointments" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
DROP POLICY r_branch ON "job_cards";
--> statement-breakpoint
CREATE POLICY r_branch ON "job_cards" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND customer_id = (SELECT app_customer())));
--> statement-breakpoint
CREATE POLICY r_branch_insert ON "job_cards" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_update ON "job_cards" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_delete ON "job_cards" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
DROP POLICY r_branch ON "estimates";
--> statement-breakpoint
CREATE POLICY r_branch ON "estimates" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND customer_id = (SELECT app_customer())));
--> statement-breakpoint
CREATE POLICY r_branch_insert ON "estimates" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_update ON "estimates" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND customer_id = (SELECT app_customer())))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND customer_id = (SELECT app_customer())));
--> statement-breakpoint
CREATE POLICY r_branch_delete ON "estimates" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
DROP POLICY r_branch ON "invoices";
--> statement-breakpoint
CREATE POLICY r_branch ON "invoices" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND customer_id = (SELECT app_customer())));
--> statement-breakpoint
CREATE POLICY r_branch_insert ON "invoices" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_update ON "invoices" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_delete ON "invoices" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
DROP POLICY r_branch ON "customer_feedback";
--> statement-breakpoint
CREATE POLICY r_branch ON "customer_feedback" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND customer_id = (SELECT app_customer())));
--> statement-breakpoint
CREATE POLICY r_branch_insert ON "customer_feedback" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND customer_id = (SELECT app_customer())));
--> statement-breakpoint
CREATE POLICY r_branch_update ON "customer_feedback" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_delete ON "customer_feedback" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
DROP POLICY r_branch ON "portal_messages";
--> statement-breakpoint
CREATE POLICY r_branch ON "portal_messages" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND customer_id = (SELECT app_customer())));
--> statement-breakpoint
CREATE POLICY r_branch_insert ON "portal_messages" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND customer_id = (SELECT app_customer())));
--> statement-breakpoint
CREATE POLICY r_branch_update ON "portal_messages" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_delete ON "portal_messages" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
DROP POLICY r_branch ON "chat_threads";
--> statement-breakpoint
CREATE POLICY r_branch ON "chat_threads" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND customer_id = (SELECT app_customer())));
--> statement-breakpoint
CREATE POLICY r_branch_insert ON "chat_threads" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_update ON "chat_threads" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_delete ON "chat_threads" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
DROP POLICY r_branch ON "loyalty_entries";
--> statement-breakpoint
CREATE POLICY r_branch ON "loyalty_entries" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND customer_id = (SELECT app_customer())));
--> statement-breakpoint
CREATE POLICY r_branch_insert ON "loyalty_entries" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_update ON "loyalty_entries" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_delete ON "loyalty_entries" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
DROP POLICY r_branch ON "loan_contracts";
--> statement-breakpoint
CREATE POLICY r_branch ON "loan_contracts" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND customer_id = (SELECT app_customer())));
--> statement-breakpoint
CREATE POLICY r_branch_insert ON "loan_contracts" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_update ON "loan_contracts" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_delete ON "loan_contracts" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
DROP POLICY r_branch ON "insurance_policies";
--> statement-breakpoint
CREATE POLICY r_branch ON "insurance_policies" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND customer_id = (SELECT app_customer())));
--> statement-breakpoint
CREATE POLICY r_branch_insert ON "insurance_policies" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_update ON "insurance_policies" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_delete ON "insurance_policies" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
DROP POLICY r_branch ON "insurance_incidents";
--> statement-breakpoint
CREATE POLICY r_branch ON "insurance_incidents" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND customer_id = (SELECT app_customer())));
--> statement-breakpoint
CREATE POLICY r_branch_insert ON "insurance_incidents" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_update ON "insurance_incidents" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_delete ON "insurance_incidents" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
DROP POLICY r_branch ON "estimate_lines";
--> statement-breakpoint
CREATE POLICY r_branch ON "estimate_lines" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND estimate_id IN (SELECT id FROM estimates WHERE customer_id = (SELECT app_customer()))));
--> statement-breakpoint
CREATE POLICY r_branch_insert ON "estimate_lines" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_update ON "estimate_lines" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_delete ON "estimate_lines" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
DROP POLICY r_branch ON "approval_links";
--> statement-breakpoint
CREATE POLICY r_branch ON "approval_links" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND estimate_id IN (SELECT id FROM estimates WHERE customer_id = (SELECT app_customer()))));
--> statement-breakpoint
CREATE POLICY r_branch_insert ON "approval_links" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND estimate_id IN (SELECT id FROM estimates WHERE customer_id = (SELECT app_customer()))));
--> statement-breakpoint
CREATE POLICY r_branch_update ON "approval_links" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND estimate_id IN (SELECT id FROM estimates WHERE customer_id = (SELECT app_customer()))))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND estimate_id IN (SELECT id FROM estimates WHERE customer_id = (SELECT app_customer()))));
--> statement-breakpoint
CREATE POLICY r_branch_delete ON "approval_links" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
DROP POLICY r_branch ON "approval_evidence";
--> statement-breakpoint
CREATE POLICY r_branch ON "approval_evidence" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND estimate_id IN (SELECT id FROM estimates WHERE customer_id = (SELECT app_customer()))));
--> statement-breakpoint
CREATE POLICY r_branch_insert ON "approval_evidence" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND estimate_id IN (SELECT id FROM estimates WHERE customer_id = (SELECT app_customer()))));
--> statement-breakpoint
CREATE POLICY r_branch_update ON "approval_evidence" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_delete ON "approval_evidence" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
DROP POLICY r_branch ON "invoice_lines";
--> statement-breakpoint
CREATE POLICY r_branch ON "invoice_lines" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND invoice_id IN (SELECT id FROM invoices WHERE customer_id = (SELECT app_customer()))));
--> statement-breakpoint
CREATE POLICY r_branch_insert ON "invoice_lines" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_update ON "invoice_lines" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_delete ON "invoice_lines" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
DROP POLICY r_branch ON "inspection_findings";
--> statement-breakpoint
CREATE POLICY r_branch ON "inspection_findings" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND job_card_id IN (SELECT id FROM job_cards WHERE customer_id = (SELECT app_customer()))));
--> statement-breakpoint
CREATE POLICY r_branch_insert ON "inspection_findings" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_update ON "inspection_findings" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND job_card_id IN (SELECT id FROM job_cards WHERE customer_id = (SELECT app_customer()))))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND job_card_id IN (SELECT id FROM job_cards WHERE customer_id = (SELECT app_customer()))));
--> statement-breakpoint
CREATE POLICY r_branch_delete ON "inspection_findings" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
DROP POLICY r_branch ON "inspection_media";
--> statement-breakpoint
CREATE POLICY r_branch ON "inspection_media" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND job_card_id IN (SELECT id FROM job_cards WHERE customer_id = (SELECT app_customer()))));
--> statement-breakpoint
CREATE POLICY r_branch_insert ON "inspection_media" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_update ON "inspection_media" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_delete ON "inspection_media" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
DROP POLICY r_branch ON "gate_passes";
--> statement-breakpoint
CREATE POLICY r_branch ON "gate_passes" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND job_card_id IN (SELECT id FROM job_cards WHERE customer_id = (SELECT app_customer()))));
--> statement-breakpoint
CREATE POLICY r_branch_insert ON "gate_passes" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_update ON "gate_passes" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_delete ON "gate_passes" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
DROP POLICY r_branch ON "delivery_signoffs";
--> statement-breakpoint
CREATE POLICY r_branch ON "delivery_signoffs" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND job_card_id IN (SELECT id FROM job_cards WHERE customer_id = (SELECT app_customer()))));
--> statement-breakpoint
CREATE POLICY r_branch_insert ON "delivery_signoffs" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_update ON "delivery_signoffs" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_delete ON "delivery_signoffs" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
DROP POLICY r_branch ON "chat_messages";
--> statement-breakpoint
CREATE POLICY r_branch ON "chat_messages" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND thread_id IN (SELECT id FROM chat_threads WHERE customer_id = (SELECT app_customer()))));
--> statement-breakpoint
CREATE POLICY r_branch_insert ON "chat_messages" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_update ON "chat_messages" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_delete ON "chat_messages" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
DROP POLICY r_branch ON "appointment_services";
--> statement-breakpoint
CREATE POLICY r_branch ON "appointment_services" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND appointment_id IN (SELECT id FROM appointments WHERE customer_id = (SELECT app_customer()))));
--> statement-breakpoint
CREATE POLICY r_branch_insert ON "appointment_services" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_update ON "appointment_services" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_delete ON "appointment_services" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
DROP POLICY r_branch ON "gateway_payments";
--> statement-breakpoint
CREATE POLICY r_branch ON "gateway_payments" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND invoice_id IN (SELECT id FROM invoices WHERE customer_id = (SELECT app_customer()))));
--> statement-breakpoint
CREATE POLICY r_branch_insert ON "gateway_payments" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_update ON "gateway_payments" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_delete ON "gateway_payments" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
DROP POLICY r_branch ON "arrival_signoffs";
--> statement-breakpoint
CREATE POLICY r_branch ON "arrival_signoffs" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND job_card_id IN (SELECT id FROM job_cards WHERE customer_id = (SELECT app_customer()))));
--> statement-breakpoint
CREATE POLICY r_branch_insert ON "arrival_signoffs" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_update ON "arrival_signoffs" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_delete ON "arrival_signoffs" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
DROP POLICY r_branch ON "insurance_claims";
--> statement-breakpoint
CREATE POLICY r_branch ON "insurance_claims" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND policy_id IN (SELECT id FROM insurance_policies WHERE customer_id = (SELECT app_customer()))));
--> statement-breakpoint
CREATE POLICY r_branch_insert ON "insurance_claims" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_update ON "insurance_claims" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_delete ON "insurance_claims" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
DROP POLICY r_branch ON "insurance_case_events";
--> statement-breakpoint
CREATE POLICY r_branch ON "insurance_case_events" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch())
    OR ((SELECT app_scope()) = 'self' AND incident_id IN (SELECT id FROM insurance_incidents WHERE customer_id = (SELECT app_customer()))));
--> statement-breakpoint
CREATE POLICY r_branch_insert ON "insurance_case_events" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_update ON "insurance_case_events" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_branch_delete ON "insurance_case_events" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
