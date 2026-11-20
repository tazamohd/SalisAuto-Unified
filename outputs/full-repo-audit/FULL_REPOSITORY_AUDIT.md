# SALIS AUTO — Full Repository Audit

**Audit window:** 2026-10-24 to 2026-11-11<br>
**Repository:** `C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified`<br>
**Branch / HEAD reviewed:** `feature/port-16-boards` / `553de2568`<br>
**Review type:** Read-only architecture, source, security, repository-hygiene, and validation audit<br>
**Primary verdict:** **NO-GO — do not certify, merge, or deploy the current working tree as a release candidate.**

> This verdict applies to the current, heavily modified working tree. It is not a claim that committed `HEAD`, `main`, or a deployed release has the same failures. No product source was intentionally edited during this audit.

---

## 1. Executive assessment

SALIS AUTO has a broad and unusually well-instrumented foundation: shared Zod contracts, default-on authentication, tenant-scoped transactions, PostgreSQL row-level security, centralized permissions, extensive migration and release tooling, bilingual UI checks, accessibility checks, native/store claim checks, and explicit refusal behavior for unconfigured government and external integrations.

That foundation is not currently matched by repository consistency or release evidence. The checkout contains mass deletions and divergent files; both production packages fail TypeScript compilation; the frontend suite reports 49 failed tests; migration history has unjournaled SQL and a snapshot collision; and CI references tooling that is absent from the working tree. The server test run did not finish, so backend correctness and isolation cannot be certified.

The most important security design concern is independent of the dirty tree: authorization-policy read failures can restore static/default access rather than fail closed. Suspended tenants also retain already-issued access until token expiry by deliberate code decision. Both need an explicit security decision and regression tests before release.

### Release decision

| Question | Answer |
| --- | --- |
| Is the working tree build-clean? | **No.** App: 197 TypeScript error occurrences. Server: 12 errors. |
| Is the frontend test suite green? | **No.** 25 failed / 303 passed files; 49 failed / 5,985 passed tests, plus 1 expected failure. |
| Is the backend test suite proven green? | **No.** The 300-second run ended without a final summary. |
| Is migration history internally consistent? | **No.** 11 SQL files lack journal entries; two snapshots share one predecessor. |
| Can CI run as written from this checkout? | **No.** Referenced CI/docs modules are missing. |
| Are tenant tables represented in the RLS coverage audit? | **Yes, structurally:** 190/190 covered, but the command still fails on a stale exception and 115 tables had no rows to observe. |
| Are there critical dependency advisories? | **No critical advisories were reported.** High and moderate advisories remain, including direct production dependencies. |
| Is the shared contract package healthy in isolation? | **Yes for the executed checks:** typecheck passed and 34/34 tests passed. |
| Should this tree be released? | **No.** Restore a coherent, fully verified baseline first. |

### Highest-value next actions

1. Preserve the current work and establish the intended baseline; do not bulk-revert or bulk-delete the dirty tree.
2. Restore missing CI/docs tooling and reconcile migration journals/snapshots against authoritative history.
3. Repair app and server typechecks, then drive the frontend suite and a complete server suite to green.
4. Remove the mock-persistence behavior that contradicts the repository contract.
5. Make authorization failure behavior safe and define immediate suspension/revocation semantics.
6. Verify and rotate the potential documented credentials, including Git history review.
7. Patch production dependency advisories and rerun the entire release gate set on one clean commit.

---

## 2. Audit scorecard

Scores are audit judgements on a 1–5 scale, where 5 means strong, current, and supported by repeatable evidence. They are not probabilistic risk ratings.

| Area | Score | Assessment |
| --- | ---: | --- |
| Architecture and contracts | 3/5 | Strong package boundaries, shared contracts, tenant transaction patterns, and integration ports; very large central modules increase coupling. |
| Security design | 2.5/5 | Default-on authentication, RLS, configuration validation, and explicit integration refusal are strong; policy fallback and suspension semantics need correction or formal acceptance. |
| Build and type correctness | 1/5 | Both app and server fail compilation; only the contract package is clean. |
| Automated testing | 2/5 | Large suite volume and many passing tests, but material frontend failures and no conclusive server result. |
| Database and migration integrity | 1.5/5 | Strong RLS intent and broad structural coverage; journal/snapshot integrity currently fails. |
| UX, accessibility, and localization | 3/5 | Multiple static controls pass; Arabic coverage and loading/error-state ratchets currently fail. |
| CI and operational readiness | 1/5 | Extensive intended gates, but missing referenced modules prevent the current checkout from executing them. |
| Documentation and traceability | 3/5 | Exceptional breadth and honest gap reporting; tooling is broken in this tree and no document is marked human/test verified. |
| Repository hygiene | 1/5 | Mass worktree drift, generated/historical bulk, shell-fragment files, and large local artifacts obscure the authoritative source. |
| Dependency health | 2/5 | No critical advisories, but direct production Zod advisories and server Fastify/Nodemailer chains require action. |

---

## 3. Scope, method, and evidence quality

### What was reviewed

- Repository-wide tracked-file inventory and top-level module classification.
- Active source in `app/`, `server/`, and `packages/contract/`.
- Authentication, authorization, tenant context, RLS, environment validation, route/application assembly, and integration boundaries.
- Frontend entry points, routing, repository contracts, localization, accessibility, styling, native claims, and public-claim controls.
- Migration integrity, release-gate artifacts, documentation gap reports, CI workflows, Docker/deployment configuration, and government-access documentation.
- Package typechecks, available tests, static gates, migration/RLS checks, docs checks, and current npm advisory output.

### Source scale

The active-source scan found **1,207 files and 380,987 lines**:

| Package | Files | Lines | Qualification |
| --- | ---: | ---: | --- |
| `app/` | 788 | 204,726 | Includes generated registries and Arabic dictionaries. |
| `server/` | 293 | 152,917 | Includes bundled ZATCA/UBL XSD resources. |
| `packages/contract/` | 126 | 23,344 | Shared schemas and business rules. |
| **Total** | **1,207** | **380,987** | Not all lines are hand-written business logic. |

The initial tracked inventory, captured on 2026-10-24, found **11,079 tracked files**. A later inventory refresh timed out, so this is an initial-snapshot figure rather than a fresh whole-filesystem measurement.

| Initial tracked group | Files | Interpretation |
| --- | ---: | --- |
| `docs/` | 2,300 | Canonical generated material mixed with authored and historical material. |
| `project/` | 1,679 | Design/reference assets rather than production runtime source. |
| `app/` | 1,338 | Core frontend and native shell. |
| `legacy/` | 1,208 | Historical implementation material requiring isolation. |
| `marketing/` | 1,193 | Separate content/ownership domain. |
| `brand-completion/` | 826 | Brand asset production material. |
| `server/` | 739 | Core backend, tests, migrations, and bundled resources. |
| `tools/` | 345 | High-value automation, currently incomplete in the working tree. |
| `packages/` | 122 | Shared contract package. |

### Working-tree state and why it matters

The initial status snapshot contained **1,087 collapsed entries: 686 deleted, 75 modified, and 326 untracked**. A later default-status check, after audit evidence had been written and the RLS audit had regenerated one file, showed **1,098 entries: 686 deleted, 76 modified, and 336 untracked**. Expanding untracked directories produced **6,158 entries: 686 deleted, 76 modified, and 5,396 untracked files**.

The tracked diff remained:

- **694 files changed**
- **606 insertions**
- **288,011 deletions**

These counts are snapshot-dependent; the key conclusion is stable: the audit target is not a clean representation of one commit. Findings therefore describe the observed working tree, not the health of committed `HEAD` or another branch.

### Environment

- Runtime used: Node `v24.21.0`, npm `11.12.1`.
- Repository `.nvmrc`: Node `22`.
- This version difference is recorded for reproducibility. No failure is attributed to it without evidence.
- Some long-running test commands reached the 300-second execution limit. Completed summaries are reported where present; otherwise results are marked inconclusive.

---

## 4. Prioritized findings

## P0 — Release and merge blockers

### P0-01 — The working tree is not a coherent, reproducible release input

**Evidence**

- Initial status: 1,087 collapsed changes; current tracked diff: 694 files, +606/−288,011 lines.
- `.github/workflows/ci.yml` still references tooling absent from this checkout.
- `node tools/docs/check.mjs` fails because `tools/docs/lib/structure.mjs` is missing.
- The CI npm-audit wrapper is missing; direct wrapper invocations fail with `MODULE_NOT_FOUND`.
- Deleted paths include `tools/ci/check-lockfiles.mjs`, `tools/ci/npm-audit.mjs`, and multiple documentation generators/libraries.

**Impact**

CI cannot complete as written, docs cannot be validated, and a reviewer cannot distinguish intended deletion from accidental loss. Any green result from another commit or worktree is not evidence for this one.

**Required action**

Create a preservation point outside the release path, identify the authoritative baseline and intended change set, restore only required tooling, and produce one clean commit/worktree for validation. Do not resolve this with indiscriminate reset, clean, or restore commands.

### P0-02 — Frontend compilation and behavior tests fail materially

**Evidence**

- `npm run typecheck` in `app/`: **197 `error TS…` occurrences**.
- Errors include missing `react-router-dom` modules/types, incompatible `Column` props, absent `useUndoableDelete`, and missing `PageHeaderMeta`, stage, layout, and component exports.
- `npm test` produced a completed Vitest summary before worker-termination timeouts: **25 failed / 303 passed test files (328 total)** and **49 failed / 5,985 passed tests, 1 expected fail (6,035 total)**.
- Failure areas include repository parity/persistence, auth, onboarding, public pages/SEO/legal, inventory search, workflow builder, workshop stage frame, navigation, route shells, and i18n coverage.

**Impact**

The frontend cannot be considered buildable or behaviorally stable. The breadth of missing exports and prop mismatches suggests divergent generations of components rather than a single isolated defect.

**Required action**

Repair by dependency cluster: router dependency and imports; shared component contracts; repository interface/endpoint parity; feature/workshop generated types; then test clusters. Avoid patching individual errors while the underlying source generations remain mixed.

### P0-03 — Server package-wide compilation fails

**Evidence**

- `npm run typecheck` in `server/`: **12 errors**.
- Errors occur in `src/auth/jwt.ts`, `src/db/migrate.ts`, `src/db/seed.ts`, `src/db/seed-data.ts`, and `src/routes/diagnostics.ts`.
- Examples include missing `jsonwebtoken`/`bcryptjs`, use of `env.JWT_SECRET` although `env` is a function, missing `./index.js`, and absent `buildAdapterRegistry`.
- Several implicated files appear untracked or legacy-like; this does not make them harmless because package-wide compilation still includes them.

**Impact**

The backend package cannot produce a trustworthy build result. It is also unclear whether these files are intended production source or stray material.

**Required action**

Classify each file as intended, obsolete, or misplaced. Repair intended source; remove or exclude obsolete source only through an explicit reviewed change. Do not add dependencies merely to satisfy stray files, and do not assume these paths are active production routes without registration evidence.

### P0-04 — Migration journal and snapshot integrity fail

**Evidence**

`npm run check-migrations` in `server/` failed with 11 SQL files lacking journal entries, including:

- `0013_money_and_quantity_invariants.sql`
- `0014_emerging_nextgen_workflow.sql`
- `0014_emerging_tech.sql`
- `0077_rbac_matrix.sql`
- `0078_emerging_technologies.sql`
- `0079_next_gen_technologies.sql`
- `0080_quality_control.sql`
- `0081_workflow_builder.sql`
- `0082_rbac_matrix_self_deny.sql`
- `0083_external_deny_new_tables.sql`
- `0084_push_user_fk_restrict.sql`

The checker also reports that `meta/0103_snapshot.json` and `meta/0001_snapshot.json` both descend from the same predecessor, indicating a migration collision.

**Impact**

Unjournaled migrations will not be applied by the normal migration path. A snapshot collision makes schema lineage ambiguous. Together these can produce environment drift and failed or inconsistent deployments.

**Required action**

Reconcile against authoritative migration history and deployed databases. Decide whether each SQL file is real history, superseded work, or an accidental artifact; repair journal/snapshot lineage without renumbering already-applied history casually. Validate from empty and upgraded databases before deployment.

### P0-05 — Mock persistence contradicts the repository’s explicit refusal contract

**Evidence**

`app/src/data/http/repository.test.ts` expects mock create/update/delete operations to reject with an unsupported `RepositoryError`. Instead, invoice creation resolved with a persisted-looking object. The companion test expecting `RepositoryError` also failed.

**Impact**

This is more than a snapshot mismatch: the observed behavior directly contradicts the project rule against pretending to save. In a misconfigured or fallback environment, users could believe data was durably stored when it was not.

**Required action**

Trace every path that selects the mock repository, restore explicit unsupported-operation refusal, and add a test proving production configuration cannot silently select mock persistence. Treat any existing fake-save behavior as a release blocker even if the UI appears to work.

## P1 — High-priority security and assurance findings

### P1-01 — Authorization policy reads can fail open to broader defaults

**Evidence**

- `server/src/security/permission-matrix.ts:60-86` catches every matrix-read error and returns static `PERMS`.
- `server/src/security/user-access.ts:90-116` returns `DEFAULT_ACCESS_POLICY` on policy-read failure.
- `server/src/security/user-access.ts:119-149` returns an empty grant set when user grants cannot be read.

**Risk scenario**

Under `role` or `role_user`, a tenant may have restrictive database overrides. If the matrix or policy read fails, the code can revert to shipped role defaults. Empty user grants are not universally safe: under the role-based model, role access remains available. A transient database/RLS problem can therefore weaken tenant-specific restrictions rather than deny the request.

**Required action**

Fail closed for authorization-policy read errors, or document and approve a narrowly scoped alternative with explicit security monitoring. Distinguish “no row exists” from “read failed.” Add fault-injection tests for restrictive tenant matrices, user overrides, corrupt policy rows, connection errors, and cache misses. Emit security telemetry; do not silently normalize infrastructure failure into an authorization decision.

### P1-02 — Suspended tenants retain existing access until token expiry

**Evidence**

`server/src/app.ts:600-603` explicitly states that `organizations.status` is not read and that a suspended tenant’s live access tokens remain valid until expiry. The adjacent account-expiry check is intentionally uncached and fails loudly, but it only checks user expiry.

**Impact**

Administrative suspension does not immediately stop already-authenticated activity. The exposure window is bounded by access-token TTL, but that may still be unacceptable for a multi-tenant operations system.

**Required action**

Prefer immediate session/token revocation on suspension, backed by org-status checks or a tenant session-version claim validated on each request. Add tests for suspension with existing access tokens, refresh attempts, role switching, and reactivation. If the current behavior is intentionally retained, record the accepted risk, maximum TTL, and compensating control explicitly.

### P1-03 — Potential credentials remain in documentation and require rotation/history review

**Evidence**

The static scan recorded locations only, not values:

- Stripe-live-key pattern: `docs/_WRITING/02_full_topics/10_integrations.md:265`.
- Private-key block: `docs/_WRITING/03_wave1_expansion/New folder/01_cicd_pipeline.md:442`.

The checked-in release-gate artifact generated on 2026-10-27 independently records the same two locations and says its scan covered the working tree, not Git history.

**Impact**

These are high-confidence patterns, not proof that credentials are live. If genuine, deletion from the latest file is insufficient because repository history may retain them.

**Required action**

Verify ownership and validity without exposing values; revoke/rotate if real or uncertain; replace with documented placeholders; scan full Git history with an approved secret scanner; and record completion evidence. Do not print the matched material into reports or chat.

### P1-04 — Production dependency advisories need remediation

Current direct `npm audit --json` results:

| Package | Low | Moderate | High | Critical | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| `app/` | 5 | 8 | 3 | 0 | 16 |
| `server/` | 0 | 14 | 3 | 0 | 17 |
| `packages/contract/` | 0 | 0 | 1 | 0 | 1 |

Notable findings:

- Direct production `zod` high-severity advisories affect all three packages.
- App high findings include direct development dependency `vite` and transitive `undici`.
- Server high findings include direct `zod`, transitive `vite`, and a high chain involving `@anthropic-ai/sdk` through Zod.
- Direct production moderate findings include Fastify and Nodemailer chains.
- The first app audit attempt failed with `ECONNRESET`; a later retry succeeded.

**Impact**

Advisories are not proof of exploitability, but direct production parsing, header handling, and email paths deserve priority over development-only tooling.

**Required action**

Upgrade within the project’s dependency constraints through reviewed lockfile changes, inspect each advisory’s reachable path, and prioritize runtime Zod and server chains. Rerun typechecks and all tests after upgrades. Do not report a clean security posture merely because critical count is zero.

### P1-05 — Backend test status is inconclusive

**Evidence**

`npm test` in `server/` reached the 300-second limit without a final Vitest summary. The log shows extensive live HTTP activity and many successful test cases, but successful individual lines cannot establish suite-wide success. Worker-termination timeouts also appear.

**Impact**

Tenant isolation, financial invariants, authorization, and other backend behavior remain unverified as a complete suite for this tree.

**Required action**

Run the suite in the intended Node/PostgreSQL environment with a bounded but sufficient timeout, retain machine-readable results, and investigate worker teardown separately from test assertions. Do not convert “many requests returned 200” into a pass claim.

### P1-06 — Arabic completeness and UX state gates regressed

**Evidence**

- `check-i18n`: **61 missing Arabic literal keys** and **9 untranslated literal text props**; 6,623 of 6,684 unique literal keys covered.
- The checker scanned 861 source files and 11,051 literal `t()` sites; 1,891 dynamic sites were skipped because they are not statically checkable.
- `check-ux`: one data-backed screen lacks a loading state and one lacks an error state, both above zero baselines.
- `check-no-fake`: two `PendingScreen` source markers in `src/routes/SpecScreenResolver.tsx`, above a zero baseline.

**Impact**

Arabic users will see English fallback in named areas; data-backed screens can present incomplete state handling; pending-screen routing conflicts with the repository’s no-placeholder policy.

**Required action**

Restore translations and translated props, add explicit loading/error states, and replace the pending route with a real registered destination or an honest unsupported state as appropriate. Re-run both static and browser-based Arabic/RTL checks because dynamic keys are outside static coverage.

### P1-07 — RLS structural coverage is broad, but its audit is red and behavior is under-observed

**Evidence**

`npm run audit:rls-coverage` reports **190 tenant-owned tables, 190 covered, 0 failing**, yet exits failed because of a stale org-predicate exception for `impersonation_sessions`. It also reports **115 tables with no rows to observe**.

**Impact**

The stale exception is a maintenance failure rather than evidence of an uncovered tenant table. However, structural coverage and zero failing predicates do not prove runtime isolation for tables with no observed rows.

**Required action**

Refresh the exception only after confirming the table/policy state, then add behavioral cross-tenant tests for empty and populated tables, especially security-sensitive and newly added entities. Preserve the distinction between schema coverage and adversarial isolation proof.

## P2 — Structural, documentation, and maintainability risks

### P2-01 — Checked-in gap reports identify material model and test-completeness debt

The following are **figures from `docs/00_DOCUMENT_CONTROL/DOCUMENTATION_GAP_REPORT.md`, generated 2026-10-27**, not fresh measurements from this audit:

- 0 documents marked VERIFIED.
- 416 of 727 documented relationships are convention-only rather than FK-backed.
- 41 of 100 lifecycles lack a declared transition table.
- 172 of 1,426 endpoints have no matched test by the report’s path/method matching.
- 129 of 441 screens are not wired to the live API, although the report classifies them as content-only, reference-only, or external-service-dependent rather than mock-only product screens.
- Four of nine canonical registers were at least three days behind the newest register at generation time.

**Assessment**

These are not automatically defects. Missing FKs and lifecycle tables may reflect architectural choices, and endpoint matching can over-report. They are nevertheless high-value review queues requiring explicit ownership and risk disposition.

### P2-02 — Large central modules increase change collision and review risk

Notable active-source files:

| File | Lines |
| --- | ---: |
| `server/src/db/schema.ts` | 8,406 |
| `server/src/registry.ts` | 3,858 |
| `server/src/auth/service.ts` | 3,265 |
| `server/src/routes/invoices.ts` | 2,449 |
| `server/src/writers.ts` | 2,224 |
| `server/src/app.ts` | 1,322 |

Generated dictionaries and XSD resources are larger still, but should not be treated as hand-written complexity.

**Required action**

Stabilize and test the current baseline first. Then split schema/registry/auth/writer modules along existing domain boundaries, preserving public contracts and avoiding a large-bang rewrite.

### P2-03 — Static hygiene indicators need triage, not blind cleanup

The active-source scan found:

- 37 TODO/FIXME-like markers.
- 15 explicit `any` occurrences.
- 0 `@ts-ignore` occurrences.
- 0 dangerous HTML assignment patterns.
- 0 dynamic-code constructs.
- 0 `console.log` occurrences in active source.

These are pattern counts, not confirmed defects. Review security- and finance-adjacent markers first; retain generated content where the marker is data rather than an unfinished implementation note.

### P2-04 — Root clutter and historical material obscure ownership

- 28 zero-byte, shell-fragment-like root files were found, including names such as `!keys.has(k))`, `(x.flags`, `console.log('FAIL`, `typeof`, `void`, and `{const`.
- Earlier local artifact measurement found approximately 4.84 GB under `.fleet-worktrees`, 1.27 GB under `.git`, and several large nested `node_modules` directories. These measurements were not refreshed and are indicative only.
- `legacy/`, `_ARCHIVE/`, historical writing trees, and multiple marketing/site trees share the repository with production source.

**Required action**

Classify before deletion, remove accidental shell fragments through reviewed changes, isolate legacy/reference material, and establish safe local-artifact cleanup guidance. Never use an unscoped `git clean` on this working tree.

### P2-05 — Existing release artifacts already rejected certification, but are stale

`project-control/RELEASE_GATES.json`, generated 2026-10-27, says `certifiable: false` with **4 PASS, 3 FAIL, and 7 UNCHECKABLE**. Several current checks are now additionally broken, while other conditions may have changed.

Use the artifact as evidence that certification was already withheld, not as a current replacement for rerunning gates. Its dependency counts and test provenance are historical.

---

## 5. Validation results

### Core packages

| Working directory | Command | Result | Evidence |
| --- | --- | --- | --- |
| `app/` | `npm run typecheck` | **FAIL — 197 TypeScript error occurrences** | `app-typecheck.log` |
| `app/` | `npm test` | **FAIL — 49 failed / 5,985 passed tests, 1 expected fail; command later hit execution limit during worker teardown** | `app-tests.log` |
| `server/` | `npm run typecheck` | **FAIL — 12 errors** | `server-typecheck.log` |
| `server/` | `npm test` | **INCONCLUSIVE — no final summary before execution limit** | `server-tests.log` |
| `packages/contract/` | `npm run typecheck` | **PASS** | `contract-typecheck.log` |
| `packages/contract/` | `npm test` | **PASS — 3 files, 34/34 tests** | `contract-tests.log` |
| `server/` | `npm run check-migrations` | **FAIL — 11 unjournaled SQL files and snapshot predecessor collision** | `check-migrations.log` |
| `server/` | `npm run audit:rls-coverage` | **FAIL — stale exception despite 190/190 structural coverage** | `rls-coverage.log` |
| repository root | `node tools/docs/check.mjs` | **FAIL — missing `tools/docs/lib/structure.mjs`** | `docs-check.log` |

All logs in the evidence table are under `outputs/full-repo-audit/`.

### Frontend static gates

| Gate | Result | Detail |
| --- | --- | --- |
| `check-no-fake` | **FAIL** | 2 pending-screen markers over zero baseline. |
| `check-tokens` | **PASS** | 0 forbidden, 0 drift, 3 inline token literals. |
| `check-ux` | **FAIL** | 1 missing loading state and 1 missing error state over zero baselines. |
| `check-i18n` | **FAIL** | 61 missing Arabic literal keys; 9 literal text props untranslated. |
| `check-a11y` | **PASS** | Zero static findings. |
| `lint:a11y` | **PASS** | Every checked aria-label goes through translation. |
| `lint:css` | **PASS** | No physical-direction utilities found. |
| `check-headers` | **PASS** | 8 headers synchronized across 4 configurations. |
| `check-permissions` | **PASS** | Permissions-policy check passed. |
| `check-icons` | **PASS** | Icon check passed. |
| `check-native` | **PASS with declared gaps** | Android/iOS/deep-link/plugin claims checked; 4 gaps still uninstalled. |
| `check-store` | **PASS** | Store metadata check passed. |
| `check-claims` | **PASS** | 0 violations across 77 public files; roles=14, modules=38. |

### Dependency audit execution

The repository’s CI audit wrapper could not run because its module is absent. Direct `npm audit --json` was therefore run in each package. App’s first request failed with `ECONNRESET`; one later retry succeeded. Results are recorded in the dependency finding and saved JSON files.

---

## 6. Strengths worth preserving

1. **Authentication is default-on.** Public paths are explicit rather than making the whole API public by default.
2. **Tenant isolation has a real database boundary.** Tenant context is applied in transactions and PostgreSQL RLS is the primary isolation mechanism rather than relying solely on UI filtering.
3. **Production configuration validation is substantive.** Secrets, proxy trust, public URLs, and encryption keys receive validation rather than silent insecure defaults.
4. **External/government integrations refuse honestly.** Unconfigured integrations return explicit not-configured behavior rather than fabricated verification or payment success.
5. **Shared contracts are real and currently test-green.** The contract package passed typecheck and all 34 executed tests.
6. **Authorization, audit, migration, and release infrastructure are extensive.** The problem is not absence of controls; it is consistency, failure semantics, and current evidence.
7. **Frontend quality controls are broad.** Token discipline, logical CSS, static accessibility, translated aria-labels, security headers, permissions policy, icons, native claims, store metadata, and verified public claims all have executable gates.
8. **Documentation acknowledges uncertainty.** The documentation gap report deliberately avoids marking generated documents as verified and distinguishes architectural gaps from confirmed bugs.
9. **Static source indicators are comparatively clean in several categories.** No `@ts-ignore`, dangerous HTML assignment, dynamic-code construct, or active-source `console.log` patterns were found by the scan.

These strengths justify remediation rather than replacement. A rewrite would risk discarding the project’s most valuable controls.

---

## 7. Module classifications and verdicts

| Module | Classification | Verdict | Recommended treatment |
| --- | --- | --- | --- |
| `app/` | **Core Asset** | **Stabilize** | Restore one coherent component/repository generation, repair tests and localization, then run browser and native workflows. |
| `server/` | **Core Asset** | **Stabilize** | Repair compilation and migrations, complete the full suite, and resolve authorization/suspension semantics before release. |
| `packages/contract/` | **Core Asset** | **Preserve and validate continuously** | Current isolated checks pass; keep as the shared source of truth and address its Zod advisory. |
| `tools/` | **Core Infrastructure** | **Restore** | Recover only tooling required by CI/docs/release gates and prove each referenced entry point exists. |
| `docs/` | **Mixed Asset** | **Extract & Merge** | Separate canonical generated documentation from authored guidance, history, and writing scratch space; repair generators before trusting rollups. |
| `project-control/` | **Governance Asset** | **Refresh and reconcile** | Regenerate from one clean checkout; do not treat old PASS records as current. |
| `project/` | **Reference / Design Asset** | **Separate from runtime ownership** | Preserve useful source material without presenting it as production implementation. |
| `legacy/` | **Legacy Asset** | **Deprecate / isolate** | Exclude from production build and active search/navigation; retain only under an explicit archival policy. |
| `_ARCHIVE/` | **Archive** | **Isolate** | Keep outside active build, release, and generated-documentation inputs. |
| `marketing/`, `brand-completion/` | **Content / Brand Assets** | **Extract & Merge / separate ownership** | Use dedicated content pipelines and avoid coupling brand production history to application release readiness. |
| `site/`, `sites/` | **Web Properties** | **Classify and own separately** | Identify canonical deployable properties and archive duplicates or prototypes. |
| Root shell fragments and scratch files | **Non-asset / accidental artifacts** | **Deprecate / clean safely** | Review and remove through an explicit change; do not bulk-clean unrelated untracked work. |
| Local worktrees and nested dependencies | **Local artifacts** | **Clean safely, outside source review** | Reclaim space only after confirming no unmerged work or required installation state is lost. |

---

## 8. Staged remediation plan

### Stage 0 — Preserve and define the baseline

**Owner:** repository orchestrator / maintainer<br>
**Exit criteria**

- Current uncommitted work is preserved with an agreed recovery method.
- One authoritative branch/commit/worktree is named for release repair.
- Intended deletions are distinguished from accidental or generated deletions.
- No release claim refers to a different commit’s test evidence.

### Stage 1 — Restore executable engineering controls

**Owner:** tooling + backend + frontend leads<br>
**Order**

1. Restore required `tools/ci` and `tools/docs` dependencies referenced by CI.
2. Reconcile migration journals and snapshots; validate fresh and upgraded databases.
3. Repair server typecheck by classifying stray/legacy files and fixing intended source.
4. Repair app typecheck by shared contract clusters rather than isolated suppression.
5. Fix mock-persistence and repository parity failures.
6. Complete frontend and backend suites with retained summaries and controlled worker teardown.

**Exit criteria**

- App, server, and contract typechecks pass.
- App and server tests complete with zero unexpected failures.
- Migration checks pass from clean lineage and upgrade fixtures.
- Docs and CI wrappers execute successfully from the same checkout.

### Stage 2 — Close high-priority security exposure

**Owner:** security + backend lead<br>
**Exit criteria**

- Authorization policy read failures have tested, approved fail-safe behavior.
- Tenant suspension has tested revocation or a formally accepted bounded-risk design.
- Potential credentials are verified, rotated where necessary, and Git history is scanned.
- Production dependency advisories are remediated or individually justified with reachability evidence.
- RLS audit passes and behavioral cross-tenant tests cover populated high-risk tables.

### Stage 3 — Restore product and release evidence

**Owner:** frontend + QA + documentation leads<br>
**Exit criteria**

- Arabic static checks pass; dynamic/localized flows receive browser verification.
- UX loading/error ratchets and no-fake gate pass.
- Endpoint/test, FK, and lifecycle gaps are triaged with explicit disposition.
- Desktop, mobile, tablet, Arabic/RTL, golden-path, backup/restore, and release-gate evidence is regenerated for the exact release commit.
- External integration readiness remains honestly marked where real provider access is unavailable.

### Stage 4 — Reduce structural drag

**Owner:** architecture + repository maintainers<br>
**Exit criteria**

- Generated, canonical, historical, and legacy content have distinct ownership and locations.
- Giant hand-written modules are split incrementally without contract drift.
- Root fragments and obsolete artifacts are removed safely.
- Repository status documents are generated from current evidence and cannot be mistaken for human verification.

---

## 9. Release re-entry checklist

Do not reconsider certification until all of the following are true for one clean, named commit:

- [ ] Working tree is clean or all remaining differences are intentionally included in the release commit.
- [ ] App, server, and contract typechecks pass.
- [ ] App and server suites finish and pass without unexpected failures.
- [ ] Migration journal/snapshot checks pass; fresh install and upgrade paths are tested.
- [ ] CI workflow and documentation checks execute with all referenced modules present.
- [ ] Authorization failure semantics and tenant suspension behavior are tested and approved.
- [ ] RLS structural and behavioral checks pass.
- [ ] Secret verification/rotation and history scan are recorded.
- [ ] Production dependency advisories are remediated or formally dispositioned.
- [ ] i18n, UX, no-fake, accessibility, CSS, headers, native, store, and claims gates pass.
- [ ] Browser/E2E and golden-path evidence belongs to the release commit.
- [ ] Backup/restore evidence is current enough for the release policy and clearly distinguishes drill from production restorability.
- [ ] A human reviews legal, government, payment, market, and financial claims that code tests cannot certify.

---

## 10. Limitations and non-claims

- The server suite did not complete; no overall backend pass/fail count is claimed.
- No browser/E2E, native-device, penetration, load, or production deployment validation was performed in this continuation.
- No live government or payment endpoint was called, and no external integration was certified.
- Static pattern scans are indicators, not exhaustive SAST or proof of exploitability.
- The secret scan intentionally preserved locations only. No matched secret value is reproduced in this report.
- Historical documentation metrics are labelled with their 2026-10-27 generation date and are not presented as fresh counts.
- Initial disk-usage and tracked-inventory measurements were not fully refreshed after the refresh timeout.
- Node 24 was used while `.nvmrc` specifies Node 22; results should be reproduced in the project-standard runtime.
- The RLS audit regenerated `docs/salis/RLS_COVERAGE.json` as part of its normal command behavior. That generated-file modification was left in the working tree and was not silently reverted.
- No product source was intentionally edited, no dependencies were added, and no Git staging, commit, reset, clean, or push operation was performed.

---

## 11. Evidence index

Primary generated evidence is in `outputs/full-repo-audit/`:

| File | Purpose |
| --- | --- |
| `inventory.json` | Initial tracked-file and repository inventory snapshot. |
| `static-scan.json` | Active-source counts, largest files, pattern locations, and secret locations without values. |
| `app-typecheck.log` | Frontend compiler output. |
| `app-tests.log` | Frontend test failures, final summary, and worker-termination messages. |
| `server-typecheck.log` | Backend compiler output. |
| `server-tests.log` | Partial backend test activity; no final summary. |
| `contract-typecheck.log`, `contract-tests.log` | Passing contract checks. |
| `check-migrations.log` | Migration journal and snapshot errors. |
| `rls-coverage.log` | RLS coverage summary and stale exception. |
| `check-*.log`, `lint-*.log` | Frontend static gate output. |
| `npm-audit-*.json`, `npm-audit-*.stderr` | Dependency advisory results and transport errors. |
| `docs-check.log` | Missing documentation tooling error. |

Key source/reference evidence:

- `server/src/security/permission-matrix.ts:60-86`
- `server/src/security/user-access.ts:90-149`
- `server/src/app.ts:580-619`
- `app/src/data/http/repository.test.ts:154-168`
- `docs/00_DOCUMENT_CONTROL/DOCUMENTATION_GAP_REPORT.md`
- `project-control/RELEASE_GATES.json`
- `.github/workflows/ci.yml`

---

## Final conclusion

SALIS AUTO is a substantial core asset with strong intended controls, not a disposable prototype. The correct strategy is disciplined stabilization: preserve the work, restore one coherent source generation, make security failure behavior safe, and regenerate all release evidence from a clean commit.

Until then, the accurate status is **not release-ready and not certifiable**. Passing individual controls and the large number of successful tests are valuable, but they do not offset failed compilation, migration inconsistency, missing CI dependencies, incomplete backend verification, and unresolved high-priority security decisions.
