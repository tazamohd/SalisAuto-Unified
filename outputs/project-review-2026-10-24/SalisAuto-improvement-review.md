# Code review: SalisAuto-Unified

## Summary

**Outcome: needs_human — partial read-only review completed; remediation and full validation remain outstanding.** The inspected areas have strong foundations, but need work before their declared controls can be treated as dependable release assurance. The most valuable improvements are tenant-aware regulated integration selection, policy-backed identity verification before erasure, stronger database audit invariants, and CI that actually enforces the repository's stated gates.

Counts: **0 critical, 14 important, 0 nits.** No critical finding is asserted because this review did not establish an actual cross-tenant disclosure, unauthorized deletion, production outage, or failed payment execution. That is not a security clearance.

Reviewed on 24 October 2026. Six independent areas were assigned. Representative reviews of contracts/database evolution, delivery/operations, and regulated integrations completed. Architecture/business logic, security/tenant isolation, and frontend UX/accessibility reviews were blocked by device access failures. This is not an exhaustive audit of every file or a visual assessment of the app.

## Important findings

### 1. Scope official government adapter selection to each tenant

**Evidence:** `server/src/gov/adapters/registry.ts:31–68,85–117` stores document and identity adapters in global maps without organization-aware selection. Availability checks in `server/src/routes/document-verification.ts:115–126` and `server/src/routes/erasure-requests.ts:282–291` depend on whether `gov_api` is globally registered. However, the catalog declares these integrations tenant-scoped in `packages/contract/src/entities/integration-center.ts:247–264`, and integration records are loaded by `orgId` in `server/src/integrations/center/service.ts:172–205`.

**Impact:** Once a real adapter is registered, it can appear available to tenants without eligible configuration unless each adapter independently supplies the missing checks. This is a future integration-boundary risk, not proof of current data disclosure.

**Fix:** Resolve adapters and availability using the caller organization and its Integration Center configuration/status. Fail closed with `GovAccessNotConfigured` for ineligible or unconfigured tenants. Keep all authority calls behind the existing ports.

### 2. Approve and encode the identity-evidence standard before irreversible erasure

**Evidence:** `server/src/gov/adapters/manual-identity-verifier.ts:40–67` accepts a nonblank note as a successful manual outcome. `server/src/routes/erasure-requests.ts:498–504` records it, and `:580–600` allows execution once `identityVerifiedAt` is set. `docs/gov-access/identity-verification.md:42–59` records unresolved decisions about acceptable evidence, independent approval, and waiting periods.

**Impact:** An inadequately evidenced staff assertion can satisfy an identity prerequisite for irreversible cross-branch erasure. Existing permissions and verification checks were not proven bypassable; the problem is the unresolved evidence standard those checks accept.

**Fix:** Obtain counsel/product decisions on permitted evidence and approval requirements. Encode structured evidence references, separate approval, and any approved cooling-off period, or explicitly prevent a manual outcome from satisfying execution until an approved process exists. Preserve manual versus official provenance. This is a policy-backed behavior change, not a cosmetic refactor.

### 3. Give driver verification and expiry one canonical owner

**Evidence:** `server/src/routes/document-verification.ts:195–200` resolves a driver document's `subjectId` against `customers`, whereas the driver master used for licence/iqama expiry is separate. `docs/gov-access/vehicle-driver-documents.md:100–119` explicitly describes this mismatch and notes the two records need not describe the same person.

**Impact:** A future official result could correctly verify one stored subject while users interpret it as validating another driver's expiry record.

**Fix:** Choose the canonical driver record, map/backfill existing documents and verification provenance, and enforce that document identity, verification, and expiry refer to the same person before introducing an official adapter.

### 4. Correct sales-target RLS policy expressions

**Evidence:** `server/drizzle/0122_sales_targets.sql:51–73` uses bare `app_scope()`, `app_org()`, and `app_branch()` calls, such as `USING (app_scope() = 'platform' OR org_id = app_org())`. `server/tests/rls-initplan.test.ts:27–46` rejects non-subquery calls in deployed policies; its header explains the previously measured per-row performance regression.

**Impact:** Static inspection predicts a failure of that policy test when 0122 is applied, and avoidable per-row evaluation of session-context functions. Neither the failure nor performance was reproduced in this review.

**Fix:** In an authorized follow-up migration, replace these expressions with scalar subqueries such as `(SELECT app_scope())` and `(SELECT app_org())`. Follow the assigned migration-number range, journal/snapshot process, and run the PostgreSQL-backed regression test.

### 5. Enforce OTP-to-consent chronology in the database

**Evidence:** `server/drizzle/0120_repair_authorization.sql:200–209` states that consent cannot predate OTP verification, but its CHECK only requires `otp_verified_at IS NOT NULL`; it does not compare timestamps. The normal route records consent after checking OTP presence in `server/src/routes/repair-cases.ts:544–555`.

**Impact:** Alternate writers can persist an internally contradictory consent audit trail despite the documented invariant. This is a database backstop gap, not a claim that the inspected route currently creates reversed timestamps.

**Fix:** Preserve OTP presence and attribution requirements, and additionally require each present consent timestamp to be greater than or equal to `otp_verified_at`. Test invalid earlier timestamps and valid equal/later values directly against PostgreSQL.

### 6. Require both an actor and time for tool-request decisions

**Evidence:** `server/drizzle/0117_tool_requests_and_service.sql:103–115` allows nullable `decided_by`; the decision CHECK requires a time for non-pending rows but not a decider, despite the statement that both must exist together. The normal route supplies both in `server/src/routes/workshop-tools.ts:592–600`.

**Impact:** Imports, operational corrections, alternate writers, or future route defects can persist decisions without an accountable actor.

**Fix:** Require both fields null for pending requests and both non-null for decided statuses, subject to the approved status model. Add direct-database invalid-write tests rather than relying only on route behavior.

### 7. Make CI enforce the frontend gates and coverage floors

**Evidence:** `app/vitest.config.ts:49–77` declares coverage thresholds, including critical RBAC/money helpers, and `app/package.json:26` exposes a coverage command. `.github/workflows/ci.yml:52–53` runs ordinary tests rather than coverage. The mandatory `gates` command in `app/package.json:23` also includes assertion expansion, `check-i18n`, `check-a11y`, and `check-permissions`, which are absent from the explicit build-job commands at `.github/workflows/ci.yml:46–135`. The workflow's source-a11y claim at `:297` does not match those invocations.

**Impact:** CI can remain green despite coverage below stated thresholds, untranslated content, static accessibility violations, policy drift, or stale generated smoke assertions.

**Fix:** Run coverage with threshold enforcement and the complete gate set. Give generators a check-only mode so CI detects drift rather than silently repairing files. Require the relevant jobs in branch/release protection; actual protection settings were not inspected.

### 8. Build the deploy candidate before migrating its database

**Evidence:** `deploy/staging/deploy.sh:56–67` runs the guarded migrator before `docker compose ... up -d --build` at `:70`. The workflow replaces staged source at `.github/workflows/deploy-api-staging.yml:178–185`; the inspected path does not roll back a successful migration when the subsequent image build fails.

**Impact:** A failed build can leave the old API on an advanced schema. Whether that produces an outage depends on migration compatibility, which was not assessed.

**Fix:** Build, validate, and tag the candidate first; migrate immediately before rollout. Define and test backward-compatible expand/contract migrations and a recovery procedure for mixed-version intervals. Do not assume image rollback also reverses a database migration.

### 9. Repair the advertised backup-record command

**Evidence:** `server/package.json:24` maps `ops:record-backup` to `tsx scripts/record-backup-run.ts`. The delivery reviewer found that target absent; `server/scripts/backup-restore-drill.ts` exists instead.

**Impact:** The advertised command cannot produce its intended record and would fail with a missing module.

**Fix:** Implement the intended recorder using the existing operational record design, or remove the stale alias and document the actual supported procedure. Add a lightweight check that script targets exist. Reconfirm absence locally when device access returns.

### 10. Give the shared contract its own executable quality gates

**Evidence:** `packages/contract/package.json:1–21` has no `scripts` object, despite `AGENTS.md:25` requiring package-local typecheck and tests. The contract reviewer found no first-party test/spec files in the package tree. Its stated purpose is one shared definition for API types, server guards, and form validation.

**Impact:** The mandated commands are not defined, and schema/refinement/rule regressions rely on incidental downstream coverage.

**Fix:** Add package-local typecheck and test commands using already available repository tooling, without adding dependencies under the current rules. Cover strict object parsing, cross-field refinements, boundary values, enums, and exported pure rules, and run the commands in CI. Select the execution arrangement explicitly because this repository has no root npm workspace.

### 11. Stop hand-copying workshop contract vocabulary

**Evidence:** `app/src/screens/workshop/stages.ts:3–8,19–33` explicitly mirrors the stage vocabulary instead of using the contract. Authoritative values/transitions are in `packages/contract/src/entities/jobCard.ts:31–54`. The existing alias is available in `app/tsconfig.json:23–26` and `app/vite.config.ts:9–14`.

**Impact:** The client can continue using outdated vocabulary after a contract change, surfacing late server rejections rather than a compile-time mismatch.

**Fix:** Import shared stage values/types through the existing alias or a browser-safe contract export. Keep display labels localized in the frontend, and test stage/transition agreement.

### 12. Make restoration assurance a release-blocking signal

**Evidence:** `docs/29_OPERATIONS_DEVOPS/BACKUP_RESTORE_DRILL.md:122–124` requires a production or production-restored-staging drill at least every 30 days and distinguishes that from CI's seeded database drill. `project-control/release-gates.mjs:996–999,1077–1080` makes the same distinction. However, `.github/workflows/ci.yml:732–736` runs report-only release gates, and `:772–779` does not enforce RB-12. The record uses a local source label in `project-control/BACKUP_RESTORE_DRILL.json:4`; that label alone does not establish its environment classification.

**Impact:** A stale/missing/failed or inappropriate drill can be reported without blocking release. This does not prove production backups are unusable.

**Fix:** Require a valid RB-12 PASS at the actual release boundary, with reviewed source/environment classification. Separately authorize and perform the appropriate restore drill and alert on stale evidence. Do not run destructive production restoration from ordinary PR CI.

### 13. Distinguish locally configured payment credentials from verified live readiness

**Evidence:** `server/src/integrations/center/adapters.ts:164–187` reports `{ ok: true, mode: 'live' }` based on a configured Moyasar gateway. The prefix check at `:52–57` treats unrecognized prefixes as a live assertion, while `server/src/integrations/center/port.ts:23–29` says health checks do not contact providers. The contract describes live as passing live-mode health validation in `packages/contract/src/entities/integration-center.ts:19–23,92–109`.

**Impact:** Malformed, revoked, or wrong-environment credentials can look live before provider validation. This is a readiness-label problem, not a fabricated completed payment.

**Fix:** Represent local configuration separately from provider-verified readiness. Only promote to verified live status through an explicitly approved, documented non-chargeable validation mechanism if one exists. Do not guess an endpoint or signing scheme.

### 14. Reconcile the documented shared government integration store

**Evidence:** `docs/gov-access/REGISTER.md:10` and `docs/gov-access/integration-center.md:90–101` direct authority work to reuse `integrations`/`integration_events`. But Mojaz, Najm, and Taqdeer open-question documents still describe the absence of `gov_integrations`/GV-01 as a prerequisite blocker: `docs/gov-access/mojaz-inspection-records.md:37–40`, `docs/gov-access/najm-accident-reports.md:27–40`, and `docs/gov-access/taqdeer-damage-estimates.md:26–34`. The repository instructions supplied for this review also require `gov_integrations` reuse.

**Impact:** Future implementation tasks receive contradictory source-of-truth directions and can either stop unnecessarily or create a duplicate configuration store.

**Fix:** Have the repository owner resolve the canonical storage decision, then update the instructions, register, and open-question documents consistently. Do not silently override the existing government-access rule. Document tenant-aware adapter gating as a separate remaining requirement. No register or authority document was edited in this read-only task.

## What's good

1. Reviewed routes validate external bodies through shared Zod schemas and use `requirePermission`/`withTenant`; most sampled recent RLS policies use the intended scalar-subquery style. This is a useful base to preserve, not a reason to rewrite the backend.
2. Migration files/journal were found contiguous through 0122 with a tip snapshot; server tests fail explicitly when PostgreSQL is unavailable. Readiness, live-API CI, guarded backup checks, healthchecks, and rollback image tags are substantive existing controls.
3. Sampled unconfigured official authority paths fail closed with localized errors; manual/official provenance and mock payment labels are distinct; ZATCA separates acceptance, rejection, and retry outcomes rather than inventing verified success.

## Suggested order of work

**First — prevent unsafe readiness assumptions:** settle erasure identity policy; make government adapter availability tenant-aware; reconcile driver provenance; distinguish configured payment state from verified live state. Do this before enabling real authority integrations.

**Next — make the feedback loop trustworthy:** repair missing contract commands, add contract boundary tests, enforce frontend coverage and omitted CI checks, and fix the RLS policy regression. A green build should mean the checks your instructions promise actually ran.

**Then — strengthen audit integrity and remove drift:** add database actor/time and consent-chronology constraints with direct-write tests; replace copied workshop stage vocabulary; reconcile government-access documentation and instructions.

**Before wider production rollout:** build candidates before migration, test mixed-version recovery, repair the backup command, and make approved restoration evidence release-blocking. Complete the architecture, security, and frontend reviews that were blocked here.

Keep these as small, separately scoped tasks. For each, require exact changed files, raw command results, and explicit unverified items. No dependencies, migrations, scheduling, endpoint calls, or code changes are authorized by this advisory report itself.

## Coverage

- **Section A (naming & functions):** incomplete; the architecture and frontend source reviews were blocked. No naming/size clearance is claimed.
- **Section B (comments & formatting):** findings 5, 6, 7, 13, and 14 identify invariant/documentation/control mismatches; cosmetic formatting was not comprehensively reviewed.
- **Section C (SOLID):** findings 1 and 3 concern integration/context boundaries and canonical record ownership; broader architecture review remains incomplete.
- **Section D (DRY/KISS/YAGNI):** finding 11 identifies duplicated contract knowledge; broader duplication/complexity analysis remains incomplete.
- **Section E (AI failure modes):** findings 7, 9, 10, and 13 identify unenforced claimed controls, a missing implementation, absent test commands, and readiness overstatement. Database invariants in findings 4–6 were examined statically. No comprehensive production fake-data or exception-swallowing clearance is claimed.

## Commands attempted and actual results

| Command / operation | Result |
|---|---|
| Initial `git status --short`, branch and directory discovery | Terminal job reported exit 0 but delivered no output. Repository status/branch were therefore not established. A reviewer separately encountered Git's dubious-ownership guard; no Git configuration was changed. |
| `node .agents/skills/debate-review/scripts/review-pr.mjs --local` | Failed: the shell session disappeared on the bound device; no two-reviewer result was available. |
| In `app/`: `npm run typecheck`; `npm test -- --maxWorkers=2` | Both were submitted in one validation job, but its shell session disappeared. No command-level completion output or pass is available. |
| In `server/`: `npm run typecheck`; in `packages/contract/`: `npm run typecheck`; `npm test` | Submitted in one validation job, which was lost with its shell session. No completed result is available. Static package inspection separately establishes that the contract scripts are absent. |
| `app/`: `npm run gates` | Not run: it invokes generators that write registry/documents and smoke assertion source. The review was deliberately read-only. |
| `server/`: `npm test` | Not run: PostgreSQL integration suites share/reset database state; a dedicated safe test database was not established. Database availability and test success are not verified. |
| Parallel six-area review and synthesis | Completed with three substantive representative area reviews and three blocked areas. Findings above are source/configuration evidence, not reproduced runtime failures. |

No dependency installation, build, snapshot generation, migration, deployment, backup/restore, government/payment endpoint call, or Git add/commit/push was performed.

## Files changed and remaining verification

**Project source/configuration changes: none.** This report is the only intended deliverable. Government-access register updates are deferred recommendations, not edits; the sampled integration review reported no new unregistered authority.

Remaining verification includes all required successful gate/typecheck/test output, actual PostgreSQL constraint/RLS behavior, deployed adapter configuration, branch/release protection, staging recovery, approved production-restoration evidence, and visual/browser/RTL/accessibility testing. Device access must be restored to finish the blocked reviews. Do not treat the lack of additional findings as proof those areas are clean.
