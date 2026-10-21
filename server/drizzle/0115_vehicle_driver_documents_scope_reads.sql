-- GV-02 follow-up: make the `self` and `external` denial on
-- `vehicle_driver_documents` cover reads, not only writes.
--
-- 0092 created the table with this pair of restrictive policies:
--
--   CREATE POLICY r_self     ... USING (true) WITH CHECK (app_scope() <> 'self')
--   CREATE POLICY r_external ... USING (true) WITH CHECK (app_scope() <> 'external')
--
-- and a header comment saying "`self` and `external` are denied outright". The
-- comment and the policies disagreed. `USING (true)` is a no-op on the read
-- path, so a customer-portal (`self`) or supplier (`external`) principal was
-- narrowed on these rows only by `p_tenant` and `r_branch` — it could not
-- write a document, but nothing in the database stopped it reading one.
--
-- No live leak: `requireStaff()` in `routes/document-verification.ts` refuses
-- both scopes before a query is built, so no HTTP path reached these rows. The
-- gap was that the refusal lived only in the route. A second route added later
-- against the same table — a portal view of "your own licence", a report, a
-- join from a screen a customer can open — would have inherited no denial.
--
-- 0103 wrote the version this should have had, on the three tables that are the
-- nearest neighbours (`vehicle_documents`, `document_expiry_settings`,
-- `document_expiry_alerts`): the predicate on both sides. This brings 0092's
-- table into line with them, so the whole document family answers a portal
-- principal the same way.
--
-- Not the 0085/`rbac_matrix` shape, and the difference is worth stating: there
-- `USING (true)` is deliberate, because the authorization loader has to read a
-- supplier's own grants through that supplier's transaction. Nothing reads a
-- vehicle's registration or a driver's iqama on behalf of the person it
-- belongs to, so there is no reader here to blind.
--
-- The wrapped `(SELECT app_scope())` form is what `tests/rls-initplan.test.ts`
-- requires: PostgreSQL evaluates it once per statement instead of once per row.
--
-- Policy-only. `schema.ts` is unchanged, so `drizzle-kit generate` still
-- reports no schema changes. Each statement is a drop-and-recreate so a re-run
-- on a database that already has the tightened policy is a no-op.

DROP POLICY IF EXISTS r_self ON "vehicle_driver_documents";
--> statement-breakpoint
CREATE POLICY r_self ON "vehicle_driver_documents" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
DROP POLICY IF EXISTS r_external ON "vehicle_driver_documents";
--> statement-breakpoint
CREATE POLICY r_external ON "vehicle_driver_documents" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
