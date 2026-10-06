-- RBAC matrix: deny the self scope (Sprint 3, PR-13 follow-up).
--
-- 0077 created `rbac_matrix` with the tenant and branch policies but not the
-- `r_self` denial every other tenant table carries, so the deny-by-default
-- tests (customer-self-scope, portal-supplier) list it as a table a
-- self-scoped principal is not narrowed on. The matrix is admin config gated
-- on `admin` through the bespoke router: no customer portal role holds a grant
-- on it, and none ever reads it. Denying `self` outright closes the gap
-- between the grant check and the row policy, the way 0037 does for call logs.
--
-- Reads under a customer principal return no rows rather than erroring, and
-- `loadPermissionMatrix` treats no rows as pure static `PERMS` — so a token
-- that somehow reaches the loader still authorizes exactly as before.

DO $$ BEGIN
  CREATE POLICY r_self ON "rbac_matrix" AS RESTRICTIVE FOR ALL
    USING (app_scope() <> 'self')
    WITH CHECK (app_scope() <> 'self');
EXCEPTION WHEN duplicate_object THEN null; END $$;
