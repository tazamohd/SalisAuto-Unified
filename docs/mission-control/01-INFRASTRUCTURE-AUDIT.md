# SALIS Mission Control — Phase 0 Infrastructure Audit

| Field | Value |
|---|---|
| Scope | What already exists in this repository that Mission Control (MC) should reuse, extend, replace or ignore |
| Worktree audited | `C:/Users/Salisco/salis-mission-control-wt`, branch `phase-2/mission-control`, HEAD `b3d56535fa` (2026-11-23) |
| Method | Read-only. Files read directly; the `fleet/control` ledger read with `git show origin/fleet/control:…`; `.swarm/memory.db` opened read-only. No code or state was changed. |
| Date | 2026-12-05 |

Every claim cites a path. Where something was looked for and is absent, it says "not found".

---

## 1. Summary

The repository already holds three generations of agent-coordination tooling and one product-delivery dashboard. None of them is a provider-independent execution registry, but together they cover most of the vocabulary MC needs:

1. **SALIS Fleet** (`tools/orchestrator/`) is the closest thing to MC's P0 core. It has a typed task lifecycle with 13 states, an append-only event log, per-subscription usage windows, a human queue, and three interchangeable store backends (git branch, LAN HTTP server, Supabase/Postgres row) (`tools/orchestrator/src/ledger.mjs`, `src/store/*.mjs`, `supabase/schema.sql`). It is **parked** by owner decision (`docs/orchestration/PARKED.md`, 2026-10-12). It was parked for throughput and quality reasons, not because of its data model. Its own post-mortem names the two P0 gaps MC exists to close: "Lanes died silently when their terminals closed (six tasks left in `in_progress` with no recovery)", and a git-backed store that is too slow.
2. **Motaz conductor** (`motaz/`) is an observe-only monitor. It provides a 54-task board, per-provider quota policy (70% / 85% thresholds, 6-hour freshness), usage receipts with SHA-256 evidence hashes and runId de-duplication, daily heartbeats, and an `events.jsonl` log. The log records only one event kind (`snapshot-changed`) (`motaz/mvp-conductor.ps1`, `motaz/conductor-state/*`). Its **policy and receipt rules** are worth reusing. Its storage and scripts are not: they are PowerShell, hard-coded to the OneDrive checkout, and use one file per concern.
3. **project-control registries** (`project-control/*.json`) are generated, evidence-bound **product** ledgers (screens, gates, blockers, golden paths). MC should **read** them as project health inputs and should not write them. The one exception is `AGENTS_LIVE.json`. It is the only existing agent-run ledger, and a script already stamps it from ruflo (`project-control/tracker/stamp-agents-live.mjs`). MC should become the source that stamp reads from.
4. **Delivery Control Center** (`project-control/delivery-control-center/`) is a static, offline HTML dashboard. It reads a snapshot baked into `baseline-data.js` by `build-data.mjs` and keeps edits in `localStorage`. It is not a shared source of truth (its README says so). MC can extend it with an "Executions" view fed by the same snapshot-build pattern, without adding a server dependency.

**Biggest gaps:**
- No permanent cross-provider IDs for agent, session, run or checkpoint.
- No live collectors: nothing ingests Claude Code / Codex / CI / Vercel / VPS runs automatically.
- No heartbeat-based liveness or recovery.
- No checkpoint store.
- No self-hosted CI runners exist (not found in `.github/workflows/*.yml`).

**Critical finding (out of MC scope but blocking any reuse of Fleet):** `tools/orchestrator/env.fleet` is a **tracked** file containing five non-placeholder values for `GLM_API_KEY`, `OPENCODE_API_KEY`, `BYTEPLUS_API_KEY`, `GEMINI_API_KEY` and `ANTHROPIC_API_KEY`. They are 22–29 characters long. Values were not printed. `.gitignore` covers `.env.fleet` (with the dot) but not `env.fleet`. Nothing about this file appears in `project-control/SECRET_ROTATION_LOG.json`. The file was last committed in `4b44260728` (PR #260). See §6.

**Recommendation:** run MC as a **separate service** with its own database, not embedded in the SalisAuto server (§7).

---

## 2. Inventory

Verdict key:
- **reuse**: take as-is.
- **extend**: build on it.
- **replace**: MC supersedes it.
- **ignore**: not relevant to MC.

| # | Component | Path | What it does | Data format | Verdict | Why |
|---|---|---|---|---|---|---|
| 1 | Fleet ledger model | `tools/orchestrator/src/ledger.mjs` | Task factory, 13-state lifecycle (`backlog` … `needs_human`), `touch()` history (capped at 50), `event()`, `humanAsk()` | JS objects → JSON docs `tasks`, `usage`, `humanQueue`, `events` | **extend** | Closest existing run/task schema; the states map almost 1:1 onto MC run states. IDs are `uid('task'\|'ev'\|'ask')`, which is not globally permanent (see §4). |
| 2 | Fleet store adapters | `tools/orchestrator/src/store/{git,server,supabase,index}.mjs`, `server/coord-server.mjs` | Same ledger behind git branch / LAN HTTP / Supabase | Git: JSON files on `fleet/control`; Supabase: single `fleet_state` jsonb row with optimistic `version` | **replace** (store) / reuse (adapter interface idea) | `PARKED.md` §"Why it underperformed" #1: the git store did fetch+reset on every read; 985 commits in 3 days. A single-row jsonb ledger cannot scale to permanent history. Keep the one-interface-many-backends shape. |
| 3 | Fleet usage windows | `tools/orchestrator/src/usage.mjs` | Per-agent rolling/daily/monthly windows, `blockedUntil`, affordability check | `{agentId:{windowStartedAt,tokens,requests,blockedUntil}}` | **extend** | Correct concept for provider budgets. It must merge with the Motaz quota policy (#6). |
| 4 | Fleet executors | `tools/orchestrator/src/exec/{cli,api,gui,queue}.mjs`, `bin/detect-agents.mjs` | Launch CLIs in isolated worktrees; detect installed CLIs | Node child processes | **extend** (as collector wrappers) | Good seed for local "wrap and record" collectors. Do not revive its scheduler for product work without revisiting `PARKED.md`. |
| 5 | Fleet historical ledger | `origin/fleet/control:tools/orchestrator/ledger/*.json` | 98 events, task/usage/human-queue from the 2026-10-09→12 run | JSON arrays | **reuse** (import once) | Real history to backfill MC and test the importer. Also contains committed `*.tmp-*` files (`tasks.json.tmp-66776`, `usage.json.tmp-12452`). |
| 6 | Motaz conductor | `motaz/mvp-conductor.ps1` | Actions `Initialize/Monitor/Status/RecordQuota/RecordUsage`; budget modes; artifact hashing; ready-task derivation | PowerShell writing JSON/JSONL | **extend** (rules) / **replace** (implementation) | Its rules are sound: quota needs evidence, stale after 6 h, unknown ≠ zero, runId de-dup, receipt SHA-256. The implementation is hard-coded to `C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified` (lines ~141 and in `start-coding-agent.ps1`). |
| 7 | Motaz state | `motaz/conductor-state/state.json` | 54 tasks (T01…), quotas for 10 providers, policy, devices | JSON | **reuse** (import) | Seed task/provider/device catalogue. All tasks `pending`. |
| 8 | Motaz events | `motaz/conductor-state/events.jsonl` | Change log | JSONL, 19 lines, one kind | **replace** | Only `snapshot-changed {at, head, kind}`; key order varies by line. Too thin to be MC's log, but it is the right *shape* (append-only JSONL). |
| 9 | Motaz heartbeats | `motaz/conductor-state/heartbeat-2026-10-*.json` | Daily monitor outcome | JSON, one file per day (10 files, last 2026-10-23) | **extend** | The concept is right; it is a monitor heartbeat, not a per-run liveness heartbeat. The monitor itself has been silent since 2026-11-19 (last `events.jsonl` line). |
| 10 | Motaz provider files | `motaz/conductor-state/{provider-budgets,connections,subscriptions,devices}.json` | Quota reading (Codex only), CLI auth status per provider, CLI invocation patterns, two devices (HP, Dell) | JSON | **reuse** (import as provider/device registry seed) | Lists the provider set MC must cover. Values are stale (Oct 2026). Device B is "Not verified". |
| 11 | Motaz dashboard | `motaz/dashboard.mjs`, `motaz/dashboard.html` | 127.0.0.1:8790 HTTP; status, task and request queue; `/api/dispatch` that **never launches** | JSON over HTTP; writes `conductor-state/tasks.json` and `requests.json` (not present in this checkout) | **replace** | Has useful guardrails: per-boot CSRF token, origin check, 16 KB body cap, "Done requires evidence". These belong in MC's API, but this is a single-file prototype. It also reads `server/d.key` file size (line in `status()`), which an MC service should not do. |
| 12 | Coding-agent launcher | `motaz/start-coding-agent.ps1` | Refuses the shared checkout; requires a linked worktree; launches Copilot/GLM/Codex/VSCode/Antigravity/sandboxes | PowerShell | **extend** | The worktree-isolation preflight is exactly the hook point where a local collector should mint a run ID. |
| 13 | AGENTS_LIVE ledger | `project-control/AGENTS_LIVE.json` | Wave/agent status for the tracker deck: 17 agents, `{id,name,team,state,startedAt,finishedAt,scope,owns,blocks,notes}` | JSON (hand + machine written) | **extend** (MC writes the machine fields) | Only existing agent-run ledger, and the only project-control file meant to carry live agent state. Its note fixes the rule: machine may write only `asOf`, `state`, `startedAt`, `finishedAt`, and only forward. |
| 14 | AGENTS_LIVE stamper | `project-control/tracker/stamp-agents-live.mjs` | Reads ruflo registries (`.swarm/agents/*.json`, `.claude-flow/agents.json`, `.claude-flow/agents/store.json`) and stamps #13 | Node script | **extend** | Add MC as a fourth (preferred) source. Keep its matching rule (name/id only) and its "no registry → no stamp" refusal. |
| 15 | OWNERSHIP | `project-control/OWNERSHIP.json` | 25 agents' path globs; shared files serialised through agent 01 | JSON | **reuse** (read) | Gives MC file-ownership context for handover/recovery ("who owns the paths this dead run touched"). |
| 16 | Release gates | `project-control/RELEASE_GATES.json`, `project-control/release-gates.mjs` | 14 gates, `PASS/FAIL/UNCHECKABLE`, `runs.*` with `{ran, command, reason}` | JSON, generated | **reuse** (read) | Already an evidence record of "a command ran or didn't, and why". MC links runs to gates; it never writes this file. |
| 17 | Golden paths | `project-control/GOLDEN_PATHS.json` | Playwright run record: `releaseSha`, `releaseDirty`, `lane`, 23 paths | JSON, generated by `app/scripts/golden-paths.mjs` | **reuse** (read) | Already binds evidence to a SHA plus a dirty flag, which is the same receipt discipline MC needs. |
| 18 | Blockers | `project-control/BLOCKERS.json` | 2 open `{id,severity,title,detail,owner,wave}` | JSON, generated | **reuse** (read) | Feeds the "blocked by" field on runs. |
| 19 | Master/Capability/Status registries | `project-control/MASTER_REGISTRY.json` (867 KB, 471 entries), `CAPABILITY_REGISTRY.json` (18 caps), `STATUS.json`, `TEST_STATUS.json` | Screen/capability inventory; header `"Never hand-edit; re-run the generator"` | JSON, generated | **reuse** (read) | `CAPABILITY_REGISTRY` capability IDs (`CAP-WORKSHOP` …) are already the attribution key used by Motaz receipts (`module`). MC should attribute runs to these IDs. |
| 20 | Tracker deck | `project-control/tracker/{build-deck.mjs,deck.html,tracker-data.json,plan-structure.json}` | Static deck embedding AGENTS_LIVE + GOLDEN_PATHS | Static HTML built by token replace | **ignore** for P0 / reuse pattern | Same build-time-embed pattern as the Delivery Control Center. |
| 21 | Delivery Control Center | `project-control/delivery-control-center/` (`index.html` 111 lines, `app.js` 503, `build-data.mjs` 110, `styles.css` 283) | 8 views: overview, matrix, scope, delivery, evidence, blockers, decisions, next-work generator. Offline, bilingual EN/AR. | `window.SALIS_BASELINE = {...}` in `baseline-data.js`; edits in `localStorage['salis-delivery-control-v1']` | **extend** | The user wants this extended. Add an Executions view and an `executions` key to the snapshot (§5). |
| 22 | DCC evidence copies | `project-control/delivery-control-center/evidence/*` | Copies of 13 project-control files made by `build-data.mjs` | JSON/MD/CSV | **reuse** | MC should add its export here the same way: a file copy, not a live link. |
| 23 | Ruflo memory store | `.swarm/memory.db`, `.swarm/hnsw.index`, `.swarm/schema.sql` | SQLite schema with `sessions`, `trajectories`, `trajectory_steps`, `memory_entries`, `patterns` … | SQLite, **tracked in git** | **ignore** (as store) / reuse (schema ideas) | All tables have 0 rows (read-only query, 2026-12-05). The `trajectories` + `trajectory_steps` + `sessions` design is a reasonable reference for run/step/checkpoint tables. |
| 24 | Claude Code project config | `.claude/settings.json`, `.claude/hooks/guard-destructive.py`, `.claude/hooks/session-start.sh`, `.claude/agents/*.md` | PreToolUse guard on Bash; SessionStart (cloud-only installs bwrap/socat) | JSON + scripts | **extend** | Claude Code hooks (SessionStart/PreToolUse/Stop) are the cheapest local collector for Claude runs. None records anything today. |
| 25 | Delegate skills | `.agents/skills/*-delegate/` (codex, kimi, opencode, copilot, cursor, aider, grok, qoder, …; symlinked from `.claude/skills/`) | Brief → relay → review loop to other CLIs. The relay writes `result.json` including CLI version (`.agents/skills/codex-delegate/SKILL.md`). | Markdown + scripts | **extend** | Each relay already produces a per-run result file, so it is a natural MC collector point for non-Claude providers. |
| 26 | `.claude-flow/` | (repo root) | ruflo runtime state | — | **ignore** | Not found in this worktree; gitignored (`.gitignore` line 35). |
| 27 | SalisAuto API | `server/` (Fastify 5, Drizzle, Postgres 16, `server/package.json`) | Product backend with tenant RLS (`server/src/db/tenant.ts`: `SET LOCAL app.org_id`), RBAC (`packages/contract/src/rbac.ts`), platform audit with `org_id = NULL` (`server/src/audit/platform.ts`), advisory-lock job leases (`server/src/jobs/lease.ts`), Prometheus metrics (`server/src/observability/metrics.ts`) | TS/SQL | **ignore** (embed) / reuse (patterns) | See §7. Copy the patterns (lease, metrics label policy, append-only audit). Do not mount MC inside the tenant API. |
| 28 | Product AI agent registry | `server/src/db/schema.ts` line 5279 `ai_agents` table; MVP scope row BL-PRD-5.8-AI "agent registry" (`docs/08_PRODUCT/MVP_SCOPE_AND_ACCEPTANCE.md` line 57) | Tenant-facing AI agents (product feature) | Postgres | **ignore** | Name collision risk only: MC "agents" are dev-time executors, not tenant AI agents. Must not share tables or routes. |
| 29 | CI | `.github/workflows/ci.yml` (≈20 jobs), `deploy-api-staging.yml`, `staging-backup-drill.yml`, `restore-drill-quarterly.yml`, `staging-db-setup.yml`, `staging-uat-tenant.yml`, `mobile.yml`, `site.yml`, `deploy-pages.yml`, `deploy-hostinger.yml` | Every job `runs-on: ubuntu-latest` except `mobile.yml` macOS (`macos-15`). Scheduled: quarterly restore drill (`17 3 1 1,4,7,10 *`), weekly staging backup drill (`23 1 * * 5`). | YAML | **reuse** (as a cloud source) | MC collects these via the GitHub API (runs, jobs, conclusions). **Self-hosted runners: not found** (`grep self-hosted .github` empty, also on `main`). |
| 30 | Staging deploy | `deploy/staging/{docker-compose.yml,deploy.sh,mark-verified.sh,rollback.sh,README.md}` | Caddy → `api:3001` → external Postgres 16 on one VPS; guarded migrator with `pg_dump` backup; rollback tags | Compose + bash | **reuse** (host) | A compose overlay is the natural way to add an MC service on the same VPS, behind Caddy with its own hostname, and kept out of the `api` service (§7). |
| 31 | Monitoring stack | `deploy/monitoring/{prometheus.yml,rules/alerts.yml,alertmanager/,grafana/,docker-compose.monitoring.yml}` | Prometheus + Alertmanager + Grafana overlay with on-call roster | YAML/JSON | **reuse** | MC can expose `/metrics` and use the existing alert routing for "run stalled" alerts instead of building its own pager. |
| 32 | Sahel command deck | `project/sahel/command-deck.html` (served by `motaz/dashboard.mjs` at `/sahel`) | Static deck | HTML | **ignore** | `dashboard.mjs` itself labels its activity "not independently verified". |
| 33 | Agent company map | `tools/agent-company-map/` | Vite demo of a simulated AI company. Routing is keyword matching; "there's no LLM wired in" (its README). | React/Vite | **ignore** | A simulation, not infrastructure. |

---

## 3. Existing event and state formats

### 3.1 Motaz `events.jsonl` (`motaz/conductor-state/events.jsonl`)

- Writer: `mvp-conductor.ps1`, `-Action Monitor`, which appends a line only when the snapshot changed (`[IO.File]::AppendAllText(... @{at;kind='snapshot-changed';head} | ConvertTo-Json -Compress)`).
- 19 lines, 2026-10-06 → 2026-11-19, **one kind only**.
- Key order varies by line because the PowerShell hashtable is unordered.

```json
{"kind":"snapshot-changed","at":"2026-10-06T07:36:05.7046417Z","head":"e1b6f988959087441bd15ecd7f13c3a4efb56bea"}
{"head":"716b817cd0050455f2695042695a3b4a374e96f6","at":"2026-11-19T06:05:15.0545229Z","kind":"snapshot-changed"}
```

| Field | Type | Meaning |
|---|---|---|
| `kind` | string | always `snapshot-changed` |
| `at` | ISO-8601 UTC, 7 fractional digits | write time |
| `head` | 40-char SHA | `git rev-parse HEAD` of the OneDrive checkout |

No secrets were found in the file (pattern scan for `sk-`, `ghp_`, `github_pat`, JWT prefixes, `api_key=` and password values: no hits in `motaz/`).

### 3.2 Motaz heartbeat (`motaz/conductor-state/heartbeat-YYYY-MM-DD.json`)

```json
{"releaseVerification":"not-performed","quotaStatus":"usage tool did not return within bounded wait; …","head":"7a3bb30f…","taskCompletion":"none-inferred","monitorStatus":"completed","heartbeatAt":"2026-10-23T05:56:40.688Z","recordQuotaStatus":"not-run-no-fresh-evidence","workerLaunch":"disabled-pending-preflight","otherProviderQuotas":"not-refreshed"}
```

Free-text status fields. It is one file per day, and the newest is 2026-10-23.

### 3.3 Motaz task, quota, policy (`motaz/conductor-state/state.json`)

- `{version:"1", createdAt, tasks[54], quotas{10 providers}, policy, devices}`
- Task:
  ```json
  {"id":"T01","title":"Inventory both devices…","module":"devices-and-coordination","owner":"C/A, Q supplies B inventory","preferredProvider":"Codex","dependencies":[],"acceptance":"…","status":"pending","worktree":null,"baseSha":null,"writableFiles":[],"receipt":null}
  ```
- Quota: `{usedPercent, evidence, source, observedAt}`. Every provider is `null`/`unknown` except where `RecordQuota` ran.
- Policy:
  ```json
  {"hardLimitPercent":85,"softLimitPercent":70,"quotaFreshnessHours":6,"maxHeavyJobsPerDevice":1,"automaticWorkerLaunch":false,"automaticCommit":false,"automaticPush":false,"automaticMerge":false,"codexRole":"single-conductor","claudeRole":"specialist-review"}
  ```

### 3.4 Motaz usage receipt (input to `-Action RecordUsage`; stored in `conductor-state/usage.json`, which is not present in this checkout)

- Required: `provider`, `module`, `task`, `runId`, `evidence`.
- Optional numeric: `totalTokens`, `aiCredits`, `costUsd`. Each must be a non-negative number or `null`; `null` means unknown, not zero.
- Added on ingest: `receiptHash` (SHA-256 of the receipt file) and `at`.
- A duplicate `runId` is rejected.
- Source: `motaz/mvp-conductor.ps1` lines 99–117 and `motaz/CONDUCTOR_AUTOMATION.md` §"Usage receipts".

### 3.5 Motaz snapshot (`motaz/conductor-state/snapshot.json`)

Keys:
- `head`
- `modules[]`: `{module,total,complete,blocked,proposedProviders}`
- `capabilityCatalog[]`: per `CAPABILITY_REGISTRY` capability with receipt and token roll-ups
- `budgets[]`: `{provider,usedPercent,mode,observedAt}`. `mode` is one of `unknown-no-unattended-dispatch`, `stale-refresh-required`, `stop-new-model-work`, `limited-coordination-or-specialist-review`, `within-observed-budget`.
- `gateArtifact`
- `artifactHashes`: SHA-256 of 5 project-control files
- `readyAssignments[]`
- `certification: "NOT_CERTIFIABLE_UNTIL_REVIEWED_CANDIDATE_EVIDENCE"`

### 3.6 Fleet ledger (`tools/orchestrator/src/ledger.mjs`; live copy on `origin/fleet/control`)

- Event, from `event(kind, data)`:
  ```json
  {"id":"ev_mv14apw6tswn","at":"2026-10-09T15:25:47.286Z","kind":"assigned","taskId":"task_proof_readme","device":"HP","agent":"glm"}
  ```
- Kinds observed in the 98-event ledger: `planned 7, assigned 30, in_progress 15, blocked 7, needs_review 8, in_review 9, changes_requested 8, recheck 4, pushed 2, cancelled 4, answered 4`. The code also emits `dry-run`, `awaiting_exec`, `rate_limited`, `needs_human`, `approved`, `push_failed` (`src/runner.mjs`, `src/review.mjs`, `src/scheduler.mjs`).
- Task, from `makeTask()`: `id, title, sprint, description, contextRefs[], files[], acceptance[], capabilities[], preferredAgent, estimatedTokens (default 150000), priority 1–5, dependsOn[], status, device, agent, reviewer, branch, worktree, attempts, review{verdict,by,at,notes[]}, createdAt, updatedAt, history[≤50]{at,event,status,device,agent}`.
- Human queue, from `humanAsk()`: `id, taskId, agent, device, kind (question|permission|blocker), text, options, status (open|answered), answer, askedAt, answeredAt`.
- Usage (`ledger/usage.json`): `{agentId:{windowStartedAt,tokens,requests,blockedUntil,updatedAt}}` plus `__perf.{device}.{host,…}`. The 2026-10-12 values were glm 1,000,000 tokens, claude 300,000, byteplus 20,000.
- Supabase variant: one row in `public.fleet_state(id=1, version int, ledger jsonb, updated_at)` with RLS enabled and no anon policy (`tools/orchestrator/supabase/schema.sql`).

### 3.7 AGENTS_LIVE (`project-control/AGENTS_LIVE.json`)

- Top level: `{note, asOf, wave, waveName, waveNote, waveStartedAt, agents[17], shared{arbiter,note}}`.
- Agent: `{id:"03", name:"Integration & Release", team:"cmd", state:"done", startedAt, finishedAt, scope, owns[], blocks[], notes}`.
- `asOf` is `2026-10-03T02:30:00Z`, so the file is two months stale as of this audit.

### 3.8 Release-gate run record (`project-control/RELEASE_GATES.json` → `runs.*`)

Example:

```json
{"ran":false,"command":"node node_modules/vitest/vitest.mjs run …","reason":"DATABASE_URL and JWT_SECRET not set. …"}
```

Gates follow `{id,title,status:PASS|FAIL|UNCHECKABLE,evidence,checkedBy}`.

### 3.9 Ruflo SQLite (`.swarm/schema.sql`)

- `sessions(id, state JSON, status active|paused|completed|expired, project_path, branch, tasks_completed, created_at, updated_at, expires_at)`
- `trajectories(id, session_id, status active|completed|failed|abandoned, verdict, task, context JSON, total_steps, started_at, ended_at)`
- `trajectory_steps`, `memory_entries`, `patterns`, `graph_edges`, …
- Every table is empty in this checkout.

---

## 4. Gaps against the P0 components

| P0 component | What exists | Gap |
|---|---|---|
| **Universal execution registry** (permanent IDs for agents, tasks, sessions, runs) | Fleet `uid('task'\|'ev'\|'ask')` IDs (`src/util.mjs`); Motaz `T01…T54` task IDs and receipt `runId` (caller-supplied); AGENTS_LIVE `"01"…"25"` ring slots; ruflo `sessions.id` | No single ID scheme spans providers. Today there is no session or run entity separate from a task, so one task cannot carry several runs. No agent-identity record per provider/model/device/account. Motaz and Fleet task IDs do not map to each other or to `CAPABILITY_REGISTRY` except by free-text `module`. |
| **Local collectors** | Hook points only: `.claude/settings.json` hooks, `motaz/start-coding-agent.ps1` preflight, delegate relays' `result.json`, Fleet `exec/cli.mjs` | Not found: any process that records a Claude Code / Codex / GLM / Kimi / Gemini CLI run automatically. Motaz receipts are manual (`-ReceiptPath`). Fleet records only runs it launched itself. |
| **Cloud collectors** | GitHub Actions (≈30 jobs across 10 workflows), Vercel config (`vercel.json`), staging `/ready` (`deploy/staging/deploy.sh`), Prometheus scrape (`deploy/monitoring/prometheus.yml`) | Not found: any ingestion of GitHub workflow runs, Vercel deployments or VPS container state into an agent-run ledger. Deploy history lives only in GitHub and in rollback tags (`deploy/staging/mark-verified.sh`). |
| **Persistent logs** | `events.jsonl` (1 kind), Fleet `events.json` (≤98 events, rewritten as one JSON array per transaction), heartbeat files | No append-only, queryable, retained log. Fleet's array rewrite is not append-only, and its git store committed `*.tmp-*` files. Nothing captures run stdout/stderr or transcripts. |
| **Checkpoints** | Fleet `task.worktree` and `branch`; Motaz `baseSha` and `writableFiles` (always null/empty); ruflo `trajectory_steps` (empty) | Not found: a checkpoint record (SHA + dirty-diff hash + last step + resumable prompt). |
| **Liveness / recovery (P1, but P0 data needed)** | Fleet `in_progress` state; Motaz 6-h quota freshness; server advisory-lock lease pattern (`server/src/jobs/lease.ts`) | No per-run heartbeat, so a dead lane is indistinguishable from a slow one. `PARKED.md` #5 records six tasks orphaned this way. |
| **Provider budget model** | Motaz percentage policy and Fleet token windows, two separate models | Not unified. Motaz says token, credit, dollar and request units must never be summed (`CONDUCTOR_AUTOMATION.md`). Fleet sums tokens only. |
| **Self-hosted execution** | — | Not found: no `self-hosted` runner label in `.github/workflows/` (also checked `main`). The VPS runs only the staging API stack (`deploy/staging/docker-compose.yml`). |

---

## 5. Integration points

### 5.1 MC reads from (read-only)

| Source | Used for |
|---|---|
| `project-control/CAPABILITY_REGISTRY.json` | Attribution key for runs (`CAP-*`), the same key Motaz receipts use |
| `project-control/OWNERSHIP.json` | Path ownership for handover and conflict detection |
| `project-control/RELEASE_GATES.json`, `GOLDEN_PATHS.json`, `TEST_STATUS.json` | Link a run to the gate and golden-path evidence it produced. Store the file hash, as Motaz `artifactHashes` does. |
| `project-control/BLOCKERS.json`, `project-control/mvp/MVP_BLOCKERS.json` | "Blocked by" on runs and tasks |
| `motaz/conductor-state/state.json`, `provider-budgets.json`, `connections.json`, `subscriptions.json`, `devices.json` | One-time import of task, provider and device catalogue and quota policy |
| `origin/fleet/control:tools/orchestrator/ledger/*.json` | One-time historical backfill (98 events, task history, usage) |
| `tools/orchestrator/sprints/*.json` | Pre-scoped backlog, which `PARKED.md` names as the surviving roadmap |

### 5.2 MC writes to

| Target | How | Rule |
|---|---|---|
| `project-control/AGENTS_LIVE.json` | Extend `project-control/tracker/stamp-agents-live.mjs` with MC as a source. MC does not write the file directly. | Only `asOf`, `state`, `startedAt`, `finishedAt`; forward-only; name/id match only. These are the script's own constraints. |
| `project-control/delivery-control-center/baseline-data.js` | Add an `executions` block in `build-data.mjs`, produced from an MC export file (e.g. a JSON summary copied into `evidence/`) | Keep the snapshot model: dated, labelled with source, no live polling. The DCC README and AGENTS_LIVE note both reject pretending a static page is live. |
| `project-control/delivery-control-center/` UI | New nav button and `view-executions` section in `index.html`, render function in `app.js`, matching the 8 existing views | Bilingual EN/AR labels as the existing nav already does. The DCC is a project-control artifact, not `app/src`, so the app's CI static gates do not apply. Keep the same conventions anyway. |
| `motaz/conductor-state/*` | Do not write | Superseded. Import once, then mark it read-only in MC's own docs. |
| Any generated registry (`MASTER_REGISTRY`, `CAPABILITY_REGISTRY`, `STATUS`, `RELEASE_GATES`, `GOLDEN_PATHS`) | Never | Their headers say "Never hand-edit; re-run the generator". |

### 5.3 Collector hook points (where MC should mint run IDs)

1. Claude Code: `.claude/settings.json` hooks (SessionStart, PreToolUse, and a Stop hook, which does not exist yet).
2. Other CLIs launched locally: `motaz/start-coding-agent.ps1`, after the worktree check passes.
3. Delegated CLIs: the `.agents/skills/*-delegate` relays' `result.json`.
4. CI: GitHub workflow-run API for the workflows in §2 #29.
5. Staging: `deploy/staging/deploy.sh` / `mark-verified.sh` outcomes and the Prometheus targets in `deploy/monitoring/prometheus.yml`.

---

## 6. Constraints and risks

1. **Committed secrets (Critical).**
   - `tools/orchestrator/env.fleet` is tracked (`git ls-files tools/orchestrator`) and holds five real-looking API key values. The `.gitignore` entries `.env.fleet` (lines 46 and 49) and `tools/orchestrator/.gitignore` (`.env.fleet`) do not match the undotted name.
   - It is absent from `project-control/SECRET_ROTATION_LOG.json`.
   - The keys should be treated as exposed and rotated by the owner (`tools/orchestrator/KEYS.md` lists the rotation pages). History rewriting would follow the existing runbook `tools/orchestrator/docs/SECURITY-git-history-purge.md`.
   - MC must not import anything from `tools/orchestrator/` until this is resolved.
   - MC collectors must store redacted metadata only, as `CONDUCTOR_AUTOMATION.md` already requires ("not prompts, keys or raw .env output").
2. **Secret-adjacent reads in existing tools.** `motaz/dashboard.mjs` `status()` reports the byte size of `server/d.key`, and `.gitignore` line 54 notes that file is "named like a key". MC should not inspect key files at all.
3. **Tracked binary state.** `.swarm/memory.db` and `.swarm/hnsw.index` are tracked in git. Last commit to them was 2026-10-19; both are currently empty. Any MC use of ruflo memory would churn tracked binaries, so MC's store must live outside the repo.
4. **MVP isolation.**
   - MVP scope is the 13 product domains in `docs/08_PRODUCT/MVP_SCOPE_AND_ACCEPTANCE.md` §2.1. MC is not among them, and the document is still "PROPOSED — PENDING OWNER APPROVAL".
   - Adding MC tables, routes or screens to `server/` or `app/src` would enter the generated registries (`app/scripts/build-registry.mjs` feeds `MASTER_REGISTRY.json`) and the release-gate denominators, and so change MVP numbers.
   - `ai_agents` (`server/src/db/schema.ts` line 5279) is a product table and must not be overloaded.
   - The project memory and Phase 2 rules say non-MVP work stays on `phase-2/*` until the owner approves a merge.
5. **Repository rules MC tooling must honour.** `AGENTS.md`: agents do not `git add/commit/push`; no new dependencies inside product packages; no `.env*` edits. The Fleet "only the reviewer pushes" rule (`orchestrator.config.json` `denyGitPush`) and Motaz `automaticCommit/Push/Merge: false` agree with these rules. MC is an observer and recorder, not a merger.
6. **OneDrive path coupling.**
   - Hard-coded `C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified` appears in `motaz/mvp-conductor.ps1`, `motaz/start-coding-agent.ps1`, `motaz/CONDUCTOR_AUTOMATION.md`, `motaz/CODING_TOOL_SETUP.md`, `motaz/MVP_TWO_DEVICE_EXECUTION_PLAN.md`, two heartbeat files and `tools/orchestrator/setup-dell.ps1`.
   - This worktree is outside OneDrive, so the conductor's `Monitor` here would still hash the OneDrive checkout, not this one.
   - OneDrive sync also races with JSON rename-writes. Both tools write `x.new`/temp files then rename (`dashboard.mjs` `save()`, `mvp-conductor.ps1` `Save-Json`), and Fleet committed `*.tmp-*` files (`origin/fleet/control`).
   - MC's local spool should live under `%LOCALAPPDATA%`, not under OneDrive or inside the repo.
7. **Windows/PowerShell specifics.**
   - Motaz uses `ConvertFrom-Json -AsHashtable`, which is PowerShell 7 only (invoked as `pwsh`).
   - Hooks in `.claude/settings.json` call `python3` and a bash script; on this Windows host they depend on Git Bash and Python being on PATH.
   - `tools/orchestrator/docs/SECURITY-git-history-purge.md` notes that git-for-Windows `fast-import` rejects a colon path present in this history.
   - Collectors should be Node (already required everywhere) rather than PowerShell, to run on HP, Dell, the VPS and CI alike.
8. **Stale truth.** AGENTS_LIVE `asOf` is 2026-10-03, Motaz's last event is 2026-11-19, and the DCC snapshot `extractedAt` is 2026-11-07 with `repositoryHeadAtCapture: "UNKNOWN"` (`baseline-data.js`). MC must carry `observedAt` and source SHA on every record and show staleness, as the Motaz 6-hour rule and the DCC labels already do.
9. **Prior-art warning.** Fleet's evaluation shows that coordination overhead without recovery or quality gains cost ~2.8M tokens for one unmerged 5-line PR (`docs/orchestration/PARKED.md`). MC P0 should record and observe only, and not schedule or dispatch, until the registry proves useful.
10. **Single VPS.** Staging is one VPS behind Caddy with an on-host database reached by name (`deploy/staging/README.md`; commit `6c5e47deb4` on `otpcode`). Co-hosting MC adds load and blast radius to the staging API host. Use a separate compose project and database role at minimum.

---

## 7. Recommendation: separate service, not embedded in the SalisAuto server

**Run Mission Control as a separate service with its own database (or at least its own Postgres database and role), its own compose project on the VPS, and a static-export bridge into the Delivery Control Center.**

The reasons below come from the files above:

1. **Tenancy model mismatch.**
   - Every SalisAuto tenant table requires `org_id`, RLS and `withTenant()` (`AGENTS.md` "Server rules"; `server/src/db/tenant.ts`).
   - MC data is cross-project and operator-only. In SalisAuto it could only exist as platform-scope rows with `org_id = NULL`, the pattern `server/src/audit/platform.ts` reserves for the superadmin audit trail.
   - Putting agent runs there would mix developer-tool telemetry into the product's audit and RLS surface, and `audit:vx` holders' views depend on that surface's invariants.
2. **MVP isolation.** Any route or table in `server/` changes generated registries and gate counts (`project-control/MASTER_REGISTRY.json`, `RELEASE_GATES.json`) and would need `requirePermission` entries in `packages/contract/src/rbac.ts`. That is a contract change inside a frozen MVP (`docs/08_PRODUCT/MVP_SCOPE_AND_ACCEPTANCE.md`).
3. **Provider independence and multi-project scope.** MC is meant to cover projects beyond SalisAuto, plus CI, Vercel and the VPS. The SalisAuto API's deploy cadence, migration guard (`deploy/staging/deploy.sh`) and downtime would then govern the tool meant to watch them. A monitor that dies with the thing it monitors cannot do recovery.
4. **Prior art says the store must be a real database, outside git.** Fleet's git store and single-row jsonb ledger are the documented failure points (`PARKED.md` #1; `supabase/schema.sql` singleton row). A separate Postgres schema with append-only `events`, `runs`, `checkpoints` and `heartbeats` tables solves this without touching product migrations.
5. **Reuse is by pattern, not by import.** The parts of `server/` worth having can be copied into a small standalone service without coupling: advisory-lock leases (`server/src/jobs/lease.ts`), the label-safe hand-rolled Prometheus exporter (`server/src/observability/metrics.ts`) and append-only audit semantics. MC can also authenticate operators with its own token and keep the per-boot CSRF token, origin check and body cap from `motaz/dashboard.mjs`.
6. **Hosting is already available.**
   - Add an MC service plus its database role to a separate compose project next to `deploy/staging/` behind the same Caddy pattern.
   - Expose `/metrics` to the existing Prometheus/Alertmanager overlay (`deploy/monitoring/`) for stalled-run alerts.
   - Run local collectors as Node scripts on HP and Dell that spool to `%LOCALAPPDATA%` and post to the service when online.
7. **Dashboard extension stays static.** The Delivery Control Center remains the human-facing view. `build-data.mjs` gains an `executions` export read from an MC summary file, consistent with its snapshot discipline. A live MC UI, if wanted in P1, is MC's own page and is linked from the DCC.

**Initial ownership boundaries for the architect:**
- MC writes only its own store, its export file in `project-control/delivery-control-center/evidence/`, and AGENTS_LIVE through the existing stamper.
- MC reads the project-control registries, the Motaz state and the Fleet ledger.
- MC never schedules, commits, pushes or merges in P0.
