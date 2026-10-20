# SALIS MVP Agent Task Queue - 2026-10-07

Mode: conductor observes; workers execute. Every completed task must update this queue, `EXECUTION_STATUS.*`, and `P0_BLOCKERS.*`, then trigger the next runnable task.

Swarm: `swarm-1791348303349-d4kk47`
Sprint command source: `project-control/mvp/SPRINT_0_9_TASK_COMMANDS_PROMPTS_MODELS.md`
Microsoft utilization source: `project-control/mvp/MICROSOFT_SUBSCRIPTION_UTILIZATION_2026-10-07.md`
Owner category source: `project-control/mvp/JOB_OWNER_TASK_CATEGORIES_2026-10-07.md`

## Queue Rules

- Main conductor does not spend heavy execution tokens on coding/test loops.
- Each task packet lists at least two model routes.
- One writer per file family. If implementation is needed, use an isolated worktree or explicit file lease.
- Completion requires evidence: command, artifact, status, and next trigger.
- Blocked means a concrete missing credential/env/external state, not "needs more thinking".
- Keep dependent/critical-path work separate from anytime work. Idle workers should pick from the anytime lane without blocking the critical path.
- Assign by owner category before assigning by sprint number. Use `JOB_OWNER_TASK_CATEGORIES_2026-10-07.md` to choose the owner, lane, allowed files, blockers, model route, owner level, estimated hours, and planning cost/hour.

## Dependency Split

### Critical Path / Related Jobs

These tasks affect release readiness and must be sequenced with evidence:

1. `T-RB09-01` - Dependency Security Decision
   - Depends on current `app/package-lock.json` and audit output.
   - Unblocks release security posture.
   - Follow-ups generated 2026-10-07: `T-RB09-02` (Tailwind 4), `T-RB09-03` (React Router 7), `T-RB09-04` (Capacitor CLI path) — packets under Active Tasks.
2. `T-RB11-01` - Server Evidence Environment
   - Depends on valid PostgreSQL credentials or an isolated DB.
   - Unblocks server-backed RLS/account-deletion evidence.
   - Can be accelerated if `T-MS-01` confirms usable Azure credit/subscription.
3. `T-RB03-01` - Golden Path Reconciliation
   - Depends on a quiet runnable app/test environment and accurate release-gate state.
   - Should run after RB-09/RB-11 evidence is stable enough that generated release artifacts do not immediately become stale.

### Anytime / Independent Jobs

These can run whenever an agent is idle because they do not depend on the critical path:

1. `T-OBS-01` - Dashboard Discipline
   - Can run after any status change.
   - Should validate JSON, sync Markdown, and check queue/dashboard alignment.
2. `T-MS-01` - Microsoft Subscription Utilization
   - Can run in parallel with RB-09/RB-11/RB-03.
   - Requires user subscription details or Microsoft connector access.
   - If Azure is available, it creates an optional acceleration path for `T-RB11-01`.
3. `T-SEC-01` - Secret gate RB-10 recovery (new 2026-10-07) - classify/redact the two RB-10 findings and evidence or correct PAT-rotation status; see Active Tasks.
4. Phase 5 integration register
   - Can run as read-only source inventory if it avoids files currently leased by active implementation tasks.
   - Should not claim integration readiness without tests.

### Dispatch Rule

- If a critical-path dependency is unblocked, dispatch it first.
- If all critical-path tasks are blocked or waiting on external input, dispatch one anytime task.
- If an anytime task discovers an unblocker for a critical-path task, update the dashboards and immediately trigger the related critical-path task.

## Active Tasks

### T-RB09-01 - Dependency Security Decision — ✅ DONE 2026-10-07

STATUS: DONE by `A02-RB09-security`. RB-09 now PASS (app 0 critical / server 0 critical; no high reaching production). Follow-ups dispatched: `T-RB09-02`, `T-RB09-03`, `T-RB09-04`; draft (unaccepted) contingency exception recorded. Focused slice 9/9 under Vitest 5. Evidence: regenerated `RELEASE_GATES.json`, `EXECUTION_STATUS.*` lastCompleted `T-RB09-01`.
As-dispatched packet:

OWNER: `A02-RB09-security`
FILES: `app/package.json`, `app/package-lock.json`, `project-control/RELEASE_GATES.json`, `project-control/mvp/P0_BLOCKERS.*`, `project-control/mvp/EXECUTION_STATUS.*`
MODEL OPTIONS:
- Fast/cheap: Claude Haiku 5.5 (`claude-haiku-5-5`) for audit classification, advisory grouping, and dashboard patch.
- Strong/review: Claude Sonnet 5.5 (`claude-sonnet-5-5`) for breaking migration plan and test impact.
CHANGE: Decide remaining RB-09 path after Capacitor 8.5.2, source-map-js 1.2.2, and Vitest 5.0.3 removed current criticals from the package-lock state.
TEST: Successful `npm audit --json`; app `npm run typecheck`; focused app test slice if sandbox permits.
BLOCKED: Tailwind 4, React Router 7, and Capacitor CLI/xcode path are breaking migrations; final audit JSON previously hit `ECONNRESET`; focused Vitest run hit sandbox read denial.
NEXT: If no critical/prod high remains, prepare governance exception or breaking-migration tasks for Tailwind/Router/Capacitor CLI.

### T-RB09-02 - Breaking migration: Tailwind 3.4.19 → 4.x (P1)

OWNER: `A02-RB09-security`
FILES: `app/` styles/config touched by the Tailwind major, `app/package.json`, `app/package-lock.json`, `project-control/RELEASE_GATES.json`
MODEL OPTIONS:
- Strong/review: Claude Sonnet 5.5 (`claude-sonnet-5-5`) for the migration and CSS parity verification.
CHANGE: Retire app dev-highs (braces GHSA-vfj7-8cjw-p6xm, postcss-selector-parser GHSA-rj75-hqrm-r3gf, chokidar/micromatch/fast-glob chain).
TEST: Build CSS parity check; visual/UX gate green; `npm audit` shows 0 high in the tailwind chain.
BLOCKED: None known.
NEXT: On pass, RB-09 residual highs shrink to the router/CLI items.

### T-RB09-03 - Breaking migration: React Router 6.30.6 → 7.18.x (P1)

OWNER: `A02-RB09-security`
FILES: `app/` router usage, `app/package.json`, `app/package-lock.json`, `project-control/RELEASE_GATES.json`
MODEL OPTIONS:
- Strong/review: Claude Sonnet 5.5 (`claude-sonnet-5-5`) for the migration; route/nav journey review.
CHANGE: Retire prod moderates GHSA-wrjc-x8rr-h8h6 (open redirect via backslash in Link/useNavigate) and GHSA-337j-9hxr-rhxg (deserializeErrors, SSR-only).
TEST: Route/nav journey tests green; no user-controlled string flows into navigate/Link targets; audit shows react-router clean.
BLOCKED: None known.
NEXT: On pass, only T-RB09-04 remains in the RB-09 residual set.

### T-RB09-04 - Capacitor CLI xcode/uuid path (P2)

OWNER: `A02-RB09-security`
FILES: `app/package.json` (overrides only if justified), `project-control/RELEASE_GATES.json`
MODEL OPTIONS:
- Strong/review: Claude Sonnet 5.5 (`claude-sonnet-5-5`) for API-compat evaluation.
CHANGE: GHSA-w5hq-g745-h8pq via xcode→uuid<11.1.1: watch upstream for an xcode/uuid bump; evaluate an npm overrides pin only after an API-compat check. Do NOT take npm's suggested @capacitor/cli 8.4.3 downgrade (below the 8.5.1 security line, off the 8.5.2 aligned toolchain).
TEST: Advisory gone without downgrade; app build/typecheck unaffected.
BLOCKED: None known.
NEXT: RB-09 residual set fully dispositioned.

### T-SEC-01 - Secret gate RB-10 recovery — ✅ DONE 2026-10-07

STATUS: DONE by `A01 Evidence Control`. Both findings verified against line content as documentation false positives (stripe `sk_live_` + 26 literal x placeholder; PEM banner prose) — neither file ever committed. Reviewed allowlist added to the release-gates scanner (exact rule+line+path, reasons + verifier in source, fails safe on drift). Gates regenerated: **RB-10 PASS**, 0 findings, rotation recorded (BLK-003 closed, R-03 mitigated). Totals: 6 PASS / 1 FAIL / 7 UNCHECKABLE. Evidence: `project-control/RELEASE_GATES.json` (2026-10-07T14:56:19Z); `EXECUTION_STATUS.*` FIX-009.

As-dispatched packet:


OWNER: `A01 Evidence Control`
FILES: `docs/_WRITING/02_full_topics/10_integrations.md`, `docs/_WRITING/03_wave1_expansion/New folder/01_cicd_pipeline.md`, `project-control/RISK_REGISTER.json`, `project-control/RELEASE_GATES.json`, `project-control/mvp/P0_BLOCKERS.*`
MODEL OPTIONS:
- Fast/cheap: Claude Haiku 5.5 (`claude-haiku-5-5`) for finding triage and false-positive classification.
- Strong/review: Claude Opus 5.5 (`claude-opus-5-5`) for redaction/rotation evidence and gate rerun.
CHANGE: RB-10 flipped PASS→FAIL on 2026-10-07: 2 findings — `docs/_WRITING/02_full_topics/10_integrations.md:265` [stripe-live-key], `docs/_WRITING/03_wave1_expansion/New folder/01_cicd_pipeline.md:442` [private-key-block] (both files untracked; locations only, no matched text recorded). Classify each: redact real secrets from the working tree, or document the false positive. Also: rotation of the three chat-exposed PATs is NOT evidenced while RISK_REGISTER R-03 says 'mitigated' — obtain/record rotation proof or correct R-03 to open.
TEST: Secret scan rerun → 0 findings or documented FPs; R-03 backed by a rotation record; RELEASE_GATES.json regenerated with RB-10 PASS.
BLOCKED: None (files local). Treat rotation as NOT DONE until evidence exists.
NEXT: RB-10 recovery restores the gate baseline; if findings prove real, open B-P0-05 in P0_BLOCKERS and rotate immediately.

### T-RB11-01 - Server Evidence Environment

OWNER: `A03-RB11-db`
FILES: `server/drizzle/0084_push_user_fk_restrict.sql`, `server/drizzle/meta/0084_snapshot.json`, `server/src/db/schema.ts`, `project-control/RELEASE_GATES.json`, `project-control/mvp/P0_BLOCKERS.*`, `project-control/mvp/EXECUTION_STATUS.*`
MODEL OPTIONS:
- Fast/cheap: Claude Haiku 5.5 (`claude-haiku-5-5`) for credential/env inventory without exposing secrets.
- Strong/review: Claude Opus 5.5 (`claude-opus-5-5`) for RLS-safe DB provisioning and server-suite plan.
CHANGE: Turn RB-11 from UNCHECKABLE to PASS by running focused account-deletion and server-suite evidence under owner/app roles.
TEST: `npm run check-migrations`; focused `account-deletion`; release-gates server-backed suite or deterministic shard.
BLOCKED: PostgreSQL service is running on 5432/55432, but known local `.env` points to closed 5433 and tested common credentials failed; Docker unavailable.
NEXT: Obtain valid local DB credentials or provision isolated PostgreSQL; then rerun focused evidence.

### T-RB03-01 - Golden Path Reconciliation

OWNER: `A05-RB03-qa`
FILES: `project-control/GOLDEN_PATHS.json`, `project-control/STATUS.json`, `project-control/RELEASE_GATES.json`, `project-control/mvp/*GOLDEN*`, `app/e2e/**`, Playwright config files
MODEL OPTIONS:
- Fast/cheap: Claude Haiku 5.5 (`claude-haiku-5-5`) for artifact contradiction audit and rerun plan.
- Strong/review: Claude Sonnet 5.5 (`claude-sonnet-5-5`) for Playwright runner repair if execution/reporting is broken.
CHANGE: Reconcile RB-03 by rerunning or correctly classifying golden paths from one current run.
TEST: Quiet golden-path command; regenerate `GOLDEN_PATHS.json`, `STATUS.json`, release docs from the same evidence.
BLOCKED: Current release gates still report RB-03 FAIL/inconsistent evidence.
NEXT: Produce exact rerun command and resource constraints; hand runner repair to code owner only if needed.

### T-OBS-01 - Dashboard Discipline

OWNER: `A00-observer`
FILES: `project-control/mvp/AGENT_TASK_QUEUE_2026-10-07.md`, `project-control/mvp/EXECUTION_STATUS.json`, `project-control/mvp/EXECUTION_STATUS.md`, `project-control/mvp/P0_BLOCKERS.*`, `project-control/mvp/DAY2_EXECUTION_STATUS_2026-10-07.md`
MODEL OPTIONS:
- Fast/cheap: Claude Haiku 5.5 (`claude-haiku-5-5`) for status sync and queue maintenance.
- Strong/review: Claude Opus 5.5 (`claude-opus-5-5`) for evidence consistency checks before release claims.
CHANGE: Keep dashboard current after every worker result.
TEST: JSON parse for status files; compare queue top item with `EXECUTION_STATUS.activeLoop.nextTask`.
BLOCKED: None.
NEXT: On each worker completion, update files first, then assign the next queue item.

### T-MS-01 - Microsoft Subscription Utilization

OWNER: `A11 API/Subscription/Provider Intake`
FILES: `project-control/mvp/MICROSOFT_SUBSCRIPTION_UTILIZATION_2026-10-07.md`, `project-control/mvp/AGENT_TASK_QUEUE_2026-10-07.md`, `project-control/mvp/EXECUTION_STATUS.*`
MODEL OPTIONS:
- Fast/cheap: Claude Haiku 5.5 (`claude-haiku-5-5`) for subscription checklist and task extraction.
- Strong/review: Claude Sonnet 5.5 (`claude-sonnet-5-5`) for mapping the verified subscription to SALIS evidence, calendar, board, and Azure DB usage.
CHANGE: Verify the Microsoft subscription type and turn available Microsoft services into SALIS delivery leverage.
TEST: User confirms plan name/owner status; Microsoft-backed folder/calendar/board/Azure option is either created or explicitly blocked.
BLOCKED: Exact Microsoft license not verified; connector/sign-in not attached in this chat.
NEXT: If subscription includes OneDrive/SharePoint, create evidence vault plan; if Azure credit exists, hand RB-11 DB environment design to `A03-RB11-db`.
