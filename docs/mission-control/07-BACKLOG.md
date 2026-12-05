# SALIS Mission Control — Implementation Backlog (Phase 0 output)

Status: proposal, awaiting owner approval. Nothing below is built yet.
Inputs: 01 (audit), 02a/02b (feasibility), 03 (architecture), 04 (event contract), 05 (data model), 06 (recovery model).
Track: Phase 2. Branch `phase-2/mission-control` → PRs into `phase-2/base`, never `main` (see project memory on the Phase 2 track).

## Rules for every task

- A task is **done** only with evidence: the listed tests pass in CI (or a recorded local run with the command and output), and the acceptance checks are shown, not asserted.
- An integration is **functional** only if it is in tier A/B of 02a/02b *and* `mc doctor` has probed it on the operator's machine. Everything else is labelled `unverified` in the UI.
- One writer per worktree. Parallel tasks below never share files; the integration owner alone edits `package.json` workspaces, lockfiles and migrations ordering.
- No credentials in code, events, fixtures or docs. No production deploy; staging VPS only, and only after M5 is approved.
- Model assignment: **Opus** for contract/schema/security/recovery design and review; **Sonnet** for implementation against a fixed contract; an independent **reviewer** (never the author) signs off each milestone.

## M0 — Preconditions (blocking)

| ID | Task | Owner | Acceptance |
|---|---|---|---|
| MC-000 | **Rotate the five API keys committed in `tools/orchestrator/env.fleet`** (tracked on `origin/main` since 4b44260728). Remove the file, fix `.gitignore` (`env.fleet` without the dot), record the rotation. | Owner (human) | Old keys revoked at each provider; file gone from `main`; secret scan of `main` clean. History purge is a separate owner decision. |
| MC-001 | Decide the nine open questions in §Decisions below. | Owner | Answers recorded in `DECISIONS.md` (Phase 2 section). |
| MC-002 | Decide where the code lives: this repo under `mission-control/` + `packages/mc-contract`, or a new repo. | Owner | Recorded; paths below assume in-repo. |

## M1 — Contract and registry core (P0)

| ID | Task | Deps | Model | Acceptance | Tests |
|---|---|---|---|---|---|
| MC-101 | `packages/mc-contract`: zod schemas for envelope `mc.event/1` and every payload type in 04; ULID helpers; redaction rule set (versioned). | M0 | Opus | Schemas compile; the three example events in 04 validate; one invalid example per type is rejected. | Unit: schema round-trip, rejection cases, redaction detectors against a fixture corpus (fake secrets only), ≥ 90% line coverage of the package. |
| MC-102 | DB migrations from 05: registry tables, partitioned `events`, `event_dedup`, leases with partial unique indexes, approvals with self-approval CHECK, audit log, RLS by project. | MC-101 | Opus write, Sonnet test | `migrate up` then `down` then `up` clean on Postgres 16; partition manager keeps 3 months of partitions ahead. | Integration (testcontainers or the CI Postgres service): self-approval insert fails; two active leases on one branch fail; cross-project read blocked by RLS. |
| MC-103 | `mission-control/server` ingest: `POST /v1/events` (batch ≤ 500 / 2 MB), per-event status, idempotency, server-side redaction, synchronous projection into sessions/runs/checkpoints/leases/cost, `NOTIFY`. | MC-102 | Sonnet | Re-posting a batch returns `duplicate` for every event and inserts nothing; an event whose projection fails is still stored and retried, never dropped; a planted fake token is stored as `[REDACTED:...]`. | Integration: idempotency, ordering, oversize rejection, redaction-missed counter, 401 without collector token. |
| MC-104 | Collector tokens + RBAC roles (owner, operator, viewer, collector, agent, reviewer-agent, system — as in 05) and audit log on every write. | MC-102 | Opus | Token is hashed at rest; revoked token rejected within one request. | Integration per role × endpoint matrix. |

## M2 — Local collector (P0, Windows first)

| ID | Task | Deps | Model | Acceptance | Tests |
|---|---|---|---|---|---|
| MC-201 | `mc` CLI skeleton (Node 20), config, `mc doctor` (probes CLI versions, hook names, resume flags; writes `adapters.capabilities`). | MC-101 | Sonnet | `mc doctor` on the operator PC lists each installed CLI with verified/unverified per capability. | Unit with fixture CLIs; manual run output attached as evidence. |
| MC-202 | `mc hook <event>` + spool (append-only JSONL, offsets, 16 MB rotation). Never fails the agent: exits 0 on internal error. | MC-201 | Sonnet | p95 < 50 ms on the operator PC; with the network unplugged the hook still succeeds. | Unit: spool rotation/offsets, crash mid-write; timing benchmark recorded. |
| MC-203 | `claude-code` adapter: map hook payloads → envelopes; install hooks only with operator consent (`mc install`), at the location 03 specifies. | MC-202 | Sonnet | A real Claude Code session in a scratch repo produces session.started → tool.* → session.ended in the DB. | Contract tests from recorded (redacted) hook payloads; one live smoke run, evidence attached. |
| MC-204 | `mc daemon`: ordered upload with backoff, 30 s heartbeat, Task Scheduler install, `mc status`. | MC-103, MC-202 | Sonnet | Kill the API for 10 min mid-session: no event lost, order preserved after recovery. | Integration with a fake server; chaos test of the outage case. |
| MC-205 | `generic-cli` wrapper `mc run -- <cmd>` (start/exit, argv redacted, stdout/stderr tails as artifacts). | MC-202 | Sonnet | Wrapping `codex exec` and `aider` produces `run.started` and `run.completed`/`run.failed` with artifacts. | Unit + one recorded run per CLI. |
| MC-206 | Model profiles for GLM, Kimi, DeepSeek through the Claude Code adapter (per-profile `ANTHROPIC_BASE_URL`, key read from OS keychain, never from files). | MC-203 | Sonnet | Profile switch is recorded in `session.started.model_backend`; `mc doctor` marks each profile verified only after a live probe. Check each provider's terms (02a caveats) before enabling. | Unit for profile resolution; live probe evidence per profile. |

## M3 — Checkpoints, artifacts, repo state (P0)

| ID | Task | Deps | Model | Acceptance | Tests |
|---|---|---|---|---|---|
| MC-301 | Artifact store (`fs` driver, sha256 addressing, idempotent PUT, refcount, 30-day GC). | MC-103 | Sonnet | Same blob uploaded twice stores once; hash mismatch rejected. | Integration. |
| MC-302 | Repo snapshot without touching the user's index (temp index → write-tree → dangling commit → bundle), with secret detectors run over the patch and untracked files before upload; a hit quarantines the snapshot. | MC-301 | Opus | A planted fake key in an untracked file blocks upload. Snapshot of a dirty worktree restores to an identical tree hash in a fresh clone; the user's `git status` is unchanged before/after. | Integration on fixture repos: dirty, untracked, binary, submodule-free; Windows path cases. |
| MC-303 | Checkpoints: on PreCompact, Stop, periodic (10 min / 20 tool results), manual `mc checkpoint`; `verified` only after server confirms all artifacts. | MC-302, MC-204 | Sonnet | A session produces verified checkpoints; a missing artifact leaves it `pending`. | Integration. |

## M4 — Cloud collectors and imports (P0)

| ID | Task | Deps | Model | Acceptance | Tests |
|---|---|---|---|---|---|
| MC-401 | GitHub adapter: HMAC-verified webhooks (push, pull_request, check_suite, workflow_run) + 15-min backfill poller. | MC-103 | Sonnet | A PR and its CI run on the SalisAuto repo appear as `repo.state` and `artifact.created`. Mark repo-webhook details unverified until 02b gaps are closed. | Integration with recorded webhook fixtures; signature failure case. |
| MC-402 | Conductor importer for `motaz/conductor-state/*` (snapshot-changed → repo.state; usage → cost.recorded, null stays null). | MC-103 | Sonnet | Full import is idempotent (second run inserts 0). | Unit against a redacted copy of the real files. |
| MC-403 | OTLP/HTTP receiver (traces + logs) translated per 04 §7. | MC-103 | Sonnet | A sample GenAI span from a test script lands as step events per 04 §7. | Unit on fixture payloads (JSON + protobuf). |
| MC-404 | Feed `project-control/AGENTS_LIVE.json` through its existing stamp script (forward-only); export a static Executions snapshot for the Delivery Control Center via `build-data.mjs`. | MC-103 | Sonnet | DCC shows an Executions view from a snapshot; no live dependency. | Unit for the export shape; DCC build passes. |

## M5 — Staging deployment on the VPS (P0, needs owner approval)

| ID | Task | Deps | Model | Acceptance | Tests |
|---|---|---|---|---|---|
| MC-501 | Separate compose project `mc` (mc-api, mc-worker, mc-db) behind the existing reverse proxy at `mc.salisauto.app`; reach the DB by service name, not the bridge IP. | M1–M4 | Sonnet | Healthcheck green; SalisAuto staging unaffected (its smoke tests still pass). | Deploy checklist + smoke script output. |
| MC-502 | Nightly encrypted off-host backup of mc-db + artifact volume, and a restore drill. | MC-501 | Sonnet | Restore into a scratch DB reproduces row counts and a chosen checkpoint restores to the same tree hash. | Drill log attached. |

**P0 exit criteria:** one week of the operator's real Claude Code work recorded with no event loss across at least one forced outage; every session has verified checkpoints; any checkpoint restores to its recorded tree hash.

## M6 — Dashboard (P1)

| ID | Task | Deps | Model | Acceptance |
|---|---|---|---|---|
| MC-601 | SPA at `/ui` (Live sessions, Session timeline, Task board, Leases, Interruptions queue, Approvals inbox, Cost) with SSE; capability badges show `verified` / `unverified`. | P0 | Sonnet (UI), Opus review | Playwright E2E on each view; axe clean; a session started on the PC appears within 5 s. |
| MC-602 | Sign-in (passkey or Cloudflare Access per MC-001) + MFA for owner. | MC-601 | Opus | Unauthenticated requests to `/ui` and `/v1/*` (except ingest with collector token) rejected. |

## M7 — Recovery and handover engine (P1)

| ID | Task | Deps | Model | Acceptance |
|---|---|---|---|---|
| MC-701 | Leases: acquire/renew/suspend/transfer with fencing; git pre-commit/pre-push/prepare-commit-msg hooks in managed worktrees. | MC-303 | Opus | Second agent on the same branch is refused server-side and by the local hooks; commits carry `MC-Lease` trailer. Local enforcement is advisory (`--no-verify` bypasses it); server-side enforcement on push is a later task. |
| MC-702 | Interrupt detector (heartbeat silence > 5 min, limit/error signatures) + recovery packager (05 §5). | MC-303 | Opus | Simulated rate-limit stop produces `session.interrupted` and a recovery package artifact within 1 min. |
| MC-703 | Recovery actions from 06: retrieve, resume (native where `mc doctor` verified), retry, replay, transfer, fork, rollback, compare, export. Engine emits a `LaunchSpec`; the local collector executes it. No auto-transfer unless enabled per MC-001. | MC-701, MC-702 | Opus design, Sonnet impl | The 06 §6 acceptance tests pass, including the scripted scenario: Claude Code interrupted → package → GLM profile continues on the verified tree → reviewer approves. |
| MC-704 | `codex-cli` adapter with native `exec resume` once verified (rollout format unconfirmed in 02a). | MC-205 | Sonnet | Resume works on the operator PC, evidence attached; otherwise stays reconstructed-only. |

## M8 — Approvals (P1)

| ID | Task | Deps | Model | Acceptance |
|---|---|---|---|---|
| MC-801 | Approval requests with risk levels; self-approval blocked by DB constraint; high/critical need a human; critical needs a second confirmation. Reviewer-agent scope per MC-001. | MC-703 | Opus | Integration tests for every risk × approver combination. |

## Later (not scheduled; each needs a fresh Phase 0 note)

Multi-agent orchestrator and workflow builder (pg-boss first), cost budgets and alerts, notifications/escalation, prompt library, shared memory/knowledge base, agent performance scoring, additional adapters in 02a order (OpenCode, Kimi Code CLI, Qwen Code, Hermes), n8n/Vercel/Docker/Hostinger cloud collectors (after their unverified items are confirmed), and the remaining dashboard sections. ChatGPT and Replit stay manual-import only (tier D).

## Decisions for the owner (MC-001)

1. Separate Postgres container for Mission Control (recommended) or share the staging cluster.
2. Artifacts on VPS disk with encrypted off-host backup (recommended for P0), or S3 from day one.
3. Store full transcripts and message content (`store_content`), or metadata + hashes only.
4. Allow pushing `refs/mc/*` snapshot refs to GitHub, or bundles only (recommended).
5. May a reviewer agent approve medium-risk changes. Review found agents share the OS user with the collector token, so agent approvals are forgeable today: proposed human-only for medium until reviewer credentials are isolated; never high/critical.
6. Allow `auto_transfer` to another provider without a human (proposed: off in P1).
7. Mission Control in this repo or its own repo.
8. Dashboard sign-in: passkey, or Cloudflare Access in front.
9. Automation auth: Anthropic does not allow Pro/Max subscription logins in other tools, so automated runs need an API key; Z.ai coding-plan terms are unclear. Confirm which keys/plans automation may use.

## Suggested agent assignment for M1–M3 (first build wave)

Parallel lanes, separate worktrees, no shared files:
- Lane A (Opus): MC-101 → MC-102 → MC-104 (integration owner for migrations and workspace manifests).
- Lane B (Sonnet): MC-201 → MC-202 → MC-203 (starts on MC-101's frozen schema).
- Lane C (Sonnet): MC-103 after MC-102 lands, then MC-301.
- Reviewer (Opus, independent): reviews each lane's PR into `phase-2/base`.
