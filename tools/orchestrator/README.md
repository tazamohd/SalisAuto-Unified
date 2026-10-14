# SALIS Fleet

> ## ⏸ PARKED (2026-10-12) — do not run for product work
>
> Owner decision after the first live evaluation (2026-10-09 → 2026-10-12):
> the fleet shipped **one 5-line proof PR (#95, closed unmerged)** while direct
> Claude Code sessions merged 8 PRs to `main` in the same window, and ~2.8M
> subscription tokens converged to that single line. The constraint on this
> project is review quality, not agent throughput, so the coordination layer
> added latency without adding shipped work. Full findings:
> `docs/orchestration/PARKED.md`.
>
> The code stays (the store abstraction, worktree isolation and the
> only-the-reviewer-pushes rule are sound). The sprint backlog under
> `sprints/` remains the roadmap — execute it through direct Claude Code
> sessions instead. Do not start `start-all.ps1`, the lanes, or the live
> board for real tasks without revisiting `docs/orchestration/PARKED.md`.

A small, dependency-free orchestrator that splits SALIS AUTO work across **two
devices** (HP, Dell) and **several AI coding subscriptions**, keeps every
subscription inside its rate limit, routes anything a bot can't decide to **one
human queue**, and lets **Claude / Codex review, approve, commit and push** only
after the repo's own static gates pass.

It is plain Node 22 ESM (`.mjs`), no `npm install`. Everything is driven from one
CLI: `tools/orchestrator/bin/salis-fleet.mjs` (Windows wrapper: `run.ps1`).

> New here? Read `docs/orchestration/ARCHITECTURE.md` for the design and
> `docs/orchestration/EVALUATION.md` for why these first tasks were chosen.

---

## The loop in one picture

```
 backlog ─ready→ [SCHEDULER] ─assign→ (device + subscription)
                                   │
                                   ▼
                        [RUNNER on HP/DELL] ── runs the CLI in an
                                   │            isolated git worktree
                   needs_human ◀───┤            (never commits, never pushes)
                        │          ▼
                  [HUMAN QUEUE]  needs_review
                        │          │
                   answer ─────────┤
                                   ▼
                          [REVIEW GATE]
                       1. static gates (free)
                       2. Claude / Codex verdict
                                   │
               changes_requested ◀─┤─→ approved ─→ commit + push + draft PR
```

The **ledger** (tasks, usage, human-queue, events) is the single source of
truth. Which backend stores it is a one-line switch — see *Coordination backend*.

---

## First run (prove the loop before fanning out)

From the repository root:

```bash
# 1. load the seed sprint into the backlog
node tools/orchestrator/bin/salis-fleet.mjs plan tools/orchestrator/sprints/sprint-0.json

# 2. make the proof task assignable and schedule it
node tools/orchestrator/bin/salis-fleet.mjs ready task_proof_readme
node tools/orchestrator/bin/salis-fleet.mjs assign

# 3. on the assigned device, run its lane once (dry-run first!)
FLEET_DEVICE=HP node tools/orchestrator/bin/salis-fleet.mjs run --once --dry-run
FLEET_DEVICE=HP node tools/orchestrator/bin/salis-fleet.mjs run --once

# 4. review + push
node tools/orchestrator/bin/salis-fleet.mjs review --once --dry-run
node tools/orchestrator/bin/salis-fleet.mjs review --once

# 5. see where everything stands
node tools/orchestrator/bin/salis-fleet.mjs status
node tools/orchestrator/bin/salis-fleet.mjs dashboard   # opens dashboard/dashboard.html
```

On Windows use `run.ps1` instead (it sets `FLEET_DEVICE` for you):

```powershell
.\tools\orchestrator\run.ps1 plan tools\orchestrator\sprints\sprint-0.json
.\tools\orchestrator\run.ps1 ready task_proof_readme
.\tools\orchestrator\run.ps1 assign
.\tools\orchestrator\run.ps1 -Device HP run --once --dry-run
```

**`--dry-run` touches nothing** (no CLI call, no push) — always try a step dry
first.

---

## Auto-detect the installed CLIs (run on the real device)

The orchestrator runs out of the box in dry-run. To wire your actual
subscriptions, **on the HP (and again on the Dell)** — not in a cloud session —
run the detector. It probes PATH for every known CLI and patches
`config/agents.json` for you:

```powershell
node tools\orchestrator\bin\detect-agents.mjs            # detect + patch
node tools\orchestrator\bin\detect-agents.mjs --report   # detect only, no write
```

It fills `cli.command` for every CLI it finds, applies a known run pattern where
it knows one (claude, codex, opencode), and saves each tool's `--help` to
`config/agents.detected.json` so you can finish the ones it marks `FILL_ME`.
Edit `CANDIDATES` in `detect-agents.mjs` if a CLI is installed under a name it
doesn't guess.

## Secrets (keys live in .env.fleet, never in git)

Keys are read from a gitignored `.env.fleet`. On each device:

```powershell
copy tools\orchestrator\.env.fleet.example tools\orchestrator\.env.fleet
# edit .env.fleet and paste your keys (only the ones that run on THIS device)
```

The fleet loads it automatically. **Rotate any key you've pasted into chat or a
shared file.** `.env.fleet` is in `.gitignore` — keep it that way.

## Wired subscriptions (as of 2026-10-09)

| id | provider | lane | needs on device |
|---|---|---|---|
| `glm` | Zhipu GLM Coding Plan → `api.z.ai/api/anthropic` | claude harness | `GLM_API_KEY` + claude CLI |
| `minimax` | MiniMax M → `api.minimax.io/anthropic` | claude harness | `MINIMAX_API_KEY` + claude CLI |
| `byteplus` | BytePlus Coding Lite → `ark…/api/coding` | claude harness | `BYTEPLUS_API_KEY` + claude CLI |
| `opencode` | OpenCode Zen | `opencode run` | `OPENCODE_API_KEY` + opencode CLI |
| `gemini` | Google Gemini | `gemini` CLI | `GEMINI_API_KEY` + gemini CLI |
| `commandcode` | CommandCode | `command-code` CLI / OpenAI API | `COMMANDCODE_API_KEY` |
| `manus` | Manus Pro (web agent) | **queue** (you paste) | `MANUS_API_KEY` (optional) |
| `claude` / `codex` | reviewers | CLI | `ANTHROPIC_API_KEY` / `OPENAI_API_KEY` |

Lines marked VERIFY in `config/agents.json` are my best reading of each
provider's docs — confirm the model id / flag once per provider. The three
Anthropic-lane plans run through the `claude` CLI pointed at their own endpoint,
so they never touch your real Anthropic quota (`ANTHROPIC_API_KEY` is blanked for
those runs).

## What you must still fill in

For any agent the detector left as `FILL_ME`, edit **`config/agents.json`** —
these are values only you know:

| field | what to put |
|---|---|
| `cli.command` | the executable, e.g. `opencode`, `glm`, `codex` |
| `cli.argsTemplate` | its args; use `{PROMPT_FILE}`, `{PROMPT}`, `{CWD}`, `{MODEL}` |
| `cli.promptDelivery` | `file`, `stdin`, or `arg` — how the prompt reaches the CLI |
| `model` | the model id the subscription should use |
| `limits` | the real token / request budget and reset window for that plan |
| `auth.env` | the env var holding that subscription's key (set it on the device) |

An unconfigured agent doesn't crash — its task goes to the human queue saying
"fill me in". Start by configuring **one** worker and **one** reviewer, prove the
loop, then add the rest.

The device→subscription split lives in **`config/devices.json`** (`agents` per
device). Keep each subscription on **one** device so two machines never drain the
same plan's limit at once.

---

## Coordination backend (pick later, no rework)

Set `store.active` in `orchestrator.config.json`:

- **`git`** (default) — the ledger is JSON on a `fleet/control` branch in its own
  worktree. Zero infrastructure; every change is an auditable commit. Best for
  starting out.
- **`server`** — run `server/coord-server.mjs` on one device (e.g. the Dell) and
  point `store.server.url` at its LAN address. Real-time; one device must stay on.
  Set `FLEET_SERVER_TOKEN` on both ends.
- **`supabase`** — run `supabase/schema.sql` once, set `SUPABASE_URL` +
  `SUPABASE_SERVICE_KEY` on each device. Device-independent; good for a live
  hosted dashboard.

All three store the **same** ledger shape, so switching is just this one value.

## Permission mode

Set `permissions.mode` in `orchestrator.config.json`:

- **`auto-with-queue`** (default) — CLIs run non-interactively (auto-approve file
  edits inside the sandbox); anything risky/ambiguous goes to the human queue.
- **`attended`** — nothing is auto-decided; every ambiguity waits for a human.

Agents **never** push under either mode — only the review gate does, after
approval. That one rule is what protects you from the divergent-history incident
in the risk register (R-01).

---

## Commands

```
status                 overview: tasks, lanes, budgets, human queue, blockers
plan <file.json>       load a sprint file into the backlog
add --title ".." --caps frontend,i18n --files a,b --priority 2
ready <taskId|all>     backlog -> ready (assignable)
assign                 run the scheduler
run [--once|--loop]    THIS device: claim + execute its assigned tasks
review [--once|--loop]  run the review gate
tick                   assign, then run this device's lane, once
ask                    list open human-queue items
answer <askId> ".."    answer a human-queue item (unblocks its task)
dashboard              regenerate dashboard.html
```

Flags: `--dry-run`, `--device HP|DELL` (overrides `FLEET_DEVICE`).

---

## Proof runs
<!-- the proof task appends one dated line below to confirm the loop works end to end -->
