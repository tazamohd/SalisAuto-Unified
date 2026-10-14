# SALIS Fleet — parked (2026-10-12)

Owner decision, taken after the first live multi-day run. The fleet
(`tools/orchestrator/`) is **not run for product work** until this document is
revisited. The proof PR
[tazamohd/SalisAuto-Unified#95](https://github.com/tazamohd/SalisAuto-Unified/pull/95)
was closed unmerged as part of parking.

## The evaluation that led here

All numbers come from the fleet's own ledger on the `fleet/control` branch
(tasks.json / events.json / usage.json) and the repository history.

| Metric | Value |
|---|---|
| Live window | 2026-10-09 → 2026-10-12 (3 days) |
| Tasks planned | 24 |
| Tasks pushed | **1** — the proof task: a 5-line README note (PR #95, never merged) |
| Fleet changes merged to `main` | **0** |
| Tasks stuck at the end | 13 (6 stale `in_progress`, 5 `blocked`, 4 assigned to the Dell, which never came online) |
| Review rejections | 8 `changes_requested` events; 30 assignment events (tasks bouncing between lanes) |
| Subscription tokens consumed | ~2.8M in the final usage windows (GLM 1M, OpenCode 700K, Gemini 600K, Claude 300K, Kimi 150K, BytePlus 20K) |
| Ledger overhead | 985 commits on `fleet/control` in 3 days, including accidentally committed `*.tmp-*` files |
| Same-window baseline | 8 PRs merged to `main` by direct Claude Code sessions (#94–#103) |

## Why it underperformed

1. **The git-backed ledger made everything slow.** Every state read — including
   the live board's 5-second refresh — ran `git fetch` + `git reset --hard`
   against GitHub (`src/store/git.mjs`, `pullBeforeRead: true`), and every
   state transition was a full pull → commit → push round trip.
2. **The review gate could not close "nothing to do" tasks.** T-BRAND-TEAL's
   worker correctly reported the fix already existed; the reviewer returned
   `changes_requested` twice and the task bounced lanes until it blocked.
3. **Workers hit permission walls and produced unverified output.**
   T-PR14-STATEMACHINES hand-derived a registry because its sandbox could not
   run `node`, then (rightly) failed review.
4. **The cheap lanes did not clear the quality bar.** `EVALUATION.md` had
   already identified the real constraint: *"throughput is not the constraint,
   quality is."* GLM/Kimi/Gemini/OpenCode output kept failing the gate, so the
   fleet optimised the wrong bottleneck.
5. **Lanes died silently** when their terminals closed (six tasks left in
   `in_progress` with no recovery), and the second device was never
   operational, halving the premise.

## What survives

- **The sprint backlog** (`tools/orchestrator/sprints/sprint-0…5*.json`) is a
  good, pre-scoped roadmap. Execute it as direct Claude Code sessions, one
  task per session, each ending in a draft PR gated by the repo's own CI and
  the `salis-frontend` / `salis-verify` skills.
- **The design rules worth keeping** already live elsewhere: static gates
  first (CI), isolated worktrees, and "only the reviewer pushes" (sessions
  push only reviewed branches as draft PRs).
- **The code** stays in-tree as reference. If it is ever revived, the minimum
  fixes are: a non-git store (`store.active: "server"` or `supabase`) so reads
  and transactions stop round-tripping to GitHub; an approve-and-close path
  for already-done findings; the ledger tmp-file commit race; and worker
  sandboxes that can run `node`/`npm` so results are verified. Even then, the
  quality bottleneck remains.

## Status of leftover fleet state

- `fleet/control` (ledger branch) and `fleet/task_proof_readme` remain on the
  remote as a historical record; nothing reads or writes them while parked.
- The two open human-queue questions (T-NPM-AUDIT live-audit approval,
  T-BRAND-TEAL register clean-up) are superseded: handle R-06/RB-09 register
  hygiene as ordinary tasks if still wanted.
