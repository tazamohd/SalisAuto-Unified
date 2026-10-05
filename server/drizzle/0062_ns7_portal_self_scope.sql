-- NS7 portal: let a customer read their own insurance claims and incidents.
--
-- 0014 created `r_self` on every RLS-enabled table as a blanket denial
-- (`app_scope() <> 'self' OR false`) except the handful named in its
-- `self_predicates` map. `insurance_policies` is in that map
-- (`customer_id = app_customer()`), which is why a self-scoped session can
-- already read its own cover. `insurance_claims` and the NS7
-- `insurance_incidents` table are not: they either did not exist yet or were
-- staff-only when the map was written, so a customer session is denied every
-- row at the database — which is why `GET /customer-app/insurance` returned
-- policies with empty claims and incidents even though the route filters by
-- the customer's own policy and incident links.
--
-- The portal overview shows a customer their own claims and the incidents
-- recorded against them. That is the same "own rows, never the branch's rows"
-- bargain 0059 struck for the client-portal feeds:
--
--   - `insurance_incidents` carries `customer_id`, so it takes the own-rows
--     predicate `insurance_policies` already has.
--   - `insurance_claims` has no `customer_id`. A claim reaches this account
--     only through a stored link: the policy it sits on. The subquery runs
--     under the caller's own RLS, so `policy_id IN (SELECT id FROM
--     insurance_policies)` resolves to the policies this customer can already
--     see — the same pattern 0014 gave `estimate_lines` through `estimates`.
--     A text match on the denormalised `policy_number` is deliberately not a
--     link; a claim with neither a policy nor an incident link stays invisible
--     to the portal.
--
-- The remaining NS7 tables (`insurance_incident_parties`,
-- `insurance_case_events`, `insurance_repair_authorizations`,
-- `insurance_claim_supplements`, `insurance_providers`) are NOT touched: they
-- are workshop and insurer working papers, not customer reads, so their
-- deny-by-default `r_self` stays.

DROP POLICY r_self ON "insurance_incidents";
--> statement-breakpoint
CREATE POLICY r_self ON "insurance_incidents" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR (customer_id = app_customer()))
  WITH CHECK (app_scope() <> 'self' OR (customer_id = app_customer()));
--> statement-breakpoint

DROP POLICY r_self ON "insurance_claims";
--> statement-breakpoint
CREATE POLICY r_self ON "insurance_claims" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() <> 'self'
    OR (
      policy_id IS NOT NULL
      AND policy_id IN (SELECT id FROM insurance_policies)
    )
  )
  WITH CHECK (
    app_scope() <> 'self'
    OR (
      policy_id IS NOT NULL
      AND policy_id IN (SELECT id FROM insurance_policies)
    )
  );
