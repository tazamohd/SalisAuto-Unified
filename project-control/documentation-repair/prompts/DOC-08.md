# DOC-08 — Setup and operations

**Recommended model:** `gpt-6.1-sol` · **Reasoning:** High · **Depends on:** DOC-07 (must be DONE)

> Copy everything below this line into a new Codex session attached to the **same SalisAuto-Unified workspace** as the SAHEL dashboard.

---

You are working in the `SalisAuto-Unified` repository on documentation-repair task **DOC-08 — Setup and operations**.

## Step 0 — Register on the dashboard (run this FIRST)

```bash
node project-control/documentation-repair/control.mjs start DOC-08 --model "gpt-6.1-sol" --note "Started DOC-08: Setup and operations"
```

If this fails with "Dependencies not done", stop and tell the user that DOC-07 must be finished first. Do not edit any files.
If the dashboard runs elsewhere, set `SALIS_DASHBOARD_URL` (HTTPS or localhost) and `SALIS_DASHBOARD_TOKEN` before running the commands.

## Goal

Make setup, deployment and operations guidance executable and correct for the current runtime.

## Findings in scope

- **D06** — Incorrect setup or runtime guidance
- **D09** — Unsupported commercial/legal/NFR claims

Full evidence: `project-control/documentation-repair/audit/AUDIT_REPORT.md` (read the sections for these findings before you start).

## File scope

Category **07 — Development setup, deployment and operations**: **33 files**. Load your list from `project-control/documentation-repair/audit/categorized-update-plan.json` and keep only rows where `category_id == "07"` (this is the same list as this task's `scope` file in `tasks.json`). Each row gives `priority`, `confidence`, `action`, `required_change`, `owner` and `validation`.

Work order: P0 → P1 → P2 → P3. Rows marked **CONFIRMED** are fixes; **DOWNSTREAM** rows are generated outputs — do not hand-edit them, list them for DOC-17; **CANDIDATE / PLANNED_REVIEW** rows need reading in context, and you change them only if a present-tense claim is actually wrong.

Key named files in this category (from the audit plan):

| Priority | File | Action | Required change |
| --- | --- | --- | --- |
| P0 | `docs/29_OPERATIONS_DEVOPS/ENVIRONMENTS_AND_DEPLOYMENT.md` | CORRECT EXECUTABLE SETUP | Use VITE_API_URL as active selector, not VITE_API_BASE_URL; specify Node22 and real PostgreSQL, two roles, migration/seed/password steps, CORS/CSP and same-origin preview proxy; label deployment claims as configured vs actually verified. |
| P0 | `docs/developer/local-development.md` | REWRITE SETUP | Remove PGlite default/fallback, WASM troubleshooting and optional DB for backend. Pin Node22/Postgres16; document npm ci per component, two-role DSNs, non-repeatable seed, demo password setup and API readiness. Preserve correct note that VITE_API_BASE_URL is dead. |
| P1 | `app/.env.example` | CORRECT COMMENT | Keep VITE_API_URL explanation; replace claim that no seed/setup password command exists with server npm run db:seed:passwords. Explain current default demo-password definition without duplicating secrets. |
| P1 | `docs/29_OPERATIONS_DEVOPS/DATA_RETENTION_IMPLEMENTATION.md` | CREATE | Separate stated financial/PII/log/backup retention targets from implemented cleanup and storage policies. List absent scheduled enforcement and required owner/counsel/operations evidence without claiming statutory compliance. |
| P1 | `docs/31_ARCHITECTURE_DECISIONS/ADR_013_DEVELOPMENT_DATABASE.md` | CREATE | Propose a superseding ADR for actual PostgreSQL-only backend versus unsupported PGlite fallback; preserve ADR002 as historical decision intent and record implementation mismatch. |

## Acceptance criteria

- [ ] Local development needs Node 22 + real PostgreSQL 16 (two roles); no PGlite fallback or WASM troubleshooting.
- [ ] `VITE_API_URL` is the active selector; `VITE_API_BASE_URL` is documented only as dead.
- [ ] A safe first-seed rule is documented (`db:seed` is not idempotent), plus `npm run db:seed:passwords`.
- [ ] Create `ADR_013_DEVELOPMENT_DATABASE.md` (proposed) and `DATA_RETENTION_IMPLEMENTATION.md` (targets vs implemented enforcement, no compliance claim).
- [ ] Follow the guide yourself in this workspace and record what actually worked.

## Rules (apply to every task)

- Change only files in your scope. If a needed change is outside it, note it in your report for the owning task.
- Never hand-edit generated files (marked `GENERATED FILE — DO NOT EDIT BY HAND` or produced by `tools/docs/`). Fix the source/generator instead.
- Preserve dated historical evidence and Approved/ACCEPTED records; add superseding or status sections instead of rewriting history.
- Never fabricate an owner decision, countersignature, legal approval or test result. Pending stays **PENDING**.
- Every new factual statement must cite code, a manifest, a migration or a dated test run (commit + command).
- Do not delete or move files on duplicate hash alone; moves keep a redirect and update inbound links.

## Dashboard reporting

Report at each milestone (progress must increase, 0–99):

```bash
node project-control/documentation-repair/control.mjs progress DOC-08 --progress 25 --note "Read scope and evidence; plan ready"
node project-control/documentation-repair/control.mjs progress DOC-08 --progress 50 --note "P0/P1 items done"
node project-control/documentation-repair/control.mjs progress DOC-08 --progress 75 --note "P2/P3 reviews done; validating"
```

If you need an owner decision or something outside your scope blocks you:

```bash
node project-control/documentation-repair/control.mjs blocked DOC-08 --note "<what is blocked and the exact decision needed>"
```

(Report `progress` again to resume after the block is cleared.)

If the task cannot be completed:

```bash
node project-control/documentation-repair/control.mjs failed DOC-08 --note "<reason and state left behind>"
```

## Finish

1. Write `project-control/documentation-repair/reports/DOC-08.md` with: every file touched and its outcome; files reviewed and kept unchanged (with reason); commands run and their results; items handed to other tasks; open owner decisions.
2. Run validation: `node tools/docs/check.mjs` (in an exported snapshot if it would write files), any tests you added or changed, and `git diff --check`.
3. Mark the task done:

```bash
node project-control/documentation-repair/control.mjs done DOC-08 --note "<one-line summary>" --evidence "project-control/documentation-repair/reports/DOC-08.md"
```

Done requires `--evidence`. Do not mark done if any acceptance criterion is unmet — use `blocked` or `failed` instead.
