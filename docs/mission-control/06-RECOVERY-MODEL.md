# 06 - Recovery Model

Status: Phase 0 design. Every recovery action is a `recovery_actions` row (05) with a `preflight` result list and closing `evidence`, and emits `recovery.requested` / `.completed` / `.failed`. Actions that change state also write `audit_log`.

## 1. Native vs reconstructed

| Mode | Meaning | When allowed |
|---|---|---|
| **native** | The same provider/CLI reopens its own conversation (e.g. a CLI `--resume <id>` style command recorded in `adapters.capabilities.resumeCommand`) | Adapter capability probed by `mc doctor` for the installed CLI version; same host if `nativeResume = 'same-host'`; provider reachable; transcript file still present |
| **reconstructed** | A new session, possibly another provider, seeded from the recovery package (`mc.recovery/1`, 05 s5): task, acceptance, plan, decisions, verified repo state, last checks | Always available if a verified checkpoint exists; the only option when the provider is down or another provider is chosen |
| **reconnect** | Not a new conversation: the collector re-attaches telemetry to a process that never stopped | Process still alive |

Rules:
- The mode is recorded on `session.resumed.mode` and `recovery_actions.mode`. A native attempt that fails falls back to reconstructed only as a new, separately recorded action.
- Resuming one provider's transcript on a different model backend (for example re-pointing a CLI at another endpoint and resuming the same local transcript) is classified **transfer + reconstructed**, not native, because the history is sent to a different provider. It requires the project policy flag `allow_transcript_transfer` (default false).
- Native resume never skips the repo checks below; a provider remembering a conversation says nothing about the state of the tree.

## 2. Common safety checks (preflight library)

| Check id | Definition |
|---|---|
| `C-LEASE` | Target holds, or can atomically acquire/transfer, the lease on `(repo, branch)` and worktree; fence incremented; previous holder suspended/transferred |
| `C-TREE` | Worktree tree sha (computed with a temp index) equals the checkpoint `tree_sha`, or the worktree is created fresh from the bundle and then matches |
| `C-CLEAN` | No uncommitted changes in the target worktree beyond the checkpoint's own (prevents mixing two agents' edits) |
| `C-CKPT` | Checkpoint `verified_at` is set (all artifacts present, hashes match) |
| `C-BASE` | `base_sha` reachable from the remote (or present in the bundle); branch not force-moved on the remote since the checkpoint (compare remote head to checkpoint `head_sha`, or to a descendant) |
| `C-TESTS` | Verification commands from the package run; result recorded as baseline. Not required to pass (the task may be mid-fix), but the result must equal the checkpoint's `last_results` exit codes, or the difference is reported before continuing |
| `C-PROVIDER` | Target provider reachable and quota observation not stale/over 85% (conductor budget rule); unknown quota = no unattended start |
| `C-APPROVAL` | Required approval (by risk) is `granted`/`confirmed` and not expired |
| `C-SCOPE` | Target agent's writable/forbidden globs come from the task, not from the previous agent's output |
| `C-SECRETS` | Launch spec contains env var names only; required names exist on the target host |

## 3. The ten actions

### 3.1 retrieve
- **Purpose**: read the full record of a session/task: events, checkpoints, repo snapshots, cost, transcript copy, recovery package.
- **Preconditions**: principal has read access to the project (`viewer`+; `collector` only for its own sessions).
- **Native vs reconstructed**: n/a. Data comes from MC, never from the provider. If an adapter can export the provider transcript, that copy was taken earlier as an artifact.
- **Safety**: read-only. Unredacted content is never returned; quarantined events return metadata only.
- **Closing evidence**: `audit_log` row `retrieve` for transcript/package downloads (plain timeline reads are not audited); response includes the manifest `sha256` so the caller can prove what it read.

### 3.2 reconnect
- **Purpose**: restore telemetry for a still-running agent after a collector restart, network drop, or VPS outage.
- **Preconditions**: OS process for the session alive (PID + start time match the session record); same host.
- **Mode**: `reconnect`.
- **Safety**: no lease change, but the lease is checked first: if, while telemetry was down, the session's lease was suspended and then transferred to another session (handover) or released by a human, reconnect does **not** restore the session to `active`. It is marked `abandoned`, the agent receives a blocking message on its next hook ("lease transferred to session X; stop writing"), the local lease cache is invalidated so the git hook refuses commits, and the operator is alerted. Spool replays in `seq` order; server dedups. Gaps (`seq` missing and not in spool) produce `error{code:seq_gap}` with the range.
- **Closing evidence**: `session.resumed{mode:reconnect}` (or `abandoned` with reason `lease_lost`); lease still held by this session with unchanged fence; heartbeat age < 60 s; per-session stream last seq == spool tail; gap list empty or explicitly recorded.

### 3.3 resume
- **Purpose**: continue the same task with the same adapter/provider after an interruption (limit window reset, crash, reboot).
- **Preconditions**: session `interrupted`; `C-CKPT`; `C-LEASE` (lease is `suspended` and still owned by this session, or re-acquirable); `C-TREE` on the original worktree; `C-PROVIDER`.
- **Mode**: native if the adapter supports it and the native handle and transcript exist on this host; otherwise reconstructed in a new session of the same adapter (recorded as such).
- **Safety**: `C-CLEAN` against the checkpoint (if someone edited the worktree while the agent was down, abort and offer `compare`). Lease goes `suspended -> active` with fence + 1 so any zombie process of the old run is fenced.
- **Closing evidence**: `session.resumed{mode, from_checkpoint_id, verified_tree_sha}`; first post-resume `repo.state.tree_sha` equals `verified_tree_sha`; lease row active with new fence.

### 3.4 retry
- **Purpose**: run a failed run or step again from its starting checkpoint with the same inputs (flaky test, transient provider error).
- **Preconditions**: run `failed`; the step or run is marked retryable (side effects of its tool calls are all `read`/`write` inside the worktree; any `network` or `exec` with external effect makes it non-retryable without approval); attempt count < project limit (default 3).
- **Mode**: reconstructed (new run with `retry_of_run_id`); may reuse the same session natively if still alive.
- **Safety**: worktree first reset to the run's starting checkpoint via `rollback` semantics limited to the lease holder's own uncommitted changes (`C-LEASE`, `C-TREE` after reset); no remote changes.
- **Closing evidence**: new `runs` row `retry_of_run_id` set; its outcome; diff between the two attempts' final snapshots (artifact).

### 3.5 replay
- **Purpose**: reproduce a recorded sequence without an LLM, for debugging, verification of a claimed result, or rebuilding a lost worktree from events.
- **Preconditions**: events in range have `tool.called` inputs (or input artifacts) for every `write`/`exec`; scratch worktree available.
- **Mode**: reconstructed, deterministic; no provider involved.
- **Safety**: always in a new scratch worktree on a throwaway branch `mc/replay/<id>`, never in a leased worktree; tools with `side_effect = network` are skipped and listed; commands run with network disabled where the wrapper can enforce it; no push.
- **Closing evidence**: resulting tree sha vs the recorded `repo.state.tree_sha` at the end of the range (match = reproduced; mismatch = report with first divergent event id); replay log artifact.

### 3.6 transfer (handover)
- **Purpose**: another agent/provider continues the task (flow b in 03).
- **Preconditions**: verified checkpoint (`C-CKPT`; the worker creates a `pre_handover` checkpoint first if the source session is reachable); no open handover on the task; `C-PROVIDER` for the target; operator choice or project auto-policy.
- **Mode**: reconstructed (new session, seed prompt from package). Native only in the degenerate case of the same adapter + same backend on the same host, which is `resume`, not transfer.
- **Safety**: `C-BASE`, `C-TREE` on a fresh worktree created from the bundle, `C-TESTS` baseline, `C-SCOPE`, `C-SECRETS`; lease transferred atomically (`suspended -> transferred`, new lease with fence + 1) in the same transaction as `handover.accepted`. Source session marked `abandoned` if it later wakes up; its commits are refused by the git hook (lower fence).
- **Closing evidence**: `handover.accepted{verified_tree_sha}`, baseline report artifact, later `handover.completed` when the new run ends, and an `approval` for the resulting diff per risk policy (author = the new agent; an agent reviewer must not be the author and must be on a different provider; it can grant only `low` risk, everything from `medium` up needs a human grant with the reviewer's recommendation as evidence).

### 3.7 fork
- **Purpose**: explore an alternative from a checkpoint (e.g. two providers attempt the same remaining work) without disturbing the original.
- **Preconditions**: verified checkpoint; new branch name `mc/fork/<task-key>/<n>` free; a second worktree path.
- **Mode**: reconstructed (new session, `parent_session_id` = origin, `runs.forked_from_checkpoint_id`).
- **Safety**: separate lease on the new branch and worktree (`C-LEASE` there); original lease untouched; forks can never push to the original branch, only to their own; merging a fork back is a normal `merge` approval.
- **Closing evidence**: fork session + run rows; independent lease; final snapshot; typically followed by `compare`.

### 3.8 rollback
- **Purpose**: return a branch/worktree to the state of an earlier checkpoint.
- **Preconditions**: target checkpoint verified; caller holds the lease (or is human `operator`); a `pre_rollback` checkpoint is taken first so the rollback itself is reversible.
- **Mode**: n/a (repo operation, no provider).
- **Safety**:
  - Local unpushed changes: restore worktree to the checkpoint tree; allowed for the lease holder, risk `medium`.
  - Commits already pushed: never rewrite remote history by default; create a revert commit (or a new branch from the checkpoint). Force-push to a shared branch is `critical` and needs human two-step approval.
  - Anything that touches `main` or a deployed ref: `high`/`critical` per policy; human only.
- **Closing evidence**: `pre_rollback` checkpoint id; post-rollback `repo.state.tree_sha` == target checkpoint `tree_sha`; approval id when required; audit row.

### 3.9 compare
- **Purpose**: explain the difference between two checkpoints, runs, forks, or a checkpoint vs the current worktree.
- **Preconditions**: both sides have repo snapshots (bundles available).
- **Mode**: n/a; read-only and deterministic.
- **Safety**: computed in a scratch clone on the VPS worker or locally; no writes to leased worktrees.
- **Closing evidence**: comparison artifact containing: `git diff --stat` and full diff between snapshot commits, file-level ownership (which session touched each file), verification results side by side, event counts, cost per side (null-aware), and approval states. Hash recorded on the action.

### 3.10 export
- **Purpose**: produce a portable, self-verifying bundle for a task or session (offline archive, moving to another MC instance, or handing to a tool that has no MC access).
- **Preconditions**: `operator`+ for redacted export; `owner` for an export including unredacted transcripts (if stored at all) and that export is `critical`.
- **Mode**: n/a.
- **Safety**: only redacted content by default; no secrets table content ever; artifacts referenced by hash and included; bundle encrypted with a passphrase-derived key if it leaves the VPS.
- **Closing evidence**: `export_bundle` artifact with `manifest.json` listing every included file and its `sha256`, events as `events.jsonl` (envelopes), `git bundle` files, recovery packages; manifest hash written to `audit_log`; `mc import --verify` on the bundle recomputes all hashes.

## 4. Decision table: what to do when a session stops

| Situation | Default action | Fallback |
|---|---|---|
| Collector/network dropped, agent still running | reconnect | - |
| Limit with known reset time < 2 h, provider otherwise fine | resume (native) after `retry_after` | transfer if the task is blocked by priority |
| Limit with reset > 2 h or unknown, or provider outage | transfer to next adapter in project preference order whose quota is fresh and < 70% | queue for human |
| Crash, transcript intact | resume (native) | resume (reconstructed) |
| Context overflow | resume (reconstructed) from a `pre_compact` checkpoint, same adapter | transfer |
| Agent produced wrong direction | rollback to a checkpoint + transfer or fork | compare first |
| Disputed claim of done/tests passing | replay or re-run verification commands from checkpoint | compare |

In P1 the choice is presented to the operator with the preflight results; auto-execution of `transfer` is a project policy flag (`auto_transfer`, default false) because it starts spending on another provider.

## 5. State machines

```mermaid
stateDiagram-v2
  [*] --> active: session.started
  active --> interrupted: session.interrupted
  interrupted --> active: session.resumed (native|reconstructed|reconnect)
  interrupted --> abandoned: handover.accepted by another session
  active --> ended: session.ended
  interrupted --> ended: operator closes
```

```mermaid
stateDiagram-v2
  [*] --> active: acquire
  active --> active: renew (heartbeat)
  active --> suspended: holder interrupted or TTL passed while interrupted
  active --> expired: TTL passed and holder ended
  suspended --> active: resume by same session (fence+1)
  suspended --> transferred: handover accepted (new lease fence+1)
  suspended --> released: human release (audited)
  active --> released: holder releases after clean end
```

## 6. Acceptance tests for the recovery engine (to implement with P1)

1. Kill a Claude Code session mid-edit; within 6 min the session is `interrupted`, a checkpoint is verified, and a package exists whose `tree_sha` matches the worktree.
2. Transfer that package to a different adapter on a second clone: restore check passes, lease fence increments, the original process (restarted) is refused by the pre-commit hook. Also assert the known limit: a `--no-verify` commit from the old session is **not** blocked locally (fencing is advisory, 03 s5.9) but is flagged as `lease_violation` by the next snapshot comparison and refused by the merge gate (lower fence in trailer or missing trailer).
3. Tamper one byte of the bundle artifact: checkpoint verification fails, transfer refuses with `C-CKPT`.
4. Approval authority, each refused by the service and independently by the `approvals` constraints (05): a `reviewer-agent` grants a `medium`, `high` or `critical` approval; any row moves to `granted`/`denied` with `decider_principal_id` or `decider_kind` NULL; a decider claims `decider_kind='human'` for an agent principal (composite FK fails); an agent author has NULL `author_provider`; a reviewer agent on the author's provider grants `low`; a `critical` approval reaches `confirmed` without a human confirmer or more than 15 minutes after the grant. Allowed: a `reviewer-agent` on a different provider sets `recommended` at any risk and grants `low`.
5. Same author tries to approve its own `low` diff: refused.
9. Secret in an untracked, non-ignored file (e.g. `env.fleet`) at snapshot time: file is withheld or the snapshot is quarantined; no bundle containing it reaches the artifact store.
10. Projection failure (event for a session whose `session.started` has not arrived): event is stored, `event_projections` row is `pending`, and projection succeeds after the missing event arrives.
6. VPS offline for 1 h during a session: no hook latency regression, spool replays with zero duplicates and zero gaps.
7. Replay of a recorded run in a scratch worktree reproduces the final `tree_sha`.
8. Conductor `events.jsonl` imported twice produces the same row count.
