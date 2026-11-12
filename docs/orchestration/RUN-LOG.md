# Run log

Evidence for each wave as it executes. Append-only. One section per wave; one row per lane.

## Baseline (`REM-T00`)

Every task in this run is classified against this tree. A finding against any other tree is a different finding.

| | |
|---|---|
| Branch | `feature/port-16-boards` |
| Commit | `8aad95d03699d5abfec237a98473decde3c1f204` |
| Working tree | dirty — 14 paths at launch (4 deletions under `server/src/` are themselves part of `REM-T03`'s classification) |
| Recorded | 2026-11-12, by the orchestrator session |

This records the tree; it does not close `REM-T00`. The branch/worktree/stash reconciliation and the preservation records in that card remain with the repo owner, as does every other `L0` task.

## Wave 1

Launched 2026-11-12 against the baseline above. Five writing lanes, each in its own git worktree, plus one read-only investigator in the main checkout. No agent commits — every change returns to the orchestrator as working-tree diff.

| Lane | Tasks | Agent | Isolation | Status |
|---|---|---|---|---|
| L1 Tooling & CI | `REM-T01` `UNF-011` `UNF-016` `REM-T24` | `build-error-resolver` | worktree | launched |
| L2 Server compile | `REM-T03` `REM-T07` `UNF-028` `REM-T17` `REM-T23` `UNF-023` | `salis` | worktree | launched |
| L3 DB & lineage | `REM-T02` `UNF-019` `REM-T15` `REM-T16` `UNF-020` | `salis` | worktree | launched |
| L4 Security | `UNF-007` `UNF-026` `REM-T08` `REM-T09` `REM-T11` `REM-T12` `UNF-012` | `security-reviewer` | worktree | launched |
| L5 Design & i18n | `REM-T04` `REM-T06` `SET-006` `SET-007` `SET-010` `REM-T13` `REM-T14` `FIX-001/002/003/005/014` `UNF-021/022/024` | `salis` | worktree | launched |
| Repro sweep | 23 `SAL-*` / `LIVE-D*` cards, classification only | `code-explorer` | read-only, main checkout | launched |

### Wave 1 halted — `REM-T00` is a real blocker, not a formality

All five writing lanes stopped without changing a file. `L4` and `L5` reported first; `L1`, `L2` and `L3` were stopped by the orchestrator once the cause was confirmed, to avoid spending tokens on a tree that may be discarded. The read-only repro sweep continues — it runs in the main checkout, so it is unaffected.

Three causes, all verified in the main checkout rather than taken from the agents' reports:

1. **Two divergent trees, and the worktrees were cut from the other one.** Every agent worktree was created at `15e90da36a`, which is `origin/main` (2026-11-12 16:49). This session's checkout is `8aad95d036` on `feature/port-16-boards` (2026-11-12 17:42). They are not in the same line: the merge-base is `6bc9b601de`, `origin/main` holds 192 commits the branch lacks, the branch holds 42 that `origin/main` lacks, and **7,282 files differ** — 82 of them under `app/src/components`, which is exactly `L5`'s territory. Local `main` is stale at the merge-base. Building the shared-component cluster on either tree without deciding first would be the most expensive wrong turn available in this plan.
2. **The agent guide was unreachable.** `docs/orchestration/AGENT-GUIDE.md`, `ASSIGNMENTS.md`, `DECISION-GATES.md`, `LANE-BRIEFS.md`, `README.md` and this file are all untracked. A worktree checks out committed state, so no agent could read the guide every brief instructed it to read first. Orchestrator error. Fix: inline the guide's rules into each brief, or commit the docs before the next wave.
3. **No installed dependencies and no database.** Fresh worktrees have no `node_modules`, and no Postgres is reachable on this machine (nothing listening on 5432, no `psql`/`pg_isready` on PATH). So `npm ci` must be authorized per worktree, and every DB-backed check — `npm test` in `server/`, `check-migrations`, `audit:rls-coverage`, `rbac-lab` — cannot be verified here at all and must be reported blocked rather than passed.

4. **The card bodies were not in the repository at all.** Every brief pointed agents at `docs/tasks/`, a path the orchestrator never verified. The repro sweep found it absent and said so rather than guessing: it classified only the 3 cards it could support from code plus a one-line title, and marked the other 20 `NOT-ASSESSED` — explicitly "because I did not read the code, not because it is satisfied." The 14 section files, `00-SHARED-RULES.md`, `MANIFEST.json`, `TASK-SECTION-MAP.csv`, `SALIS-AUTO-Grouped-Backlog.md` and `SOURCE-ORIGINAL.txt` were in the user's Windows temp directory — the single most volatile location on the machine, and the only copy.

   **Fixed.** All 20 files are now at `docs/tasks/` (untracked; committing them is the owner's call). Integrity verified after the copy: `TASK-SECTION-MAP.csv` holds 241 card rows, and `SOURCE-ORIGINAL.txt` hashes to `0127904fb691dd927d466ec4930fd3aa835161827266901e1c11568c20de441b`, matching the SHA-256 recorded in `MANIFEST.json`. The backlog is intact.

What the agents did right: every blocker was reported as `blocked`/`needs_human` with evidence, nothing was written on an unverified base, no suite was claimed as passing, no card was called satisfied on the strength of its title alone, and none of them ran `git checkout`, `reset` or an unauthorized install to work around the problem.

### Orchestrator errors this wave

Four, all mine, all of the same kind — briefing agents against paths and state I had not verified: the baseline was presented as settled when two trees were live; the agent guide was untracked and therefore invisible inside a worktree; no worktree had `node_modules` and no Postgres existed, so most `Verify` commands were unrunnable; and `docs/tasks/` did not exist. The lanes cost roughly 220k subagent tokens and produced no code. What they produced instead was the diagnosis — which is why `REM-T00` is first in the graph.

Before the next wave: inline the guide's rules into each brief rather than citing a path; state the verification that is genuinely available on this machine and mark the DB-backed checks as unverifiable; and confirm the tree.

### Deviations from LANE-BRIEFS.md

`LANE-BRIEFS.md` assigns `typescript-reviewer` (L2), `salis-db-guard` (L3) and `salis-gate-keeper` (L5). All three are read-only agents and cannot perform the repair those lanes require. The writing in those lanes went to `salis`; the three named agents run afterwards as reviewers, which is what they are built for. Update the briefs to match before the next wave.

### Held back from their lanes

- `REM-T10` — credential rotation happens in provider consoles, not in this repository. Not given to any agent.
- `API-010`, `BOARD-062` — await their dispositions; excluded from L4's brief.
- `SET-001` `SET-002` `SET-003` `SET-004` — unrecorded Product decisions. L5 was told to report `needs_human` rather than pick, and to proceed with the rest of its list. `SET-001` still decides whether the 75-board scope exists at all.
