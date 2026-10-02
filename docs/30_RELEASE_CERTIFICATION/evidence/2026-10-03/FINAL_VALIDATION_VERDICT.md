# Final validation verdict — commit 9e4945898 (2026-10-03)

Authoritative run: detached git worktree pinned at `9e4945898`, fresh
`npm ci` (contract + server), dedicated `TEST_DATABASE=salis_validation` —
immune to concurrent edits and test runs in the shared checkout. Raw logs in
this directory: `isolated-worktree-validation.log`,
`release-gates-with-env.log`, gate JSON archived as
`RELEASE_GATES.9e4945898.json`.

## Release gates: 13 PASS · 0 FAIL · 1 UNCHECKABLE

RB-04/05/06/07/08/11/14 all moved from UNCHECKABLE to **PASS** once the
evaluator ran with `DATABASE_URL`/`DATABASE_ADMIN_URL`/`JWT_SECRET` exported
(a two-role setup: owner for migrations, non-superuser for the API). The only
open gate is **RB-12 (backup restore drill)** — it needs a real drill against
infrastructure (`npm run ops:restore-drill` with `pg_dump`/restore available)
and cannot be decided from the repository.

**Method note:** three earlier 6-PASS/8-UNCHECKABLE evaluations (2026-10-02
19:xx, 2026-10-03 00:xx and 01:4x) were produced by invoking
`release-gates.mjs` without the server env exported; the evaluator honestly
reported "server suite not run" and refused to guess. Those results were an
invocation error, not a gate regression. `project-control/RELEASE_GATES.json`
has been restored to the correctly-produced 13-PASS evaluation for
`9e4945898`.

## Server suite on the pinned commit

- Typecheck: **PASS** (writers.ts fix `8b02e52f9` confirmed).
- Tests: **2328 passed / 68 failed / 0 skipped** (2396). The mass skips are
  gone — every suite boots.
- RBAC lab: **PASS** — 8 385 cells (559 surfaces × 15 roles), 0 UNEXPECTED,
  no isolation breaches.

## Churn vs. genuine: the 16 suspect files

**Churn artifacts (green in the isolated run):** `api` (15→0 failures),
`supplier-bills` (30→0), `chat`, `collections`, `platform-admin`,
`procurement`, `refresh-grace`, `writes`, `zatca-e2e` (all setup-death skips
→ pass), `workshop-ops` (15→3). Cause: files rewritten mid-run in the shared
checkout (including a window where `drizzle/0055_ns3_collections.sql` was
absent during the origin/main merge — 34 suites died on it in the
"quiesced" run).

**Genuine failures (9 files, 68 tests — same cluster as the 2026-10-02
baseline, none authorization-related):**

| File | Failed | Note |
|---|---|---|
| `seed-fidelity.test.ts` | 42 | seed/design fidelity assertions; largest cluster, predates RBAC work |
| `backup-restore-drill.test.ts` | 7 | needs `pg_dump`/`openssl` on PATH (environment) — also what keeps RB-12 open |
| `delivery-signoff.test.ts` | 5 | |
| `admin-remainder.test.ts` | 4 | |
| `inspection-findings.test.ts` | 3 | |
| `workshop-ops.test.ts` | 3 | |
| `video-estimates.test.ts` | 2 | |
| `deploy-migrate.test.ts` | 1 | |
| `repository-swap.test.ts` | 1 | |

These 68 are owned work items (mostly NS3–NS6 seed/data fidelity and
environment tooling), not RBAC blockers; none map to a release gate — the
gate evaluator passed 13/14 with them present.

## What blocks full certification

Exactly one thing: **RB-12** — run a real backup-restore drill
(`npm run ops:restore-drill`) on infrastructure with `pg_dump` available and
record the result. Everything else is PASS on `9e4945898`.
