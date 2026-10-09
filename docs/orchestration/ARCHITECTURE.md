# SALIS Fleet — architecture

How two devices (HP, Dell) and several AI coding subscriptions cooperate on SALIS
AUTO, with Claude/Codex as the gate that approves and pushes. Lives in
`tools/orchestrator/`. Design goal: **the simplest thing that is safe** — plain
Node, no services required, one source of truth, and a hard rule that only the
reviewer pushes.

## 1. The ledger is the only truth

Four documents describe the entire fleet state:

- **tasks** — every unit of work and its lifecycle position.
- **usage** — per-subscription token/request consumption within the current
  limit window (the rate-limit brain).
- **humanQueue** — questions/permissions an agent couldn't resolve.
- **events** — an append-only audit + dashboard activity feed.

Every component reads and writes *these shapes*, never a backend directly. That
indirection is what makes the backend swappable.

## 2. Pluggable coordination backend

`store.active` selects one adapter; all expose the same tiny interface:

```
store.read()           -> { tasks, usage, humanQueue, events }
store.transaction(fn)  -> load, run fn(ledger) [mutations], persist atomically
```

| backend | where state lives | concurrency control | needs |
|---|---|---|---|
| `git` (default) | JSON on `fleet/control` branch, own worktree | pull → mutate → commit → push, rebase-retry on contention | nothing |
| `server` | one JSON file on one device | server-side lock token | `coord-server.mjs` running + `FLEET_SERVER_TOKEN` |
| `supabase` | one `fleet_state` row, JSONB | optimistic lock on a `version` column | `schema.sql` + `SUPABASE_URL`/`SUPABASE_SERVICE_KEY` |

Switching backend = changing one string. Nothing above the store changes.

## 3. The lifecycle

```
backlog → ready → assigned → in_progress → needs_review → in_review
          → (approve) → approved → pushed → done
          → (reject)  → changes_requested → (back to a lane)
  anytime → blocked | needs_human
```

## 4. Lock discipline (why runs don't wedge the fleet)

A CLI run takes minutes; holding the store lock that long would starve the other
device. So both the runner and the gate are **three phases**:

1. **claim** `[locked]` — take one task, mark it in-progress / in-review.
2. **execute** `[unlocked]` — run the CLI / static gates / push. No ledger writes.
3. **apply** `[locked]` — fold the result back in.

The lock is held only for tiny claim/apply writes.

## 5. The scheduler

`assign()` walks ready tasks (priority, then age) and, per device, picks the
**cheapest capable subscription that can afford the task right now**:

- allowed on this device (`devices.json`), and
- capability-matched (task `capabilities` ∩ agent `capabilities`), and
- within budget — `usage.canAfford()` keeps a reserve (`reserveBudgetPct`) so a
  subscription is never stranded mid-task, and
- respecting per-device `maxConcurrent`.

Keeping each subscription on one device means two machines never burn one plan's
limit at once. When a CLI reports a rate-limit, the runner parks that subscription
until its window resets and bounces the task back to `ready` for another lane.

## 5b. Pluggable execution adapters (how an agent actually runs)

Not every subscription is a terminal CLI — some are desktop apps or websites. So
how an agent runs is itself pluggable, chosen by `agent.exec.kind` (default
`execution.defaultKind`):

| kind | what it does | good for |
|---|---|---|
| `cli` | spawns a terminal harness; `agent.env` can point a generic harness (claude/opencode) at a provider's API endpoint — this is the **"API lane"** | real CLIs, and API-backed plans (GLM, MiniMax) run through a harness |
| `api` | direct HTTP to a provider (OpenAI- or Anthropic-format); returns **text only**, so it can't edit files on its own | reviewers, planners |
| `queue` | writes a ready-to-paste prompt, parks the task `awaiting_exec`; a human runs it in the app and `fleet submit <id>` moves it on | desktop-app / website-only subscriptions |
| `gui` | runs your automation hook (prompt on stdin → answer on stdout); falls back to `queue` if no hook | last resort; fragile, single-stream |

`cli`/`api` return a result synchronously; `queue`/`gui` park the task until a
human submits. Secrets live in env and are referenced as `${VAR}` in `agent.env`,
never written into the committed config.

## 6. Token thrift

Assignment prompts pass **file paths, not file contents** (`contextRefs`), tell
the agent to make the smallest change, and demand a single machine-readable
`fleet-result` JSON block at the end — so the orchestrator parses outcomes
without re-reading prose, and runs stay cheap and fast. See `src/prompt.mjs`.

## 7. The review gate (quality + the only writer)

1. **Static gates** (free): the repo's own CI checks run locally in the task
   worktree. Most accept/reject is settled here with zero model tokens.
2. **Model reviewer** (Claude/Codex): reads the diff, returns `approve` or
   `changes_requested` with notes.

On approve: commit in the worktree → push the `fleet/<taskId>` branch → open a
draft PR. **This is the only component that commits or pushes** — the safety rule
that answers risk R-01.

## 8. The human beside the fleet

One queue, drained by one person: `fleet ask` lists open items, `fleet answer
<id> "..."` records the answer and sends the task back to `ready` with the answer
appended to its brief. In `attended` mode every ambiguity lands here; in
`auto-with-queue` mode only the risky/ambiguous ones do (see
`permissions.escalateOn`).

## 9. The dashboard

`fleet dashboard` regenerates a self-contained `dashboard.html` (no build, no
external scripts) from the ledger: device lanes, per-subscription budget bars with
reset times, the human queue, "waiting to schedule" with the reason each task
isn't running, the task board, and the activity feed. Open it on either device; if
you move to the Supabase backend you can host a live read-only version.

## 10. Files

```
tools/orchestrator/
  orchestrator.config.json   active store, permission mode, scheduler + review config
  config/devices.json        HP / DELL and their subscription split
  config/agents.json         the subscriptions (FILL_ME: your real CLI commands)
  bin/salis-fleet.mjs        the CLI
  run.ps1                    Windows wrapper (sets FLEET_DEVICE)
  src/
    config.mjs ledger.mjs usage.mjs scheduler.mjs prompt.mjs invoke.mjs
    runner.mjs review.mjs
    store/{index,git,server,supabase}.mjs
  server/coord-server.mjs    the local LAN coordinator (store=server)
  supabase/schema.sql        the hosted backend (store=supabase)
  dashboard/{build.mjs,template.html}
  sprints/sprint-0.json      seed backlog (from the evaluation)
```
