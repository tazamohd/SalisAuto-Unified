# Documentation operating model

**Status:** NORMATIVE · **Owner:** Documentation architect · **Applies to:** every person and agent that changes the repository · **Last reviewed:** 2026-12-06 against `origin/main` bbeca8987

How the documentation is kept true for as long as the project runs. It combines what worked across every session that has produced documentation for SALIS AUTO, and drops what did not. The survey it is built on is at the end.

## The rule in one line

**Facts are generated from the code; reasoning is written by people and dated; nothing depends on one safeguard.**

## Three layers

| Layer | What it is | Who keeps it true | How staleness is caught |
| --- | --- | --- | --- |
| Generated | Every document whose first line says `GENERATED FILE`, plus `project-control/*_REGISTRY.json`, `STATUS.json`, `BLOCKERS.json`. Counts, entities, endpoints, permissions, rules, lifecycles, tests, screens, readiness. | `tools/docs/generate.mjs` and `app/scripts/build-registry.mjs`. Never edited by hand. | `node tools/docs/check.mjs` fails if the committed copy differs from a fresh generation. |
| Authored | Documents that state decisions, reasoning or status in prose: executive summary, master and security architecture, ADRs, standards, owner actions, runbooks. | The person or agent whose change makes them untrue. | Each carries `**Last reviewed:** YYYY-MM-DD` on its status line. The check warns when it is missing, older than 30 days, or older than the last change to the golden-path, blocker, gate or status registers. |
| Archive | `_WRITING/`, the August–September bulk corpus, design chats, session notes. | Nobody; it is history. | The [migration ledger](MIGRATION_LEDGER.md) classifies every file; a file with no rule fails the check. Never cite it as current. |

Authored documents never state a count. They link to the generated document that holds it, so they cannot go stale on numbers, only on judgements.

## Four safeguards, so no single one is load-bearing

In November the only safeguard was the `docs` CI job. CI stopped starting on 20 November ([DEF-091](../29_OPERATIONS_DEVOPS/GITHUB_ACTIONS_OUTAGE_DEF-091.md)), every merge after that went unchecked, and by 30 November 44 generated files were wrong.

Safeguards 2 and 3 both run on GitHub Actions, so an outage like DEF-091 stops both at once: they are not independent, and nothing here should be read as claiming they are. What they do not share is a trigger — safeguard 2 only fires while a pull request is open, safeguard 3 fires every day against `main` whether or not anyone opened one, which is the gap that let 44 files drift. Safeguards 1 and 4 are the ones that hold when Actions is down, and safeguard 4 is the only one that needs a person.

1. **Every task regenerates before it finishes.** `AGENTS.md` and the `salis-verify` skill require every coding agent to run the sync below and leave the result in its working tree. This is the one that matters most: the docs change in the same PR as the code that changed them.
2. **The `docs` CI job** re-checks every pull request when GitHub Actions is running.
3. **A daily scheduled sync**, [`.github/workflows/docs-daily-sync.yml`](../../.github/workflows/docs-daily-sync.yml). It regenerates against `main` once a day at 03:17 UTC, and on `workflow_dispatch`. When anything differs it rebuilds the branch `docs/auto-sync` from `main`, pushes the regeneration there, and opens one pull request — `docs: daily sync against main` — or comments the new report on the open one. The body carries the check's PASSED/FAILED verdict with any failure lines verbatim, the warnings section verbatim (`authored-never-reviewed`, `authored-review-overdue`, `authored-review-behind-evidence`, `registers-stale`, `registers-contradict`) and the toolchain test counts, so the authored documents owed a review are named in the request itself. It never merges, never pushes to `main`, and never edits an authored document — the run fails before pushing if any file it touched lacks a GENERATED banner, so that is checked rather than asserted. It needs no `npm install`.
4. **The person who merges runs the check** whenever CI is not running.

## The sync

From the repository root. No install is needed: both tools use only the Node standard library.

```
node app/scripts/build-registry.mjs   # screens, status, blockers — inputs to the docs
node tools/docs/generate.mjs          # docs/ and project-control/*_REGISTRY.json
node tools/docs/check.mjs             # must end in PASSED
```

Toolchain tests: `node --test tools/docs/tests/*.test.mjs` (on Windows PowerShell pass the files explicitly: `node --test (Get-ChildItem tools\docs\tests\*.test.mjs).FullName`).

A change to `server/src/db/schema.ts`, any route file, `packages/contract/`, `server/drizzle/`, any spec file or any screen almost always changes generated documentation.

## Reviewing an authored document

Review it when its warning appears in the check output, and whenever:

- a readiness criterion, release gate or blocker changes state;
- an ADR is accepted or superseded;
- deployment, hosting or the team's way of working changes.

Read it against the generated evidence, correct what is no longer true, then set `**Last reviewed:** <date> against \`origin/main\` <short sha>` on its status line. A review that changes nothing still updates the date: the date records that someone checked.

## Registers owned by other runners

`GOLDEN_PATHS.json` (the golden-path runner), `RELEASE_GATES.json` (the gate runner, which needs the server suite and a database), and `FINDINGS.json`, `DEPENDENCIES.json`, `RISK_REGISTER.json` (maintained by hand) are inputs, not outputs. The check warns when they fall behind each other (`registers-stale`) or disagree (`registers-contradict`). Regenerating the documentation does not fix those warnings; re-running the owning runner does.

## Survey: how earlier sessions produced documentation

Taken from the `Claude-Session` trailers on every commit that touched `docs/` or `tools/docs/` on `main` (106 sessions, 675 commits, 28 August to 1 December 2026), and from the local Claude desktop session logs reviewed on 30 November.

| Approach | Sessions (examples) | What it produced | Verdict |
| --- | --- | --- | --- |
| Bulk authoring from briefs | `session_01Gwi1jPiPeimJ3P7YvJkkjo` (74 commits, 28 Aug–2 Sep) | PMP, PRINCE2, requirements, system, marketing, training, knowledge base, visualizations — about 300 files | Fast and broad, but written once against intent rather than the code and never re-checked. The migration ledger archives or re-homes most of it. **Dropped** as a way to keep docs current. |
| External writing pipeline | `_WRITING/` (from the `C:\docs` routing pipeline, `writing_planner.py`) | 1,259 files of briefs, topics and project plans | Never checked against the implementation. **Archive only.** |
| Grounded user documentation | `session_01EfkNfckrAgGCaLSp4egg38` | Enablement: training guide, manual, 24 how-tos, documenting only screens that were not mock-only, with a review pass | Good pattern: user docs derived from the screen registry's real state. **Kept** for user-facing docs. |
| Diagrams as source | `session_01RXXwyUHmA2nZxLPPV6ixF3` | Mermaid library | Diagrams in version control are right; hand-drawn ones drift. **Kept**, with the generated diagrams in `33_MASTER_DIAGRAM_LIBRARY/` as the current ones. |
| Generated from the code, gated in CI | `session_017ovwdfAhHbFJ2vukUw5SAY` (PR #104), and the local session that applied the Sprint 5 generator fixes | `tools/docs/`, the numbered architecture, the check | The core. Cannot drift silently while the gate runs. **Kept as the foundation.** |
| Measured status | `session_01TtSXSfU5axpgbRK5nngwzf` (status ladder), `session_017wqjJLerf7vmXXynEe4rbG` (BLK-013 scope) | Readiness and blockers read from evidence | **Kept**: status is generated, never asserted. |
| Docs in the same change | Most feature sessions ("regenerate docs after merge"); the `gov-access/REGISTER.md` rule in `AGENTS.md` | Docs updated in the PR that changed the code | The cheapest moment to be right. **Kept and made mandatory** (safeguard 1). |
| Repair after drift | `session_01F4eDCKYEi2pYaTQwDCv87U` (PR #214, 25 Oct), the 30 Nov session (PR #348) | Regeneration and fixes after the gate had been red or absent | Needed twice because there was one safeguard. **Replaced** by safeguards 1, 3 and 4. |
| Session conclusions | `90_SESSION_CONCLUSIONS/` (5 Oct) | One note per session: before, achieved, after | Useful history; written once and not kept up. **Archive**; the daily sync's PR is the running record instead. |
| Authored status in prose | The executive summary and architecture documents | Reasoning, plus status statements | Went stale within a day of the 30 Nov review when the golden paths went green. **Kept, with dated reviews and the check's warnings.** |
