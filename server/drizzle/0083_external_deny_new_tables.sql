-- Deny the `external` scope on the five tables 0077–0081 created without it.
--
-- `tests/portal-supplier.test.ts` ("the deny-by-default rule itself") asserts
-- that every RLS-enabled table carries an `r_external` policy, with exactly
-- three plumbing exceptions (`audit_log`, `idempotency_keys`,
-- `organizations`). 0077–0081 each copied the 0037 policy set — `p_tenant`
-- permissive, `r_branch` restrictive, `r_self` restrictive — but 0037 predates
-- the external (supplier) scope that 0069/0073 introduced, so none of them
-- added `r_external`:
--
--   rbac_matrix           (0077, `r_self` added later by 0082)
--   emerging_technologies (0078)
--   next_gen_technologies (0079)
--   quality_control       (0080)
--   workflow_builder      (0081)
--
-- A supplier principal reads no rows from these today: RLS is enabled and
-- FORCEd, and `r_branch` already narrows `external` to a matching branch —
-- which a supplier principal does not carry. So this closes the gap between
-- the named invariant and the policies that implement it rather than a live
-- leak, and it does it the way 0082 closed the same shape for `r_self`: the
-- denial becomes explicit instead of emergent, so a later policy change cannot
-- widen these tables to counterparties by accident.
--
-- Four of the five are internal surfaces — admin configuration
-- (`workflow_builder`), internal technology registers
-- (`emerging_technologies`, `next_gen_technologies`) and pre-delivery
-- inspections (`quality_control`). No external principal reads them, so the
-- flat `app_scope() <> 'external'` predicate of 0067/0070 is the right one.
--
-- `rbac_matrix` is the exception, and the reason is worth stating: it is not
-- configuration an external principal merely has no business seeing, it is the
-- authorization data that decides what that principal may do.
-- `loadPermsMatrix` (routes/rbac-matrix.ts:40) selects the org's cells through
-- the *requesting* principal's RLS transaction, and falls back to static
-- `PERMS` when it reads no rows. Denying `external` outright therefore does
-- not harden the matrix — it blinds the loader to a supplier's own grants, so
-- a cell an owner wrote to widen the `supplier` role collapses back to static
-- `PERMS` and the request 403s. `rbac-matrix-enforcement.test.ts`
-- ("keeps a grant written for org B out of org A", line 332) pins exactly that
-- grant, and the first draft of this migration broke it.
--
-- So `rbac_matrix` takes the shape 0069 gives `org_decisions`: readable by the
-- scope that is governed by it, never writable by it. Reads stay narrowed to
-- the principal's own organization by `p_tenant` and to `branch_id IS NULL`
-- rows by 0077's `r_branch`; `r_self` (0082) still denies customers outright.
-- The explicit `USING (true)` is a no-op by design — a RESTRICTIVE policy that
-- adds nothing to the read path — and says so here rather than leaving the
-- table as the one RLS table with no `r_external` policy at all.
--
-- (0082 denies `self` on this table for reads as well as writes, on the
-- argument that no customer role holds a matrix grant. That argument is the
-- one disproved above for suppliers; if an org ever grants a customer role
-- through the matrix it will fail the same way. Left as it is here because
-- `customer-self-scope` pins the denial — worth revisiting deliberately.)
--
-- Policy-only: `schema.ts` is unchanged, so `drizzle-kit generate` still
-- reports no schema changes. Each statement is guarded so a re-run on a
-- database that already has the policy is a no-op.

DO $$ BEGIN
  CREATE POLICY r_external ON "rbac_matrix" AS RESTRICTIVE FOR ALL
    USING (true)
    WITH CHECK (app_scope() <> 'external');
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  CREATE POLICY r_external ON "emerging_technologies" AS RESTRICTIVE FOR ALL
    USING (app_scope() <> 'external')
    WITH CHECK (app_scope() <> 'external');
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  CREATE POLICY r_external ON "next_gen_technologies" AS RESTRICTIVE FOR ALL
    USING (app_scope() <> 'external')
    WITH CHECK (app_scope() <> 'external');
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  CREATE POLICY r_external ON "quality_control" AS RESTRICTIVE FOR ALL
    USING (app_scope() <> 'external')
    WITH CHECK (app_scope() <> 'external');
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  CREATE POLICY r_external ON "workflow_builder" AS RESTRICTIVE FOR ALL
    USING (app_scope() <> 'external')
    WITH CHECK (app_scope() <> 'external');
EXCEPTION WHEN duplicate_object THEN null; END $$;
