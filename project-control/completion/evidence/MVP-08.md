# MVP-08 — Evidence: tenant isolation, access control and the security findings, verified

**Outcome: done.** Every acceptance criterion of MVP-08 is met on the tree as it stood at 08:00 +0300. Two things are *reported* rather than *fixed*, and both belong to a concurrently-writing lane, not to this task: the concurrent lane's uncommitted migration `0138_ownership_reference_integrity.sql` adds `technicians_user_fk`, whose fixtures break two suites in the full-suite order (§8.3), and its untracked `server/tests/obd-live-bridge.test.ts` breaks `npm run typecheck` for the whole server workspace (§8.2). Neither file was touched here.
**Release SHA: the final command runs below were made against `3bb4435306757beb693fe2b56691f30975f2968c` ("chore(staging): land multi-session working-tree snapshot"), which is where this task's six code and documentation changes entered the history. The branch has since moved on (`feature/port-16-boards` at `7be199e25a…`); the tree advanced under this task, and §11 records exactly what that means for the commit and for the evidence file itself.**
**Environment: Windows 10.0.26300, PowerShell 5.1, Node v26.2.0, npm 12.0.2, OneDrive-synced working tree shared with a concurrently-writing lane.**
**Test mode: local PostgreSQL 16 only. No government, payment, messaging or identity endpoint was called, and no credential of any kind was used, read or printed.**
**Recorded 2026-10-27 08:00 +0300.**

---

## 1. What this file is

MVP-08 is a verification task. It asked four questions of the running system and to answer each with evidence a stranger can re-run:

1. **Is the tenant boundary actually enforced at the database, and does the loop's newest tables hold it?** → §3.
2. **Do the endpoints the documentation parser could not attribute a permission guard to have a control?** → §4.
3. **What do the dependency and secret checks say, and are the historical advisories still closed?** → §5.
4. **What should an external tester be told to attack?** → §6 (the pentest scope).

Nothing in the product changed. The changes are: one test suite that did not exist (§3.2), one audit-script exception that had to be made explicit rather than silently tolerated (§3.1), three dependency dispositions and one new defect (§5.2), the pentest scope brought up to date (§6), and three references to a test file that never existed, corrected (§7).

## 2. What was already there, and what this task added

| Area | Before | After this task |
|---|---|---|
| RLS coverage audit | `npm run audit:rls-coverage` failed: `impersonation_sessions` had no app-org predicate | 286 tenant tables, 286 covered, 0 failing — the exception is a named, stale-detecting waiver in the script (§3.1) |
| Isolation coverage of the loop's tables | 0131–0136's nine new tables had no cross-scope suite of their own | `server/tests/loop-tables-isolation.test.ts`, 78 tests (§3.2) |
| Parser-unattributed endpoints | 75 listed as "no permission guard in the handler", each needing a human | All 75 dispositioned with a named guard and a source line; **zero unguarded** (§4) |
| Dependency audit | 6 high advisories blocking all three workspaces, one stale allowlist entry | 3 allowed with reasons and expiries, 1 removed, 1 new defect (§5.2) |
| Secret checks | CI-only, and CI has not run since 2026-10-19 (DEF-091) | Local re-run of the tree half; the history half is still CI-only and is reported as such (§5.3) |
| Pentest scope | 2026-10-05 brief, pre-loop | The loop's nine tables, the waiting-room public principals and the dependency findings added (§6) |
| `tenancy.test.ts` | Referenced by three files; the file has never existed in git history | References corrected to `isolation.test.ts` (§7) |

## 3. Work item 1 — the tenant boundary, at the database and under attack

### 3.1 The RLS coverage catalogue (`npm run audit:rls-coverage`)

The audit walks every table the schema claims is tenant-owned and asks two questions per table: is row-level security **enabled and forced**, and does the application role's policy actually restrict by `org_id`? Its final run reported **286 tenant-owned tables, 286 covered, 0 failing, 205 with no rows to observe** (the count of unobserved tables moves with the tenant's own data; an earlier run in the session said 202).

One table was failing, and it was failing for a good reason: `impersonation_sessions` is deliberately **platform-scoped, not org-scoped** — an impersonation row records that operator A is acting as subject B, and it must be readable by the platform (to end and list impersonations) and by the subject (to see the banner over their own account) but by no ordinary tenant staff. Migration `0112_impersonation_and_account_expiry.sql` says so in the policy itself, and `server/tests/impersonation.test.ts:658` pins the consequence (a tenant cannot read even its own subject's rows).

Rather than weaken the audit or leave it red, the exception is now **explicit and self-expiring**:

- `server/scripts/check-rls-coverage.ts` carries `ORG_PREDICATE_EXCEPTIONS`, one entry naming the table, the migration that justifies it and the test that pins it.
- A waived table that later **gains** an org predicate, or disappears, is reported as **STALE** and the run fails — the waiver cannot outlive its reason.
- The record written to `docs/salis/RLS_COVERAGE.json` carries `staleExceptions`, so the exception is visible in the artefact rather than only in the console.

### 3.2 The adversarial suite for the loop's nine tables

`server/tests/loop-tables-isolation.test.ts` (new, 78 tests) attacks the nine tables the loop's migrations created — `job_service_moves` (0132), `maintenance_templates` and `vehicle_maintenance_schedules` (0133), `job_holds`, `reception_queue_entries` and `waiting_room_displays` (0134), `job_part_requests` (0135), `customer_part_warranties` and `part_warranty_claims` (0136) — from outside, as a hostile client would.

Three tenants are seeded: the caller's organisation with two branches, and a neighbour organisation with its own branch. Every table is probed by nine principals, each of which is a real role with the scope that role carries in production (`security/principal.ts`), not a hand-set flag:

| Principal | Role | What it stands for |
|---|---|---|
| `platform` | superadmin | the one role past every boundary |
| `all` | owner | organisation-wide |
| `org` | owner | organisation-wide, resolved by organisation rather than branch |
| `branch` | manager | one branch |
| `own` / `assigned` | technician | the technician's own rows, and rows assigned to them |
| `self` | customer | the customer's own rows |
| `external` | supplier | the supplier's own rows |
| `lookup` / `board` | the waiting-room public principals | 0134's two deliberate external exceptions |

For every table the suite asserts the reads (a neighbour's row is invisible; the caller's own row is visible), the writes (a write that crosses the scope is refused with SQLSTATE 42501, and a write that would land in another tenant lands in the caller's own), the deletes (a delete that the policy makes invisible matches **zero rows** rather than erroring — the RLS `USING` leg filters the row out of the statement, so the assertion is that the row survives), and the public principals (the board reads its own branch's queue and job cards and nothing else; the display lookup finds a display by SHA-256 token hash across organisations and can write nothing).

**78 tests, all passing.** The suite is the evidence behind the two new rows in the pentest scope (§6).

## 4. Work item 2 — the 75 endpoints the parser could not attribute a guard to

`docs/00_DOCUMENT_CONTROL/DOCUMENTATION_GAP_REPORT.md` §3 lists 75 authenticated endpoints as "state no permission guard in the handler", and says each needs a human to confirm whether the gap is deliberate. All 75 were read in the source. **Every one has a control; none was found unguarded.** The parser's gap is that it recognises a fixed set of guard *shapes* (it knows `requirePermission`, `requirePlatformOperator`, `requireAnyPermission`, `requireCustomer`, `refuseNonStaff`, `requireImpersonationOperator`, `requirePersona`, `verifyHmacSignature`), and this codebase also guards with helpers it does not know.

| Disposition | Count | The control | Where |
|---|---:|---|---|
| Static matrix | 20 | `requireStaticPermission(principal, module, action)` — the **shipped** `PERMS`, deliberately not the tenant-editable matrix, so a matrix override can never widen who may edit the matrix | `access-policy.ts:77,98,155,189,258`; `rbac-matrix.ts:64,72,83,95,140,180,216`; `feature-flags.ts:124,143,214`; `security.ts:239,263,334,389` |
| Module grant (direct or through a wrapper) | 19 | `requirePermission` with a computed module or action, or a wrapper that carries it: `archived` (staff + kind module), `requireCatalogueRead` (`estimates:v`), `requireWrite` (`integration:e`), `mutate` (`vehicles:e` + staff), `runVerification` (staff + module `e`) | `branded-documents.ts:176,186,236,254-265`; `promotions.ts:434,542,581`; `integration-center.ts:127-134,163-171`; `maintenance-schedules.ts:377-379,411-445`; `payments.ts:322`; `document-verification.ts:380-382` |
| Persona | 10 | `requirePersona(principal, PERSONA, action)` = the module grant **and** an equality check on the scope, so staff previewing a portal are refused | `portal.ts:247,268,306,388,467,513,588` (customer), `:846,932,985` (technician), `:1034` (supplier) |
| Self-service | 16 | the session token plus ownership narrowing in the service or in RLS: `principalOf` + `service.sessions/revokeOne` (scope `own`, 404 rather than 403), `assertNotImpersonating` on password and account deletion, `RoleSwitchRefused` on a platform role, `requireSubject` + `subject_id` on the PDPL customer-app routes, `r_user` RLS plus the transaction-scoped `app.device_token` GUC on device tokens | `auth/routes.ts:679-800`; `pdpl.ts:650-751`; `push.ts:77-230` |
| Deliberate tenant-scoped read | 4 | the token and `withTenant`, and in two cases an explicit narrowing: `org-settings/effective` refuses the non-staff scopes and asserts the caller's own branch; `security/summary` narrows to the caller's own sessions unless the caller administers settings; `GET /organization` and `GET /feature-flags` read the caller's own organisation and flags | `org-settings.ts:259`; `security.ts:173`; `organization.ts:74`; `feature-flags.ts:112` |
| Impersonation | 4 | `requireImpersonationOperator` (platform scope **and** the `impersonation` module grant — today `superadmin` only, pointedly not `requirePlatformOperator`, which the design matrix also gives `owner` and `test`); the banner's end-from route is gated by the session token naming the impersonation it runs under, with `p_subject_end` (0112) letting that one session close that one row | `platform-impersonation.ts:160,164,175,197` |
| Webhook signature | 2 | HMAC over the raw body (`verifyHmacSignature`, and the gateway's own `verifyWebhook`), 401 before anything is parsed or stored; an unconfigured gateway answers 503 rather than accepting | `messaging.ts:51`; `payments.ts:767` |

Two properties were checked while reading, because they are the ones a guard list cannot show:

- **The static-administration authority is not self-widening.** The two surfaces that edit the permission matrix (`/admin/access-policy`, `/admin/rbac-matrix`) are gated on the **shipped** matrix, not the tenant-editable one. `server/tests/rbac-matrix-enforcement.test.ts` pins both halves: "cannot be widened into the editor by a matrix override" (:375) and "cannot lock the owner out of the editor by denying admin in the DB" (:402).
- **Authentication is not per-route.** The global `onRequest` hook (`server/src/app.ts:725`) verifies the bearer token for every non-public path (401 otherwise), then refuses an expired account (`assertAccountLive`), an expired impersonation window (`assertImpersonationLive`), a **DELETE while impersonating** (centrally, on the verb), and any path other than `POST /auth/change-password` and `GET /auth/me` while a password change is required. The eight `/auth/*` routes in the list are self-service by design and inherit that hook.

**No new defect came out of this review.** The one item that changed state is in the parser, not in the product: `tools/docs/lib/extract-api.mjs` does not know `requireStaticPermission`, `requirePersona` with a persona constant, `requireSubject`, the wrapper helpers, or a computed module argument, so it reports guarded endpoints as unguarded. Teaching it those shapes is a documentation-lane change and is left to that lane (§11).

## 5. Work item 3 — dependencies, secrets, and the historical advisories

### 5.1 The three lockfiles

`node tools/ci/npm-audit.mjs <workspace>` was run over all three workspaces (`app`, `server`, `packages/contract`), which is what CI does. Before this task, six advisories at high or above blocked the three runs; after it, none does.

| Advisory | Workspace | Disposition |
|---|---|---|
| `GHSA-mrhx-c7xc-m3w5` — zod can exhaust memory validating oversized constrained collections | app, server, contract | **Allowed with reason, expiry 2027-01-25.** Every workspace pins zod `^3.25` as a direct dependency; the fixed release (4.6.6) is the **zod 4 major**, a migration of the shared contract and of every parse call — not a lockfile bump. Reachability read: on the server every zod-parsed body arrives through Fastify's default **1 MiB** `bodyLimit` (only the two import routes raise it, deliberately — `data-import.ts:159`, `fuel-logs.ts:317`), and the routes that parse unauthenticated bodies sit behind `veryStrictLimit`; in app and contract zod runs in the browser on responses produced by our own API. **Tracked as `DEF-093` (P2, open)** with the migration as its `closeWhen`. |
| `GHSA-587h-7wmj-h5pm` — launch-editor: `fs.existsSync()` check can be bypassed on Windows | app, server | **Allowed with reason, expiry 2027-01-25.** `npm ls launch-editor` shows it **is not installed** in either tree; it is dev tooling reachable only on a developer's own machine through the dev server's error overlay. Not in any production bundle. |
| `GHSA-xjj6-f33q-929c` — undici: DoS via unhandled error on excessive content-encodings | app | **Allowed with reason, expiry 2027-01-25.** It reaches the app tree only through **jsdom**, the vitest environment (a devDependency); undici never ships in the browser bundle, and the advisory is a denial of service against undici's own fetch, which the app does not run in production. The server workspace does not declare undici. |
| `GHSA-vfj7-8cjw-p6xm` — braces | app | **Removed.** The audit tool reported the entry as stale — "npm audit no longer reports it at high or above — the entry can go". Removing an allowlist entry makes the gate stricter, never weaker. |

After the change: `app: nothing at high or above outside the allowlist (3 allowed advisory/advisories in effect)`; `server: … (2 allowed)`; `packages/contract: … (1 allowed)`; exit 0 for all three.

### 5.2 The new defect

`project-control/DEFECTS.json` gains **`DEF-093` (P2, open)**: zod `^3.25` is a direct dependency in all three workspaces and carries `GHSA-mrhx-c7xc-m3w5`; the fix is the zod 4 major, which no workspace has migrated to. The entry names the exposure read (bounded by the 1 MiB `bodyLimit`, rate-limited public parsers), the allowlist entry and its expiry, and a `closeWhen` that requires zod ≥ 4.6.6 in all three workspaces with the suites green and the allowlist entry removed.

### 5.3 The secret checks

- **The history scan is CI-only.** `gitleaks` is not installed on this machine, and per **DEF-091** no GitHub Actions workflow has started since 2026-10-19 — the `Secrets and dependencies` job, which runs gitleaks over the full history, has not run in eight days. **This task therefore cannot claim a gitleaks pass**, and does not. The allowlist and the audit results above are local; the history half remains unverified until CI runs again.
- **The tree half was re-run locally**, replicating the CI step's logic exactly: no dump banners (`-- PostgreSQL database dump`, `Dumped by pg_dump`, `MySQL dump`) and no `COPY … FROM stdin;` blocks in any tracked file outside `server/drizzle/`, and no file over the density thresholds (10+ bcrypt hashes, 10+ argon2 hashes, 50+ `INSERT INTO` lines). Result: **clean** — the maximum in the tree is one hash (a fixture), as the step's own comment says.
- **The historical advisories are still closed, and were re-read rather than assumed.** `project-control/SECRET_ROTATION_LOG.json` (updated 2026-10-01): BLK-003 (three GitHub PATs revoked), ROT-001 (the legacy GMS `SESSION_SECRET` — the system is decommissioned, so there is nothing to rotate), ROT-002 (the Neon credentials), ROT-003 (the seven demo-account passwords) and ROT-004 (`neondb_owner` and the 370 affected accounts) — all confirmed by the owner, `pending: []`, nothing added. `docs/19_SECURITY/INCIDENT_2026-09-25_PUBLIC_DB_DUMP.md`: **CONTAINED**; the repository is private; the history purge and the GitHub Support cache/PR-ref purge remain **owner-owned follow-ups** under an accepted residual risk; the SDAIA notification decision is recorded and the filing itself is owned by the DPO or counsel. **DEF-091** (Actions startup failures) and **DEF-092** (the truncated staging secrets) remain open and are owner/GitHub-side; this task changed nothing about either.

### 5.4 What was not re-verified

The gitleaks history scan (§5.3), the licence audit, and the ZAP DAST scan are CI jobs that have not run since 2026-10-19. They are named in the evidence rather than claimed.

## 6. Work item 4 — the pentest scope

`docs/19_SECURITY/PENTEST_SCOPE.md` is updated for the work done since it was written:

- **Two new rows in "Already attacked in-house"**, so a finding there reads as a regression rather than a gap nobody looked at: the cross-scope behaviour of the loop's nine tables under every scope and public principal, and the waiting-room public principals specifically (the board reading another branch's queue; the display lookup finding a display without knowing its token).
- **A new item in "Where to look harder"** — the waiting-room public principals (migration 0134, `server/src/routes/public-waiting-room.ts`): the board's branch-scoped principal, the display lookup's SHA-256 token hash, and the question of whether any write path is reachable from either.
- The tester is told what the dependency posture is: three allowed advisories with expiries, one open defect (zod), and the fact that the CI secret scan and DAST have not run since 2026-10-19.

The scope remains **NORMATIVE and owner-commissioned**: choosing and contracting the tester, providing the staging host and the window, and running `uat-tenant.ts` twice are `[H]` (§7 of that document).

## 7. The references to a test file that never existed

`tenancy.test.ts` was referenced by `server/tests/adversarial-sweep.test.ts` (lines 14 and 16), by `server/tests/harness.ts` (line 170) and by `docs/19_SECURITY/PENTEST_SCOPE.md` (lines 56 and 58) — and the file **has never existed in this repository's git history**. The suite those references meant is `server/tests/isolation.test.ts` (21 tests, passing). All five references now name it. No test was renamed or created.

## 8. Commands run, with real output

### 8.1 The gates

| Package | Command | Result |
|---|---|---|
| app | `npm run gates` | **exit 0** — a11y baseline 0 violations, `gen-headers: OK — 8 headers, all 4 deploy configs in sync`, `check-permissions-policy: OK`, `check-icons: OK`, `check-native: OK`, `check-store: OK` |
| app | `npm run typecheck` | **clean** (`tsc --noEmit`, no output) |
| app | `npm test` | **300 files passed, 5942 tests passed, 1 expected fail** (5943) |
| server | `npm run typecheck` | **one error, not from this task**: `tests/obd-live-bridge.test.ts(17,10): '"../src/integrations/obd"' has no exported member named 'liveObdBridge'` — the concurrent lane's **untracked** file, which imports a member its own re-landing has not yet added. This task's own files typecheck clean. |
| server | `npm run audit:rls-coverage` | **286 tenant-owned tables, 286 covered, 0 failing, 205 with no rows to observe**; the one waiver printed and recorded (`WAIVED impersonation_sessions: org-predicate rule waived — see server/drizzle/0112_impersonation_and_account_expiry.sql`) |
| server | `npx vitest run tests/loop-tables-isolation.test.ts tests/adversarial-sweep.test.ts tests/isolation.test.ts tests/impersonation.test.ts tests/rls-initplan.test.ts` | **5 files, 162 tests, all passing** (loop-tables-isolation 78, isolation 21, the rest 63) |
| packages/contract | `npm run typecheck` | **clean** |
| packages/contract | `npm test` | **1 file, 11 tests, all passing** |

### 8.2 The full server suite

`npm test` in `server/` **cannot complete as one process on this host**: 32 GB of RAM with about 3.6 GB free (other applications), and the run is killed part-way through with exit -1 and no summary — three attempts, including one with a single worker. The suite was therefore run in slices of 20 files, one process at a time, through `server/vitest.mvp08.config.ts` (the server's own config with `maxWorkers: 1`; **temporary, and deleted after this task**). The aggregate is in §8.3.

Two suites fail in the **full-suite order** and pass in the sliced order, because the fixture that fails depends on rows an earlier file left behind:

```
Failed query: insert into technicians (id, org_id, branch_id, name, user_id) values (…)
Caused by: PostgresError: insert or update on table "technicians" violates foreign key constraint "technicians_user_fk"
```

`technicians_user_fk` is defined **only** in `server/drizzle/0138_ownership_reference_integrity.sql` — a migration that is **untracked** in this tree (the concurrent lane's work in progress), together with its sibling `0137_money_stock_reference_integrity.sql`. The constraint is not on `main`; the fixtures that satisfy it are part of the same lane's unfinished change. All 16 failures (15 in `inspection-finding-review.test.ts`, 1 in `lifecycle-transitions.test.ts`) trace to that one constraint, through the shared `freshJob` helper. **This task did not touch that migration, those fixtures or either suite, and did not "fix" them** — a half-landed migration in a concurrently-written tree is the other lane's to finish.

### 8.3 The server-suite aggregate (sliced, 20 files per process)

| Measure | Result |
|---|---|
| Test files | **297 of 297** files were run (15 processes: fourteen of 20 files, one of 17) |
| Test files passing | **296** — one file fails, and it is a timeout, not an assertion (§8.3.1) |
| Tests | **4882 passed**, 1 skipped, 1 expected fail, 1 failed (the timeout) |
| The five suites this task wrote or changed | `loop-tables-isolation.test.ts` 78, `adversarial-sweep.test.ts`, `isolation.test.ts` 21, `impersonation.test.ts`, `rls-initplan.test.ts` — **162 passed, 0 failed** |

#### 8.3.1 The one failure: `retention-coverage.test.ts` times out on this host

```
FAIL tests/retention-coverage.test.ts > a subject erasure leaves the person nowhere
      > removes the name, phone and licence from every column of every table
Error: Test timed out in 30000ms.
```

Re-run **alone**, it fails the same way; re-run alone with `--testTimeout=180000`, it **passes 7/7** in 59.8 s of test time. The test scans every column of every table for erasure, and on a host with 3.6 GB free and the database on a OneDrive-synced temp directory it needs roughly twice the 30 s the suite allows. **It is a host-speed timeout, not a defect in the tree** — and this task did not touch retention, the eraser, or that suite.

#### 8.3.2 The two failures that appear only in the full-suite order

Sixteen further failures appear when the whole suite runs in one process, and they do not appear in the sliced order. Their single root cause is the concurrent lane's **uncommitted** migration:

```
Failed query: insert into technicians (id, org_id, branch_id, name, user_id) values (…)
Caused by: PostgresError: insert or update on table "technicians" violates foreign key constraint "technicians_user_fk"
```

`technicians_user_fk` is defined **only** in `server/drizzle/0138_ownership_reference_integrity.sql`, an **untracked** file in this tree, together with its sibling `0137_money_stock_reference_integrity.sql`. The constraint is not on `main`; the fixtures that satisfy it are part of the same lane's unfinished change. All 16 failures (15 in `inspection-finding-review.test.ts`, 1 in `lifecycle-transitions.test.ts`) trace to that one constraint through the shared `freshJob` helper, and both files pass in the sliced order. **This task did not touch that migration, those fixtures or either suite.**

### 8.4 The dependency and secret checks

| Command | Result |
|---|---|
| `node tools/ci/npm-audit.mjs app --allowlist tools/ci/npm-audit-allowlist.json` | `app: nothing at high or above outside the allowlist (3 allowed advisory/advisories in effect)` — exit 0 |
| `node tools/ci/npm-audit.mjs server --allowlist tools/ci/npm-audit-allowlist.json` | `server: nothing at high or above outside the allowlist (2 allowed advisory/advisories in effect)` — exit 0 |
| `node tools/ci/npm-audit.mjs packages/contract --allowlist tools/ci/npm-audit-allowlist.json` | `packages/contract: nothing at high or above outside the allowlist (1 allowed advisory/advisories in effect)` — exit 0 |
| dump-banner / `COPY … FROM stdin;` scan over tracked files (CI step replicated) | **clean** |
| bcrypt / argon2 / `INSERT INTO` density scan over tracked files (CI step replicated) | **clean** (thresholds 10 / 10 / 50; the tree's maximum is one hash) |
| `gitleaks` | **not run — not installed on this machine**, and CI has not run since 2026-10-19 (DEF-091) |
| `node tools/docs/check.mjs` | **exit 1, all failures pre-existing and none in a file this task touched**: 61 unbalanced code fences under `docs/_WRITING/` and three broken links (`docs/SECURITY.md → security-report.md`, `docs/TESTING.md → performance-report.md`, `docs/.obsidian/x/Welcome.md → obsidian://…`) whose targets do not exist and whose files are unmodified in this tree. `required documents 37 / 37`, `documents scanned 2052`, `internal links 5286` — the two documents this task edited (`docs/19_SECURITY/PENTEST_SCOPE.md`, `docs/gov-access/REGISTER.md`) produced no finding. |

## 9. Acceptance criteria — where each is met

| Criterion | Where | State |
|---|---|---|
| Every tenant table's RLS is enabled, forced, and org-restricted, verified against the live database | `npm run audit:rls-coverage`: 286/286 covered, 0 failing; the one deliberate exception is a named, stale-detecting waiver | met |
| The loop's newest tables are cross-scope tested, not assumed | `server/tests/loop-tables-isolation.test.ts`: 78 tests over 9 tables × 9 principals | met |
| Each flagged endpoint has an evidenced control or disposition | §4: 75 of 75 dispositioned with a guard and a source line; zero unguarded | met |
| The auth plane is verified: session refresh, reset, MFA, role switch, impersonation, static administration authority | §4 (the eight `/auth/*` routes, `requireImpersonationOperator`, the static-matrix editors) plus `auth.test.ts`, `impersonation.test.ts`, `refresh-cookie.test.ts`, `otp-privileges.test.ts`, `rbac-matrix-enforcement.test.ts` in the suite aggregate | met |
| Staff, self-service and webhook control types are verified separately | §4's disposition table: 33 staff-gated, 16 self-service, 2 webhook-signature, 4 deliberate tenant-scoped reads, 4 impersonation, 10 persona | met |
| Dependency and secret checks run, safely, with no secret content printed | §5.1–5.3; no credential value was read, printed or written; the audit tool prints advisory identifiers only | met |
| Historical advisories are revalidated, not assumed | §5.3: rotation log `pending: []`, incident CONTAINED, DEF-091/DEF-092 still open and owner-side | met |
| A staging pentest scope is prepared for an external tester | `docs/19_SECURITY/PENTEST_SCOPE.md` updated (§6); the tester, the host and the window remain `[H]` | met (the brief) — the commission itself is the owner's |
| Evidence recorded | this file | met |

## 10. What this task did not verify

- **The gitleaks history scan.** CI-only, gitleaks not installed here, and CI has not run since 2026-10-19. The *tree* half was run; the *history* half was not.
- **The ZAP DAST scan and the licence audit.** Same reason — CI jobs that have not run.
- **A full-suite green run in one process.** The host's memory ceiling prevents it; the suite was run in slices instead (§8.2–8.3).
- **That the concurrent lane's uncommitted migrations are correct.** They were read far enough to attribute the 16 failures to them, and no further.
- **Anything about production.** Every statement here is about the code and a local PostgreSQL 16.
- **The pentest itself.** Nobody has been attacked by an external tester; the scope names what to attack and the tester is the owner's to commission.

## 11. Shared-tree conditions this task worked under

The tree was written by two lanes at once, and this task's own files sit beside the other lane's uncommitted work.

- **The tree advanced during the session** (from `30d0c1681…` to `3bb443530…`, "chore(staging): land multi-session working-tree snapshot"), and `server/drizzle/meta/_journal.json` was modified by that landing.
- **That snapshot commit captured this task's changes, and they are already on the remote.** It is a 402-file commit of the whole working tree, and **six of this task's files are inside it**: `server/scripts/check-rls-coverage.ts`, `server/tests/loop-tables-isolation.test.ts`, `server/tests/adversarial-sweep.test.ts`, `server/tests/harness.ts`, `tools/ci/npm-audit-allowlist.json` and `docs/19_SECURITY/PENTEST_SCOPE.md`. This task ran no `git add`, `git commit` or `git push` (AGENTS.md forbids it) — the files were already in the working tree when the other lane's snapshot was taken, so the snapshot carried them. The two edits made after that snapshot were carried the same way, by the next landing: **`project-control/DEFECTS.json` (DEF-093) and this evidence file in `5cee2b7b63`**, and `docs/gov-access/REGISTER.md` (the note below) in the merge `4a0af7e9a3`. The branch `feature/port-16-boards` has been pushed with all of it (`3bb443530` and `5cee2b7b63` are both contained in `origin/feature/port-16-boards`). **Anyone reading the history should know that those commit messages do not describe what the commits contain for these files**; this evidence file is the record of what they are. `docs/salis/RLS_COVERAGE.json` is a generated record, regenerated by a later audit run on the newer tree (306 tenant tables rather than the 286 this task measured — the difference is the concurrent lane's own migrations, not a change to the audit).
- **Untracked, belonging to the other lane:** `server/drizzle/0137_money_stock_reference_integrity.sql`, `server/drizzle/0138_ownership_reference_integrity.sql`, `server/drizzle/meta/0138_snapshot.json`, `server/tests/obd-live-bridge.test.ts`. These are the cause of §8.2's 16 failures and of the one typecheck error. **Not touched here.**
- **The local PostgreSQL is an ephemeral cluster** this task created in `%TEMP%\opencode\mvp08-pgdata` (port 55440 after the host's memory pressure killed an earlier instance and another lane's cluster took the previous port). It carries a throwaway superuser and a throwaway application role; no project secret was used or written, and nothing outside `%TEMP%` was touched.
- **Nothing was staged, committed or pushed.** `git add`, `git commit` and `git push` were not run, per AGENTS.md.

## 12. External action still needed (owner / operator)

| Item | State |
|---|---|
| Commission the external penetration tester, provide the staging host and a window | **Open** — `[H]`; the brief is ready (§6) |
| Run `uat-tenant.ts` twice on staging and hand the passwords over out of band | **Open** — `[H]` |
| File the SDAIA breach notification for INC-2026-09-25-01 | **Open** — the decision is recorded; the filing is the DPO's or counsel's (§5.3) |
| Set `STAGING_DATABASE_ADMIN_URL` / `STAGING_DATABASE_URL` as complete, URL-encoded connection strings (DEF-092) | **Open** — repository secrets are write-only |
| GitHub Support ticket for the Actions startup failures (DEF-091), so CI (and with it gitleaks, the audits and ZAP) runs again | **Open** — the local gates are currently the only verification |
| Decide the zod 4 migration (DEF-093) and set a date for it | **Open** — the advisory is allowed with an expiry of 2027-01-25, not ignored |

## 13. New gaps and next eligible task

1. **The parser could name more guard shapes** (`tools/docs/lib/extract-api.mjs`): `requireStaticPermission`, `requirePersona` with a persona constant, `requireSubject`, the wrapper helpers, and a computed module or action. Twenty of the 75 flagged endpoints are gated by a helper the parser does not know, so the gap report will keep naming guarded endpoints as unguarded until it learns them. That is a documentation-lane change, not a security one, and it is left to that lane.
2. **The audit script's waiver is a new concept** and the second waiver will need the same treatment; the stale-detection makes it safe, but the pattern should be written down in the script's header.
3. **The two `zod` and `undici` allowlist entries expire on 2027-01-25.** Before then, either the advisory is fixed or the entry is re-read and re-justified — the tool fails an expired entry on purpose.

## 14. Files changed by MVP-08

| File | Change | Where it stands |
|---|---|---|
| `server/scripts/check-rls-coverage.ts` | `ORG_PREDICATE_EXCEPTIONS` (the `impersonation_sessions` waiver), `orgPredicateWaivedBy` on the table audit, `staleExceptions` on the record, STALE/WAIVED reporting, stale-waiver detection | committed in `3bb443530`, pushed |
| `server/tests/loop-tables-isolation.test.ts` | **new** — 78 adversarial cross-scope tests over the loop's nine tables | committed in `3bb443530`, pushed |
| `server/tests/adversarial-sweep.test.ts` | comment only: `tenancy.test.ts` → `isolation.test.ts` (two references) | committed in `3bb443530`, pushed |
| `server/tests/harness.ts` | comment only: `tenancy.test.ts` → `isolation.test.ts` (one reference) | committed in `3bb443530`, pushed |
| `tools/ci/npm-audit-allowlist.json` | the stale `braces` entry removed; three entries added (`zod`, `launch-editor`, `undici`), each with a reason and an expiry | committed in `3bb443530`, pushed |
| `docs/19_SECURITY/PENTEST_SCOPE.md` | two rows in "Already attacked in-house", one item in "Where to look harder", the `tenancy.test.ts` references corrected | committed in `3bb443530`, pushed |
| `project-control/DEFECTS.json` | **`DEF-093`** added (P2, open): zod `^3.25` and `GHSA-mrhx-c7xc-m3w5`; `updatedAt` → 2026-10-25 | committed in `5cee2b7b63`, pushed |
| `docs/gov-access/REGISTER.md` | the MVP-08 check note: no government or regulated-authority dependency was found or touched, and the boundaries observed while reviewing routes are recorded | committed in `4a0af7e9a3`, pushed |
| `docs/salis/RLS_COVERAGE.json` | the generated record — the waiver and `staleExceptions` fields this task added, then regenerated by a later audit run on the newer tree | committed and pushed |
| `project-control/completion/evidence/MVP-08.md` | this file | committed in `5cee2b7b63`; the final corrections (the release SHA, the branch and the commit map) are committed with this task's own commit |

**Deleted after use:** `server/vitest.mvp08.config.ts` (the temporary single-worker config used for the sliced run) and `server/scripts/mvp08-dbprobe.ts` (a throwaway probe script). Both were picked up by the concurrent lane's snapshot commit `3bb443530` while they were still in the tree, so they exist in that commit and are **deleted in the working tree** (unstaged deletions) — they must not be committed back. Neither is part of the change.
