# SALIS AUTO v5.0 — Session Handoff

**Written:** 2026-10-17
**Read first:** `docs/SALIS_V5_BUILD_PLAN.md` (the approved plan), then this file.
**Status:** plan approved. Wave 0 is effectively closed on `origin/main`. Wave 1 (labour economics) has started with a pure rules module. Nothing is committed or pushed.

---

## 1. Decisions already approved (do not re-ask)

| # | Question | Answer |
|---|---|---|
| 1 | Mini ERP: module or view? | **Real module** |
| 2 | Labour rate basis | **Both**: per job type and per technician |
| 3 | Standard job hours source | **Licensed book-time dataset** (needs a contract; owner is looking into it) |
| 4 | Target efficiency / review threshold | **Confirmed**: 90% target, 20% overrun triggers review |
| 5 | Rental and ride-share | **Out of v5.0** |
| 6 | Insurer portal | **In the first release** |
| 7 | Provider access (ZATCA, payments, messaging, Najm and others) | **User is looking into it** |

## 2. Where the code stands

### Repo and branches
- Main checkout: `C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified` on `main`.
  - Local `main` is behind `origin/main`. **Do not pull** until its 34 uncommitted changes are reviewed.
  - Three stashes exist. **Never `git stash pop`** (shared with other sessions). Use `git stash apply <sha>` if needed.
  - Untracked: `docs/SALIS_V5_BUILD_PLAN.md` (plan) and this file.
- Worktree for the work: `.claude/worktrees/v5-wave0`, branch `feat/v5-wave0-green`, created from `origin/main` `c2670cfa5`. Git-ignored location.
  - Uncommitted changes (all mine, all intentional):
    - `packages/contract/src/rules/labour.ts` (new): pure labour arithmetic.
    - `packages/contract/src/rules/index.ts` (modified): exports the labour module.
    - `server/tests/labour-rules.test.ts` (new): 16 tests.

### Wave 0 (release gate) — status on `origin/main` `c2670cfa5`
| Item | Earlier red state | Current evidence |
|---|---|---|
| G0-1 RLS initplan gate | Failed on 7 policies | Migration `0086_rls_initplan_new_tables.sql` already rewrites them. `tests/rls-initplan.test.ts` passes, 2 of 2, against real Postgres 16. **No new migration needed.** |
| G0-2 Client account and profile tests | 8 failing | `tests/account-deletion.test.tsx` and `tests/admin-profile.test.tsx` pass, 9 of 9. |
| Server typecheck | Passing in CI | `npm run typecheck` passes, including with the labour change. |
| Full server suite | Red in CI | **Not yet proven.** See section 4. |
| Full client suite and `npm run gates` | Red in CI | **Not run yet** on this head. |

Earlier CI failures (on `d289cd01c`) are fixed by later commits. Re-check CI on the latest head before claiming green.

### Wave 1 — started
- `labour.ts` exports pure functions. Integer minutes, integer halalas, basis points. Each step rounds half away from zero, once. The hourly rate is rounded to the halala before it is multiplied.
  - `hourlyCostHalalas`, `labourCostHalalas`, `labourRevenueHalalas`, `labourContributionHalalas`, `efficiencyBps`, `overrunMinutes`, `plannedSlotMinutes`, `idleMinutes`, `utilisationBps`, `reworkRateBps`.
  - Non-integer, negative, or impossible inputs throw `RangeError`. Ratios with no denominator return `null`.
- The worked example in the job guide is the test fixture: 6 000 SAR a month, 176 paid hours, 150 standard minutes, 180 actual minutes, 180 SAR an hour. Results: hourly 3 409 halalas, cost 10 227, revenue 45 000, contribution 34 773.
- **Not yet done:** no database tables, no API, no UI. Labour rules are not wired into anything.

## 3. Local test environment (reproducible)

- Postgres 16 container `salis-v5-pg`, port **56611**, superuser `postgres` / `salis-local-dev`.
  - Databases created: `salis_auto`, `salis_auto_test`, `salis_test`.
  - Other containers on this machine (`salis-postgres`, `salis-pg-proxy`) are not ours. Leave them alone.
- Restart if needed: `docker start salis-v5-pg`.
- CI-equivalent environment for the server suite (from `.github/workflows/ci.yml`):
  ```
  DATABASE_ADMIN_URL=postgres://postgres:salis-local-dev@127.0.0.1:56611/salis_test
  DATABASE_URL=postgres://salis_app:salis_app@127.0.0.1:56611/salis_test
  JWT_SECRET=ci-test-secret
  ```
  - `DATABASE_URL` must be a different role from `DATABASE_ADMIN_URL`. Otherwise `deploy-migrate` refuses.
  - Without `JWT_SECRET`, 186 files fail with "JWT_SECRET is not set". That is environment, not code.
- Known environment-only failures: backup and restore tests need `pg_dump` on PATH. CI has it; this Windows machine does not. Report them as environment failures, not code failures.
- Install state in the worktree: `packages/contract`, `server`, and `app` all have `node_modules`.

## 4. In progress when the session ended

- **Full server suite with the CI environment**, started in the background against the worktree's `server/`.
  - Log: `scratchpad/server-tests-ci-env.log`. The scratchpad path changes between sessions, so look for `server-tests-ci-env.log` in the session's scratchpad.
  - At last check it was still running and had no summary line. The session ended while it ran, so it may have been killed.
  - **First step next session:** rerun `npx vitest run` from `server/` in the worktree with the CI environment, and record the totals (`Test Files`, `Tests`). Then list the failing test names. Do not claim the suite is green without the summary line.
- An earlier run without the CI environment gave 189 failed files, 27 passed, and 14 failed tests. Most were `JWT_SECRET`. Eight tests failed for other reasons: backup and restore drill tests (`pg_dump`), `deploy-migrate` role check, and a journal integrity test. Re-check these under the CI environment before deciding anything.

## 5. Next steps, in order

1. **Finish the server suite proof.** Run the full suite under the CI environment (section 3). Record totals and failing names here. For any real failure, reproduce it, then fix the cause. Do not raise a ratchet in `project-control/BASELINE.json`.
2. **Run the client gates and suite** from `app/` in the worktree: `npm run gates`, `npm run typecheck`, `npm test`. The gates are a `&&` chain. Fix the first failure and rerun the whole chain.
3. **Commit the labour module on `feat/v5-wave0-green`** when you approve. Message format is `feat(labour): ...`. Do not push until you approve.
4. **WS1 labour ledger: data model.** Design, then review with `salis-db-guard` before any migration:
   - `time_guide`: job type, standard minutes, target efficiency basis points, version. Tenant-owned.
   - Standard minutes on estimate and job-card labour lines.
   - Per-technician hourly cost, derived from payroll and paid minutes, stored with its inputs.
   - `labour_ledger`: append-only per job, with category (hands-on, indirect, rework), minutes, rate used, cost.
   - Reconcile or replace `diag_labour`.
   - Every new table is tenant-scoped with row-level security, and has a tenant-isolation test. Money is halalas.
5. **Licensed book-time dataset.** Blocked on a contract. Until it's signed, build the time guide with an internal table, and make the data source swappable.
6. **Mini ERP (real module).** Write an ADR in `docs/` covering requests, approvals, cost centres, and tasks. Do not duplicate accounting, HR, sales, procurement or inventory.
7. **Insurer portal (first release).** Design the insurer tenant, the directory, the case inbox, and garage authorisation. Najm, Taqdeer and Moroor stay external until an adapter and contract exist.
8. **Provider access.** Track with the user. Start sandbox requests for ZATCA, payments, and messaging when the user confirms.

## 6. Rules to keep

- Use the repo's own checks before calling anything done: `salis-verify` (server: `npm run typecheck` and `npm test`; app: `npm run gates`, `npm run typecheck`, `npm test`).
- Schema, migrations, RLS, money columns, and tenant reads go through `salis-db-guard` before commit.
- UI changes under `app/src` go through `salis-gate-keeper` before push.
- No commit or push without explicit approval.
- Do not touch the main checkout's 34 uncommitted changes, and do not pop stashes.
- Money is integer halalas. Never use floats for money.
- Pure business rules go in `packages/contract/src/rules`, with tests in `server/tests`.

## 7. Open questions

- Who owns the licensed book-time contract, and when does it start? (User is looking into it.)
- Which payment provider (mada-enabled) and which messaging provider (WhatsApp Business, with SMS fallback)?
- Insurer directory: which authorised Saudi motor insurers, and who maintains the list?
- Is the insurer portal's first-release scope claims only, or does it include sales tools?
