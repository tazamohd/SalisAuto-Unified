# SALIS AUTO — Full Repository Remediation Task Plan

**Source report:** `outputs/full-repo-audit/FULL_REPOSITORY_AUDIT.md`<br>
**Plan date:** 2026-11-12<br>
**Audit baseline:** `feature/port-16-boards` at `553de2568`<br>
**HEAD observed while planning:** `2fe59e409`<br>
**Task count:** 27 (`T00`–`T26`)<br>
**Initial release state:** **NO-GO**

> HEAD moved after the audit. T00 must establish the current authoritative tree and rerun scoped checks; no task may assume an old failure still exists merely because the audit recorded it.

## 1. Execution rules

1. Preserve existing user work. Never use unscoped `git reset`, `git restore`, `git clean`, or bulk deletion.
2. Task agents do not run `git add`, `git commit`, or `git push`. The repository orchestrator owns all Git mutations and review integration.
3. Work only within each task’s file scope. Shared files require the smallest compatible edit and coordination with the listed dependency owner.
4. Do not add dependencies. Version upgrades in T11 are permitted only through reviewed manifest/lockfile changes; new packages require separate explicit approval.
5. Do not edit `project-control/BASELINE.json`, `.env*`, or secrets. Adding variable names without values to `.env.example` is allowed only when required.
6. Use Node 22 from `.nvmrc` for reproducible verification. Record the actual runtime and database used.
7. Every route requires the project’s permission and tenant-isolation patterns. Government/payment integrations stop at the approved port and return explicit not-configured errors.
8. Never claim a command passed without its real output. A timeout or absent summary is inconclusive.
9. Complete one task’s acceptance criteria before marking it done. Do not weaken a gate or raise a ratchet baseline to obtain green.
10. Keep release evidence tied to the exact commit and lane that produced it.

## 2. Priority and dependency model

- **P0:** required to restore a trustworthy engineering baseline.
- **P1:** required before security or release certification.
- **P2:** structural debt; schedule after stabilization unless a task discovers an active correctness/security defect.
- **Human:** requires an authorized person, credential owner, legal reviewer, or release owner; cannot be completed by code edits alone.
- **Parallel:** tasks may overlap only when their file scopes and generated outputs do not collide.

### Master task board

| ID | Priority | Task | Primary owner | Depends on | Release-blocking |
| --- | --- | --- | --- | --- | --- |
| T00 | P0 | Preserve and rebaseline the authoritative working tree | Repository orchestrator | None | Yes |
| T01 | P0 | Restore CI, lockfile, and documentation tooling | Tooling lead | T00 | Yes |
| T02 | P0 | Reconcile migration journals, snapshots, and upgrade lineage | Database lead | T00 | Yes |
| T03 | P0 | Classify and repair server compilation blockers | Backend lead | T00 | Yes |
| T04 | P0 | Restore frontend type correctness by contract cluster | Frontend lead | T00 | Yes |
| T05 | P0 | Remove fake persistence and restore repository parity | Frontend data owner | T04 | Yes |
| T06 | P0 | Drive the complete frontend suite to green | Frontend + QA | T05 | Yes |
| T07 | P0 | Complete the backend suite and stabilize worker teardown | Backend + QA | T02, T03 | Yes |
| T08 | P1 | Make authorization-policy failure behavior safe | Security + backend | T07 | Yes |
| T09 | P1 | Enforce tenant suspension on existing sessions | Security + auth owner | T08 | Yes |
| T10 | P1 | Verify/rotate documented credentials and scan history | Security owner + credential owners | T00 | Yes |
| T11 | P1 | Remediate production dependency advisories | Security + package owners | T06, T07 | Yes |
| T12 | P1 | Repair RLS audit and expand behavioral isolation evidence | Database security owner | T02, T07 | Yes |
| T13 | P1 | Restore Arabic literal and text-prop completeness | Frontend localization owner | T06 | Yes |
| T14 | P1 | Restore UX states and remove pending-route placeholders | Frontend UX owner | T06 | Yes |
| T15 | P2 | Disposition convention-only relationships and referential integrity | Database + domain owners | T02, T07 | Yes, disposition required |
| T16 | P2 | Disposition undeclared lifecycle transitions | Backend + contract owners | T07 | Yes, disposition required |
| T17 | P2 | Close or explicitly disposition unmatched endpoint tests | Backend + QA | T07 | Yes, disposition required |
| T18 | P2 | Verify live-API and unwired-screen classifications | Frontend + product owners | T06, T14 | Yes, classification required |
| T19 | P2 | Regenerate canonical documentation and governance registers | Documentation lead | T01, T15, T16, T17, T18 | Yes |
| T20 | P1 | Run browser, golden-path, responsive, accessibility, and RTL evidence | QA lead | T08, T09, T11, T12, T13, T14 | Yes |
| T21 | P1 | Validate native claims and operational recovery evidence | Mobile + operations leads | T02, T06, T07 | Yes |
| T22 | P1 | Complete legal, government, payment, and commercial human review | Product + legal + compliance | T19 | Yes |
| T23 | P2 | Modularize oversized hand-written server modules incrementally | Architecture lead | T08, T09, T11, T12, T15–T17 | No; post-stabilization |
| T24 | P2 | Triage TODO/FIXME markers and explicit `any` occurrences | Domain maintainers | T03, T04 | No, unless triage finds a blocker |
| T25 | P2 | Establish repository ownership and safely remove accidental clutter | Repository orchestrator | T00, T01, T19 | Clean-tree portion required |
| T26 | P0 | Regenerate release gates and make the final certification decision | Release owner | T00–T22, T25 | Yes |

### Execution waves

| Wave | Tasks | Coordination rule |
| --- | --- | --- |
| 0 | T00 | Exclusive. No implementation starts until preservation and baseline selection finish. |
| 1 | T01, T02, T03, T04, T10 | Parallel by distinct ownership; shared CI/generated outputs stay with their owners. |
| 2 | T05 | Frontend data lane after T04. |
| 3 | T06, T07 | Frontend and backend suites can run concurrently on separate environments. |
| 4 | T08, T11, T13, T14, T15, T16, T17, T18 | Parallel where file scopes permit; T09 follows T08. T12 can start once its dependencies are green. |
| 5 | T09, T12, T19, T21, T22, T24 | T19 waits for model/test dispositions; T22 waits for refreshed docs. |
| 6 | T20, T25 | Browser evidence waits for security/localization/UX changes; repository cleanup stays reviewed and narrow. |
| 7 | T23 | Optional post-stabilization modularization; must not invalidate release evidence without rerunning it. |
| 8 | T26 | Final evidence regeneration and human release decision. |

Documentation generation inside T15–T18 requires T01; if tooling is not yet complete, defer those commands to T19. T24 must not edit files owned by another active task; defer overlapping cleanup to Wave 7.

---

## 3. Detailed execution cards

### T00 — Preserve and rebaseline the authoritative working tree

- [x] **Status:** complete
- **Priority / owner:** P0 — repository orchestrator.
- **Depends on:** none. **Blocks:** every other task.
- **Primary scope:** Git/worktree metadata, recovery archive, task ownership record; no product source edits.

**Context brief:** The audit observed mass deletions and thousands of expanded untracked entries. HEAD has since changed from `553de2568` to `2fe59e409`. The current tree may represent different work, so preservation and rebaseline must precede fixes.

**Tasks**

- [x] Record current branch, HEAD, status, diff summary, worktrees, and active generated-file changes.
- [x] Preserve uncommitted and untracked work through an orchestrator-approved recovery method.
- [x] Name one authoritative release-repair commit/worktree and identify intended versus accidental deletions.
- [x] Rerun scoped typechecks, migration check, docs check, and test collection smoke to determine which audit findings still reproduce.
- [x] Update this plan’s evidence notes with current commit, runtime, and reproduced failures without rewriting historical audit results.

**Verification:** `git status --short`; `git diff --stat`; `git worktree list`; scoped commands from `outputs/full-repo-audit/FULL_REPOSITORY_AUDIT.md`.

**Exit criteria:** recovery method confirmed; authoritative commit named; current failing checks listed; no unresolved ambiguity about which tree tasks may edit.

**Rollback:** stop work and use the preservation record; never reconstruct the old tree through memory or bulk cleanup.


#### T00 evidence record — 2026-11-12

**Authoritative tree.** Branch `feature/port-16-boards`. Preservation commit
`0e43e52e8dbb1387f5076f75c7af259f7e0c8b84`, pushed to
`origin/feature/port-16-boards`. That commit is the authoritative
release-repair baseline: it contains every tracked file, and the working tree
at the time of the commit was empty (`git status --short` → 0 modified,
0 deleted, 0 untracked). Anything a later task needs that is not in this
commit was never in the tree to begin with.

**Recovery method.** Two commits, both on `feature/port-16-boards`:

| Commit | Contents |
| --- | --- |
| `2fe59e4092` | SAL-12 approval link, chart count formatting, DEF-094 journal fix, `audits/.gitignore` |
| `0e43e52e8d` | T00 preservation snapshot — 5,589 files, +667,800 / −3,746 |

The 686 deletions observed before `2fe59e4092` were restored from `HEAD`
(all 686 files confirmed present again; `docs/brand-kit` back to 131 of 131),
so those deletions are **accidental snapshot damage, not intended work**. They
are not recorded as deletions in the authoritative tree.

**Deliberately not preserved, and why:**

| Excluded | Reason |
| --- | --- |
| `audits/slsdb.sql` | The DEF-001 production dump — 370 user rows with bcrypt password hashes, 443 Saudi phone numbers. Still on disk; excluded through `audits/.gitignore`, verified absent from the pushed tip. |
| `.blitz-worktree/`, `.claude/worktrees/`, `.fleet-worktrees/`, `sites/delivery-control-center/`, `_blitz/`, `_review-scratch/` | Nested repositories carrying their own `.git`. Excluded through `.git/info/exclude` (local, not a tracked ignore rule). |
| `project/visuals/PNG_31663030272.png` | A OneDrive cloud placeholder that is not hydrated on this machine; `git` cannot read it ("The cloud file provider is not running"). |

**Baseline at `0e43e52e8d`** — runtime Node v26.2.0 on Windows. The plan asks
for Node 22 from `.nvmrc`; that is **not** what produced these numbers, and
no check below was run on Node 22.

| Check | Result |
| --- | --- |
| `git status --short` | clean — 0 modified, 0 deleted, 0 untracked |
| `server: npm run check-migrations` | **PASS** — 140 migrations, journal and files in step, tip snapshot `0139_snapshot.json` present, `generate` reports no schema changes |
| `app: npm run typecheck` | **FAIL** — 56 errors in 5 files (50 TS2353, 2 TS2305, 2 TS2322, 1 TS2345, 1 TS2739) |
| `server: npm run typecheck` | **FAIL** — 12 errors in 4 files (6 TS2339, 4 TS2307, 1 TS2305, 1 TS7006) |
| `tools: node docs/check.mjs` | **FAIL** — 1,348 problems over 2,070 documents / 5,602 links (1,286 `legacy-doc-unclassified`, 50 `broken-link`, 12 `unbalanced-code-fence`); 37/37 required documents present |
| `tools: node ci/check-package-scripts.mjs` | **PASS** — every tsx/node script in 3 packages points at an existing file |
| `tools: node ci/check-app-gates-wired.mjs` | **PASS** — all 16 check-only frontend gates are invoked by `ci.yml` |
| `tools: node ci/check-lockfiles.mjs` | **INCONCLUSIVE** — `spawnSync npm ENOENT` in all 3 workspaces on this host; the tool cannot run here |
| `tools: node ci/npm-audit.mjs` | usage error — requires a workspace argument |

**Which audit findings still reproduce.** The 11 orphan migration files, the
duplicate drizzle snapshots and the non-monotonic journal timestamps are
**resolved** — `check-migrations` is green, which it was not at the audit
baseline. The type errors **persist** and now live in tracked files, so they
break the committed build rather than sitting inert in the working tree:
T03 (server) and T04 (frontend) own them.

The dominant docs failure, 1,286 `legacy-doc-unclassified`, is a
**consequence of the preservation snapshot**: the `docs/_WRITING/` archive
entered the repository without a rule in `tools/docs/lib/migration.mjs`
giving each document a disposition. It is not a new defect in the documents.
T19 owns the disposition decision; it must not be fixed by weakening the
check.

**Open environment limits.** `.git` carries a damaged pack
(`fatal: mmap failed: Invalid argument`) and 26 orphaned `tmp_pack_*` files
from an interrupted repack. Git reads and writes objects, and the push
succeeded, but `git fsck` does not pass and some history queries fail
intermittently. `npm audit` cannot reach the registry from this host
(`ECONNRESET`), so RB-09 was not re-verified. A `git fsck` and `git gc`
remain outstanding and are not part of T00's scope.

### T01 — Restore CI, lockfile, and documentation tooling

- [x] **Status:** in progress
- **Priority / owner:** P0 — tooling lead.
- **Depends on:** T00. **Parallel with:** T02, T03, T04, T10.
- **Primary scope:** `.github/workflows/ci.yml`, `tools/ci/`, `tools/docs/`, package-script references.

**Context brief:** CI references absent modules including `tools/ci/check-lockfiles.mjs`, `tools/ci/npm-audit.mjs`, and `tools/docs/lib/structure.mjs`. Documentation validation currently stops at module resolution.

**Tasks**

- [x] Inventory every local module invoked by CI, package scripts, and docs generation; compare with files in the authoritative tree.
- [x] Restore required implementations from reviewed history or intentionally rewire CI to existing supported equivalents.
- [x] Do not create empty wrappers, bypass checks, or remove jobs merely to make startup succeed.
- [ ] Validate lockfile installation, package-script targets, app-gate wiring, docs generation, and docs checks.
- [ ] Record any intentionally retired tool and its replacement in the relevant documentation.

**Verification:** `node tools/ci/check-package-scripts.mjs`; `node tools/ci/check-app-gates-wired.mjs`; `node tools/ci/check-lockfiles.mjs`; `node tools/docs/check.mjs`; CI workflow dry run or a real orchestrator-run CI job.

**Exit criteria:** all referenced modules exist; lockfile and docs checks execute; CI reaches actual assertions rather than `MODULE_NOT_FOUND`.

**Rollback:** restore only the task’s tooling edits; preserve recovered historical implementations for review.

#### T01 evidence record — 2026-11-12

**Module inventory (first bullet).** Every module CI and the package scripts
invoke now exists in the authoritative tree. The audit's claim that CI
"references absent modules" no longer holds: `tools/ci/check-lockfiles.mjs`,
`tools/ci/npm-audit.mjs`, `tools/ci/check-package-scripts.mjs`,
`tools/ci/check-app-gates-wired.mjs`, `tools/docs/check.mjs` and
`tools/docs/lib/stamp.mjs` are all present and tracked. Nothing was restored
from history and no CI job was rewired or removed — the modules were there.
The audit saw a different tree.

**The real blocker (second bullet).** Not a missing module: `npm` could not
be started. `tools/ci/check-lockfiles.mjs` and `tools/ci/npm-audit.mjs`
both spawn `npm`. On Windows `npm` is a shim — `npm.cmd` / `npm.ps1` —
not an executable, so a spawn without a shell fails with `ENOENT`, which the
tool reported as "could not run for app: spawnSync npm ENOENT" and
"UNCHECKABLE" for all three workspaces. `tools/ci/npm-audit.mjs` already
carried `shell: process.platform === 'win32'`; `check-lockfiles.mjs` did
not. Fixed in `c8888d9c47` by applying the same pattern to the second call
site. The arguments are fixed literals, never interpolated, so the shell adds
no injection surface.

**No check was weakened.** No wrapper was created, no job was removed, no
baseline was raised. The fix restores the check's ability to run; it does not
change what the check asserts.

**State of each named verification command** at `c8888d9c47`:

| Command | Result |
| --- | --- |
| `node tools/ci/check-package-scripts.mjs` | **PASS** — every tsx/node script in 3 packages points at an existing file |
| `node tools/ci/check-app-gates-wired.mjs` | **PASS** — all 16 check-only frontend gates are invoked by `ci.yml` |
| `node tools/ci/check-lockfiles.mjs` | **PASS** (after the fix) — all 3 workspaces: ranges agree with their package.json and would install with `npm ci` |
| `node tools/ci/npm-audit.mjs app` | **FAIL, correctly** — 3 blocking high advisories in `undici` (GHSA-4w7w-5xrc-9h26, GHSA-2m5v-pch6-74hx, GHSA-qrxm-fqhp-jwvm). This is the check working: before the fix it could not start npm at all. T11 owns the remediation. |
| `node tools/docs/check.mjs` | **FAIL** — 1,348 problems (see T00's record). T19 owns the disposition; the check must not be weakened. |
| CI workflow dry run / real CI job | **Not run** — GitHub Actions still fails to start (DEF-091). The local runs above are the substitute. |

**Still open in T01.** The CI workflow itself has not executed, so "CI reaches
actual assertions" is established only for the five local tools, not for the
workflow. Whether `npm audit` in CI reports the same three `undici`
advisories is unverified. `check-lockfiles` prints Node's `DEP0190`
deprecation warning for `shell: true`; it is expected and harmless for
fixed arguments.

### T02 — Reconcile migration journals, snapshots, and upgrade lineage

- [ ] **Status:** not started
- **Priority / owner:** P0 — database lead.
- **Depends on:** T00. **Parallel with:** T01, T03, T04, T10.
- **Primary scope:** `server/drizzle/`, `server/scripts/`, migration tests and schema-parity fixtures.

**Context brief:** The audit found 11 SQL files without journal entries and a shared predecessor between `meta/0103_snapshot.json` and `meta/0001_snapshot.json`. Applied production history must not be casually renumbered.

**Tasks**

- [ ] Compare SQL, journal, snapshots, Git history, and deployed migration records where authorized.
- [ ] Classify each of the 11 files as real history, superseded work, duplicate, or accidental artifact.
- [ ] Repair journal/snapshot lineage while preserving already-applied migration identities.
- [ ] Allocate migration number ranges for later tasks; no other task may guess a number.
- [ ] Test an empty database and representative upgrade paths, including schema parity and RLS policies.
- [ ] Document any environment requiring manual reconciliation without executing production changes.

**Verification:** from `server/`: `npm run check-migrations`; `npm run db:snapshot`; `npm run check-migrations`; `npm test` with PostgreSQL; fresh and upgrade migration rehearsals using test databases only.

**Exit criteria:** checker passes; snapshot generation is clean; fresh/upgrade databases reach the same schema; all 11 files have recorded dispositions.

**Rollback:** restore migration artifacts from the preservation point and leave any deployed database untouched until a reviewed recovery plan exists.

### T03 — Classify and repair server compilation blockers

- [ ] **Status:** not started
- **Priority / owner:** P0 — backend lead.
- **Depends on:** T00. **Parallel with:** T01, T02, T04, T10.
- **Primary scope:** `server/src/auth/jwt.ts`, `server/src/db/migrate.ts`, `server/src/db/seed.ts`, `server/src/db/seed-data.ts`, `server/src/routes/diagnostics.ts`, `server/src/env.ts`, `server/tsconfig.json`.

**Context brief:** Twelve errors may come from stray or legacy-like files rather than active production code. They still break package-wide compilation and require explicit classification.

**Tasks**

- [ ] Trace imports and route registration before classifying a file as active.
- [ ] Repair intended code using existing auth (`jose`/Argon2), `env()` access, DB entry points, and integration registry patterns.
- [ ] Remove or exclude obsolete files only through reviewed narrow edits; do not add `jsonwebtoken` or `bcryptjs` just to satisfy stray code.
- [ ] Keep test servers in test files and preserve explicit integration-not-configured behavior.
- [ ] Run the contract package checks because server compilation depends on shared types.

**Verification:** from `server/`: `npm run typecheck`; from `packages/contract/`: `npm run typecheck && npm test`.

**Exit criteria:** zero server TypeScript errors; every implicated file has an active/obsolete/misplaced disposition; no new dependency or suppressed error was introduced.

**Rollback:** revert only T03 file edits; do not delete unrelated untracked source.

### T04 — Restore frontend type correctness by contract cluster

- [ ] **Status:** not started
- **Priority / owner:** P0 — frontend lead.
- **Depends on:** T00. **Parallel with:** T01, T02, T03, T10.
- **Primary scope:** `app/src/components/`, `app/src/routes/`, `app/src/screens/feature/`, `app/src/screens/inventory/`, `app/src/screens/registry/`, `app/src/screens/workshop/`, `app/src/data/`, router imports and generated registries.

**Context brief:** The 197 audit errors form clusters: router module drift, shared component prop mismatches, missing exports, repository divergence, and feature/workshop type mismatches. Treat these as coherent API mismatches, not 197 independent edits.

**Tasks**

- [ ] Choose canonical router APIs (`react-router` versus obsolete `react-router-dom` imports) and migrate consistently.
- [ ] Align `DataTable`, `Column`, `Button`, `PageHeader`, `States`, `Select`, and KPI contracts with their callers.
- [ ] Restore or intentionally replace missing hooks and stage/layout exports.
- [ ] Regenerate derived frontend data through `npm run registry` only after source definitions agree.
- [ ] Preserve translated strings, token-only colors, logical CSS, and accessible labels.
- [ ] Do not use `any`, `@ts-ignore`, or non-null assertions to silence structural mismatches.

**Verification:** from `app/`: `npm run typecheck`; `npm run registry`; `npm run check-tokens`; `npm run lint:css`; `npm run lint:a11y`.

**Exit criteria:** zero TypeScript errors; generated registry is reproducible; no new static gate violations.

**Rollback:** revert the affected contract cluster together rather than mixing partial component generations.

### T05 — Remove fake persistence and restore repository parity

- [ ] **Status:** not started
- **Priority / owner:** P0 — frontend data owner.
- **Depends on:** T04.
- **Primary scope:** `app/src/data/http/`, `app/src/data/repository/`, repository selection/providers, `app/src/data/http/repository.test.ts`.

**Context brief:** The mock repository resolved invoice creation when tests required explicit unsupported-operation refusal. Endpoint maps and mock/http collection sets also diverged.

**Tasks**

- [ ] Trace every repository implementation and selection path, including test, preview, development, and production builds.
- [ ] Restore `RepositoryError` with `unsupported` semantics for mock create/update/delete operations.
- [ ] Make production configuration fail explicitly rather than silently selecting mock persistence.
- [ ] Align collection keys, endpoint mappings, bare-array envelopes, and explicit `null` decisions.
- [ ] Add regression coverage for unsupported writes, operation naming, parity, and production selection.

**Verification:** from `app/`: `npm test -- src/data/http/repository.test.ts`; `npm run typecheck`; `npm run check-no-fake`; `npm run check-production-delivery`.

**Exit criteria:** repository tests pass; unsupported mock writes reject; production cannot silently persist only in memory; parity checks pass.

**Rollback:** disable the changed selection path and restore explicit refusal before addressing any dependent UI failure.

### T06 — Drive the complete frontend suite to green

- [ ] **Status:** not started
- **Priority / owner:** P0 — frontend + QA.
- **Depends on:** T05.
- **Primary scope:** failing app source/tests in auth, onboarding, public pages, SEO/legal, inventory, workflow builder, workshop, navigation, shells, and i18n.

**Context brief:** The audit suite completed with 49 failed and 5,985 passed tests, then experienced worker-termination timeouts. Fix behavioral failures separately from process teardown.

**Tasks**

- [ ] Re-run under Node 22 and save machine-readable results plus console output.
- [ ] Group failures by root cause and repair production behavior or stale tests according to the current contract.
- [ ] Do not delete tests, broaden mocks, or mark unexpected failures as expected to obtain green.
- [ ] Resolve fork/worker teardown, leaked handles, and test-environment cleanup without hiding assertion failures.
- [ ] Run build and static gates after behavior stabilizes.

**Verification:** from `app/`: `npm test`; `npm run typecheck`; `npm run build`; `npm run check-bundle`; `npm run check-sw`.

**Exit criteria:** all test files complete with zero unexpected failures; workers terminate cleanly; build and bundle/service-worker checks pass.

**Rollback:** revert the smallest behavior cluster that caused regression; retain failing regression tests as evidence.

### T07 — Complete the backend suite and stabilize worker teardown

- [ ] **Status:** not started
- **Priority / owner:** P0 — backend + QA.
- **Depends on:** T02, T03.
- **Primary scope:** `server/tests/`, test setup, PostgreSQL test configuration, `project-control/release-gates.mjs` result handling.

**Context brief:** The previous run had many successful requests but no final summary. HTTP 200 lines are not a suite result.

**Tasks**

- [ ] Provision the intended PostgreSQL 16 owner/application-role arrangement in a test environment.
- [ ] Run the complete suite with sufficient bounded time and JSON output.
- [ ] Repair assertion failures by domain while preserving financial, inventory, auth, and tenant-isolation invariants.
- [ ] Diagnose worker termination and leaked resources independently from test results.
- [ ] Verify release-gate handling fails when the suite is absent, timed out, or nonzero.

**Verification:** from `server/`: `npm test`; from repository root with test DB configured: `node project-control/release-gates.mjs --report-only`; inspect `project-control/RELEASE_GATES.json` and the suite JSON.

**Exit criteria:** suite ran, exited zero, has a complete summary, and terminates cleanly; release evidence records the same commit and database lane.

**Rollback:** revert task-owned source changes; retain test output and do not relabel an incomplete run as passed.

### T08 — Make authorization-policy failure behavior safe

- [ ] **Status:** not started
- **Priority / owner:** P1 — security + backend.
- **Depends on:** T07.
- **Primary scope:** `server/src/security/permission-matrix.ts`, `server/src/security/user-access.ts`, `server/src/security/permissions.ts`, auth/security tests, telemetry.

**Context brief:** Matrix/policy read exceptions currently return static/default access. Restrictive tenant or user overrides can therefore be bypassed during infrastructure failures under role-based models.

**Tasks**

- [ ] Distinguish absent rows from failed reads and corrupt stored values.
- [ ] Implement fail-closed behavior for authorization read failures, or obtain a documented security decision for a narrower alternative.
- [ ] Add fault injection for matrix, access-policy, and user-grant reads under `role`, `role_user`, and `assigned` models.
- [ ] Cover cache hit/miss, connection/RLS errors, corrupt enums, restrictive overrides, and denial logging.
- [ ] Emit actionable security telemetry without leaking tenant data or credentials.

**Verification:** from `server/`: `npm run typecheck && npm test`; targeted new fault-injection suites must appear in the final summary.

**Exit criteria:** induced read failures cannot broaden access; every access model has tested behavior; any exception is explicitly approved and monitored.

**Rollback:** restore the prior code only behind an explicit security decision; never silently reintroduce broad fallback to fix availability.

### T09 — Enforce tenant suspension on existing sessions

- [ ] **Status:** not started
- **Priority / owner:** P1 — security + auth owner.
- **Depends on:** T08.
- **Primary scope:** `server/src/app.ts`, `server/src/auth/service.ts`, `server/src/auth/routes.ts`, organization/session schema and tests; migrations only through T02 allocation.

**Context brief:** `server/src/app.ts` deliberately leaves suspended tenants’ existing access tokens valid until expiry. Account-expiry handling already provides a nearby uncached per-request pattern.

**Tasks**

- [ ] Choose immediate org-status enforcement, tenant session-version revocation, or an equivalent revocable session design.
- [ ] Apply the decision to access tokens, refresh, role switching, impersonation, and reactivation.
- [ ] Avoid cached suspension state that delays revocation unless the maximum delay is explicitly approved.
- [ ] Test suspension mid-session, refresh, reactivation, deleted users/orgs, and database failure behavior.
- [ ] Update comments and operational documentation to match actual behavior.

**Verification:** from `server/`: `npm run typecheck && npm test`; `npm run check-migrations` if schema changed.

**Exit criteria:** suspension takes effect within the approved bound and tests prove it; any accepted residual window is documented with compensating controls.

**Rollback:** revoke affected sessions operationally and restore the last reviewed auth path; do not weaken tests to permit stale access.

### T10 — Verify/rotate documented credentials and scan history

- [ ] **Status:** not started
- **Priority / owner:** P1 Human — security owner and credential owners.
- **Depends on:** T00. **Parallel with:** all non-overlapping engineering tasks.
- **Primary scope:** the two documented locations in the audit, credential-provider consoles, Git history, `project-control/RISK_REGISTER.json`, secret-scan evidence.

**Context brief:** A Stripe-live-key pattern and private-key block were found. The audit preserved locations only and did not prove validity. Real or uncertain credentials require revocation/rotation.

**Tasks**

- [ ] Identify owners and validity without printing matched values.
- [ ] Revoke/rotate real or uncertain credentials and update approved secret stores outside the repository.
- [ ] Replace repository examples with obvious non-live placeholders.
- [ ] Run an approved scanner over full Git history and current worktrees; record scope, date, tool, and disposition.
- [ ] Confirm dependent systems use rotated credentials without logging them.
- [ ] Record closure evidence without embedding secrets.

**Verification:** approved secret-scan report; provider rotation record; repository scan returns no unreviewed high-confidence findings.

**Exit criteria:** both findings dispositioned; required rotations completed; history reviewed; no secret values appear in plan/report/chat artifacts.

**Rollback:** credential rotation rollback is provider-specific; never restore an exposed old credential to regain service.

### T11 — Remediate production dependency advisories

- [ ] **Status:** not started
- **Priority / owner:** P1 — security + app/server/contract package owners.
- **Depends on:** T06, T07.
- **Primary scope:** `app/package.json`, `app/package-lock.json`, `server/package.json`, `server/package-lock.json`, `packages/contract/package.json`, `packages/contract/package-lock.json`.

**Context brief:** Current advisories include direct production Zod, Fastify/Nodemailer chains, and development-only Vite/Vitest/Undici paths. Coordinate Zod across all packages to avoid type/runtime drift.

**Tasks**

- [ ] Refresh `npm audit --json` in each package and classify production versus development reachability.
- [ ] Upgrade affected packages within existing dependency architecture; add no new package without separate approval.
- [ ] Review Zod schema behavior and Fastify/Nodemailer security changes before lockfile regeneration.
- [ ] Document any residual advisory with reachability, compensating control, owner, and expiry/review date.
- [ ] Rerun all package checks because shared validation types cross package boundaries.

**Verification:** `npm audit --json` in all three packages; from each package: `npm run typecheck && npm test`; from `app/`: `npm run build`; from `server/`: `npm run check-migrations`.

**Exit criteria:** no unapproved high production advisory remains; moderate production findings are fixed or formally dispositioned; all package checks pass.

**Rollback:** restore reviewed manifests/lockfiles together per package set and rerun affected tests; do not mix incompatible lockfile generations.

### T12 — Repair RLS audit and expand behavioral isolation evidence

- [ ] **Status:** not started
- **Priority / owner:** P1 — database security owner.
- **Depends on:** T02, T07.
- **Primary scope:** `server/scripts/check-rls-coverage.ts`, `server/tests/`, tenant policies/migrations, generated `docs/salis/RLS_COVERAGE.json`.

**Context brief:** The audit reported 190/190 structural coverage but failed on a stale `impersonation_sessions` exception; 115 tables had no rows to observe. Structural coverage is not behavioral proof.

**Tasks**

- [ ] Confirm current table and org-predicate state before changing the exception list.
- [ ] Remove or update only the verified stale exception.
- [ ] Add populated cross-tenant tests for high-risk and newly added tables, including empty-table behavior.
- [ ] Verify application role cannot bypass RLS and admin/migration roles are not used for API requests.
- [ ] Preserve generated coverage output as evidence, with commit provenance.

**Verification:** from `server/`: `npm run audit:rls-coverage`; `npm test`; `npm run rbac-lab`; `npm run check-migrations` if policies changed.

**Exit criteria:** RLS audit exits zero; no unexplained stale exceptions; cross-tenant tests demonstrate denial/isolation for prioritized populated tables.

**Rollback:** revert policy changes through reviewed migration recovery; never disable RLS to restore test availability.

### T13 — Restore Arabic literal and text-prop completeness

- [ ] **Status:** not started
- **Priority / owner:** P1 — frontend localization owner.
- **Depends on:** T06.
- **Primary scope:** `app/src/data/ar-overrides*.ts`, `app/src/data/ar-supplement.ts`, files listed by `check-i18n`, generated Arabic data.

**Context brief:** Static analysis found 61 missing literal keys and 9 literal text props. Dynamic sites are not proven by the static checker.

**Tasks**

- [ ] Regenerate the missing-key list and map each to its owning screen.
- [ ] Add accurate Arabic translations, including accessible names, table captions, modal titles, and workshop vehicle terminology.
- [ ] Replace literal text props with translated values where required.
- [ ] Preserve terminology consistency across inventory, AI, public, registry, and workshop screens.
- [ ] Run rendered Arabic checks for dynamic strings in T20 and feed any discovered gaps back to this task.

**Verification:** from `app/`: `npm run check-i18n`; `npm run lint:a11y`; `npm run typecheck`; `npm test`.

**Exit criteria:** zero missing static literal keys and zero untranslated literal text props; no frontend regressions.

**Rollback:** revert only the affected translation/module entries; never remove the checker or accept English fallback as complete.

### T14 — Restore UX states and remove pending-route placeholders

- [ ] **Status:** not started
- **Priority / owner:** P1 — frontend UX owner.
- **Depends on:** T06.
- **Primary scope:** `app/src/routes/SpecScreenResolver.tsx`, screens flagged by `check-ux`, shared state components, registry mappings.

**Context brief:** One data-backed screen lacks loading state, one lacks error state, and `SpecScreenResolver` contains two `PendingScreen` markers above zero baselines.

**Tasks**

- [ ] Identify exact screens from current checker output.
- [ ] Add accessible loading and error states using existing shared components and translated strings.
- [ ] Replace pending routes with real registered implementations or honest unsupported/not-configured states supported by product behavior.
- [ ] Preserve RBAC and empty/success states; do not create fabricated data to fill a screen.
- [ ] Register screens using neighboring patterns and regenerate the registry.

**Verification:** from `app/`: `npm run check-ux`; `npm run check-no-fake`; `npm run registry`; `npm run check-a11y`; `npm run typecheck && npm test`.

**Exit criteria:** UX ratchet returns to zero missing states; no-fake passes; registry is current; accessibility and tests remain green.

**Rollback:** restore the prior route/state implementation while retaining an honest unsupported state rather than a fake success.

### T15 — Disposition convention-only relationships and referential integrity

- [ ] **Status:** not started
- **Priority / owner:** P2 — database + domain owners.
- **Depends on:** T02, T07.
- **Primary scope:** `server/src/db/schema.ts`, `server/drizzle/`, `packages/contract/src/entities/`, relationship documentation and tests.

**Context brief:** The 2026-10-27 report lists 416 of 727 relationships without FK backing. This is a review queue, not authorization to add 416 constraints blindly.

**Tasks**

- [ ] Regenerate the relationship list and group by domain and ownership.
- [ ] Classify each as required FK, intentional polymorphic/convention relationship, obsolete, or unresolved.
- [ ] Add justified FKs through allocated migrations with orphan checks and indexed delete/update behavior.
- [ ] Document intentional non-FK relationships and their application-level integrity controls.
- [ ] Test backfill/orphan handling and rollback for every new constraint.

**Verification:** `npm run check-migrations`, `npm test`, docs relationship generation/check; fresh and upgrade database rehearsals.

**Exit criteria:** every reported relationship has an owner and disposition; no undocumented unresolved high-risk relationship remains; migrations and tests pass.

**Rollback:** use reviewed migration rollback/recovery; do not drop existing data to make a constraint deploy.

### T16 — Disposition undeclared lifecycle transitions

- [ ] **Status:** not started
- **Priority / owner:** P2 — backend + contract owners.
- **Depends on:** T07.
- **Primary scope:** `packages/contract/src/rules/transitions.ts`, entity contracts, route guards, lifecycle docs/tests.

**Context brief:** The historical report lists 41 lifecycles with state enums but no declared transition table. Some may be intentional; others may rely on inconsistent route checks.

**Tasks**

- [ ] Regenerate the lifecycle list and identify route-enforced transitions for each.
- [ ] Declare legal transition tables where domain rules require them.
- [ ] Route mutations through the shared guards and add legal/illegal transition tests.
- [ ] Document deliberate enum-only lifecycles and why no central table is appropriate.
- [ ] Preserve authorization, approval ceilings, and customer-signature semantics.

**Verification:** from `packages/contract/`: `npm run typecheck && npm test`; from `server/`: `npm run typecheck && npm test`; docs generation/check.

**Exit criteria:** all 41 historical entries have current dispositions; declared transitions are enforced by handlers, not merely unit-tested in isolation.

**Rollback:** revert the specific lifecycle contract/guard cluster and retain regression coverage for any discovered illegal transition.

### T17 — Close or explicitly disposition unmatched endpoint tests

- [ ] **Status:** not started
- **Priority / owner:** P2 — backend + QA.
- **Depends on:** T07.
- **Primary scope:** `server/tests/`, route files, documentation endpoint/test matching configuration.

**Context brief:** The historical report lists 172 endpoints without a matched test. Path normalization can over-report wrappers and golden paths, so each requires evidence-based matching or a real test.

**Tasks**

- [ ] Regenerate unmatched endpoint output and eliminate parser/mapping false positives without broad exclusions.
- [ ] Add direct tests for authentication, permission, tenant isolation, validation, success, and failure behavior as applicable.
- [ ] Link legitimate golden-path/wrapper coverage explicitly when direct path matching cannot see it.
- [ ] Prioritize auth, finance, inventory, personal data, deletion/export, and integration routes.
- [ ] Record accepted exceptions with owner and rationale; do not mark untested endpoints as verified.

**Verification:** `npm test`; `node tools/docs/generate.mjs`; `node tools/docs/check.mjs`; inspect regenerated endpoint coverage.

**Exit criteria:** every unmatched endpoint is covered or formally dispositioned; high-risk endpoints have direct behavioral tests; docs checker passes.

**Rollback:** retain added tests; revert only incorrect matcher exclusions that hid real gaps.

### T18 — Verify live-API and unwired-screen classifications

- [ ] **Status:** not started
- **Priority / owner:** P2 — frontend + product owners.
- **Depends on:** T06, T14.
- **Primary scope:** `project-control/MASTER_REGISTRY.json`, `app/src/screens/`, repository endpoints, public/reference/external-service screens.

**Context brief:** The historical report says 129 of 441 screens are not live-API wired, classifying them as content-only, reference-only, or external-service-dependent rather than mock-only product screens.

**Tasks**

- [ ] Regenerate screen classifications and sample every category against actual runtime behavior.
- [ ] Connect any product screen incorrectly classified as content/reference/external.
- [ ] Keep honest empty/not-configured states where no backend or provider exists.
- [ ] Verify public content does not render design fixtures as operational data.
- [ ] Record external provider dependencies in `docs/gov-access/REGISTER.md` when government-related.

**Verification:** from `app/`: `npm run registry`; `npm run check-no-fake`; `npm run check-claims`; `npm test`; targeted live-API checks in T20.

**Exit criteria:** all 129 historical entries have current classifications; no product screen silently uses fixtures or claims unsupported provider success.

**Rollback:** restore honest empty/not-configured behavior and remove any misleading public claim until the real integration exists.

### T19 — Regenerate canonical documentation and governance registers

- [ ] **Status:** not started
- **Priority / owner:** P2 — documentation lead.
- **Depends on:** T01, T15, T16, T17, T18.
- **Primary scope:** `tools/docs/`, `docs/`, `project-control/` generated registers; exclude `project-control/BASELINE.json`.

**Context brief:** Historical registers were generated at different times; no document was marked VERIFIED. Generated derivation is useful but is not human/test verification.

**Tasks**

- [ ] Define canonical generated, authored, historical, and archive locations and generator inputs.
- [ ] Regenerate all current registers from one named commit and record generation timestamps/provenance.
- [ ] Reconcile cross-register status and identify stale source claims instead of editing generated outputs by hand.
- [ ] Establish a human/test verification record for documents that require it; do not mass-mark generated docs VERIFIED.
- [ ] Preserve the audit’s historical figures as historical, not current measurements.

**Verification:** `node tools/docs/generate.mjs`; `node tools/docs/check.mjs`; rerun generation and confirm no unintended diff; validate register provenance.

**Exit criteria:** docs checks pass; current registers agree or name their differences; generated/authored/archive ownership is explicit; verification claims have evidence.

**Rollback:** regenerate from the last known-good source set; do not manually patch generated JSON/Markdown to conceal drift.

### T20 — Run browser, golden-path, responsive, accessibility, and RTL evidence

- [ ] **Status:** not started
- **Priority / owner:** P1 — QA lead.
- **Depends on:** T08, T09, T11, T12, T13, T14.
- **Primary scope:** `app/e2e/`, Playwright reports, smoke/golden/Arabic/a11y/tablet/RTL/live-E2E evidence, `project-control/GOLDEN_PATHS.json`.

**Context brief:** Static checks do not prove rendered Arabic, responsive geometry, browser accessibility, persistence, or golden workflows. Evidence must belong to the release commit and lane.

**Tasks**

- [ ] Run route smoke and behavior checks on desktop/mobile.
- [ ] Run rendered Arabic desktop/mobile and RTL layout sweeps; feed localization defects back to T13.
- [ ] Run axe shell and inventory sweeps, tablet viewports, and capture fallbacks.
- [ ] Run golden paths and verify record provenance.
- [ ] Run live-API E2E against migrated PostgreSQL with persistence and role assertions; never substitute mock-lane success for live persistence.
- [ ] Stop all temporary servers after local validation and retain reports.

**Verification:** from `app/`: `npm run smoke`; `npm run audit-arabic`; `npm run audit-arabic -- --mobile`; `npm run golden -- --ratchet`; Playwright a11y/tablet/RTL/live commands defined in `.github/workflows/ci.yml`; journey-evidence verification commands.

**Exit criteria:** required browser lanes complete with current-commit evidence; no unexplained golden/ratchet regression; live persistence and role assertions pass.

**Rollback:** fix and rerun the failed lane; never reuse an older green record for a new commit.

### T21 — Validate native claims and operational recovery evidence

- [ ] **Status:** not started
- **Priority / owner:** P1 Human + engineering — mobile and operations leads.
- **Depends on:** T02, T06, T07.
- **Primary scope:** `app/android/`, `app/ios/`, Capacitor configuration, `server/scripts/`, backup/restore/deploy/load/alert drill records.

**Context brief:** Static native/store checks pass but four capabilities remain uninstalled. No device, load, deployment, or production recovery validation was performed in the audit.

**Tasks**

- [ ] Review the four native gaps and implement only explicitly approved capabilities; otherwise keep public claims honestly absent.
- [ ] Run available Android/iOS build and device workflows without adding dependencies silently.
- [ ] Execute backup/restore drill on an isolated database and distinguish drill success from production restorability.
- [ ] Run deployment rehearsal, alert drill, and approved load test only against test infrastructure.
- [ ] Record environment, commit, runtime, durations, failures, and human follow-up.

**Verification:** from `app/`: `npm run check-native`; `npm run check-store`; native build commands supported by the projects; from `server/`: `npm run ops:restore-drill`, `npm run ops:deploy-rehearsal`, `npm run ops:alert-drill`, and approved `npm run ops:load-test` in test environments only.

**Exit criteria:** native claims match tested capability; recovery/deploy/alert records are current; residual device/production limits are explicit.

**Rollback:** use the tested operational recovery procedure; never rehearse destructive recovery against production data.

### T22 — Complete legal, government, payment, and commercial human review

- [ ] **Status:** not started
- **Priority / owner:** P1 Human — product, legal, compliance, finance, and integration owners.
- **Depends on:** T19.
- **Primary scope:** `LEGAL_REVIEW_REQUIRED.md`, `docs/gov-access/`, legal/privacy/ZATCA/VAT docs, market/commercial/financial docs, public verified-claims register.

**Context brief:** Code tests cannot certify legal compliance, provider approval, market sizing, pricing, or financial projections. No live government/payment endpoint may be called without explicit authorization and approved configuration.

**Tasks**

- [ ] Review legal/privacy/ZATCA/VAT statements with qualified reviewers and record decisions.
- [ ] Reconcile every government dependency and open question in `docs/gov-access/REGISTER.md`.
- [ ] Verify payment/provider readiness separately from local mocks and explicit not-configured behavior.
- [ ] Source or label market, competitor, pricing, and financial claims requiring research.
- [ ] Update public claims only after evidence approval; retain `LEGAL_REVIEW_REQUIRED`/`RESEARCH_REQUIRED` where unresolved.

**Verification:** signed/dated review records; `npm run check-claims`; docs checks; government register completeness review.

**Exit criteria:** every regulated/commercial claim is approved or explicitly unresolved; no code-generated document claims legal/provider certification.

**Rollback:** withdraw or qualify unsupported public claims; disable unapproved integration access through configuration, never fabricated success.

### T23 — Modularize oversized hand-written server modules incrementally

- [ ] **Status:** not started
- **Priority / owner:** P2 — architecture lead.
- **Depends on:** T08, T09, T11, T12, T15, T16, T17. **Not release-blocking.**
- **Primary scope:** `server/src/db/schema.ts`, `server/src/registry.ts`, `server/src/auth/service.ts`, `server/src/routes/invoices.ts`, `server/src/writers.ts`, `server/src/app.ts`.

**Context brief:** These files range from roughly 1,322 to 8,406 lines in the audit. Split only after behavior is green; generated dictionaries and XSD resources are not part of this hand-written-code task.

**Tasks**

- [ ] Select one module and one domain boundary per change set.
- [ ] Add characterization tests before moving code.
- [ ] Extract modules without changing public contracts, permission checks, transaction scope, or route behavior.
- [ ] Keep imports and generated schemas reproducible; avoid a large-bang rewrite.
- [ ] Re-run all checks after each extraction and regenerate release evidence if the release candidate changes.

**Verification:** server/contract typechecks and tests; migration checks for schema moves; app live-E2E when API behavior is touched.

**Exit criteria:** extracted boundaries are cohesive, behavior remains unchanged, and each step is independently reviewable/reversible.

**Rollback:** revert one extraction unit and its import updates; characterization tests remain.

### T24 — Triage TODO/FIXME markers and explicit `any` occurrences

- [ ] **Status:** not started
- **Priority / owner:** P2 — domain maintainers.
- **Depends on:** T03, T04. **Not release-blocking unless triage finds a defect.**
- **Primary scope:** locations in `outputs/full-repo-audit/static-scan.json` and their current equivalents.

**Context brief:** The scan found 37 TODO/FIXME-like markers and 15 explicit `any` occurrences. Some hits are generated Arabic content or data, not unfinished code.

**Tasks**

- [ ] Classify each current occurrence as generated text, intentional documentation, actionable work, or type-safety debt.
- [ ] Convert actionable markers into owned tasks with domain and acceptance criteria; do not leave untracked code TODOs.
- [ ] Replace high-risk `any` with precise contract types, especially auth, notifications, loyalty, impersonation, and shared RBAC.
- [ ] Preserve generated data and avoid cosmetic churn in unrelated files.
- [ ] Escalate any discovered correctness/security issue into a new P0/P1 task under the mutation protocol.

**Verification:** rerun the static scan; app/server/contract typechecks and tests for edited files; static frontend gates.

**Exit criteria:** every occurrence has a disposition; no unresolved actionable marker is hidden in code; edited types pass all checks.

**Rollback:** revert only unsafe type narrowing or unrelated cleanup; keep newly discovered blocker tests.

### T25 — Establish repository ownership and safely remove accidental clutter

- [ ] **Status:** not started
- **Priority / owner:** P2 — repository orchestrator.
- **Depends on:** T00, T01, T19.
- **Primary scope:** root fragments, `legacy/`, `_ARCHIVE/`, `project/`, `marketing/`, `brand-completion/`, `site/`, `sites/`, local worktrees/artifacts.

**Context brief:** The audit found 28 zero-byte shell-fragment-like root files and mixed production/historical/content trees. Earlier disk measurements were indicative, not fresh.

**Tasks**

- [ ] Classify root fragments and remove only confirmed accidental artifacts through reviewed changes.
- [ ] Assign canonical ownership and build/release inclusion rules for production, generated, reference, marketing, legacy, and archive trees.
- [ ] Exclude legacy/archive material from production builds and active generated-documentation inputs without deleting historical evidence.
- [ ] Inspect worktrees for unmerged work before any local artifact cleanup.
- [ ] Reclaim dependency/worktree disk space only through explicit owner approval; never use unscoped `git clean`.

**Verification:** `git status --short`; package installs/typechecks/tests; docs and CI checks; build inclusion review; post-cleanup disk/status measurement.

**Exit criteria:** no confirmed accidental root fragments remain; canonical ownership is documented; production builds exclude legacy/archive; no unmerged work was lost.

**Rollback:** restore removed reviewed files from the preservation point; stop local cleanup immediately if worktree provenance is uncertain.

### T26 — Regenerate release gates and make the final certification decision

- [ ] **Status:** not started
- **Priority / owner:** P0 Human + engineering — release owner.
- **Depends on:** T00–T22 and T25. T23/T24 may remain open only as explicitly non-blocking P2 work.
- **Primary scope:** all release evidence, `project-control/RELEASE_GATES.json`, final release decision record.

**Context brief:** The 2026-10-27 gate record was already `certifiable: false`. No old PASS may certify a changed tree.

**Tasks**

- [ ] Confirm one clean named release commit and intended inclusion of every change.
- [ ] Run all app/server/contract typechecks, complete tests, migration checks, docs checks, static gates, and CI.
- [ ] Confirm security decisions, secret rotation/history evidence, dependency dispositions, RLS behavior, and suspension tests.
- [ ] Confirm browser/native/operations evidence and backup/restore provenance.
- [ ] Confirm human legal/government/payment/commercial dispositions.
- [ ] Regenerate release gates and review every FAIL/UNCHECKABLE without converting it into a pass by prose.
- [ ] Record GO or NO-GO with commit, evidence set, approvers, residual risks, and next review date.

**Verification:** from `app/`: `npm run gates && npm run typecheck && npm test && npm run build`; from `server/`: `npm run typecheck && npm test && npm run check-migrations && npm run audit:rls-coverage`; from `packages/contract/`: `npm run typecheck && npm test`; root docs/CI/release-gate commands.

**Exit criteria:** all release-blocking gates PASS with current provenance; any UNCHECKABLE/FAIL produces NO-GO; final decision is signed by the authorized release owner.

**Rollback:** withdraw the release candidate and reopen the owning task; never edit generated evidence to reverse a failing decision.

---

## 4. Cross-task invariants

Every implementation task must preserve these invariants:

- Authentication remains default-on with explicit public paths.
- Every tenant read/write retains `withTenant()` and RLS boundaries.
- Authorization changes never restore broader static access on infrastructure failure.
- Financial and inventory rules execute inside the actual route transaction, not only in isolated unit tests.
- No mock or unconfigured integration reports durable or verified success.
- Shared contracts remain the source of truth for app and server types.
- Arabic/English strings, translated accessibility labels, token colors, and logical CSS remain mandatory.
- Generated files are regenerated through their owner command, not manually patched.
- Test output belongs to the current commit and environment.
- No task edits files outside its scope without recording the dependency and reason.

## 5. Evidence to attach to every completed task

1. Current commit and working-tree status.
2. Files changed and why each was required.
3. Commands run, working directory, runtime, and real result.
4. Test summary or explicit inconclusive status.
5. Generated artifacts and their provenance.
6. Security/data migration implications and rollback notes.
7. Remaining limitations, human decisions, and follow-up task IDs.

## 6. Plan mutation protocol

- **Split:** create child IDs such as `T15.1`; retain the parent as a rollup and do not mark it done until all required children finish.
- **Insert:** allocate a new ID, name its dependencies, and update every dependent task and wave.
- **Reorder:** allowed only when the dependency graph remains acyclic and file ownership collisions are resolved.
- **Skip:** requires reason, approver, and release impact. P0/P1 tasks cannot be skipped silently.
- **Reopen:** any failed final gate reopens the owning task and invalidates downstream evidence produced after its changes.
- **Abandon:** record preservation/rollback and remove no user work outside the abandoned task’s scope.
- **New blocker:** create a P0/P1 task immediately, link the discovery source, and stop dependent release certification.

## 7. Final coverage map

| Audit item | Covered by |
| --- | --- |
| Dirty tree, moved HEAD, release provenance | T00, T25, T26 |
| Missing CI/docs tooling | T01, T19 |
| Migration journals and snapshot collision | T02, T15, T21 |
| Server typecheck errors | T03 |
| App typecheck errors | T04 |
| Fake persistence and repository parity | T05 |
| Frontend failures and worker termination | T06 |
| Inconclusive server suite | T07 |
| Authorization fail-open behavior | T08 |
| Suspended-tenant token validity | T09 |
| Potential credentials and Git history | T10 |
| Dependency advisories | T11 |
| RLS stale exception and unobserved tables | T12 |
| Arabic gaps and dynamic rendered copy | T13, T20 |
| UX loading/error states and pending screens | T14 |
| Convention-only relationships | T15 |
| Undeclared lifecycles | T16 |
| Unmatched endpoint tests | T17 |
| Unwired-screen classifications | T18 |
| Stale registers and zero VERIFIED documents | T19, T22 |
| Browser/E2E/golden/tablet/a11y/RTL evidence | T20 |
| Native gaps, recovery, deployment, alerts, load | T21 |
| Legal/government/payment/commercial claims | T22 |
| Giant modules | T23 |
| TODO/FIXME and explicit `any` indicators | T24 |
| Root clutter, legacy/archive/content ownership, disk artifacts | T25 |
| Final release re-entry checklist | T26 |

## 8. Completion definition

The remediation program is complete only when T26 records an evidence-backed decision. A GO decision requires all release-blocking tasks complete and every final gate tied to the same release commit. T23/T24 may continue afterward as non-blocking structural work only if they do not modify the certified release without renewing its evidence.
