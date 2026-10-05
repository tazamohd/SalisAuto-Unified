-- NS7 portal incident filing: let a customer record their own insurance
-- incident from the customer app.
--
-- `POST /customer-app/insurance/incidents` is a self-scoped create. Two RLS
-- tables stand in the way, both deny-by-default for `self`:
--
--   1. `document_sequences` (0029) — `r_self` denies every row. The portal
--      route allocates `INS-INC-NNNN` through the same `nextDocumentCode`
--      helper the staff route uses, inside the caller's `withTenant`
--      transaction. 0029's comment said "a customer creates no coded
--      documents"; that premise is no longer true for this one series. The
--      counter is narrowed to `doc_type = 'INS-INC'` — a customer may advance
--      the incident counter and nothing else (no INV, EST, JE, …). The
--      org-level counter value is not customer PII; the alternative would be
--      a security-definer function, which this codebase does not use for
--      sequences.
--
--   2. `insurance_case_events` (0060) — `r_self` denies every row. The portal
--      route writes the same `incident_recorded` timeline entry the staff
--      route writes, with `source: 'customer'`. Events are narrowed to those
--      tied to an incident the customer owns (`incident_id IN (SELECT id FROM
--      insurance_incidents WHERE customer_id = app_customer())`) — the same
--      subquery-under-caller's-RLS pattern 0014 gave `estimate_lines` through
--      `estimates`. The subquery runs after the incident insert in the same
--      transaction, so the just-created row is visible.
--
-- `insurance_incidents` itself already takes the own-rows bargain from 0062
-- (`customer_id = app_customer()`), which is what lets the insert's WITH CHECK
-- pass when the route stamps `customerId` from the principal.
--
-- The remaining deny-by-default tables are untouched: parties, repair
-- authorizations, supplements and providers stay staff/insurer working papers.

DROP POLICY r_self ON "document_sequences";
--> statement-breakpoint
CREATE POLICY r_self ON "document_sequences" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() <> 'self'
    OR doc_type = 'INS-INC'
  )
  WITH CHECK (
    app_scope() <> 'self'
    OR doc_type = 'INS-INC'
  );
--> statement-breakpoint

DROP POLICY r_self ON "insurance_case_events";
--> statement-breakpoint
CREATE POLICY r_self ON "insurance_case_events" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() <> 'self'
    OR (
      incident_id IS NOT NULL
      AND incident_id IN (
        SELECT id FROM insurance_incidents WHERE customer_id = app_customer()
      )
    )
  )
  WITH CHECK (
    app_scope() <> 'self'
    OR (
      incident_id IS NOT NULL
      AND incident_id IN (
        SELECT id FROM insurance_incidents WHERE customer_id = app_customer()
      )
    )
  );
