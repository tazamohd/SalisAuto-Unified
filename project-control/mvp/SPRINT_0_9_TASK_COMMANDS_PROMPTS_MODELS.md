# SALIS MVP Sprints 0-9 - Task Commands, Prompts, Models

Created: 2026-10-07
Purpose: one-file execution queue for agents. The conductor observes; assigned workers execute. Every sprint packet must update `EXECUTION_STATUS.*`, `P0_BLOCKERS.*`, and this file before handing off.

## Global Loop Rule

Packet format: `TARGET / OWNER / FILES / COMMANDS / PROMPT / MODELS / TEST / BLOCKED / NEXT`.

Model rule: each task lists at least two model routes:
- Fast route: Claude Haiku 5.5 (`claude-haiku-5-5`) for inventory, formatting, log summarization, and queue updates.
- Strong route: Claude Sonnet 5.5 (`claude-sonnet-5-5`) for implementation and test work.
- Review route: Claude Opus 5.5 (`claude-opus-5-5`) for security/RLS, architecture, and release judgment.

Do not mark complete from prose. Complete only from source diff plus command evidence.

## Sprint 0 - Control, Truth, And Lane Safety

TARGET: Establish exact current state and prevent idle/overlap.
OWNER: `A00 Program Conductor`, `A01 Evidence Control`, `A00-observer`
FILES: `project-control/mvp/EXECUTION_STATUS.*`, `project-control/mvp/P0_BLOCKERS.*`, `project-control/mvp/AGENT_TASK_QUEUE_2026-10-07.md`, `project-control/RELEASE_GATES.json`
COMMANDS:
```powershell
git status -sb
node -e "JSON.parse(require('fs').readFileSync('project-control/mvp/EXECUTION_STATUS.json','utf8')); console.log('status ok')"
node -e "const g=require('./project-control/RELEASE_GATES.json'); console.log(g.summary)"
```
PROMPT:
```text
You are A00 Program Conductor. Read current status/control artifacts, identify dirty files and active P0 blockers, assign one owner per file family, and update the dashboard before any worker executes. Output OWNER / FILES / CHANGE / TEST / BLOCKED / NEXT.
```
MODELS: fast Claude Haiku 5.5 (`claude-haiku-5-5`); strong Claude Sonnet 5.5 (`claude-sonnet-5-5`); review Claude Opus 5.5 (`claude-opus-5-5`).
TEST: JSON parses; dashboard next task matches queue top item.
BLOCKED: unknown concurrent writers or untracked sensitive/key-shaped files.
NEXT: Trigger Sprint 1 RB-09 or Sprint 2 RB-11, whichever is unblocked.

## Sprint 1 - RB-09 Dependency Security

TARGET: Close or governance-except dependency security gate.
OWNER: `A02-RB09-security`, `A04 Frontend`, `A01 Evidence`
FILES: `app/package.json`, `app/package-lock.json`, `project-control/RELEASE_GATES.json`, `project-control/mvp/P0_BLOCKERS.*`
COMMANDS:
```powershell
npm audit --json --cache .\.npm-cache
npm run typecheck
npx vitest run tests/rbac-matrix.test.ts tests/unit/rbac.test.ts src/data/rbac.test.ts
node project-control\release-gates.mjs
```
PROMPT:
```text
You are A02 Dependency Security owner. Classify all remaining advisories by prod/dev, runtime/build, critical/high/moderate, and breaking-change risk. Do not force major upgrades blindly. Propose either a tested migration or a release-owner governance exception. Update P0 blockers and execution status.
```
MODELS: fast Claude Haiku 5.5 (`claude-haiku-5-5`); strong Claude Sonnet 5.5 (`claude-sonnet-5-5`); review Claude Opus 5.5 (`claude-opus-5-5`).
TEST: successful audit JSON, app typecheck, focused tests, regenerated gates.
BLOCKED: registry `ECONNRESET`, sandbox denial for Vitest/esbuild, or major upgrade requiring design review.
NEXT: If RB-09 closes or is excepted, trigger Sprint 2 server evidence.

## Sprint 2 - RB-11 And Server-Backed Gates

TARGET: Turn RB-11 and server-backed gates from UNCHECKABLE to PASS.
OWNER: `A03-RB11-db`, `A02 Security`, `A05 QA`
FILES: `server/drizzle/**`, `server/src/db/schema.ts`, `server/tests/**`, `project-control/RELEASE_GATES.json`
COMMANDS:
```powershell
npm run typecheck
npm run check-migrations
npx vitest run tests/account-deletion.test.ts
npx vitest run
node project-control\release-gates.mjs
```
PROMPT:
```text
You are A03 Database/RLS owner. Recover or provision a real PostgreSQL environment with owner/admin and non-superuser app roles. Verify migration 0084, account deletion, RLS, and server-backed release gates. Never use a superuser DATABASE_URL as passing evidence.
```
MODELS: fast Claude Haiku 5.5 (`claude-haiku-5-5`); strong Claude Sonnet 5.5 (`claude-sonnet-5-5`); review Claude Opus 5.5 (`claude-opus-5-5`).
TEST: check-migrations PASS; focused account deletion PASS; full server suite or deterministic shards PASS; release gates regenerated.
BLOCKED: missing valid DB credentials, Docker unavailable, or pg client missing.
NEXT: Trigger Sprint 3 golden-path reconciliation.

## Sprint 3 - RB-03 Golden Path Reconciliation

TARGET: One current golden-path truth, no contradictory artifacts.
OWNER: `A05-RB03-qa`, `A04 Frontend`, `A01 Evidence`
FILES: `project-control/GOLDEN_PATHS.json`, `project-control/STATUS.json`, `project-control/RELEASE_GATES.json`, `app/e2e/**`, Playwright configs
COMMANDS:
```powershell
npm run golden
npx playwright test --workers=1
node project-control\release-gates.mjs
```
PROMPT:
```text
You are A05 QA owner. Reconcile RB-03 from a single quiet golden-path run. If the runner cannot report, classify the runner defect separately and do not reuse stale generated pass counts. Regenerate only from the command output you produce.
```
MODELS: fast Claude Haiku 5.5 (`claude-haiku-5-5`); strong Claude Sonnet 5.5 (`claude-sonnet-5-5`); review Claude Opus 5.5 (`claude-opus-5-5`).
TEST: current golden-path command output; regenerated artifacts agree.
BLOCKED: Playwright report crash, browser install/runtime failure, resource-sensitive specs.
NEXT: Trigger Sprint 4 MVP scope freeze.

## Sprint 4 - MVP Scope Freeze And Ownership Convergence

TARGET: Freeze MVP rows and reduce ownership drift without feature rewrites.
OWNER: `A00`, `A01`, `A04`
FILES: `project-control/mvp/MVP_CAPABILITY_MATRIX.*`, `project-control/mvp/COMPLETE_EXECUTION_PLAN_2026-10-06.md`, registry/docs sources
COMMANDS:
```powershell
node tools/docs/generate.mjs
npm run registry --prefix app
npm run gates --prefix app
```
PROMPT:
```text
You are A01 Evidence Control. Reconcile MVP matrix counts, ownership metadata, and generated docs from current source. Metadata-only changes must not alter route/API behavior. Record exact count changes and evidence paths.
```
MODELS: fast Claude Haiku 5.5 (`claude-haiku-5-5`); strong Claude Sonnet 5.5 (`claude-sonnet-5-5`); review Claude Opus 5.5 (`claude-opus-5-5`).
TEST: registry/gates PASS; docs generation clean; no behavior files changed unless assigned.
BLOCKED: source/generator drift or concurrent writers.
NEXT: Trigger Sprint 5 platform primitives.

## Sprint 5 - Platform Primitives

TARGET: Organization/person/customer relationship primitives, tenant safe.
OWNER: `A03 Backend`, `A02 Security`
FILES: `server/drizzle/**`, `server/src/db/schema.ts`, `packages/contract/**`, `server/tests/**`
COMMANDS:
```powershell
npm run typecheck --prefix server
npm run check-migrations --prefix server
npx vitest run tests/isolation.test.ts tests/customer-self-scope.test.ts
```
PROMPT:
```text
You are A03 Platform Foundations owner. Implement only reviewed primitives: organization type/verification, person bridge, customer/party relationships, service journey/cross-system references, and consent grants. Preserve RLS and backward compatibility.
```
MODELS: fast Claude Haiku 5.5 (`claude-haiku-5-5`) for inventory; strong Claude Sonnet 5.5 (`claude-sonnet-5-5`) for implementation; review Claude Opus 5.5 (`claude-opus-5-5`) for RLS review.
TEST: migration check; isolation/customer self-scope; path-matched API tests.
BLOCKED: unresolved RLS design, missing product decision, migration collision.
NEXT: Trigger Sprint 6 customer/garage certification.

## Sprint 6 - Customer And Garage Certification

TARGET: GP-MVP-01 and GP-MVP-02 with real data.
OWNER: `A04 Frontend`, `A03 Backend`, `A05 QA`
FILES: `app/src/screens/**`, `app/e2e/**`, `server/src/routes/**`, `server/tests/**`
COMMANDS:
```powershell
npm run typecheck --prefix app
npm test --prefix app -- --run
npm test --prefix server
npm run golden --prefix app
```
PROMPT:
```text
You are Customer/Garage certification owner. Certify account registration, OTP, vehicle, booking, estimate approval, inspection, job card, repair, QC, invoice, payment, and service history with real persisted data. Do not hide backend gaps with fixture state.
```
MODELS: fast Claude Haiku 5.5 (`claude-haiku-5-5`) for test triage; strong Claude Sonnet 5.5 (`claude-sonnet-5-5`) for implementation; review Claude Opus 5.5 (`claude-opus-5-5`) for security review.
TEST: app/server focused tests; GP-MVP-01/02 desktop/mobile/Arabic evidence.
BLOCKED: provider credentials, broken runner, missing persistence/API.
NEXT: Trigger Sprint 7 supplier/ERP certification.

## Sprint 7 - Supplier Network And ERP Certification

TARGET: GP-MVP-03 and finance/inventory integrity.
OWNER: `A03 Backend`, `A04 Frontend`, `A05 QA`, `A10 Finance`
FILES: procurement/inventory/finance routes, screens, contracts, tests
COMMANDS:
```powershell
npm test --prefix server -- parts-network supplier-bills inventory finance
npm run golden --prefix app
node project-control\release-gates.mjs
```
PROMPT:
```text
You are Supplier/ERP certification owner. Certify supplier onboarding, RFQ, quote, PO/SO, delivery, goods receipt, inventory movement, supplier bill, AP, customer invoice, payment, refund, VAT/ZATCA mock behavior. Prove tenant separation between buyer and seller.
```
MODELS: fast Claude Haiku 5.5 (`claude-haiku-5-5`); strong Claude Sonnet 5.5 (`claude-sonnet-5-5`); review Claude Opus 5.5 (`claude-opus-5-5`) for finance/security review.
TEST: supplier/inventory/finance suites; GP-MVP-03 two-tenant evidence.
BLOCKED: unbalanced ledger, orphan stock movement, missing provider mode.
NEXT: Trigger Sprint 8 integrations/ops.

## Sprint 8 - Integrations, Ops, Security Evidence

TARGET: Honest integration states, observability, backup/restore, red-team evidence.
OWNER: `A06 DevOps`, `A02 Security`, `A11 Provider Intake`
FILES: `server/src/integrations/**`, `server/scripts/**`, `project-control/mvp/INTEGRATION_READINESS.*`, ops/security docs
COMMANDS:
```powershell
npm run ops:restore-drill --prefix server
npm test --prefix server -- security isolation backup
node project-control\release-gates.mjs
```
PROMPT:
```text
You are Ops/Security/Provider owner. Record every provider as unconfigured/mock/sandbox/live with credential, webhook, retry, idempotency, and evidence status. Run restore/security evidence where environment allows. Never mark live without proof.
```
MODELS: fast Claude Haiku 5.5 (`claude-haiku-5-5`) for register fill; strong Claude Sonnet 5.5 (`claude-sonnet-5-5`) for ops implementation; review Claude Opus 5.5 (`claude-opus-5-5`) for security/ops review.
TEST: restore drill, security negative tests, diagnostics endpoints, release gates.
BLOCKED: credentials, PG_BIN, cloud account, legal/vendor approvals.
NEXT: Trigger Sprint 9 pilot/go-no-go readiness.

## Sprint 9 - Business, Pilot, And Production Decision

TARGET: Pilot readiness package and evidence-based go/no-go.
OWNER: `A00`, `A07 Legal`, `A08 Ops`, `A09 Marketing`, `A10 Finance`, `A05 QA`
FILES: pilot package, legal/commercial workpacks, support/training docs, marketing assets, release certification
COMMANDS:
```powershell
node project-control\release-gates.mjs
npm run gates --prefix app
npm run typecheck --prefix app
npm run typecheck --prefix server
```
PROMPT:
```text
You are Pilot/Go-No-Go owner. Assemble support, onboarding, training, legal/commercial, pricing, marketing, analytics, staging, defect, and release evidence. Keep legal/tax items review-required. Do not certify production unless all gates and pilot evidence are current.
```
MODELS: fast Claude Haiku 5.5 (`claude-haiku-5-5`) for checklist/status; strong Claude Sonnet 5.5 (`claude-sonnet-5-5`) for package assembly; review Claude Opus 5.5 (`claude-opus-5-5`) for final risk/governance review.
TEST: complete release gates; pilot readiness checklist; no open P0/P1; evidence links current.
BLOCKED: legal/business owner approval, provider live evidence, staging environment.
NEXT: If go, freeze launch release; if no-go, generate defect queue and loop back to Sprint 0.

