# SALIS AUTO — backlog orchestration plan

How the 241-task merged backlog gets executed by specialised agents: who owns what, what runs at the same time, and what must not.

- [AGENT-GUIDE.md](AGENT-GUIDE.md) — the one page every agent reads before it touches a file.
- [ASSIGNMENTS.md](ASSIGNMENTS.md) — all 241 tasks with wave, lane, agent and gate.
- [DECISION-GATES.md](DECISION-GATES.md) — the 73 tasks no agent can close.
- [LANE-BRIEFS.md](LANE-BRIEFS.md) — the ready-to-paste brief for each of the 15 lanes.

The backlog itself is source material. This plan does not approve scope, authorize a deployment, or change any acceptance criterion. `SET-001` still decides whether the 75-board scope exists at all.

> **Not the parked fleet.** [PARKED.md](PARKED.md) records an owner decision that the multi-device fleet in `tools/orchestrator/` is not run for product work. This plan is a different mechanism — agents and sessions inside one Claude Code session, with a human orchestrator committing every change — and it does not restart the fleet or revise that decision.

## The three facts that shape everything

1. **It is a dependency graph, not a list.** Depth from the roots gives 11 waves. Wave 8 alone holds 140 tasks — almost the entire BOARD-* screen port — all waiting behind the same prerequisite chain. Clear the chain and 140 tasks become parallel at once.
2. **73 of 241 tasks cannot be closed by any agent.** They need a product decision, legal sign-off, credentials, or real infrastructure. Agents can prepare the evidence; a named human records the decision. Starting agent work before these are asked wastes the most tokens of anything in this plan.
3. **Two writers in one file territory is the main failure mode.** Lanes exist to prevent it. One agent holds one lane at a time; nobody else edits that lane's files, not even for "the smallest possible edit".

## Execution model

**This session is the orchestrator.** It assigns, observes, reviews, and is the only thing that runs `git add/commit/push` — `AGENTS.md` forbids agents from doing so, and that rule is what makes parallel lanes safe.

Each writing agent gets its own git worktree (`isolation: "worktree"` on the Agent tool, or a worktree session). Read-only agents — reviewers, investigators, the ones answering "does this still reproduce?" — share this checkout and cost a fraction as much.

> `claude-flow` and `flow-nexus` MCP servers failed to connect this session, so the swarm tools in `CLAUDE.md` are unavailable. Use the `Agent` tool and `start_session` instead; nothing in this plan depends on those servers.

### Per wave

1. **Ask the gates first.** Every human-gated task in the wave goes to its owner before any agent starts. Decisions arrive while agents work on the ungated rows.
2. **Spawn one agent per lane, all in one message**, so they run concurrently. Never two agents in one lane.
3. **Review on return** with the lane's reviewer (`salis-gate-keeper` for frontend, `salis-db-guard` for schema, `security-reviewer` for auth). Reviewers are read-only and run in this checkout.
4. **Merge and commit per lane**, one coherent commit per task or tight group. Then regenerate anything derived (`npm run registry`, `npm run db:snapshot`) once, in the orchestrator, not in each worktree.
5. **Record evidence** in the task card's checkbox line. A wave is done when every row is `done`, `blocked`, or `needs_human` with a reason.

### Wave order

| Wave | What it is | Run together |
|---:|---|---|
| 0 | `REM-T00` baseline + `SET-001` board scope | Both are gates. Nothing else may start. |
| 1 | CI/tooling, server compile, migrations lineage, credentials, design-source decisions | L1, L2, L3, L4, L5 in parallel |
| 2 | Frontend types, backend suite, Arabic/UX completeness, RLS | L2, L4, L5 in parallel |
| 3 | Data-write policy, shared UI, lifecycle contracts, endpoint tests, QA sweeps | L3, L5, L6, L14 in parallel |
| 4–7 | Shell/navigation, board identities, provenance classification, doc registers | L5, L13, L14 |
| 8 | **The bulk — 140 tasks.** Every BOARD-* screen port, the SAL-* bug fixes, the API-* dispositions | L7–L13 all at once, 6–7 agents |
| 9–10 | Regression lanes, release gates, final certification | L14, sequential |

Waves 0–3 are the long pole: 59 tasks, mostly one-at-a-time inside each lane. Wave 8 is wide but shallow — each screen is independent once the design system and data policy are settled.

## Cost control

What actually spends tokens here, in order: agents re-discovering context that was already in the brief; two agents fighting over one file; and reviews that re-read whole files instead of diffs.

- **The brief carries the context.** Name the files, the acceptance line, and what is already ruled out. An agent that has to go find all that costs several times more than one that doesn't.
- **Investigate once, fix many.** Most `SAL-*` and `LIVE-D*` cards need the same question answered: does this still reproduce on the current branch? Batch that into one read-only investigator per group, then hand its findings to the fixer. Do not pay for 20 separate reproductions.
- **Cheap model for cheap work.** Route investigation, inventory and classification to `haiku`; keep `sonnet`/`opus` for schema, security and contract design.
- **Gates run in the orchestrator, once per lane merge.** `npm run gates` in every worktree, for every task, is pure waste.
- **One brief per lane, not per task.** [LANE-BRIEFS.md](LANE-BRIEFS.md) is written to be pasted as-is with the task IDs filled in.

## Hard stops

These are not style preferences. Each one has a card in the backlog explaining what it cost last time.

- No agent runs `git add`, `git commit`, `git push`, or any history rewrite.
- No agent adds a dependency, edits `project-control/BASELINE.json`, or touches `.env*` beyond adding a variable **name** to `.env.example`.
- No agent calls a real government or payment endpoint, or returns a fabricated "verified" result. An unconfigured integration returns `GovAccessNotConfigured`.
- No agent reports a suite as passing that it did not run. Server tests need Postgres; "no database reachable" is the honest answer.
- No agent weakens a gate, raises a baseline, or marks an unexpected failure expected to get green.
- A mock write never reports durable success — that is `SAL-D1`, and it is still undecided.
