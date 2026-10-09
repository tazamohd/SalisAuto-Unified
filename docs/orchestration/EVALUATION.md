# SALIS AUTO — project evaluation for the fleet

A grounded read of where SALIS AUTO stands, taken from the machine-generated
registries under `project-control/` (dated 2026-10-03), used to pick what the
multi-device / multi-subscription fleet should work on first. Numbers here are
not estimates — they come from `STATUS.json`, `BLOCKERS.json`, `DEFECTS.json`,
`RISK_REGISTER.json` and `tracker/tracker-data.json`.

## Where the product is

| Signal | Value | Source |
|---|---|---|
| Capabilities tracked | **435** across 14 domains | `tracker-data.json` |
| Rendered | 435 / 435 | `STATUS.json` totals |
| Placeholders | **0** | `STATUS.json` |
| Production-ready | **25** | `STATUS.json` (`PRODUCTION_READY` rung) |
| Data-backed | 302 | `STATUS.json` |
| E2E covered | 435 | `STATUS.json` |
| Arabic verified | **407 / 435** (28 owed) | `STATUS.json` |
| Golden paths | 23 measured, 23 passing | `STATUS.json` |
| Open blockers | **1** (BLK-013) | `BLOCKERS.json` |
| Tracked defects | **11** | `DEFECTS.json` |
| Status ladder | IMPLEMENTED 76 · DATA_BACKED 210 · TESTED 65 · BLOCKED 31 · REFERENCE_ONLY 28 | `STATUS.json` |

**Read:** the product is broad and largely built (nothing is a placeholder, every
capability renders and has an E2E test), but only 25 capabilities are
production-ready and a long tail needs data-backing, Arabic/RTL finishing, mobile
treatment, and defect clean-up. That tail is exactly the kind of **parallelisable,
well-scoped work** a fleet of subscriptions can chew through — provided a reviewer
guards quality.

## The gaps worth fanning out (seed sprint S0)

1. **BLK-013 — 4 rendered capabilities have no backend collection.** They show an
   honest empty state. Each is a self-contained backend + contract + migration
   task. Good first "real" work; must pass the DB guard.
2. **Arabic coverage — 28 capabilities not verified.** Scoped i18n/RTL work that
   the static gates can check objectively.
3. **Mobile treatment owed.** Several screens are `responsive` but not `designed`
   (e.g. ApprovalInbox, CustomerApproval, DiagnosticReport). Sibling screens give
   a pattern to copy.
4. **11 defects.** One fix per task, each with a regression test.

These became `tools/orchestrator/sprints/sprint-0.json`.

## The risk the fleet must respect

`RISK_REGISTER.json` records **R-01 (occurred, high impact): divergent git
histories between the cloud session and the local clone** — five commits once
lived only in a container and a reset silently rewound 62 built screens. A
two-device fleet multiplies this risk. The orchestrator is designed around it:

- Agents **never commit or push.** Only the review gate pushes, once, after
  approval.
- Every task runs in its **own git worktree** cut from the base branch, so two
  agents on one machine never share a working tree.
- With the git backend, the ledger lives on a **dedicated control branch** with a
  pull-rebase-retry loop, so concurrent writes from both devices converge instead
  of clobbering.

## Why a reviewer gate, not just "run more agents"

Only 25/435 capabilities are production-ready and there are 11 open defects —
throughput is not the constraint, **quality is**. So the design spends the cheap,
objective check first (the repo's own static gates: brand, RTL, aria, no
placeholder, DB guard — free, no tokens) and only then a model reviewer
(Claude/Codex), and nothing merges until both pass. That keeps the expensive
reviewer subscriptions for judgement calls the gates can't make.
