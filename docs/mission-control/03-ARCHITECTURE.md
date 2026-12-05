# 03 - Architecture

Status: Phase 0 design, not implemented. Companion files: `04-EVENT-CONTRACT.md`, `05-DATA-MODEL.md`, `06-RECOVERY-MODEL.md`, `02b-FEASIBILITY-PLATFORMS.md`.

## 1. Goal and non-goals

Mission Control (MC) is the system of record for AI-agent work. A provider's chat history is treated as a cache, never as the source of truth. Any agent (Claude Code, Codex, GLM, Kimi, a later one) must be able to continue a task from what MC holds, without the original provider being reachable.

P0 (build first): universal execution registry with permanent IDs, local collector, cloud collectors, persistent event log, checkpoints with repo state.
P1: monitoring dashboard, recovery and handover engine.
Deferred: see section 11.

Hard rules this design enforces in code, not by convention:

| Rule | Enforced by |
|---|---|
| Native resume is distinguished from reconstruction | `session.resumed.mode` is `native` or `reconstructed`; recovery actions declare which they used (06) |
| Agents never self-approve high-risk changes | Approval service refuses a grant when the approver is an agent and risk >= medium (agents may only `recommend` above `low`), or when approver == author; the same rules are DB constraints with decider kind pinned by composite FK (05 `approvals`) |
| One writer per worktree | Lease on `(repo_id, branch)` and on `worktree_path`, with fencing token; local pre-commit/pre-push hook checks it |
| Works when any provider is down | No provider call on the ingest, registry, checkpoint, lease or recovery-package path. LLM summarization is optional enrichment |
| No credentials in events | Two redaction passes (collector, server); unredactable payloads are quarantined, not stored |
| Human approval before production deploy | `deploy.production` action is risk `critical`; only a human principal can grant; two-step confirm |

## 2. Stack choice

| Concern | Choice | Why / when to revisit |
|---|---|---|
| Language, packaging | TypeScript, new workspaces `mission-control/server`, `mission-control/collector`, `packages/mc-contract` | Same toolchain as `server/` and `packages/contract`. Kept separate from the SalisAuto contract because MC is multi-project and must not depend on SalisAuto tenancy |
| API | Fastify 5 + zod (via `packages/mc-contract`) | House stack |
| DB | PostgreSQL 16, Drizzle for queries, raw SQL migrations for partitions/triggers | House stack; RLS by project as in `server/src/db/tenant.ts` |
| Queue | pg-boss in the same database | Agrees with 02b. Retries, singleton keys, cron, dead-letter, transactional enqueue. Temporal deferred |
| Live updates | SSE fed by PostgreSQL `LISTEN/NOTIFY` | One operator, a few browser tabs. No Redis/WebSocket broker needed |
| Artifact store | Content-addressed blobs behind an `ArtifactStore` interface; driver `fs` (VPS volume) first, `s3` driver reusing `@aws-sdk/client-s3` already in `server/` | Off-host copy comes from the nightly backup job until `s3` is enabled |
| Logs/metrics of MC itself | pino to stdout, Docker log rotation | Loki/Prometheus deferred until there is a second host |
| Secret encryption | AES-256-GCM `v1.<iv>.<tag>.<ct>` format, same as `server/src/security/secretbox.ts`, key `MC_SECRETS_KEY` from env | Reuse a reviewed primitive |
| Event bus | None. Postgres is the bus | Kafka deferred indefinitely at this scale (thousands, not millions, of events per hour) |

## 3. Context diagram

```mermaid
flowchart LR
  operator([Operator - one person, Windows 11])
  subgraph agents[Agent runtimes]
    cc[Claude Code CLI<br/>incl. GLM/Kimi via Anthropic-compatible endpoint]
    codex[Codex CLI]
    other[Other CLIs via mc run wrapper]
    cloudag[Cloud agents<br/>GitHub Actions, OTLP emitters]
  end
  MC[[SALIS Mission Control<br/>registry, logs, checkpoints, leases, recovery]]
  gh[(GitHub repos + Actions)]
  prov[(Model providers<br/>Anthropic, OpenAI, Zhipu, Moonshot)]
  vps[(Hostinger VPS - Docker)]

  operator -- dashboard, approvals, mc CLI --> MC
  cc -- hook events via local collector --> MC
  codex -- wrapped events via local collector --> MC
  other -- wrapped events --> MC
  cloudag -- OTLP / webhooks --> MC
  gh -- webhooks + polling --> MC
  agents -- prompts, completions --> prov
  MC -. never on the critical path .- prov
  MC -- runs on --> vps
```

## 4. Container diagram

```mermaid
flowchart TB
  subgraph win[Operator PC - Windows 11]
    hooks[Claude Code hooks<br/>mc hook &lt;event&gt;]
    wrap[mc run -- &lt;cli&gt;<br/>wrapper for non-hook CLIs]
    spool[(Spool<br/>%LOCALAPPDATA%/SalisMC/spool/*.jsonl)]
    daemon[mc daemon<br/>flusher, git snapshotter,<br/>heartbeat, lease keeper]
    githook[git pre-commit / pre-push<br/>lease check]
    hooks --> spool
    wrap --> spool
    daemon --> spool
    githook -. reads lease cache .- daemon
  end

  subgraph vps[Hostinger VPS - docker compose project mc]
    proxy[Reverse proxy - existing<br/>TLS, mc.salisauto.app]
    api[mc-api - Fastify<br/>ingest, query, SSE, approvals,<br/>leases, OTLP/HTTP, webhooks, UI static]
    worker[mc-worker - same image<br/>pg-boss handlers: recovery packager,<br/>interrupt detector, lease reaper,<br/>partition manager, retention, pollers]
    db[(mc-db - PostgreSQL 16<br/>registry, events, pg-boss)]
    blobs[(Artifact volume<br/>/srv/mc/artifacts, sha256 addressed)]
    proxy --> api
    api --> db
    worker --> db
    api --> blobs
    worker --> blobs
  end

  daemon -- HTTPS batch POST /v1/events<br/>collector token --> proxy
  daemon -- PUT /v1/artifacts/:sha256 --> proxy
  browser[Dashboard in browser] -- HTTPS + SSE --> proxy
  ghwh[GitHub webhooks] --> proxy
```

## 5. Components

### 5.1 Ingest API (`mc-api`, `/v1/events`)
- Accepts batches of up to 500 envelopes / 2 MB. Validates each against `mc.event/1` (04). Returns per-event status `accepted | duplicate | rejected | quarantined` plus `projection: done | pending`, so the collector can advance its spool offset precisely. `rejected` is used only for envelopes that fail schema/authority checks, never for projection problems.
- Idempotent: dedup on `(collector_id, idempotency_key)` through `event_dedup` (05), in the same transaction as the insert.
- Runs the server-side redaction pass (5.10) before insert. The whole serialized envelope is capped at 64 KB (single limit used everywhere); larger content goes to artifacts by reference.
- Projection never loses an event: the raw (redacted) event is always inserted first; projection into registry tables (sessions, runs, checkpoints, leases, cost) runs inside a SAVEPOINT. If it fails (unknown session, FK not yet present because of out-of-order arrival, bug), the savepoint is rolled back, the event stays stored, a row goes into `event_projections` with state `pending`, and a pg-boss job retries with backoff (dead-letter after 24 h, shown on the dashboard). `message`/`tool.*` only touch `events` plus counters.
- Emits `NOTIFY mc_events, '<project_id>:<event_id>'` after commit for SSE.
- Also exposes `POST /v1/otlp/v1/traces` and `/v1/otlp/v1/logs` (OTLP/HTTP JSON and protobuf) translated per 04 section 7, and `POST /v1/webhooks/github` (HMAC-verified).

### 5.2 Local collector (`mc` CLI, Node 20, Windows first)
- `mc hook <event>`: invoked by Claude Code hooks. Reads hook JSON from stdin, builds an envelope, appends one record to the spool, exits. No network, never blocks or fails the agent (exit 0 even on internal error; errors go to `mc.log`). Target < 50 ms p95 is unverified for Node cold start on Windows; if measured higher, hooks that need no reply (`PostToolUse`, `Stop`, `SessionEnd`) are registered as async/background hooks where the installed Claude Code version supports it, or `mc hook` becomes a thin client that hands the payload to the running daemon over a named pipe and falls back to the spool.
- **Offline ID and seq allocation** (several `mc hook` processes run concurrently, including subagents, and must agree on ids):
  - Per native session there is a state file `%LOCALAPPDATA%/SalisMC/sessions/<adapter>-<native_session_id>.json` holding the MC `session_id`, current `run_id`, `task_id`, and `next_seq`. Each hook takes an exclusive lock on `<file>.lock` (created with `fs.open(..., 'wx')`, retried for up to 200 ms, stale after 5 s), reads/increments/writes the state with write-to-temp-then-rename, and releases. The first hook for an unknown native session mints the ULIDs.
  - Each session writes its own spool file `spool/<session_id>.jsonl`, and the record is appended while the lock is held. Concurrent `appendFile` from separate processes is not atomic on Windows, so the lock is what guarantees whole lines and seq order.
  - `source.seq` is therefore monotonic per session stream; the server's gap detection keys on `(collector_id, session_id, seq)`. Daemon-originated events (heartbeat, snapshots) use the same lock.
  - Line limit 64 KB (same as envelope cap); anything larger is written to `spool/blobs/<sha256>` first and referenced.
- `mc run --task <id> -- <command...>`: wrapper for CLIs without hooks (Codex, Kimi CLI, Aider...). Records start/exit, argv (redacted), duration, stdout/stderr tails as artifacts, and git snapshots before and after.
- `mc daemon` (started at logon by Task Scheduler): uploads the spool in order, retries with backoff, keeps a 30 s heartbeat per live session, takes periodic git snapshots (every 10 min or 20 tool results, whichever first) of worktrees with a live session, renews leases, caches lease state for the git hook.
- `mc checkpoint`, `mc lease acquire|release|status`, `mc resume`, `mc handover accept`, `mc export`: operator and agent commands.
- Spool: append-only JSONL files per session, rotated at 16 MB, with an `offsets.json` per file.
- Before upload, the daemon strips local-only fields (`native.transcript_path`, absolute paths outside the repo root are rewritten as repo-relative or `<outside-repo>`). Survives reboots and MC downtime indefinitely (bounded by disk; alarm at 1 GB).

### 5.3 Cloud collectors
Server-side adapters run inside `mc-worker`, each with its own collector identity and token:
- GitHub: webhooks (push, pull_request, check_suite, workflow_run) plus a 15-minute poller to backfill missed deliveries. Produce `repo.state`, `artifact.created` (CI logs), and approval evidence (CI green).
- OTLP: any agent that can export OTLP (own scripts, Actions jobs, Claude Code telemetry if enabled) posts to 5.1.
- Conductor importer: one-shot and incremental import of `motaz/conductor-state/*` (04 section 8).
- Provider APIs: only where a documented API exists (see 02b); none are required for P0.

### 5.4 Adapter SDK (`packages/mc-contract` + `mission-control/collector/src/adapters`)
An adapter turns one runtime's native signals into envelopes and declares capabilities:

```ts
interface AdapterCapabilities {
  hooks: boolean              // emits events in real time
  nativeResume: 'none' | 'same-host' | 'any-host'
  resumeCommand?: string      // e.g. 'claude --resume {native_session_id}' - verified per version by mc doctor
  transcriptExport: boolean   // can we copy the provider transcript into an artifact
  costReporting: 'exact' | 'estimated' | 'none'
  modelBackends: string[]     // e.g. claude-code adapter may front anthropic, zhipu-glm, moonshot-kimi
}
interface Adapter {
  id: string; version: string; capabilities: AdapterCapabilities
  toEnvelopes(native: unknown, ctx: CollectorContext): Envelope[]
  buildLaunch(seed: RecoveryPackage, mode: 'native' | 'reconstructed'): LaunchSpec // argv, env names (not values), cwd, seed file
}
```
P0 adapters: `claude-code` (hooks), `generic-cli` (wrapper), `conductor` (import), `github` (cloud), `otlp` (cloud). `codex-cli` adapter in P1 (wrapper first, native resume when `mc doctor` verifies the command).
Capabilities are probed and recorded in `adapters` (05), not assumed; `mc doctor` runs the resume command in `--help` mode and records the version.

### 5.5 Registry
Tables `projects, repos, agents, adapters, collectors, tasks, sessions, runs` (05). All IDs are ULIDs, minted by whoever first observes the entity (usually the collector, so registration works offline) and never reused. Provider-native IDs are stored alongside, never used as keys. Tasks also get a human key (`SALIS-T-0142`; imported conductor tasks keep `T01`..`T54` as `external_key`).

### 5.6 Checkpoint store
A checkpoint is an immutable row + a manifest artifact (the recovery package, 05 section 5) + a repo snapshot (05 section 2, `repo_snapshots`). Created on: `PreCompact`, `Stop`, every periodic snapshot that changed the tree, before any handover/rollback, and on `mc checkpoint`. A checkpoint is only `verified` after the server confirms that all referenced artifacts exist with matching hashes.

### 5.7 Artifact store
Blobs keyed by `(project_id, sha256)`, path `<project_id>/ab/cd/<sha256>`, written once. Dedup is per project only. `PUT` always requires the full body and the server re-hashes it before answering, and the response is identical whether or not the blob already existed, so a collector cannot use PUT/HEAD as an existence oracle for content it does not have; there is no unauthenticated HEAD. Every artifact upload passes the content scanner (5.10 step 5) before it is stored. Types: git bundle, patch, transcript copy, stdout/stderr, test report, recovery package, export bundle. Refcount via `artifact_refs`; GC of unreferenced blobs after 30 days.

### 5.8 Recovery engine (`mc-worker`)
- Interrupt detector: marks a session `interrupted` when heartbeat silence > 5 min with no `session.ended`, or when a wrapper exits non-zero. Classifying the reason (rate limit, quota, context overflow, network, crash) from hook payloads or CLI output is **unverified**: whether the `Stop`/`SessionEnd` hook input carries a limit reason was not confirmed (02a). P0 uses pattern matching on the last transcript lines / stderr tail and falls back to `reason: unknown`. Emits `session.interrupted` with `reason`.
- Packager: builds the recovery package (05 section 5) from the latest verified checkpoint plus events after it, stores it as an artifact, and attaches it to the session.
- Executes the ten recovery actions in 06. It never launches a provider itself in P1; it produces a `LaunchSpec` that the local collector (or a later cloud runner) executes.

### 5.9 Lease manager
- Lease = exclusive right to write one `(repo_id, branch)` and one `(collector_id, worktree_path)`. Acquire is one transaction: `SELECT ... FOR UPDATE` on the `lease_fences` row (insert if missing), increment `last_fence`, INSERT the lease, guarded by partial unique indexes (05). TTL 10 min, renewed by daemon heartbeat every 60 s.
- Expired lease is not auto-released while its session is `interrupted`: it moves to `suspended` and can only be transferred by a handover or released by a human. This prevents a second agent racing into a half-written tree.
- The collector installs `pre-commit` and `pre-push` hooks in managed worktrees that refuse when the local cached lease for that worktree is not held by the committing session, and append a `MC-Lease: <lease_id>/<fence>` trailer via `prepare-commit-msg`. GitHub-side enforcement (a required status check that validates trailers) is deferred.
- **Caveat: in P0/P1 fencing is advisory.** Local git hooks are bypassed by `git commit --no-verify`, by tools that write files without committing, and by a lease cache that is stale while the PC is offline. Mitigations: the cache carries `valid_until = renewed_at + TTL` and the hook refuses once that has passed and the server cannot be reached (offline work then needs `mc lease offline-extend`, which is audited on reconnect); the daemon compares each periodic snapshot's author session and fence with the server and raises `error{code: lease_violation}` plus a dashboard alert; the merge gate refuses commits whose trailer fence is lower than the branch's current fence. Real enforcement needs the deferred server-side check.

### 5.10 Redaction pipeline
1. Collector pass (before spooling):
   - Sensitive-path denylist: any tool input or output that reads, cats, greps, copies or prints a path matching `**/.env*`, `**/*env.*` (e.g. `env.fleet`, `prod.env.local`), `**/*.pem`, `**/*.key`, `**/id_rsa*`, `**/id_ed25519*`, `**/*credentials*`, `**/secrets/**`, `**/.npmrc`, `**/.pypirc`, `**/.netrc`, `**/.git-credentials`. This covers the `Read`/`Grep` tools **and** `Bash` commands whose argv contains such a path (`cat`, `type`, `Get-Content`, `less`, `head`, `tail`, `grep`, `cp`, `scp`, `printenv`, `env`, `set`). Matching events keep the command line (redacted) but drop the output entirely (`output_excerpt = null`, reason `field:sensitive_path`). The list is project policy; only `owner` can remove entries (audited).
   - Field drops: `env`, `headers.authorization`, `headers.cookie`.
   - Regex detectors: AWS/GCP/Azure keys, GitHub/Anthropic/OpenAI/Slack token prefixes, JWTs, PEM blocks, URLs with userinfo, `Authorization:`/`Cookie:` lines, `KEY=value` where KEY matches `/(SECRET|TOKEN|PASSWORD|PASSWD|API_KEY|PRIVATE|CREDENTIAL)/i`.
   - High-entropy detector (Shannon > 4.0 bits/char, length >= 24) on free-text string leaves only. Schema-typed fields (`id`, `*_id`, `*_sha`, `sha256`, `idempotency_key`, `input_digest`, ULID/git-sha/sha256 formatted values in known positions) are exempt, so ULIDs and hashes are not redacted.
   - Marker: `[REDACTED:<rule>:<hmac8>]`, where `hmac8` is the first 8 hex chars of HMAC-SHA256 under a per-installation correlation key (`MC_REDACTION_HMAC_KEY`, kept in Windows Credential Manager and on the server, never in events). An unsalted hash prefix would let anyone confirm a guessed secret; the HMAC keeps cross-event correlation without that.
2. Server pass: same rule set (versioned, shipped in `mc-contract`), authoritative. If the server finds something the collector missed, it redacts, stores, and raises `redaction.missed` on the collector's health so the rule gap is visible.
3. If a payload cannot be parsed for redaction (binary, malformed), it is stored only as `quarantined` metadata (size, hash, type), never content.
4. Transcript copies, stdout/stderr artifacts and test reports are scanned line by line with the same detectors before upload (and again on the server); redacted in place; files that cannot be scanned (binary) are not uploaded, only their hash and size.
5. Repo content scanning: `.gitignore` is not trusted (a secret file can be untracked-but-not-ignored, e.g. `env.fleet`). Before a git bundle or patch is created, the collector runs the detectors and the sensitive-path denylist over every changed and untracked file in the snapshot. Denylisted paths are excluded from the snapshot tree (and listed by path + hash in the manifest so the receiver knows they were withheld); a detector hit inside any other file blocks the upload: the checkpoint is stored as `quarantined` (metadata only) and the operator is alerted to fix or allowlist the file. The server re-scans the patch on receipt.
6. Purge path for a leak discovered later: `mc admin purge-event` (owner only) calls a SECURITY DEFINER function owned by the dedicated `mc_purger` role, which rewrites the payload, records a hash-only tombstone in `event_redactions`, and writes an audit row. The append-only trigger allows UPDATE only when `current_user = 'mc_purger'`, so the permission is a role, not a session setting.

### 5.11 Dashboard (P1)
Static SPA served by `mc-api` at `/ui`, reusing the visual language of `project-control/delivery-control-center/`. P1 views: Live sessions, Task board, Session timeline (events + checkpoints), Leases, Interruptions/recovery queue, Approvals inbox, Cost by project/provider/task. SSE stream `/v1/stream?project=...`. The other 30 sections are deferred.

## 6. Data flow (a): Claude Code session streaming events via hooks

```mermaid
sequenceDiagram
  participant CC as Claude Code
  participant H as mc hook (stdin -> spool)
  participant D as mc daemon
  participant API as mc-api
  participant DB as mc-db
  CC->>H: SessionStart {session_id, transcript_path, cwd, source}
  H->>H: resolve project/repo/task from cwd + .mc/task.json, mint ids, redact
  H-->>CC: exit 0 (optional additionalContext: "MC task SALIS-T-0142, lease held")
  H->>D: append session.started line to spool
  D->>API: POST /v1/lease (acquire repo+branch, worktree) if not held
  D->>API: POST /v1/events [agent.registered?, session.started, repo.state]
  API->>DB: tx: dedup, insert events, upsert session, NOTIFY
  loop every tool use
    CC->>H: PreToolUse {tool_name, tool_input, tool_use_id}
    H->>D: tool.called (spool)
    CC->>H: PostToolUse {tool_response}
    H->>D: tool.result (large output -> artifact ref)
  end
  D->>API: heartbeat every 30s, lease renew every 60s
  D->>D: periodic git snapshot -> checkpoint.created + bundle artifact
  CC->>H: PreCompact / Stop
  H->>D: checkpoint.created (reason=pre_compact|stop) + transcript copy artifact
  CC->>H: SessionEnd {reason}
  H->>D: session.ended
  D->>API: flush; release lease only if session ended cleanly and tree is committed or snapshotted
```

Run creation for hook sessions: `session.started` always opens a run. If the worktree has `.mc/task.json`, the run belongs to that task; otherwise it belongs to the project's system task `<KEY>-INBOX` (status `untriaged`, one per project) and the operator re-files it later (`runs.task_id` is updatable, audited). `attempt` is assigned by the server as `max(attempt)+1` under a row lock on the task, so offline-minted runs never collide.

Hook wiring (decision): **user-level `~/.claude/settings.json`**, so every Claude Code session on the PC is covered; `mc hook` itself scopes capture by path: it records only sessions whose `cwd` is inside a repo registered for a project in `%LOCALAPPDATA%/SalisMC/projects.json` and exits immediately (no event) otherwise. Per-repo `.mc/task.json` binds a worktree to a task:

```json
{ "hooks": {
  "SessionStart":     [{ "hooks": [{ "type": "command", "command": "mc hook session-start" }] }],
  "UserPromptSubmit": [{ "hooks": [{ "type": "command", "command": "mc hook prompt" }] }],
  "PreToolUse":       [{ "matcher": "*", "hooks": [{ "type": "command", "command": "mc hook pre-tool" }] }],
  "PostToolUse":      [{ "matcher": "*", "hooks": [{ "type": "command", "command": "mc hook post-tool" }] }],
  "PreCompact":       [{ "hooks": [{ "type": "command", "command": "mc hook pre-compact" }] }],
  "Stop":             [{ "hooks": [{ "type": "command", "command": "mc hook stop" }] }],
  "SubagentStop":     [{ "hooks": [{ "type": "command", "command": "mc hook subagent-stop" }] }],
  "SessionEnd":       [{ "hooks": [{ "type": "command", "command": "mc hook session-end" }] }]
}}
```
Hook event names and stdin fields must be verified against the installed Claude Code version by `mc doctor` before rollout; the adapter tolerates unknown fields and missing optional ones. This file is user configuration: installing it is a step the operator approves, not something the collector does silently.

GLM and Kimi (**unverified, conditional**): if they can be run through the Claude Code CLI against an Anthropic-compatible endpoint, the same hooks would fire and the `claude-code` adapter would record `native.model_backend` from the configured endpoint (host only, never the key). 02a rates GLM C/D and could not confirm that this route works or that the providers' terms permit automated use. Until `mc doctor` proves the route on the PC and the operator has checked each provider's terms, GLM/Kimi are captured only through the `generic-cli` wrapper (start/exit, output tails, git snapshots; no per-tool events).

## 7. Data flow (b): interruption -> recovery package -> GLM/Kimi continues -> reviewer approves

The target in this flow is GLM/Kimi as the user asked; the route (Claude Code with an Anthropic-compatible backend, or the `generic-cli` wrapper) is subject to the unverified feasibility noted at the end of section 6. The flow is the same for any target adapter.

```mermaid
sequenceDiagram
  participant CC as Claude Code session S1 (author)
  participant D as mc daemon
  participant W as mc-worker
  participant API as mc-api
  participant OP as Operator
  participant G as GLM/Kimi session S2 (via mc resume)
  participant R as Reviewer agent S3 (different provider, e.g. Codex)
  CC--xD: limit hit / crash (Stop with error or heartbeat silence)
  D->>API: session.interrupted {reason: rate_limit, last_event_seq}
  W->>W: lease L1 -> suspended (not released)
  W->>W: take/confirm latest verified checkpoint C7; build recovery package P (05 s5)
  W->>API: checkpoint.created C7, artifact.created P, handover.offered H {from S1, candidates}
  OP->>API: choose target adapter=claude-code backend=zhipu-glm (or policy auto-pick)
  OP->>D: mc resume --handover H (on the PC)
  D->>API: GET P; verify sha256 of every artifact
  D->>D: create worktree at base_sha, apply bundle, compute tree sha == C7.tree_sha ? else abort (handover.rejected)
  D->>D: run P.verification.commands (typecheck/tests) -> record baseline
  D->>API: lease transfer L1 -> L2 (fence+1), handover.accepted {verified_tree_sha}
  D->>G: launch with seed prompt file (reconstructed mode) + .mc/task.json
  G->>D: hook events (as flow a), checkpoints, run.completed
  D->>API: approval.requested {risk from classifier, diff artifact, test report}
  API->>R: review task (mc run reviewer adapter) with diff + acceptance criteria
  R->>API: approval.recommended (any risk) / approval.granted (only risk low, R != author, R.provider != author.provider)
  API-->>OP: risk medium/high/critical -> human approval required (inbox, with R's recommendation)
  OP->>API: approval.granted (human) -> merge/deploy step unblocked
```

Notes:
- S1 should not continue alongside S2: lease L1 is fenced out (fence number lower than L2), and the git hook refuses S1's commits if it wakes up. This is advisory (5.9 caveat): it stops accidental collisions, not a process that uses `--no-verify` or works offline on a stale cache; those are detected afterwards by the snapshot/fence comparison and the merge gate.
- If the original provider is down, nothing on this path calls it. The seed prompt is deterministic (05 section 5); an LLM-written summary is attached only if some provider is available, and is labelled as such.
- "Verified repo state" means: same base commit, same tree hash after applying the bundle, and recorded baseline of the verification commands. A tree mismatch aborts the handover.

## 8. Deployment topology (VPS)

Separate compose project `mc` next to the existing staging stack; it shares only the reverse proxy and the host.

| Container | Image | Ports | Volumes | Memory guide |
|---|---|---|---|---|
| `mc-db` | postgres:16 | none published (internal network `mc_net`) | `mc_pgdata` | 256-512 MB |
| `mc-api` | `salis/mission-control` | 127.0.0.1:4100 -> proxy | `/srv/mc/artifacts` | 256 MB |
| `mc-worker` | same image, `node dist/worker.js` | none | `/srv/mc/artifacts` | 256 MB |

- Reverse proxy: existing proxy on the VPS gets a `mc.salisauto.app` vhost, TLS, request body cap 10 MB (artifacts above that use chunked upload `PUT /v1/artifacts/:sha256?part=n`).
- Containers address the DB by service name (`mc-db`), never a bridge IP (lesson from the staging 502 after reboot).
- DB roles: `mc_owner` (migrations only, not used at runtime), `mc_app` (API: no UPDATE/DELETE on `events`/`audit_log`, no DDL), `mc_worker` (worker: as `mc_app` plus partition create/detach/drop and DELETE on `event_dedup` and unreferenced `artifacts` rows), `mc_purger` (NOLOGIN; owns the purge function only), `mc_readonly` (exports, ad-hoc; RLS applies).
- Backups: nightly `pg_dump -Fc` + artifact rsync, encrypted with the existing `server/src/ops/backup` crypto pattern, shipped off-host; weekly restore drill job writes its result as an MC event.
- Local fallback: the collector keeps working when the VPS is down (spool). A read-only local view (`mc status`, `mc resume --from-spool`) works from the spool plus local git, so a handover is possible even when MC cloud is down, and is reconciled when it returns.

## 9. Security model

### 9.1 Principals and RBAC

| Role | Kind | Can | Cannot |
|---|---|---|---|
| `owner` | human | everything incl. purge, key rotation, risk overrides, unredacted export | - |
| `operator` | human | approve any risk, transfer/release leases, run recovery actions, manage collectors | purge, rotate master key |
| `viewer` | human | read dashboard and redacted events | any write |
| `collector` | machine, per device/cloud adapter | ingest events for its bound projects, upload artifacts, acquire/renew/release leases on behalf of its sessions | read other collectors' data beyond lease state; approve anything |
| `agent` | machine, per session (derived from collector token + session id) | request approval, request handover | grant or recommend any approval; release another session's lease |
| `reviewer-agent` | machine, a separately registered principal for review runs | record `approval.recommended` at any risk; grant/deny `low` risk on work it did not author, from a different provider | grant/deny `medium` and above |
| `system` | mc-worker | interrupt detection, packaging, retention | approvals |

This is the only role set; `principals.role` (05) uses exactly these values.

Human sign-in: WebAuthn passkey (the house server already depends on `@simplewebauthn/server`), single account at first, session cookie `HttpOnly; Secure; SameSite=Strict`, CSRF token on state-changing routes.

### 9.2 Collector tokens
- One token per collector instance (`mcc_` + 32 random bytes base64url). Stored as SHA-256 hash (high-entropy secret, no slow hash needed) with prefix shown for identification. Scoped to a project list, revocable, rotatable with a 24 h overlap. Shown once at creation.
- Tokens live in Windows Credential Manager on the PC (collector reads via `wincred`), never in a repo, `.env` committed file, or event.
- Rate limit per token (default 50 req/s burst 200).

### 9.3 Approval policy
Risk classifier (project config `mc.policy.yaml`, versioned in MC, not in the agent's writable tree):
- `low`: docs, tests-only, comments. A `reviewer-agent` distinct from the author and on a different provider may grant.
- `medium`: application code on a feature branch, no migration, no auth/security/payment paths. **Human grant required for now**, with the reviewer agent's `recommended` verdict and green CI as evidence. Reason: on one PC the author agent, the reviewer agent and the collector token run as the same OS user, so an author agent could invoke the reviewer identity and forge a grant. Agent grants for medium risk can be enabled only once reviewer credentials are isolated (separate OS user or a VPS-side reviewer runner holding its own token). The DB CHECK in 05 enforces the human-only rule today.
- `high`: auth, RBAC/RLS, crypto, payments/ZATCA, migrations, CI/CD config, dependency additions, `deploy/`, merge to `main`. Human only.
- `critical`: production deploy, data deletion, secret rotation, purge. Human only, two-step (grant then confirm within 15 min).
An agent cannot lower a classification; only `owner` can override, and the override is audited. The classifier runs server-side on the diff artifact, not on the agent's description.

### 9.4 Audit log
Every human or machine write that is not itself an ingested event (approvals, lease transfers, recovery actions, token changes, policy edits, purges, exports) writes one `audit_log` row in the same transaction (house pattern from `server/src/audit/audit.ts`). Append-only enforced by REVOKE + trigger. Each row carries `prev_hash` and `row_hash` (SHA-256 chain) so tampering by a DB-level actor is detectable by a nightly verify job.

### 9.5 Secrets store
`secrets` table stores only references and AES-256-GCM sealed values (format `v1.<iv>.<tag>.<ct>`), key `MC_SECRETS_KEY` in the VPS environment. P0 needs very few: GitHub webhook secret, GitHub read token for the poller. Provider API keys used by agents stay on the operator's PC (they are the agent's, not MC's). Launch specs reference env var names, never values.

## 10. Failure modes

| Failure | Effect | Handling |
|---|---|---|
| VPS / mc-api down | No live dashboard | Collector spools; agents unaffected; local `mc resume --from-spool` works; spool replays on recovery, idempotent |
| mc-db disk full | Ingest 503 | Collector backs off; alert at 80% disk; retention job drops old partitions; artifacts on separate volume |
| Provider outage or limit (any) | Sessions on it stop | Interrupt detector -> package -> transfer to another adapter. MC never needs the down provider |
| Collector crash mid-hook | One event possibly lost | Hook writes one line under the per-session lock (5.2); a torn last line is detected by JSON parse and skipped with a gap record; daemon detects `seq` gaps and emits `error{code:seq_gap}`; checkpoints are self-contained so a missing tool event does not break recovery |
| PC offline for days | Lease would expire | Lease goes `suspended`, not released; no one else can take the branch without a handover/human release. The local cache expires too (5.9), so the git hook stops allowing commits unless `mc lease offline-extend` is used |
| Projection fails for an event | Registry row missing/stale | Event is stored anyway; `event_projections` retry; dead-letter visible on dashboard |
| Secret in a changed/untracked file at snapshot time | Bundle would leak it | Content scan blocks the bundle; checkpoint quarantined; operator alerted (5.10 step 5) |
| Two agents in one worktree | Corrupted tree | Lease unique index + git hooks + fence; second session gets `lease.denied` and the hook returns a blocking message to the agent |
| Clock skew on PC | Misordered timeline | Order by `(session_id, source.seq)` first, `occurred_at` second; server stores `received_at`; skew > 2 min raises collector health warning |
| Secret slips through redaction | Secret at rest | Server pass catches most; purge path; rotate the secret (runbook) |
| Corrupt/missing artifact | Checkpoint unusable | Checkpoint stays `unverified`; recovery picks the newest `verified` one; dashboard flags gap |
| Hook adds latency | Agent slows | Hook only appends locally; daemon does all network; budget alarm if p95 > 100 ms |
| Native resume command changed in a CLI update | Resume fails | `mc doctor` probes on version change; on failure the action falls back to reconstruction and records `mode=reconstructed` |
| Webhook loss | Missing repo/CI state | Poller backfill every 15 min |
| Postgres NOTIFY dropped (listener reconnect) | Dashboard stale | SSE client sends `Last-Event-ID`; API replays from `events` by id |

## 11. Explicitly deferred

- Orchestration/auto-dispatch of agents (MC records and recovers; it does not schedule work in P0/P1). The conductor rule "worker dispatch disabled until preflight" stays in force.
- Workflow engine, multi-step sagas, Temporal.
- Cost budgets and enforcement (P0 records `cost.recorded`; null stays null, never 0).
- Notifications (email/WhatsApp/push). P1 dashboard only.
- 30 dashboard sections beyond the seven in 5.11.
- GitHub-side lease enforcement (required check on `MC-Lease` trailers).
- Cloud runner that launches agents on the VPS (P1 launches only on the PC).
- Redis, Loki, Prometheus/Grafana, Kafka, Kubernetes.
- Multi-user org model and SSO.
- Provider transcript pull via provider APIs (only local transcript copies in P0).
- Semantic search over transcripts (vectors).
