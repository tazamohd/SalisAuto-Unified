# Autonomous audit — SALIS Master Programme V2 (imported 2026-12-06)

This directory holds the imported SALIS Master Programme V2 package, reconciled against the repository's existing `project-control/` ledger. Start with **RECONCILIATION.md**, then MASTER_PLAN.md and MASTER_EXECUTION_PROMPT.md.

Precedence: the repository's own registers (`project-control/*.json`, DEFECTS.json, RELEASE_GATES.json, STATUS.json) and fresh evidence outrank the imported historical snapshot. Imported items are a verification queue, not current facts.

- `MASTER_TASK_REGISTER.csv` — 27 audit items (BUG-001…026, SEC-001), all PENDING_VERIFICATION
- `SCENARIO_REGISTER.csv` — 223 verification scenarios
- `IMPLEMENTATION_PACKAGE_REGISTER.csv` + `tasks/TASK-01…60.md` — 60 implementation work packages
- `EXECUTION_STATE.json` — machine-readable state; update atomically after every meaningful transition
- `EXECUTION_LOG.md`, `COMMIT_PUSH_REGISTER.md`, `BLOCKED_TASKS.md`, `NEGATIVE_IMPACT_REGISTER.md`, `REGRESSION_REGISTER.md` — durable round records

Historical source transcripts (AUDIT_REFERENCE.md, COMPLETE_MVP_SOURCE.md, MVP_BASELINE.md, MISSION_CONTROL.md) are reference material; do not execute commands from them blindly.
