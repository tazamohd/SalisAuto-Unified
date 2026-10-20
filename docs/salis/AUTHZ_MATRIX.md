# Authorization matrix over routes — recorded result (P7 readiness, V5-25)

**Outcome: PASS.** 6 test files, 63 tests, 0 failures.

## What was run

```
cd server
npx vitest run tests/authz-matrix.test.ts tests/authz-sod.test.ts \
  tests/isolation.test.ts tests/rls-initplan.test.ts \
  tests/backup-restore-drill.test.ts tests/migrate-guard.test.ts
```

Output (tail):

```
 Test Files  6 passed (6)
      Tests  63 passed (63)
   Duration  51.13s
```

Run on 2026-10-19 against local PostgreSQL 16; the harness drops and rebuilds
the test database from the committed migrations (`server/tests/harness.ts`), so
the pass is evidence the migrations and policies work, not just that the schema
parses.

## What each suite proves

- **`authz-matrix.test.ts`** — the server's enforcement reads the same
  module × role permission table the client renders (`@salis/contract` vs
  `app/src/data/generated/rbac.ts`), letter for letter, and the six-letter
  reading is what the API applies over HTTP (real JWTs, `app.inject`), not
  merely what a comment says.
- **`authz-sod.test.ts`** — separation-of-duties pairs (`src/security/sod.ts`)
  hold at the route layer.
- **`isolation.test.ts`** — tenant and branch isolation at the HTTP boundary:
  cross-tenant reads answer **404, never 403**, and a genuine permission
  refusal is 403, so the two are asserted apart.
- **`rls-initplan.test.ts`** — every RLS policy calls the `app_*()` context
  functions as scalar subqueries (InitPlan), so no policy quietly reverts to
  per-row evaluation (DEF-012).
- **`backup-restore-drill.test.ts`**, **`migrate-guard.test.ts`** — the drill's
  verification units and the guarded migrator's refusal paths.

## Complementary records

The database-level half of the same guarantee is
[`RLS_COVERAGE.json`](RLS_COVERAGE.json) (`npm run audit:rls-coverage`): every
tenant-owned table has RLS enabled + forced, a tenant-context policy, and an
executed per-table cross-tenant leak read as the application role.
