# SALIS MVP Job Owner Task Categories - 2026-10-07

Purpose: split all related and anytime jobs by owner so the conductor can dispatch idle agents quickly without mixing critical-path work, read-only work, and blocked work.

Source files:

- `project-control/mvp/AGENT_TASK_QUEUE_2026-10-07.md`
- `project-control/mvp/SPRINT_0_9_TASK_COMMANDS_PROMPTS_MODELS.md`
- `project-control/mvp/EXECUTION_STATUS.json`
- `project-control/mvp/P0_BLOCKERS.md`

## Dispatch Lanes

### Lane A - Critical Release Path

Run first when unblocked:

1. `T-RB09-01` - dependency security decision.
2. `T-RB11-01` - DB/server evidence.
3. `T-RB03-01` - golden-path reconciliation.
4. Sprint 4 - MVP scope freeze, only after current P0 evidence stops shifting.
5. Sprint 5-9 - product certification, integrations, ops, pilot/go-no-go.

### Lane B - Anytime / Parallel

Run when critical work is blocked or waiting:

1. `T-OBS-01` - dashboard discipline.
2. `T-MS-01` - Microsoft subscription utilization.
3. Phase 5 read-only integration register.
4. Evidence packaging and status hygiene.
5. Provider inventory where no credentials are needed.

### Lane C - Blocked / Needs External Input

Do not burn execution tokens until the missing input exists:

1. DB owner/app credentials or isolated PostgreSQL.
2. Microsoft subscription plan details or connector access.
3. Provider credentials and legal/vendor approvals.
4. Usage-limit or sandbox permission for blocked test commands.

## Owner Matrix

| Owner | Lane | Primary Jobs | Files / Areas | Blocked By | Next Trigger |
| --- | --- | --- | --- | --- | --- |
| `A00 Program Conductor` | Anytime + control | Owns loop, dispatch, one-writer rules, final go/no-go sequencing | `project-control/mvp/*`, `project-control/RELEASE_GATES.json` | concurrent writers, stale dashboards | Assign next unblocked owner after each packet |
| `A00-observer` | Anytime | `T-OBS-01` dashboard discipline, JSON/Markdown alignment | `AGENT_TASK_QUEUE_*`, `EXECUTION_STATUS.*`, `P0_BLOCKERS.*`, day status | none | Update dashboards, then notify conductor |
| `A01 Evidence Control` | Critical support + anytime | Evidence hygiene, MVP matrix, docs/gate alignment, artifact contradiction audit | MVP matrices, generated docs, registry/status files | source/generator drift, stale reports | Release claims only after current evidence |
| `A02-RB09-security` | Critical | `T-RB09-01`, dependency advisory classification, governance exception or migration plan | `app/package*.json`, release gates, blockers | registry/network, sandbox Vitest denial, breaking majors | Close/except RB-09, then trigger DB/golden path work |
| `A02 Security` | Critical support | RLS/security review for DB, platform primitives, ops/security evidence | `server/src/auth/**`, RLS tests, security docs | missing DB roles, unresolved RLS design | Approve or block release/security claims |
| `A03-RB11-db` | Critical | `T-RB11-01`, isolated DB/credentials, account deletion and server-backed gates | `server/drizzle/**`, `server/src/db/schema.ts`, server tests | missing PostgreSQL credentials, Docker unavailable | Make RB-11/server gates PASS or concrete blocked |
| `A03 Backend` | Critical later | Platform primitives, supplier/ERP backend, provider routes, persistence | `server/src/routes/**`, `packages/contract/**`, migrations | RLS design, migration collision, missing product decision | Hand frontend/QA tested API contracts |
| `A04 Frontend` | Critical later + support | UI certification, route/screen fixes, frontend test support for RB-09/RB-03 | `app/src/**`, `app/e2e/**`, app tests | backend gaps, runner instability, major framework migration | Hand QA runnable flows |
| `A05-RB03-qa` | Critical | `T-RB03-01`, one current golden-path truth | `GOLDEN_PATHS.json`, `STATUS.json`, Playwright/e2e | broken runner, browser/runtime failure, resource-sensitive specs | Regenerate artifacts from one quiet run |
| `A05 QA` | Critical later | Certification evidence for customer, garage, supplier, pilot | e2e suites, release certification docs | unstable env, incomplete flows | Promote sprint to next lane only from tests |
| `A06 DevOps` | Critical later + blocked | Restore drill, staging/ops, diagnostics, environment readiness | ops scripts, restore scripts, CI/deploy docs | PG_BIN, cloud account, Docker/env gaps | Provide ops evidence for Sprint 8/9 |
| `A07 Legal` | Anytime until review | Legal/commercial workpacks, privacy/compliance review-required items | legal docs, contracts, policy docs | human legal approval | Mark review-required, never self-certify legal |
| `A08 Ops` | Anytime + later critical | Support, onboarding, training, pilot operations | support/training docs, pilot package | business owner approval, support staffing | Feed Sprint 9 pilot readiness |
| `A09 Marketing` | Anytime | Launch copy, sales/marketing readiness, assets | marketing docs/assets | brand/business approval | Feed Sprint 9 package |
| `A10 Finance` | Critical later | Supplier/ERP finance integrity, VAT/ZATCA mock behavior, pricing | finance routes/tests/docs, ledger evidence | unbalanced ledger, tax/legal approval | Approve finance evidence for Sprint 7/9 |
| `A11 API/Subscription/Provider Intake` | Anytime + unblocker | `T-MS-01`, provider register, credential status, Microsoft/Azure leverage | Microsoft plan, integration readiness docs, provider docs | no subscription details, missing credentials | If Azure exists, trigger `A03-RB11-db`; if SharePoint exists, trigger evidence vault |

## Owner Level, Time, And Cost Estimate

These are planning estimates, not invoices and not vendor price guarantees. They help the conductor choose the cheapest capable route per hour. Verify live API/provider pricing before committing paid spend.

Cost bands:

- `L1 Fast`: inventory, formatting, queue sync, simple audit. Estimated planning cost: `$2-8/hour`.
- `L2 Standard`: normal implementation, test triage, docs/evidence work. Estimated planning cost: `$8-25/hour`.
- `L3 Senior`: security, RLS, migrations, architecture, release judgment. Estimated planning cost: `$25-75/hour`.
- `L4 Specialist`: legal/finance/security/governance final review. Estimated planning cost: `$75-150/hour`.

| Owner | Level | Suggested Route | Time Now | Time Full Sprint | Cost / Hour | Rough Current Task Budget | Notes |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| `A00 Program Conductor` | L3 Senior | `gpt-6.1-sol`; fast checks on `gpt-6-luna` | 1-2h | 6-10h | `$25-75` | `$25-150` | Keep orchestration tight; avoid doing worker jobs directly. |
| `A00-observer` | L1 Fast | `gpt-6-luna` or Ruflo `haiku` | 0.5-1h per cycle | 4-8h | `$2-8` | `$1-8` per sync | Run after every material worker result. |
| `A01 Evidence Control` | L2 Standard | `gpt-6-luna` first, `gpt-6.1-sol` for contradictions | 1-3h | 8-16h | `$8-25` | `$8-75` | Good anytime lane when critical work waits. |
| `A02-RB09-security` | L3 Senior | `gpt-6.1-sol` or Ruflo `sonnet` | 2-5h | 8-20h if migrations begin | `$25-75` | `$50-375` | Current task is decision/classification; migrations are separate budgets. |
| `A02 Security` | L3/L4 Senior-Specialist | `gpt-6.1-sol`; `gpt-6-astra` only for final risk | 1-3h review | 8-18h | `$25-150` | `$25-450` | Use for RLS/security approvals, not routine formatting. |
| `A03-RB11-db` | L3 Senior | `gpt-6.1-sol` or Ruflo `sonnet` | 2-6h if DB access exists | 10-24h | `$25-75` | `$50-450` | If DB credentials remain missing, stop after blocker packet. |
| `A03 Backend` | L3 Senior | `gpt-6.1-sol`; `gpt-6-astra` for hard RLS | 0-2h now | 20-60h for later sprints | `$25-75` | `$0-150` now | Do not start feature backend work until P0 lane stabilizes. |
| `A04 Frontend` | L2/L3 Standard-Senior | `gpt-6.1-sol`; fast inventory on `gpt-6-luna` | 1-3h support | 20-60h for certification/migrations | `$8-75` | `$8-225` | Frontend major migrations need RB-09 approval first. |
| `A05-RB03-qa` | L2/L3 Standard-Senior | `gpt-6-luna` for audit, `gpt-6.1-sol` for runner repair | 2-6h | 12-30h | `$8-75` | `$16-450` | Biggest risk is wasting time on stale golden-path artifacts. |
| `A05 QA` | L2 Standard | `gpt-6-luna` for triage, `gpt-6.1-sol` for fixes | 0-2h now | 20-50h | `$8-25` | `$0-50` now | Later certification expands after RB-03/RB-11. |
| `A06 DevOps` | L3 Senior | `gpt-6.1-sol` | 1-3h checklist | 12-30h | `$25-75` | `$25-225` | Real restore/staging work may wait on PG_BIN/cloud/Docker. |
| `A07 Legal` | L4 Specialist | Human/legal review plus `gpt-6.1-sol` summary | 1-2h draft | 6-15h | `$75-150` | `$75-300` | AI can prepare; human must approve. |
| `A08 Ops` | L2 Standard | `gpt-6-luna` or `gpt-6.1-sol` | 1-3h | 8-20h | `$8-25` | `$8-75` | Good anytime documentation lane. |
| `A09 Marketing` | L1/L2 Fast-Standard | `gpt-6-luna` first | 1-3h | 8-20h | `$2-25` | `$2-75` | Wait for scope freeze before final launch copy. |
| `A10 Finance` | L4 Specialist | `gpt-6.1-sol`; specialist/human finance review | 1-3h inventory | 12-30h | `$75-150` | `$75-450` | VAT/ZATCA and ledger claims need evidence and review. |
| `A11 API/Subscription/Provider Intake` | L1/L2 Fast-Standard | `gpt-6-luna` or Ruflo `haiku`; `gpt-6.1-sol` for mapping | 1-2h | 6-12h | `$2-25` | `$2-50` | Anytime lane; can unblock Azure DB/evidence vault. |

## Current Budget Priority

Spend first:

1. `A00-observer`: 0.5-1h to keep dashboards accurate.
2. `A11`: 1-2h to verify Microsoft/Azure leverage.
3. `A02-RB09-security`: 2-5h only when audit/network/test route is available.
4. `A03-RB11-db`: 2-6h only after DB credentials or isolated DB exists.
5. `A05-RB03-qa`: 2-6h after runner/environment is quiet enough for useful evidence.

Avoid spending now:

- Full `A03 Backend`, `A04 Frontend`, `A05 QA`, `A06 DevOps`, `A10 Finance` implementation hours until P0 blockers are closed or explicitly accepted.
- `L4 Specialist` time before evidence packets are ready for review.

## Owner Work Packets

### A00 Program Conductor

Related jobs:

- Keep `nextTasks` ordered by actual dependency.
- Enforce one writer per file family.
- Trigger the next task after each worker completion.

Anytime jobs:

- Validate status JSON.
- Compare queue, handoff, blockers, and sprint file.
- Rebuild handoff zip after material plan changes.

Do not:

- Spend long loops on test execution that should be assigned to workers.
- Mark a release gate fixed from prose.

Model routes:

- Fast: `gpt-6-luna` or Ruflo `haiku`.
- Strong: `gpt-6.1-sol` for consistency review.

### A01 Evidence Control

Related jobs:

- Reconcile generated docs, MVP matrix, release gates, golden-path status, and blocker files.
- Detect stale or contradictory evidence.

Anytime jobs:

- Read-only artifact inventory.
- Evidence package formatting.
- Status snapshot cleanup.

Do not:

- Change product behavior while doing evidence hygiene unless explicitly assigned.

Model routes:

- Fast: `gpt-6-luna`.
- Strong: `gpt-6.1-sol`.

### A02-RB09-security / A02 Security

Critical jobs:

- Finish RB-09 advisory classification.
- Decide breaking migrations vs governance exception.
- Review RLS/security claims for server and ops.

Blocked work:

- Final audit if registry/network fails.
- Focused Vitest if sandbox denial persists.
- Major migrations until design/test impact is accepted.

Trigger:

- If RB-09 passes or is accepted by governance, update blockers and release gates, then free `A05-RB03-qa` to regenerate release evidence.

Model routes:

- Fast: `gpt-6-luna` or Ruflo `haiku` for advisory grouping.
- Strong: `gpt-6.1-sol` or Ruflo `sonnet` for migration/security review.

### A03-RB11-db / A03 Backend

Critical jobs:

- Obtain or provision PostgreSQL with owner/admin and app roles.
- Run account deletion and server-backed gate evidence.
- Preserve RLS and tenant isolation.

Anytime support:

- Prepare DB environment checklist.
- Draft Azure DB option if `A11` confirms subscription/credit.
- Review migration inventory without changing files.

Blocked work:

- No valid local DB credentials.
- Docker unavailable.
- `.env` points to closed `5433`.

Trigger:

- If DB is available, run focused evidence first, then deterministic server shards, then release gates.

Model routes:

- Fast: `gpt-6-luna` or Ruflo `haiku` for env inventory.
- Strong: `gpt-6.1-sol` or Ruflo `sonnet` for RLS/migration review.

### A04 Frontend

Critical later jobs:

- App route/screen certification for customer, garage, supplier flows.
- Support RB-03 golden-path failures.
- Own major frontend migrations only after RB-09 decision.

Anytime jobs:

- Read-only UI route inventory.
- Identify affected tests for Tailwind/React Router migration without editing.

Blocked work:

- Backend persistence/API gaps.
- Playwright runner instability.
- Major dependency migrations without RB-09 approval.

Model routes:

- Fast: `gpt-6-luna` for inventory/test triage.
- Strong: `gpt-6.1-sol` for implementation.

### A05-RB03-qa / A05 QA

Critical jobs:

- Produce one current golden-path truth.
- Regenerate `GOLDEN_PATHS.json`, `STATUS.json`, and release docs from the same run.
- Certify customer/garage/supplier/pilot journeys after lower gates stabilize.

Anytime jobs:

- Prepare rerun command and resource constraints.
- Audit current artifact contradictions.

Blocked work:

- Runner crash or no report.
- Browser/runtime failure.
- Resource-sensitive specs.

Trigger:

- If runner defect exists, hand repair to frontend/tooling owner; do not reuse stale pass counts.

Model routes:

- Fast: `gpt-6-luna` or Ruflo `haiku`.
- Strong: `gpt-6.1-sol` or `gpt-6-astra` for runner repair triage.

### A06 DevOps

Critical later jobs:

- Restore drill.
- Staging readiness.
- Diagnostics/ops evidence.

Anytime jobs:

- Read-only environment requirement checklist.
- CI gap list, especially Windows-vs-Linux gate drift.

Blocked work:

- Missing `PG_BIN`.
- Cloud account unavailable.
- Docker unavailable.

Model routes:

- Fast: `gpt-6-luna`.
- Strong: `gpt-6.1-sol`.

### A07 Legal

Anytime jobs:

- Privacy/compliance checklist.
- Contract and pilot terms workpack.
- Mark legal/tax/compliance items as review-required.

Do not:

- Self-certify legal approval.

Model routes:

- Fast: `gpt-6-luna`.
- Strong: `gpt-6.1-sol` for risk summary only.

### A08 Ops

Anytime jobs:

- Support workflow.
- Onboarding/training package.
- Pilot readiness operations checklist.

Blocked work:

- Business owner approval.
- Support staffing/process decisions.

Model routes:

- Fast: `gpt-6-luna`.
- Strong: `gpt-6.1-sol`.

### A09 Marketing

Anytime jobs:

- Launch copy.
- Feature highlights.
- Sales/marketing readiness inputs.

Blocked work:

- Brand/business approval.
- Final product scope freeze.

Model routes:

- Fast: `gpt-6-luna`.
- Strong: `gpt-6.1-sol`.

### A10 Finance

Critical later jobs:

- Supplier bill, AP, customer invoice, payment, refund, VAT/ZATCA mock evidence.
- Ledger/inventory integrity.

Anytime jobs:

- Finance test inventory.
- Pricing/readiness checklist.

Blocked work:

- Unbalanced ledger.
- Missing tax/legal owner approval.
- Missing provider mode.

Model routes:

- Fast: `gpt-6-luna`.
- Strong: `gpt-6.1-sol` or `gpt-6-astra` for finance/security review.

### A11 API/Subscription/Provider Intake

Anytime jobs:

- Verify Microsoft subscription details.
- Build evidence vault/calendar/board path if Microsoft services are available.
- Read provider code and classify each provider as unconfigured, mock, sandbox, or live.

Critical-path unblockers:

- If Azure is available, provide DB environment option to `A03-RB11-db`.
- If SharePoint/OneDrive is available, provide evidence vault path to `A01 Evidence`.

Blocked work:

- Exact Microsoft plan not verified.
- Provider credentials absent.
- Connector/sign-in unavailable.

Model routes:

- Fast: `gpt-6-luna` or Ruflo `haiku`.
- Strong: `gpt-6.1-sol`.

## Idle-Agent Pickup Order

When an agent becomes free:

1. Check whether `T-RB09-01`, `T-RB11-01`, or `T-RB03-01` is unblocked.
2. If yes, assign the matching critical owner.
3. If no, assign `T-OBS-01` if dashboards are stale.
4. If dashboards are current, assign `T-MS-01`.
5. If Microsoft is waiting on the user, assign read-only Phase 5 provider inventory.
6. If all are blocked, produce a short blocker packet with exact missing input and stop.

## Required Completion Packet

Every owner must return:

```text
OWNER:
FILES:
CHANGE:
TEST:
RESULT:
BLOCKED:
NEXT:
MODEL_USED:
TOKEN_NOTES:
```

`TOKEN_NOTES` should say whether the task used the fast route, strong route, or escalated route, and why.
