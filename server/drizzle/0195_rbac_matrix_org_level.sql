-- 0195 — a permission override belongs to the organization, never to a branch.
--
-- `rbac_matrix` holds one live cell per organization, module and role: its
-- unique index (0079) has no branch in it. The matrix editor nevertheless
-- wrote the editor's own `branch_id` on the row, and `r_branch` then hid the
-- row from every branch-scoped user of any other branch. The matrix loader
-- reads under the requesting user's own tenant context, so those users were
-- given the shipped default back — a right the owner had revoked included.
--
-- The writers now store NULL. This does the same for the rows already there,
-- soft-deleted ones included so the history reads the same way, and then
-- refuses a branch on the table at all. The policies are not changed: with no
-- branch on the row, `r_branch` lets the whole organization read it, and
-- `p_tenant` still keeps every other organization out.
--
-- No duplicates can arise. Live cells are already unique on (org_id, module,
-- role) whatever their branch, so clearing the branch cannot make two collide.
--
-- `updated_at`, `updated_by` and `version` are left alone: nobody changed the
-- decision, only who can see it. The NOTICE counts the live rows that start
-- applying to other branches, because an administrator may notice that.
--
-- FORCE row-level security applies to an admin role that is not a superuser,
-- so the update needs the platform scope to see every tenant; it is reset
-- afterwards.

SELECT set_config('app.scope', 'platform', true);
--> statement-breakpoint
DO $$
DECLARE
  live_cells integer;
  live_orgs integer;
BEGIN
  SELECT count(*), count(DISTINCT org_id) INTO live_cells, live_orgs
    FROM "rbac_matrix" WHERE "branch_id" IS NOT NULL AND "deleted_at" IS NULL;
  RAISE NOTICE 'rbac_matrix: % live override(s) in % organization(s) were tied to one branch and now apply to all', live_cells, live_orgs;
END $$;
--> statement-breakpoint
UPDATE "rbac_matrix" SET "branch_id" = NULL WHERE "branch_id" IS NOT NULL;
--> statement-breakpoint
ALTER TABLE "rbac_matrix" ADD CONSTRAINT "rbac_matrix_org_level_check" CHECK ("branch_id" IS NULL);
--> statement-breakpoint
SELECT set_config('app.scope', '', true);
