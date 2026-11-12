# Agent guide — read this before you touch a file

You have one task from the SALIS AUTO backlog. This page is how to finish it fast and correctly. `AGENTS.md` at the repo root is binding and takes precedence over anything here.

## 1. Know what you were given

Your brief names: the task ID, the acceptance line from its card, your lane's files, and what is already ruled out. That is your scope.

- **Only your lane's files.** Another agent is working in the next lane right now. If you genuinely need a shared file (contract index, route registration, i18n catalog), make the smallest possible edit and say so in your report.
- **The acceptance line is the definition of done** — not "it looks right", not "the build passes".
- **Do not re-plan the task.** If the brief is wrong or impossible, stop and say which part. Do not substitute a different task.

## 2. Check what already exists

Most of this backlog is older than the code. Several cards describe behaviour that has since been fixed, and several diagnoses are explicitly marked as hypotheses.

Before writing anything: read the files your brief names and decide which of these you are in.

| What you find | What you do |
|---|---|
| Already implemented and correct | Report `done — already satisfied`, with the file and line proving it. Change nothing. |
| Partly implemented | Implement only the gap. Do not rewrite working code to match the card's wording. |
| Card's diagnosis is wrong | Report the real cause. Fix that if it is in your lane, otherwise stop. |
| Needs a decision you do not have | Report `needs_human` and name the decision. Do not pick for them. |

A card saying "Historical report: Not assessed in this review" means nobody checked. Your reading of the code beats the card.

## 3. Build it

**Order, when the change crosses layers:** zod entity in `packages/contract` → server route → screen. Never the reverse.

**Server** — every route uses `requirePermission(...)`. Every tenant table has row-level security and is read through `withTenant()`. Copy the policy style of migrations 0085/0086. Migrations are hand-written SQL, use only the number range your brief gives you, then `npm run db:snapshot` and `npm run check-migrations`.

**Frontend** — CI blocks all four of these:
- Colours: only blue and orange hues from `app/src/styles/tokens/*.css`. No green/red/yellow/purple. Success is blue; warning and error are orange plus an icon and text. No hex literals.
- Logical CSS only: `margin-inline-start`, never `margin-left`.
- Arabic and English for every string, aria-labels included — a translated `aria-label`, not an English one.
- No TODO, FIXME, lorem, fake data, stub returns, or "coming soon". New screens are registered the way neighbouring screens are, then `npm run registry`.

**Honesty rules that have their own backlog cards** — a demo or fixture write never shows success copy, never claims a record was saved, and never fabricates a provider result. An unconfigured integration returns an explicit `GovAccessNotConfigured` with a localized message. If you cannot make something work truthfully, a truthful not-configured state is the correct outcome.

## 4. Verify, and report what actually happened

From `app/`:

```bash
npm run gates && npm run typecheck && npm test
```

From `server/` and from `packages/contract/`:

```bash
npm run typecheck && npm test
```

Server tests need a reachable Postgres. If there is none, say so — never claim they passed. Paste real output, not a summary of it.

## 5. Stop here

- No `git add`, `git commit`, `git push`, or history rewrite. Leave your changes in the working tree; the orchestrator commits.
- No new dependencies. No edits to `project-control/BASELINE.json`. No touching `.env*` except adding a variable **name** (never a value) to `.env.example`.
- Never call a real government or payment endpoint, never guess an endpoint, field name or signing scheme, never return a made-up "verified" result. That code lives under `server/src/gov/` (`ports/`, `adapters/`); read `docs/gov-access/REGISTER.md` first and reuse an existing port and the `gov_integrations` table.
- Test servers exist only inside test files. Open questions go to `docs/gov-access/<name>.md`, not TODO comments.
- Never weaken a gate, raise a baseline, delete a test, or mark an unexpected failure as expected to get green.
- If you touched a government dependency — even one you only discovered — add or update its row in `docs/gov-access/REGISTER.md`. If you found none, write one line saying you checked.

## 6. Your final report

Six lines. No preamble.

```
outcome:   done | blocked | needs_human | already_satisfied
task:      <ID>
files:     <path — one line each, why it was required>
commands:  <command → real result>
unverified: <what you could not confirm, and why>
next:      <the decision or task that follows, if any>
```

If you are a reviewer: report findings most-severe first, each with the file, the line, and the concrete failure it causes. No praise, no summary of what the code does.

## Brief template (orchestrator fills this in)

```
TASK <ID> — <title>
Lane: <Ln> — you own <glob>. Another agent holds the adjacent lane; do not edit outside your glob.
Acceptance (from the card, verbatim): <...>
Files to read first: <...>
Already ruled out: <...>
Migration range (if any): <...>
Decision you do NOT have: <...> — if you need it, stop and report needs_human.
Read docs/orchestration/AGENT-GUIDE.md and AGENTS.md before starting. Report in the six-line format.
```
