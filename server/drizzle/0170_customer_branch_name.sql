-- Let a customer read the branch they belong to — and only it.
--
-- 0014 denied `branches` to the `self` scope by default (an unlisted table's
-- `r_self` is false): no portal read needed the garage's own row, so nobody had
-- widened it since. The customer-app profile's account section now answers
-- "which garage am I registered with", and the answer lives on the branch row
-- — the customers row carries only the id.
--
-- The widening resolves through the caller's own RLS, the shape 0166 used for
-- fleet managers: the subquery runs as the caller, sees only their own
-- `customers` row, and yields their own branch's id. An unlinked portal
-- account (NULL matches no row) still reads nothing; a foreign tenant's branch
-- is refused by `p_tenant` first. Staff and platform scopes are untouched —
-- `r_self` is vacuous for them already — and every other `r_branch` /
-- `p_tenant` fence still applies on top.
--
-- Only SELECT widens. 0014's single FOR ALL policy becomes per-operation
-- policies here (a policy name is unique per table, and `r_self_file` on
-- `erasure_requests` in 0169 set the naming): a customer may read their
-- garage's name, never change it.

DROP POLICY r_self ON "branches";
--> statement-breakpoint
CREATE POLICY r_self ON "branches" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) <> 'self' OR id = (SELECT branch_id FROM customers WHERE id = (SELECT app_customer())));
--> statement-breakpoint
CREATE POLICY r_self_insert ON "branches" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_self_update ON "branches" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_self_delete ON "branches" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) <> 'self');
