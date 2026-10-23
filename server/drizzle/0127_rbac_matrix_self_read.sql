-- GAP-004: let the `self` scope READ `rbac_matrix`; keep it unable to write.
--
-- 0084 gave `rbac_matrix` the flat `r_self` denial every other tenant table
-- carries, on the argument that no customer role holds a matrix grant and that
-- zero rows fall back to static `PERMS`. That is the argument 0085 disproved
-- for the `external` scope: `loadPermsMatrix` reads the org's cells through the
-- *requesting* principal's own RLS transaction, so a denial that returns no
-- rows does not harden the matrix, it blinds the loader. If an org ever grants
-- (or narrows) a customer role through the matrix, enforcement would silently
-- fall back to static `PERMS` and the cell would not take effect.
--
-- So `rbac_matrix` takes the same read-permitted / write-denied shape 0085
-- gave `r_external`: `USING (true)` is a no-op on the read path by design (reads
-- stay narrowed to the principal's own organization by `p_tenant` and to
-- `branch_id IS NULL` rows by `r_branch`), and `WITH CHECK` refuses every
-- insert and update by a `self` principal. The matrix editor stays on static
-- `PERMS` behind `admin`, so no customer role can reach the writer anyway; the
-- WITH CHECK is the row-level backstop.
--
-- The policy keeps the name `r_self` on purpose: `customer-self-scope`
-- ("covers every table row-level security is enabled on") asserts that every
-- RLS table except the three plumbing tables carries a policy by that name.
-- 0084 is not edited; this alters the policy it created. The scalar-subquery
-- form follows 0078/0086 so the function is evaluated once per statement.
--
-- Policy-only: `schema.ts` is unchanged.

ALTER POLICY r_self ON "rbac_matrix"
  USING (true)
  WITH CHECK ((SELECT app_scope()) <> 'self');
