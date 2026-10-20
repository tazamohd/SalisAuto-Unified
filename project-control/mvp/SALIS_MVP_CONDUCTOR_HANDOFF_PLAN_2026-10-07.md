# SALIS MVP Conductor Handoff Plan - 2026-10-07

Use this document if the current Codex session cannot continue. It describes the working plan, control loop, task files, model routing, and next actions agreed with the user.

## Mission

Deliver SALIS AUTO MVP readiness without wasting the main chat's context or tokens on long execution loops.

The main agent acts as conductor and observer. Bigger coding, audit, QA, and environment tasks are assigned to worker agents such as Claude, Ruflo, Codex subthreads, or isolated worktrees. The conductor keeps dashboards synchronized, verifies evidence, and triggers the next task after each completed step.

## Current Workspace

Repository:

`C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified`

Current branch:

`feat/rbac-matrix`

Important state:

- Worktree is dirty and contains unrelated user/agent changes.
- Do not revert unrelated files.
- Use one writer per file family or isolate work in a worktree.
- Release proof must come from source plus current regenerated artifacts, not stale reports.

## Control Files

Primary queue:

`project-control/mvp/AGENT_TASK_QUEUE_2026-10-07.md`

Sprint command/prompt/model file:

`project-control/mvp/SPRINT_0_9_TASK_COMMANDS_PROMPTS_MODELS.md`

Dashboard:

`project-control/mvp/EXECUTION_STATUS.json`

`project-control/mvp/EXECUTION_STATUS.md`

Blockers:

`project-control/mvp/P0_BLOCKERS.json`

`project-control/mvp/P0_BLOCKERS.md`

Day status:

`project-control/mvp/DAY2_EXECUTION_STATUS_2026-10-07.md`

Microsoft subscription plan:

`project-control/mvp/MICROSOFT_SUBSCRIPTION_UTILIZATION_2026-10-07.md`

Owner category map:

`project-control/mvp/JOB_OWNER_TASK_CATEGORIES_2026-10-07.md`

## Swarm And Agents

Swarm id:

`swarm-1791348303349-d4kk47`

Registered lanes:

- `A00-observer`: queue/dashboard discipline.
- `A02-RB09-security`: dependency security, audit, breaking-migration decisions.
- `A03-RB11-db`: DB credentials/provisioning, RLS/server evidence.
- `A05-RB03-qa`: golden-path reconciliation.
- `A11 API/Subscription/Provider Intake`: Microsoft subscription verification and utilization.

Registration alone does not prove work is running. A conductor must still assign prompts, wait for results, review evidence, and update dashboards.

## Loop Method

Every task must follow this packet:

`OWNER / FILES / CHANGE / TEST / BLOCKED / NEXT`

Every completed step must do all of this before the conductor moves on:

1. Update the exact source or control files touched.
2. Record evidence: command, artifact, status, and result.
3. Update `EXECUTION_STATUS.json`.
4. Update `EXECUTION_STATUS.md`.
5. Update `P0_BLOCKERS.*` if blocker state changed.
6. Update `AGENT_TASK_QUEUE_2026-10-07.md`.
7. Trigger the next runnable task.

Blocked means a concrete missing credential, environment, tool permission, or external state. It does not mean "needs more thinking".

## Token And Model Policy

The main conductor should not spend heavy tokens running long coding/test loops.

Use two model routes per task:

- Fast/cheap route: classification, status sync, inventory, first-pass audit.
- Strong/review route: implementation, RLS/security review, migration planning, hard debugging.

Suggested mapping:

- `gpt-6-luna` or Ruflo `haiku`: queue sync, artifact audit, status extraction, command planning.
- `gpt-6.1-sol` or Ruflo `sonnet`: code changes, security/RLS reasoning, migration impact, release claims.
- `gpt-6-astra`: only for unusually hard runner repair, architecture conflict, or high-risk release decision.

Do not use expensive models for simple JSON validation, file inventory, or command-output summarization.

## Dependency Split

Split the work into two lanes so idle agents always have useful work without confusing the release critical path.

For owner-specific assignment, use `project-control/mvp/JOB_OWNER_TASK_CATEGORIES_2026-10-07.md`. It categorizes all work by owner, lane, files, blockers, triggers, model route, owner level, estimated hours, and planning cost/hour.

### Critical Path / Related Jobs

These tasks affect release readiness and should be sequenced with current evidence:

1. `T-RB09-01` - Dependency Security Decision
   - Depends on current `app/package-lock.json`, `app/package.json`, audit JSON, and app typecheck/test output.
   - Unblocks dependency-security release posture.
   - Can produce follow-up breaking-migration tasks for Tailwind, React Router, or Capacitor CLI/xcode.
2. `T-RB11-01` - Server Evidence Environment
   - Depends on valid PostgreSQL credentials or an isolated DB.
   - Unblocks server-backed RLS/account-deletion evidence.
   - Can be accelerated if `T-MS-01` confirms usable Azure credit/subscription.
3. `T-RB03-01` - Golden Path Reconciliation
   - Depends on a quiet runnable app/test environment and current release-gate state.
   - Should run after RB-09/RB-11 evidence is stable enough that regenerated artifacts will not immediately become stale.

### Anytime / Independent Jobs

These can run whenever an agent is idle:

1. `T-OBS-01` - Dashboard Discipline
   - Validate JSON, sync Markdown, compare queue with dashboard, and keep blocker files aligned.
   - Run after any worker result.
2. `T-MS-01` - Microsoft Subscription Utilization
   - Verify subscription details and map OneDrive/SharePoint/Outlook/Teams/Azure/Copilot into the workflow.
   - Runs independently, but may unblock an Azure-backed DB option for `T-RB11-01`.
3. Phase 5 integration register
   - Read-only provider/source inventory can run at any time if it avoids file families leased by active writers.
   - It must not claim integration readiness without tests.

### Dispatch Rule

- Dispatch unblocked critical-path work first.
- When critical-path work is blocked on credentials, environment, external access, or usage limit, dispatch anytime work.
- If anytime work finds an unblocker for a critical-path job, update the dashboards and immediately trigger that related critical-path job.

## Current Active Tasks

### T-RB09-01 - Dependency Security Decision

Owner:

`A02-RB09-security`

Files:

`app/package.json`, `app/package-lock.json`, `project-control/RELEASE_GATES.json`, `project-control/mvp/P0_BLOCKERS.*`, `project-control/mvp/EXECUTION_STATUS.*`

Current state:

- `@capacitor/android` and `@capacitor/ios` moved to `8.5.2`.
- `source-map-js` moved to `1.2.2`.
- `vitest` and `@vitest/coverage-v8` moved to `5.0.3`.
- `tinypool` absent from package-lock.
- App typecheck passed.
- Audit summary after Vitest 5 showed 12 vulnerabilities, 0 critical, with remaining advisories requiring breaking migrations.

Blocked:

- Tailwind 4, React Router 7, and Capacitor CLI/xcode path are breaking migrations.
- Focused Vitest run hit sandbox read denial.
- Escalated retry was blocked by usage limit.

Next:

Run or delegate final `npm audit --json`, classify remaining production risk, then either create breaking-migration tasks or record a governance exception.

Model routes:

- Fast: `gpt-6-luna` or Ruflo `haiku`.
- Strong: `gpt-6.1-sol` or Ruflo `sonnet`.

### T-RB11-01 - Server Evidence Environment

Owner:

`A03-RB11-db`

Files:

`server/drizzle/0084_push_user_fk_restrict.sql`, `server/drizzle/meta/0084_snapshot.json`, `server/src/db/schema.ts`, `project-control/RELEASE_GATES.json`, `project-control/mvp/P0_BLOCKERS.*`, `project-control/mvp/EXECUTION_STATUS.*`

Current state:

- Migration `0084_push_user_fk_restrict` changes push notification user FKs from cascade to restrict.
- `server/src/db/schema.ts` reflects restrict behavior.
- Release-gates migration scanner evaluates final FK state.
- Server typecheck passed.
- `npm run check-migrations` passed.
- Release gates showed RB-11 as UNCHECKABLE rather than PASS because DB-backed evidence is missing.

Blocked:

- PostgreSQL service seen on `5432` and `55432`.
- Known/common credentials failed.
- `.env` points to closed `5433`.
- Docker unavailable.

Next:

Obtain valid local DB credentials or provision isolated PostgreSQL, then rerun focused account-deletion/server-suite evidence.

Microsoft tie-in:

If Azure credit/subscription exists, use Azure PostgreSQL or another isolated Azure DB path for RB-11 evidence.

Model routes:

- Fast: `gpt-6-luna` or Ruflo `haiku`.
- Strong: `gpt-6.1-sol` or Ruflo `sonnet`.

### T-RB03-01 - Golden Path Reconciliation

Owner:

`A05-RB03-qa`

Files:

`project-control/GOLDEN_PATHS.json`, `project-control/STATUS.json`, `project-control/RELEASE_GATES.json`, `project-control/mvp/*GOLDEN*`, `app/e2e/**`, Playwright config files

Current state:

- Release gates still report RB-03 FAIL/inconsistent evidence.
- Current golden-path evidence is not sufficient for release proof.

Next:

Rerun golden paths in a quiet environment and regenerate all golden-path/release artifacts from one current run.

Model routes:

- Fast: `gpt-6-luna` or Ruflo `haiku`.
- Strong: `gpt-6.1-sol` or `gpt-6-astra` if runner repair is needed.

### T-OBS-01 - Dashboard Discipline

Owner:

`A00-observer`

Files:

`project-control/mvp/AGENT_TASK_QUEUE_2026-10-07.md`, `project-control/mvp/EXECUTION_STATUS.json`, `project-control/mvp/EXECUTION_STATUS.md`, `project-control/mvp/P0_BLOCKERS.*`, `project-control/mvp/DAY2_EXECUTION_STATUS_2026-10-07.md`

Current state:

- JSON dashboard validates.
- Sprint command file has exactly 10 sprint sections.
- Microsoft task is visible in queue, JSON dashboard, and Markdown dashboard.

Next:

After every worker completion, update files first, then dispatch next runnable item.

Model routes:

- Fast: `gpt-6-luna` or Ruflo `haiku`.
- Strong: `gpt-6.1-sol`.

### T-MS-01 - Microsoft Subscription Utilization

Owner:

`A11 API/Subscription/Provider Intake`

Files:

`project-control/mvp/MICROSOFT_SUBSCRIPTION_UTILIZATION_2026-10-07.md`, `project-control/mvp/AGENT_TASK_QUEUE_2026-10-07.md`, `project-control/mvp/EXECUTION_STATUS.*`

Current state:

- Exact Microsoft subscription is not verified in this repo session.
- Do not assume Personal, Family, Premium, Business, Copilot, Azure, or Visual Studio benefits until confirmed by the user or connector.

What to ask the user to verify:

- Microsoft account type.
- Plan name.
- Whether the user is the subscription owner.
- Copilot label at Microsoft 365 home.
- OneDrive storage.
- Outlook mailbox/calendar availability.
- Teams/SharePoint availability.
- Azure subscription or credit.
- Copilot Studio/agents access.

Best use if available:

- OneDrive/SharePoint: evidence vault for gate artifacts, screenshots, audit JSON, and release packets.
- Outlook Calendar: sprint heartbeat and blocked-task review reminders.
- Teams/Loop/Planner: live task board generated from `SPRINT_0_9_TASK_COMMANDS_PROMPTS_MODELS.md`.
- Microsoft 365 Copilot: draft release summaries, status docs, spreadsheets, and decks from evidence.
- Azure: isolated PostgreSQL/server evidence environment for RB-11.
- Copilot Studio/Agents: internal workflow prototypes only if included.

Model routes:

- Fast: `gpt-6-luna` or Ruflo `haiku`.
- Strong: `gpt-6.1-sol`.

## Sprint 0-9 Structure

The full sprint command file is:

`project-control/mvp/SPRINT_0_9_TASK_COMMANDS_PROMPTS_MODELS.md`

It contains:

- Sprint 0: Control, truth, and lane safety.
- Sprint 1: RB-09 dependency security.
- Sprint 2: RB-11 and server-backed gates.
- Sprint 3: RB-03 golden path reconciliation.
- Sprint 4: MVP scope freeze and ownership convergence.
- Sprint 5: Platform primitives.
- Sprint 6: Customer and garage certification.
- Sprint 7: Supplier network and ERP certification.
- Sprint 8: Integrations, ops, and security evidence.
- Sprint 9: Business, pilot, and production decision.

Each sprint includes target, owner, files, commands, prompt, models, test, blocked, and next trigger.

## Commands To Verify Control State

Run from repo root:

```powershell
node -e "JSON.parse(require('fs').readFileSync('project-control/mvp/EXECUTION_STATUS.json','utf8')); console.log('EXECUTION_STATUS json ok')"
```

```powershell
node -e "const fs=require('fs'); const s=fs.readFileSync('project-control/mvp/SPRINT_0_9_TASK_COMMANDS_PROMPTS_MODELS.md','utf8'); const count=(s.match(/^## Sprint /gm)||[]).length; console.log('sprint_count', count); if(count!==10) process.exit(2);"
```

```powershell
rg -n "T-MS-01|SPRINT_0_9|swarm-1791348303349|T-RB09|T-RB11|T-RB03|T-OBS" project-control/mvp
```

## Release Claim Rules

Do not call a blocker fixed unless evidence exists in the current checkout.

Do not call RB-09 fixed until current audit evidence and package-lock state support the claim.

Do not call RB-11 fixed until DB-backed server tests run against valid credentials or a valid isolated DB.

Do not call RB-03 fixed until golden-path artifacts are regenerated from one current quiet run.

Do not call Microsoft subscription verified until the user confirms the plan or a Microsoft connector/account check provides the details.

## Ready-To-Paste Continuation Prompt

Use this prompt in a new Codex, Claude, or Ruflo session:

```text
You are continuing the SALIS AUTO MVP conductor workflow in C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified on branch feat/rbac-matrix.

Read first:
- project-control/mvp/SALIS_MVP_CONDUCTOR_HANDOFF_PLAN_2026-10-07.md
- project-control/mvp/AGENT_TASK_QUEUE_2026-10-07.md
- project-control/mvp/JOB_OWNER_TASK_CATEGORIES_2026-10-07.md
- project-control/mvp/EXECUTION_STATUS.json
- project-control/mvp/EXECUTION_STATUS.md
- project-control/mvp/P0_BLOCKERS.md
- project-control/mvp/SPRINT_0_9_TASK_COMMANDS_PROMPTS_MODELS.md

Work as conductor, not as a heavy executor. Use worker agents/Claude/Ruflo for bigger jobs. Keep one writer per file family. Every completed step must update queue, dashboard, blockers, and trigger the next runnable task.

Use OWNER / FILES / CHANGE / TEST / BLOCKED / NEXT packets.

Split work into:
- Critical path: T-RB09-01, T-RB11-01, T-RB03-01.
- Anytime independent lane: T-OBS-01, T-MS-01, read-only Phase 5 integration register.

Dispatch unblocked critical-path tasks first. If critical-path tasks are blocked, use idle agents on the anytime lane. If an anytime task unblocks a critical-path task, update dashboards and trigger that related task immediately.

Start by validating EXECUTION_STATUS.json, confirming the sprint file has 10 sprint sections, and reading the top active tasks:
- T-RB09-01 dependency security decision
- T-RB11-01 server evidence environment
- T-RB03-01 golden path reconciliation
- T-OBS-01 dashboard discipline
- T-MS-01 Microsoft subscription utilization

Do not revert unrelated dirty work. Do not claim release readiness without current evidence.
```
