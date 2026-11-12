# SALIS AUTO — Deep Unfinished-Work Audit

**Date:** 2026-11-01 · **Tree:** `SalisAuto-Unified` @ `mvp-06/staging-config` `19204a868` · **Method:** read-only sweep of `app/`, `server/`, `packages/contract/`, `docs/`, `project-control/`, `docs/gov-access/`, plus git branch/worktree state and the project's own gate scripts.

**Severity:** P0 critical · P1 high · P2 medium · P3 low

---

## 0. Verification results (commands actually run)

| Command | Result |
|---|---|
| `app/ npm run gates` | **FAIL** — `check-no-fake` (2 markers), `check-ux` (2 counters rose above baseline), `check-i18n` (61 keys + 9 props) |
| `app/ npm run typecheck` | **FAIL** — 197 errors / 24 files (89 TS2353, 52 TS7006, 19 TS2322, 16 TS2305, 12 TS2307, 4 TS2339, 3 TS2724, 1 TS2345, 1 TS2739) |
| `app/ npm test` | **FAIL** — 6054 tests: 6008 passed, 45 failed, 1 expected-fail; 23 files failed (4 tracked, 17 untracked) |
| `app/ check-tokens` · `check-a11y` · `check-headers` · `check-permissions` · `check-icons` · `check-native` · `check-store` | PASS |
| `app/ check-claims` · `lint:css` · `lint:a11y` · `check-production-delivery` (all **unwired**) | PASS |
| `app/ audit-arabic` (**unwired**) | **FAIL** — "441 route(s) still show English in Arabic mode" |
| `app/ check-sw` (**unwired**) | **FAIL** — "could not read the PRECACHE list out of `dist/sw.js`" |
| `server/ npm run check-migrations` | **FAIL** — 11 orphan `.sql` files + snapshot-chain collision |
| `server/ npm run typecheck` | **FAIL** — but 6 of 25 declared deps are unreadable by the cloud file provider (environmental) |
| `server/ npx vitest run` | **273 of 300 files failed at import** (env: 6 unreadable deps) · 27 files passed · **2375 tests passed** |
| `packages/contract/ npm run typecheck` | PASS |
| `packages/contract/ npm test` | PASS — 2 files, 22 tests |
| `npm audit` (app) | **Could not run** — registry returned `ECONNRESET`. RB-09 not re-verified. |

**Environment note (important):** 6 declared server dependencies — `nodemailer`, `xmllint-wasm`, `@types/nodemailer`, `@xmldom/xmldom`, `tsx`, `xml-crypto` — exist on disk but **cannot be read**: *"The cloud file provider is not running."* This is the OneDrive-backed checkout, not a code defect. It is the sole cause of the 273 server import failures. The server suite cannot be fully verified on this host.

**Side effect to note:** running `app/ npm run gates` regenerates tracked files. It refreshed `app/src/data/generated/i18n-coverage.ts` (6567/6567 → **6620/6681**, i.e. real Arabic coverage **regressed**) and `app/src/data/generated/master-registry.ts` (stamp `2026-10-23` → `2026-10-27`). The committed copies were stale.

---

## 1. L0 — Release governance & certification

| # | Section | Description | Evidence | Sev |
|---|---|---|---|---|
| 1.1 | Go/no-go criteria | 8 of 9 criteria NOT MET: G-1 (gate record is the 2026-10-13 run, 79 migrations vs 140 today), G-2 (RB-12 source is a local drill DB, 20 days old), G-3 (`signoff.countersignature: PENDING`), G-5 (load test `FAIL`, login p95 502.5/519.1 ms vs 500 ms budget, no waiver), G-6 (0 of 23 runbook rows closed), G-7 (no T-2d rehearsal log exists), G-8 (no alert reached on-call), G-9 (no rota named) | `docs/30_RELEASE_CERTIFICATION/CUTOVER_EXECUTION_PACK.md` §2.1 | **P0** |
| 1.2 | Engineering prerequisites | 5 of 5 NOT DONE: E-01 CSP `connect-src 'self'` (API origin not permitted), E-02 `VITE_API_URL` commented out → deployed bundle is fixture-mode, E-03 server typecheck red, E-04 no fresh gate run at a release SHA, E-05 backup code exists but no host runs it and no `BACKUP_*` var is set | same §2.2 | **P0** |
| 1.3 | Release gates record | `RELEASE_GATES.json` regenerated 2026-10-27 reports `certifiable: false`, 4 PASS / 3 FAIL / 7 UNCHECKABLE — contradicting `EXECUTION_STATUS.json` (14 PASS, certifiable) and `P0_BLOCKERS.json` (`certifiable: true`). Four control documents disagree | `project-control/RELEASE_GATES.json` vs `mvp/EXECUTION_STATUS.json` vs `mvp/P0_BLOCKERS.json` | **P1** |
| 1.4 | Unrun gates | `build`, `smoke`, `e2e-live`, `rbac-lab`, `schema-parity`, `audit-arabic` all `NOT_RUN` — no release-critical build or E2E evidence exists | `mvp/EXECUTION_STATUS.json` §gates | **P1** |
| 1.5 | MVP phases | 9 of 14 phases not complete: 2, 3, 7, 9, 10, 11, 12, 13 PENDING; 5 BLOCKED; 6 PARTIAL; 4 IN_PROGRESS | same §phases | **P1** |
| 1.6 | Sprint plan | 12 sprints, **43 tasks still `pending`** (S0–S11), incl. S0-A1 (Postgres in CI), S0-A2 (defect tracker), S0-A3 (strict-ratchet baselines) — several now satisfied by other work | `project-control/tracker/SPRINTS.json` | P2 |
| 1.7 | Requirement sign-off | `REQUIREMENTS_BASELINE.json` → `signoff.countersignature: PENDING`, `decision: PENDING`; 6 known gaps open (endpoint-to-test matching, lifecycle declarations, provider verification, PDPL/ZATCA legal sufficiency, market figures, Draft sub-documents) | `project-control/REQUIREMENTS_BASELINE.json` | P1 |
| 1.8 | Load test | `LOAD_TEST.json` → `verdict: FAIL`; no written waiver | `project-control/LOAD_TEST.json` | P1 |
| 1.9 | Documentation certification | Traceability 12/15, discoverability 4/5; 8 FR narratives still Draft; two document structures coexist | `docs/30_RELEASE_CERTIFICATION/DOCUMENTATION_CERTIFICATION.md` | P2 |
| 1.10 | Generated-page contradictions | `KNOWN_LIMITATIONS.md` L-02 ("0 of 441 not connected") contradicts `PRODUCTION_READINESS.md` PR-04 ("312 of 441 wired"); the runbook's migration count is stale (says 64, drill says 79, today 140) | `docs/30_RELEASE_CERTIFICATION/*`, `CUTOVER_EXECUTION_PACK.md` §3 | P2 |
| 1.11 | Critical path | Phases 5–13 plus the final release gate sit on the critical path with no evidence | `mvp/EXECUTION_STATUS.json` §criticalPath | **P0** |

---

## 2. L1 — Legal, compliance & government access

| # | Section | Description | Evidence | Sev |
|---|---|---|---|---|
| 2.1 | Owner decisions | 24 owner actions outstanding (OA-08, OA-10…OA-33): production host + region (OA-14), counsel sign-off (OA-30), sub-processor confirmation (OA-21/22), DPO (OA-20), VAT details (OA-27), branch protection (OA-11), CI runners (OA-10), legal entity details (OA-19), domain choice (OA-26) | `docs/03_PRINCE2_GOVERNANCE/OWNER_ACTIONS.md` | **P0** |
| 2.2 | Government integrations | 15 of 16 register rows incomplete. G-01/G-05/G-03 "port built, access not granted"; G-04 (labour systems) "Not started"; G-14 (calibration) "Not started"; G-15 (Ministry of Commerce recall) "Not started"; G-09…G-12 blocked on GV-01; G-16 (Moyasar) adapter built but no merchant credentials | `docs/gov-access/REGISTER.md` | **P1** |
| 2.3 | Unidentified authority | G-13 "TAM" has **zero** occurrences as a standalone token in the tree; nearest neighbour is `elm_ertah`, which has no register row of its own | `docs/gov-access/tam-unidentified-service.md` | **P0** |
| 2.4 | Register integrity | 3 referenced docs missing (`labour-systems.md` [PLANNED], `zatca-discount-treatment.md`, `README.md`); 2 present but unregistered (`marketing-consent-pdpl.md`, `mm-13-entry.md`) | same | P2 |
| 2.5 | Missing `gov_integrations` table | REGISTER.md L201 states "GV-01 is not in the repository" — the table `AGENTS.md` mandates is absent | `docs/gov-access/REGISTER.md` L201 | P1 |
| 2.6 | Unanswered legal questions | 17 gov-access docs carry an open-questions section needing counsel or an authority, incl. `payment-acceptance.md` §7/§10 and `zatca-tax-mode.md` §4/§11 | `docs/gov-access/*.md` | **P0** (payments/ZATCA) |
| 2.7 | PDPL / privacy | PDPL decisions (OA-01 notify SDAIA) recorded but the filing reference is still owed; `pdpl-retention.md`, `pdpl-attendance-location.md`, `pdpl-consent-requests.md`, `workshop-floor-pdpl.md`, `marketing-consent-pdpl.md` all open | gov-access + OWNER_ACTIONS | P1 |
| 2.8 | Security evidence gaps | RB-09 FAIL (npm audit criticals), RB-11 FAIL (`ON DELETE CASCADE` in push tables), server-suite gates UNCHECKABLE, OTP reset-token hardening unreviewed, WAF/rate-limit posture uncertified, Sentry absent, skipped security tests undispositioned. All 6 acceptance criteria unmet | `project-control/mvp/SECURITY_EVIDENCE_GAPS.md` | **P0** |
| 2.9 | `server/d.key` | 0-byte key-shaped file exists; gitignored, but `SECURITY_EVIDENCE_GAPS.md` still lists it as needing explicit disposition | same | P2 |
| 2.10 | DPA / privacy policy | DPA names Stripe while the product names HyperPay and claims KSA hosting with no host chosen (OA-23); public Privacy Policy tells visitors to "see LEGAL_REVIEW_REQUIRED.md" — an internal filename (OA-28); Google Fonts not self-hosted (OA-24) | OWNER_ACTIONS | P1 |

---

## 3. L2 — External dependencies & provider integrations

| # | Section | Description | Evidence | Sev |
|---|---|---|---|---|
| 3.1 | External dependency ledger | 6 deps, **none ready**: EXT-001 (no git remote → currency unverifiable), EXT-002 (Postgres client binaries absent → 8 tests + the restore drill cannot run), EXT-003 ZATCA, EXT-004 Moyasar, EXT-005 Unifonic (all NOT_ASSESSED), EXT-006 Wathq (provider "DOES_NOT_EXIST", NOT_STARTED) | `project-control/mvp/EXTERNAL_DEPENDENCIES.json` | **P1** |
| 3.2 | Integration readiness | 9 external providers, **none certified**: Payment gateway `UNVERIFIED_FOR_PRODUCTION`; ZATCA `LEGAL_AND_PRODUCTION_REVIEW_REQUIRED`; insurance providers, Najm, Taqdeer, Moroor/Absher, Elm Ertah, Mojaz all `NO_LIVE_PROVIDER_EVIDENCE`; Sentry/metrics/alerts/RUM/synthetic `ABSENT_OR_UNVERIFIED` | `project-control/mvp/INTEGRATION_READINESS.json` | **P0** |
| 3.3 | Integration code status | All 6 integrations in the execution status are `NOT_ASSESSED` with credentials `ABSENT`; Wathq is `DOES_NOT_EXIST` | `mvp/EXECUTION_STATUS.json` §integrations | P1 |
| 3.4 | Provider register unwritten | "the provider register is unwritten rather than empty" — no provider implementation was audited; `PHASE-5-REGISTER` is still an open next task | same §standingRisks | P1 |
| 3.5 | Commercial registry port | `server/src/gov/ports/commercial-registry.ts` has **no adapter** and no registry entry (only `manual` is registered for document- and identity-verification). It is wired into `routes/registration.ts` and correctly refuses with `GovAccessNotConfigured`, so the behaviour is right — but no live path exists | `server/src/gov/adapters/registry.ts`, `server/src/routes/registration.ts:800` | P1 |
| 3.6 | Commercial registry tests | 0 references in `server/tests/` — the G-05 port has no test coverage | `server/tests/` | P2 |

---

## 4. L3 — Build, CI & platform infrastructure

| # | Section | Description | Evidence | Sev |
|---|---|---|---|---|
| 4.1 | CI is dead | Every GitHub Actions workflow fails to start with `startup_failure`; nothing has run since 2026-10-19. Two repairs applied, neither changed the outcome; GitHub-side, needs a Support ticket | `project-control/DEFECTS.json` DEF-091 | **P0** |
| 4.2 | Branch protection | Rulesets and protection both answer 403 ("Upgrade to GitHub Pro or make this repository public") — `main` is unprotected; runbook P-04 cannot be closed as written | `docs/29_OPERATIONS_DEVOPS/BRANCH_PROTECTION.md` L7 | **P1** |
| 4.3 | Staging DB unreachable | `STAGING_DATABASE_ADMIN_URL` / `STAGING_DATABASE_URL` hold truncated connection strings (missing `postgresql://user:pass@` head); `STAGING_UAT_PASSWORD` absent; stray secret "NEW". Kills the T-2d rehearsal target | DEF-092 | **P1** |
| 4.4 | Observability | 6 gaps: Sentry absent, metrics endpoint/export uncertified, alert rules uncertified, RUM absent, synthetic checks absent, log retention/incident dashboards uncertified | `project-control/mvp/OBSERVABILITY_GAP.md` | P1 |
| 4.5 | Backup / restore | Drill proves the procedure against a local drill DB, not production restorability. 4 items remain: drill against a staging RC-topology DB, record source/target/operator/roles, add a deliberately-broken drill to prove failure detection, name the certified DB in the evidence | `project-control/mvp/BACKUP_RESTORE_READINESS.md` | P1 |
| 4.6 | Unwired gates | `audit-arabic` (FAILS), `check-sw` (FAILS), `check-bundle` (FAILS), `check-claims`, `lint:css`, `lint:a11y`, `check-production-delivery`, `check-registry-ratchet` are **not** in the `npm run gates` chain — the Arabic gate is red and nothing runs it | `app/package.json` scripts.gates | **P1** |
| 4.7 | `check-registry-ratchet.mjs` | A new, passing ratchet gate (7 counters fell below baseline) that no npm script invokes — it never runs | `app/scripts/check-registry-ratchet.mjs` | P2 |
| 4.8 | React Router 7 migration | `react-router` 7.18.4 is declared and installed; `react-router-dom` is imported by **12 files** but is neither declared nor installed → 12 TS2307 errors and 2 test suites that fail to load. This is task T-RB09-03, half-done | `app/package.json`, 12 files incl. `src/routes/SpecScreenResolver.tsx:2` | **P0** |
| 4.9 | Tailwind 4 migration | Task T-RB09-02 (Tailwind 3.4.19 → 4.x) still open — retires 5 dev-high advisories | `mvp/EXECUTION_STATUS.json` §nextTasks | P1 |
| 4.10 | Capacitor CLI advisory | Task T-RB09-04 (GHSA-w5hq-g745-h8pq via xcode→uuid) open; do not take npm's suggested 8.4.3 downgrade | same | P2 |
| 4.11 | zod advisory | zod ^3.25 in all three workspaces carries GHSA-mrhx-c7xc-m3w5 (high); allowlisted to 2027-01-25 pending a zod 4 migration. `npm audit` could not be re-run here (ECONNRESET) | DEF-093 | P1 |
| 4.12 | `git` pack corruption | `git` reports "error reading from .git/objects/pack/pack-d4cfe41a….pack: Invalid argument" — repository object store has a damaged pack | `.git/objects/pack/` | **P1** |
| 4.13 | Repository slim-down | `REPO_SLIM_PLAN.md` is PLAN ONLY and unexecuted: 13,008 paths / 170 MB still to purge (incl. the DEF-001 `slsdb.sql` dump and 117 branches containing it). The runbook it corrects (`audits/slsdb.sql`) has the **wrong path** | `project-control/REPO_SLIM_PLAN.md` §1, §5 | P1 |

---

## 5. L4 — Backend (server + contract + database)

| # | Section | Description | Evidence | Sev |
|---|---|---|---|---|
| 5.1 | Migration gate | `npm run check-migrations` **FAILS**: 11 `.sql` files have no journal entry and will never be applied — `0013_money_and_quantity_invariants`, `0014_emerging_nextgen_workflow`, `0014_emerging_tech`, `0077_rbac_matrix`, `0078_emerging_technologies`, `0079_next_gen_technologies`, `0080_quality_control`, `0081_workflow_builder`, `0082_rbac_matrix_self_deny`, `0083_external_deny_new_tables`, `0084_push_user_fk_restrict` | `server/scripts/check-migrations.mjs` output | **P1** |
| 5.2 | Orphan migrations are stale duplicates | Each orphan pairs with a journaled migration carrying the same name at a different number (0077↔0079, 0078↔0080, 0079↔0081, 0080↔0082, 0081↔0083, 0082↔0084, 0083↔0085); content is identical except comments, except `0084_push_user_fk_restrict` which is a **superseded earlier draft** of journaled `0077_push_user_fk_restrict` (13 vs 16 lines, different rationale text) | `server/drizzle/*.sql` pair comparison | P1 |
| 5.3 | Snapshot-chain collision | `meta/0103_snapshot.json` and `meta/0001_snapshot.json` both descend from `759d5b9d-6f81-47cf-a960-a695b5df0de7` — two migrations collided in a merge | `server/drizzle/meta/` | **P1** |
| 5.4 | Non-monotonic journal | 6 migrations carry a `when` earlier than their predecessor, so `migrate()` skips them on any non-fresh database. DEF-094 claims this was fixed in-tree on 2026-10-27 — **the fix is not in the tree**: 0136 has `when=1795615333142` while 0137/0138 still have `when=1792912752665` and 0139 `1792934377426` | `server/drizzle/meta/_journal.json` vs DEF-094 | **P1** |
| 5.5 | DEF-094 has no closeWhen | The one open defect with an empty `closeWhen` field | `project-control/DEFECTS.json` | P2 |
| 5.6 | Orphaned server files | `server/src/db/seed.ts` and `server/src/db/migrate.ts` (both untracked) import `./seed-data.js` and `./index.js` — **neither file exists**; `seed.ts` also references `schema.jobs` and `env.DEMO_PASSWORD`, none of which exist | `server/src/db/seed.ts:6,11,32,46` | **P1** |
| 5.7 | Parallel JWT rewrite | `server/src/auth/jwt.ts` (untracked) is a second JWT module using `jsonwebtoken` + `bcryptjs` — **neither is declared in `server/package.json`** (the live tracked code uses `jose` + `@node-rs/argon2`). It also calls `env.JWT_SECRET` as a property while `env.ts:289` exports `env` as a **function** (`export function env(): Env`) | `server/src/auth/jwt.ts:4,5,17,21,28` vs `src/env.ts:289` | **P1** |
| 5.8 | Orphaned diagnostics route | `server/src/routes/diagnostics.ts` (untracked) is referenced **0 times** anywhere in `server/src`, and imports `buildAdapterRegistry` which `server/src/integrations/config` does not export | `server/src/routes/diagnostics.ts:15,25` | P2 |
| 5.9 | Server typecheck | Red, but every error traces to the 6 cloud-provider-unreadable dependencies (`vitest`, `drizzle-kit`, `jsonwebtoken`, `bcryptjs`, `xmllint-wasm`, `nodemailer`) plus the 3 untracked files above — **no confirmed defect in tracked server source** | `server npm run typecheck` | P1 (env) |
| 5.10 | Server suite | 273 of 300 files fail at import solely because of the unreadable deps; 27 files pass and **2375 tests pass**. The suite is therefore **not** verified green — and not verified red either | `server npx vitest run` | P1 (env) |
| 5.11 | Route permission coverage | 113 of 117 route files carry a permission check (`requirePermission`, `requireStaticPermission`, or an equivalent scope guard). The 4 without: `health.ts`, `public.ts`, `public-approval.ts`, `public-waiting-room.ts` — all public/intentional. **No gap found** | `server/src/routes/*` sweep | — (clean) |
| 5.12 | Tenant isolation | 830 `withTenant` call sites across 151 files; 111 of 117 route files use it. The 6 without are `crm-loyalty-common.ts`, `diagnostics.ts` (orphaned), `document-templates.ts`, `health.ts`, `platform-impersonation.ts`, `public-waiting-room.ts` — platform/public by design | `server/src/routes/*` sweep | P3 |
| 5.13 | RLS coverage | **Complete.** 278 of 278 tenant tables (those created with `org_id`) have `ENABLE ROW LEVEL SECURITY` **and** `FORCE ROW LEVEL SECURITY`; 0 enable-without-force; 283 tables covered in total. Note RLS is applied by dynamic `FOREACH … IN ARRAY` loops, so a plain grep for `ALTER TABLE` understates it | `server/drizzle/*.sql` (0001_rls.sql, 0114, 0128, …) | — (clean) |
| 5.14 | Contract package | **Clean.** 1,481 exported symbols; **0** are dead (every export has a consumer in the contract, server, or app). No dead schema, no missing consumer | `packages/contract/src` sweep | — (clean) |
| 5.15 | Contract `.strict()` inconsistency | Zod schemas are not uniformly `.strict()`; some server routes validate with inline schemas instead of the shared contract, and `request.query as {…}` casts bypass contract validation | `server/src/routes/*`, `packages/contract/src` | P2 |
| 5.16 | `GovAccessNotConfigured` pattern | Correctly implemented and used in 10 files (30 occurrences): unconfigured government access returns an explicit refusal, never a fabricated "verified" | `server/src/gov/`, `routes/registration.ts:800,822` | — (clean) |
| 5.17 | Open defect: DEF-013 | Arabic label translations ("Welcome", "Decline", "Title", "Auto Financing") fixed and pinned by a test, but the closing step is an **Arabic-speaking owner review** that has not happened; 3 wording questions unanswered | `project-control/DEFECTS.json` | P3 |
| 5.18 | Open defect: DEF-091/092/093 | CI outage, staging secrets, zod advisory — all P2, all open, all owner-blocked | same | P1 |
| 5.19 | Missing source markers | **Essentially zero.** 1 genuine hit in `server/src` — a doc comment in `gov/ports/commercial-registry.ts:20` that deliberately explains open questions are written as a doc file, not TODO comments. 44 occurrences app-wide are all false positives (phone-format `XXX` hints ×9, CRM task status "todo" ×11, `ListTodo` icon names ×3, the legitimate HTML `placeholder=` attribute ×24) | `app/src`, `server/src` greps | — (clean) |

---

## 6. L5 — Frontend (app screens, registry, i18n)

| # | Section | Description | Evidence | Sev |
|---|---|---|---|---|
| 6.1 | In-flight wave not wired | **122 untracked files in `app/`** (82 in `src/`) present on disk but referenced by no route, barrel, registry entry, or nav. This single wave causes every 6.2–6.7 failure below | `git status --porcelain` | **P0** |
| 6.2 | Typecheck | **197 errors / 24 files**, all in untracked files: 89 TS2353, 52 TS7006, 19 TS2322, 16 TS2305, 12 TS2307, 4 TS2339, 3 TS2724, 1 TS2345, 1 TS2739. Worst: `feature/layouts.ts` (48), `feature/FeatureLayouts.tsx` (40), `inventory/PartsTable.tsx` (24), `registry/Vehicles.tsx` (19), `registry/Customers.tsx` (14) | `app npm run typecheck` | **P0** |
| 6.3 | Mock repository fakes persistence | `app/src/data/repository/mock.ts:204-276` — mock `create`/`update`/`delete`/`bulk*` mutate the in-memory fixture and **resolve**, contradicting the module's own contract at `app/src/data/repository/types.ts:123-124` ("writes need a server, and the mock refuses them rather than pretending"). The guard test is red | `app/src/data/repository/mock.ts`, `app/src/data/http/repository.test.ts:154-169` | **P0** |
| 6.4 | Mock is the default repository | `app/src/providers/RepositoryProvider.tsx:34` — `useState<Repository>(initial ?? mockRepository)`. With `VITE_API_URL` unset the shipped build renders fabricated rows, not data | same | P1 |
| 6.5 | Unwired parallel HTTP layer | `app/src/data/http/` (client/endpoints/repository/auth) is a **duplicate** of the live seam (`src/data/repository/http.ts`), imported by nothing outside its own tests. Its `endpoints.ts` holds **57 of 120** collections (65 short — `drivers`, `fuelLogs`, `cannedJobs`, `contracts`, `documents`, …) and adds 2 keys absent from `Repository`, while its own comment claims the `Record<CollectionKey, …>` type makes the map total | `app/src/data/http/endpoints.ts:10-14,49` | **P1** |
| 6.6 | HTTP client defect | The new client fails the bare-array unwrap: `expect(result.rows).toEqual([{ id: 'A1' }])` → *"expected [] to deeply equal [ { id: 'A1' } ]"* | `app/src/data/http/repository.test.ts:62-66` | P1 |
| 6.7 | Failing tests | 45 failed / 6054. **4 tracked files**: `tests/test-account.test.tsx` (timeout), `src/data/ar-coverage.test.ts` (timeout), `tests/unit/i18n-coverage.test.ts` (6620 ≠ 6681), `tests/component/compliance-management.test.tsx` (timeout). **17 untracked files** incl. `workshop-stage-frame.test.tsx` (12), `http/repository.test.ts` (5), `workshop-vehicle-picker.test.tsx` (5), `auth-chain.test.tsx` (4), `testids.test.tsx` (4), `inventory-search.test.tsx` (4), `workflow-builder-wiring.test.tsx` (3) | `app npm test` | **P0** |
| 6.8 | Arabic coverage regressed | 61 of 6,681 literal `t()` keys have no Arabic entry, across 17 files (worst: `inventory/InventoryScreen.tsx` 9, `workshop/VehiclePicker.tsx` 7, `feature/FeatureLayouts.tsx` 5). Plus **9 literal English text props** that bypass `t()` and render English under `dir="rtl"`. The committed `i18n-coverage.ts` claimed 6567/6567 — regenerating gives **6620/6681** | `app npm run check-i18n` | **P1** |
| 6.9 | Arabic gate not wired and failing | `audit-arabic` reports "441 route(s) still show English in Arabic mode" and is **not** in the `npm run gates` chain | `app npm run audit-arabic` | **P1** |
| 6.10 | Arabic coverage not unit-gated | `app/src/data/ar-coverage.test.ts:148-156` has a test literally named *"reports the outstanding gap without failing the build"* — `expect(untranslated.length).toBeLessThan(used.size)` passes for any non-zero gap. 1,550 orphaned overrides are pinned by a baseline that may fall but never rise | `app/src/data/ar-coverage.test.ts` | P2 |
| 6.11 | `check-no-fake` fails | The only 2 source markers in `app/src` are `PendingScreen` imports in the untracked, unimported `app/src/routes/SpecScreenResolver.tsx:6,25` — the gate's allowlist names `routes/index.tsx` and `routes/FeatureScreenRoute.tsx` but not this file | `app npm run check-no-fake` | P1 |
| 6.12 | `check-ux` fails | `loadingStateMissingOnDataBacked` and `errorStateMissingOnDataBacked` rose to 1 (baseline 0). **Root cause is a registry mis-attribution, not a UI gap**: the registry credits the orphan `screens/registry/Vehicles.tsx`, while the live `screens/registry/Registries.tsx:314-459` export has `isLoading`/`isError`/`ErrorState`/`loading={isLoading}` | `app npm run check-ux`, `MASTER_REGISTRY.json` | P2 |
| 6.13 | Feature-kit screens unshaped | **0 of 187** feature definitions carry a `layout`, `collection`, or `hero` — every kit screen renders through the generic list layout. The in-flight spec `tests/unit/feature-definitions.test.ts:59-62` requires >93.5 shaped and fails (*"expected 25 to be greater than 93.5"*) | `app/src/screens/feature/definitions.ts` + `definitions/*.ts` | P1 |
| 6.14 | Stale layout routes | `FEATURE_LAYOUTS` names 48 routes; **20** have no feature definition any more (graduated screens): `/vin-decoder`, `/loaner-vehicles`, `/digital-vehicle-walkaround`, `/vehicle-checklist`, `/vehicle-health-monitoring`, `/customer-loyalty`, `/referral-program`, `/appointment-reminders`, `/service-bay-dashboard`, `/computer-vision-qc`, `/routing-optimizer`, `/quality-control`, `/service-templates`, `/live-service-tracking`, `/video-estimates`, `/vehicle-storage`, `/towing-services`, `/tire-management`, `/diagnostics-obd-hub`, `/oem-software-subscriptions`. Red test: *"expected [ '/vin-decoder', …(19) ] to deeply equal []"* | `app/src/screens/feature/layouts.ts` | P2 |
| 6.15 | 38 dead `.tsx` files | Screens/components imported by nothing: `screens/admin/SettingsShell.tsx`, 5 × `screens/ai/*`, `screens/auth/{AuthFormField,OneTimeCodeInput}.tsx`, `screens/feature/FeatureLayouts.tsx`, `screens/hr/StaffGap.tsx`, 4 × `screens/inventory/*`, 3 × `screens/parts/*`, 9 × `screens/public/**`, `screens/registry/{Customers,Vehicles}.tsx`, 3 × `screens/workshop/*`, `components/shell/CommandPalette.tsx`, `components/ui/{Breadcrumbs,GapCard,MapView,PipelineStrip}.tsx` | `app/src` import-graph sweep | P1 (P2 individually) |
| 6.16 | `data-testid` coverage | Only 2 of 62 shared components carry any `data-testid`. The in-flight `tests/component/testids.test.tsx` requires `page-header`, `data-table`, `state-loading`, `state-error`, `modal` — 4 red tests | `app/tests/component/testids.test.tsx` | P1 |
| 6.17 | Registry claims dataBacked for unbuilt screens | **36 registry entries claim `dataBacked: true` while owning no router component**, and **60 distinct screens still render `PendingScreen`** ("Designed, not yet rebuilt / queued for implementation"). 33 of the PendingScreen set are registered as `dataBacked: true`; 13 are `BLOCKED`. Examples: `F-070` `/vendor-supplier-portal`, `F-080` `/purchase-agent-tasks`, `F-090` `/technician-portal-dashboard` | `project-control/MASTER_REGISTRY.json` vs `app/src/routes/index.tsx` | **P1** |
| 6.18 | Registry regenerated counters disagree | Committed `STATUS.json` reported `orphanScreenFiles: 0`, `unregisteredDesigns: 0`; regenerating from the current tree yields **56 orphans and 1 unregistered design** (`PublicPortal.Marketplace`). `BLOCKERS.json` was committed with `open: 0`; regenerating yields **2 open** (BLK-009, BLK-010) | `project-control/{STATUS,BLOCKERS}.json` diff after `npm run registry` | **P1** |
| 6.19 | Registry coverage voids | `export: 0`, `print: 0`, `notifications: 0`, `audit: 0`, `approval: 0`, `visualTests: 0`, `performanceTest: 0`, `securityTests: 0` across all 441 capabilities; `tests.integration: 0` — the integration suite "was never written" per the project's own `TEST_STATUS.json` | `project-control/MASTER_REGISTRY.json`, `TEST_STATUS.json` | P1 |
| 6.20 | 8 RBAC module keys unrouted | `Observability`, `Data-Retention`, `Data-Subject-Requests`, `Blocked-Work`, `Reception-Queue`, `Brand-Identity`, `Technician-Portal-Job-Timer`, `Supervisor-Job-Timer-Approvals` — 2 are implemented but routed outside the audit's "gated route" notion; 6 are genuine module-vs-route gaps | `app/scripts/audit-unmapped-screens.mjs` | P2 |
| 6.21 | Test markers | `.only` = 0, `.todo` = 0, `xit`/`xdescribe` = 0. 9 conditional `.skip` guards, all viewport/environment gates — but `e2e/visual.spec.ts:11` needs `VISUAL=1` (screenshot sweep never runs by default) and `e2e/states.spec.ts:39` needs a live API (loading/error assertions never run against fixtures) | `app/e2e/*.spec.ts` | P2 |
| 6.22 | Design tokens / a11y / CSS | **Clean.** `check-tokens` 0 forbidden, 0 drift (3 inline literals within baseline); `check-a11y` 0 across 8 categories; `lint:css` clean (no physical-direction utilities); `lint:a11y` every aria-label goes through `t()` | `app npm run check-tokens/check-a11y/lint:css/lint:a11y` | — (clean) |
| 6.23 | Dead-code markers | **Clean.** `disabled={true}` = 0 (all 1,038 hits bound to real state), commented-out code blocks = 0, feature-flag-off branches = 0, empty `onX={() => {}}` = 0, `return []`/`null`/`{}` placeholders in non-test source = 0, `console.log` in source = 0 | `app/src` sweep | — (clean) |

---

## 7. L6 — Repository, git & process hygiene

| # | Section | Description | Evidence | Sev |
|---|---|---|---|---|
| 7.1 | No release SHA exists | The working tree carries **445 porcelain entries (169 modified, 276 untracked)** — 111 in `app/`, 35 in `server/`, 40 in `project/`, 31 in `audits/`. Untracked product code includes the app's auth/HTTP layer (`app/src/data/auth.ts`, `app/src/data/http/`). "No SHA on this tree is a release candidate yet" | `git status --porcelain`, `CUTOVER_EXECUTION_PACK.md` §2 | **P0** |
| 7.2 | 52 unmerged branches | `git branch --no-merged HEAD` → 52. Real work sits on `chore/shared-tree-2026-10-25` (+32), `sharedtree` (+21, migration tip 0142), `task/pr129-continuation` (+12), `worktree-docs-project-import` (+848), `feat/rbac-matrix` (+1685), `claude/ci-green-round2` (+1678). `claude/lfs-gitattributes-fix` (+1758) **claims RB-09 and RB-11 closed** — unmerged, and the gates say otherwise | `git branch --no-merged HEAD` | **P1** |
| 7.3 | Security-relevant unmerged branch | `task/mm08-notification-prefs` (+6) carries *"restore the staff write-deny on notification preferences and consent"* — a permission write-deny restore, unmerged | same | **P0** |
| 7.4 | Stale worktrees | 48 registered worktrees; **12 point at directories that no longer exist** (`_control`, `ci-green-fix`, `claims-baseline-wt`, `dazzling-boyd-a6cea2`, `docs-project-import`, `elegant-rubin-5478a8`, `festive-kalam-62e92c`, `happy-feynman-77a64f`, `lucid-shaw-df8ab7`, `nervous-bhabha-d77cd7`, `salis-buildcheck`, `site-claims-wt`). Each pins a branch, blocking deletion | `.git/worktrees/*` | P2 |
| 7.5 | Unregistered worktree dirs | 5 under `.fleet-worktrees/` are not registered: `check-main`, `verify-73154`, `verify-mm05`, `verify-originmain`, plus `mm02-register.patch` | `.fleet-worktrees/` | P2 |
| 7.6 | Repo divergence | 668 files compared unified vs slclne: 473 identical, **134 diverged**, 59 only-in-unified, 2 only-in-slclne; by tier 11 CRITICAL, 10 HIGH. CRITICAL divergences include `server/src/db/schema.ts`, `server/src/db/seed.ts`, `server/src/security/approvals.ts`, `server/drizzle/meta/_journal.json`, `app/src/data/rbac.ts` | `project-control/REPO_DIVERGENCE.json` | **P1** |
| 7.7 | Branch divergence unresolved | BLK-M02 (P1, OPEN): `main` and `feat/rbac-matrix` diverged in both directions — "146 divergent commits. Which tree is the MVP baseline is not derivable from repository evidence" | `project-control/mvp/MVP_BLOCKERS.json` | **P1** |
| 7.8 | Second-writer risk | BLK-M03 (P1, MITIGATED_NOT_CLOSED): a second writer stashed the whole tree mid-session. 2 git stashes still hold unreviewed work; keep `stash@{0}` until the AH1 stream is committed | same + `mvp/EXECUTION_STATUS.json` §standingRisks | P1 |
| 7.9 | Risk register | 7 open risks: R-02 (cannot push to remote), R-05 (shared-file contention across ten concurrent agents), R-06 (design bundle violates its own brand rules), R-07 (estimates assume no rework), R-10 (mock-to-API swap could silently change behaviour), R-11 (agents claiming completion without evidence), R-13 (release certification blocked on human sign-offs) | `project-control/RISK_REGISTER.json` | P1 |
| 7.10 | Defect ledger | 18 defects, **5 open**: DEF-013 (P3, Arabic review), DEF-091 (P2, CI dead), DEF-092 (P2, staging secrets), DEF-093 (P2, zod advisory), DEF-094 (P2, journal timestamps — fix claimed but absent, closeWhen empty) | `project-control/DEFECTS.json` | P1 |
| 7.11 | Risk of silent mock→API swap | R-10 is open and the 122-file in-flight wave includes exactly that swap (a second HTTP layer) — the risk is live, not theoretical | `RISK_REGISTER.json` + `app/src/data/http/` | **P1** |
| 7.12 | Docs marker density | 34 `docs/*.md` root files + 17 `project-control/mvp/*.md` carry open-work markers. Highest density: `SALIS_AUTO_EXECUTION_PLAN.md` (20), `step-templates-design.md` (17), `certification-report.md` (8), `MASTER_SRS.md` (7), `registry-audit.md` (6), `AI_PROJECT_HANDOFF.md` (6) | `docs/` sweep | P2 |
| 7.13 | Stale release prose | `docs/release-blockers.md` (2026-08-29) still says "12 of 14 gates pass" and cites 1,513 tests — the tree now has 441 capabilities and 6,054 app tests | `docs/release-blockers.md` | P2 |
| 7.14 | `scripts/` orphans | 11 scripts on disk with no npm script: `audit-unmapped-screens.mjs`, `build-doc-registries.mjs`, `check-registry-ratchet.mjs`, `compare-repos.mjs`, `docs-check.mjs`, `docs-registry.mjs`, `fidelity-audit.mjs`, `ios-ci-signing.mjs`, `mobile-audit.mjs`, `mobile-version.mjs`, `refresh-i18n-coverage.mjs` | `app/scripts/` | P2 |
| 7.15 | Marker boards not run | `audit-arabic`, `check-sw`, `check-bundle` are wired as npm scripts but never invoked by `npm run gates`; `docs-check.mjs` and `fidelity-audit.mjs` are not wired at all | `app/package.json` | P2 |
| 7.16 | `chat1.md`–`chat6.md` | 6 chat transcripts committed at the repo root — noise in the tree | `chats/` | P3 |

---

## 8. What is actually **clean**

Stated explicitly so the table is not read as "everything is broken":

- **No genuine source markers.** 44 keyword hits in `app/src` + 1 in `server/src`, every one a false positive (phone-format `XXX`, CRM task status "todo", the `ListTodo` icon, the legitimate HTML `placeholder=` attribute, and one doc comment that deliberately avoids TODO comments).
- **Row-level security is complete.** 278/278 tenant tables have `ENABLE` + `FORCE ROW LEVEL SECURITY`; 0 enable-without-force. (RLS is applied through dynamic `FOREACH` loops, so a naive grep understates it.)
- **Route permissions are complete.** 113/117 route files carry a permission check; the 4 without are `health.ts`, `public.ts`, `public-approval.ts`, `public-waiting-room.ts` — all intentionally public.
- **The contract package is clean.** 1,481 exports, **0** dead; no missing consumer; `packages/contract` typecheck and its 22 tests pass.
- **Government-access refusal is correct.** `GovAccessNotConfigured` is used consistently in 10 files; the commercial-registry port is wired into `routes/registration.ts` and refuses rather than returning a fabricated "verified".
- **Token / a11y / logical-CSS gates pass.** 0 forbidden colors, 0 drift, 0 axe violations across 8 categories, no physical-direction utilities, every aria-label through `t()`.
- **No dead-code markers.** No `disabled={true}`, no commented-out blocks, no feature-flag-off branches, no empty handlers, no placeholder returns, no `console.log`.
- **No `.only` / `.todo` / `xit`.** 9 conditional `.skip` guards only.
- **Git history is intact** enough to read: HEAD `19204a868`, `main` an ancestor, 5 commits ahead.

---

## 9. Critical path to a certifiable release

1. **Land or park the 122-file `app/` wave.** It is the root cause of 197 typecheck errors, 45 failing tests, and 3 of 4 failing gates. Start with `react-router-dom` → `react-router` (7 files), then wire-or-delete `app/src/data/http/`, then make the mock repository refuse writes per its own contract.
2. **Fix the migration gate.** Delete the 11 orphan `.sql` files (each is a stale duplicate), repair the `0103`/`0001` snapshot collision, and actually apply DEF-094's `when`-raise to 0137–0139.
3. **Reconcile the control files.** `RELEASE_GATES.json` (certifiable:false) vs `EXECUTION_STATUS.json` (certifiable) vs `P0_BLOCKERS.json` vs `BLOCKERS.json` (0 open) vs `STATUS.json` (0 orphans) disagree on five documents. Pick one generator and regenerate the rest.
4. **Restore automated verification.** GitHub Support ticket for DEF-091, or agree (OA-11/Q2) on what protects `main` instead — every commit currently gets no CI check.
5. **Close the go/no-go criteria.** Production host (OA-14) unlocks OA-15 (drill), G-2, G-6 and G-7; the CSP/`VITE_API_URL` pair (E-01/E-02) is what makes the deployed app able to call the API at all.
6. **Wire the unwired gates.** `audit-arabic`, `check-sw`, `check-bundle`, `check-registry-ratchet` into `npm run gates` — the Arabic gate is red and nothing runs it.
7. **Resolve the 52 unmerged branches** against a stated MVP baseline (BLK-M02), starting with `task/mm08-notification-prefs` (permission write-deny) and `claude/lfs-gitattributes-fix` (claims RB-09/RB-11 closed).

---

## 10. Not verified

| Item | Why |
|---|---|
| Server suite green/red | 6 declared dependencies unreadable — "The cloud file provider is not running" (OneDrive). 27 files / 2,375 tests passed; 273 files failed at import for that reason alone. Re-run on a hydrated checkout. |
| Server typecheck defects | Same cause; the only confirmed errors are in 3 untracked files (5.6–5.8). |
| `npm audit` / RB-09 | registry returned `ECONNRESET`. |
| `app/e2e/**` and `app/tests/e2e-live` | Playwright needs a running server; the 9 `.skip` guards are unverified as to what they hide. |
| `app npm run build` | Not run — writes `dist/`; `check-sw`/`check-bundle` failures above are consistent with a missing `dist/`. |
| 99 root-level `app/tests/*.test.tsx` | The full run covered all of them, but 17 untracked ones failed to import on the React Router 7 gap. |
| `docs/gov-access` open questions | Read as text; the answers themselves need the authorities and counsel. |
