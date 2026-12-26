-- 0194 — a tenant's own limits on `accounting` follow the expenses out of it.
--
-- FI11 gave expenses a permission module of their own, `expenses`, split from
-- `accounting`: the expense routes and the expense list ask for it. The
-- defaults moved with the split (`PERMS`), but a tenant's overrides did not.
-- `rbac_matrix` stores them by module name, and the server lays them over the
-- defaults cell by cell (`security/permission-matrix.ts`), so a workshop that
-- had taken approval away from its accountant on `accounting` had said nothing
-- about `expenses` — and the default handed approval back, on exactly the
-- expenses the workshop had taken it away from.
--
-- So every live `accounting` override gets its `expenses` counterpart here:
--
--   - Every role but the owner: the same letters, exactly. Their default on
--     `expenses` is their default on `accounting`, so the same override says
--     the same thing. An empty override is a revocation and stays one.
--   - The owner: the default on `expenses` is `vcax`, the default on
--     `accounting` is `vax`. The override's difference from `vax` is applied
--     to `vcax`: what it removed is removed, what it added is added, and `c`
--     stays, because the owner recording expenses is a decision of its own
--     and not something the override was about. That comes to the override's
--     letters plus `c`. An override with no `v` closes the module to the
--     owner, and the result is then empty: no letter is any use without `v`.
--   - An `expenses` row the organization already holds for the role is left as
--     it is, a soft-deleted one included: somebody has already answered for
--     expenses there, and a deleted row is the answer "back to the default".
--     The unique index covers live rows only, so this is an explicit check and
--     not an ON CONFLICT. It is also what makes a second run add nothing.
--   - A soft-deleted `accounting` row is no longer an override, so nothing is
--     derived from it.
--
-- The `accounting` rows are read and not changed. The new row keeps the
-- branch, the creator and the last editor of the row it comes from — that
-- person's decision is what it carries — and has its own id, version and
-- timestamps.
--
-- The migrator runs as the admin role, which in CI is not a superuser, so
-- FORCE RLS applies; the copy needs the platform scope to see every tenant,
-- and it is reset afterwards (as 0192 does).

SELECT set_config('app.scope', 'platform', true);
--> statement-breakpoint
INSERT INTO "rbac_matrix"
  ("id", "org_id", "branch_id", "created_by", "updated_by", "module", "role", "actions")
SELECT
  substr(replace(gen_random_uuid()::text, '-', ''), 1, 26),
  a."org_id",
  a."branch_id",
  a."created_by",
  a."updated_by",
  'expenses',
  a."role",
  CASE
    WHEN a."role" <> 'owner' THEN a."actions"
    WHEN position('v' IN a."actions") = 0 THEN ''
    -- The override's letters plus `c`, in the order the matrix writes them.
    ELSE (
      SELECT string_agg(l.letter, '' ORDER BY l.place)
        FROM unnest(ARRAY['v', 'c', 'e', 'd', 'a', 'x']) WITH ORDINALITY AS l(letter, place)
       WHERE l.letter = 'c' OR position(l.letter IN a."actions") > 0
    )
  END
FROM "rbac_matrix" a
WHERE a."module" = 'accounting'
  AND a."deleted_at" IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM "rbac_matrix" e
     WHERE e."org_id" = a."org_id"
       AND e."module" = 'expenses'
       AND e."role" = a."role"
  );
--> statement-breakpoint
SELECT set_config('app.scope', '', true);
