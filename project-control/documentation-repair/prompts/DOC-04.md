# DOC-04 — Architecture and decisions

**Recommended model:** `gpt-6-astra` · **Reasoning:** High · **Depends on:** DOC-03 (must be DONE)

> Copy everything below this line into a new Codex session attached to the **same SalisAuto-Unified workspace** as the SAHEL dashboard.

---

You are working in the `SalisAuto-Unified` repository on documentation-repair task **DOC-04 — Architecture and decisions**.

## Step 0 — Register on the dashboard (run this FIRST)

```bash
node project-control/documentation-repair/control.mjs start DOC-04 --model "gpt-6-astra" --note "Started DOC-04: Architecture and decisions"
```

If this fails with "Dependencies not done", stop and tell the user that DOC-03 must be finished first. Do not edit any files.
If the dashboard runs elsewhere, set `SALIS_DASHBOARD_URL` (HTTPS or localhost) and `SALIS_DASHBOARD_TOKEN` before running the commands.

## Goal

Make one current architecture authority that matches the code (React 18, Vite 6, Node 22, Fastify 5, Drizzle, PostgreSQL 16), turn competing "current" documents into historical pointers, and add or update ADRs without deciding anything for the owner.

## Findings in scope

- **D05** — Outdated architecture and product status
- **D06** — Incorrect setup or runtime guidance
- **D07** — Overstated security controls
- **D12** — Duplicate authority or unclear document lifecycle

Full evidence: `project-control/documentation-repair/audit/AUDIT_REPORT.md` (read the sections for these findings before you start).

## File scope

Category **02 — Architecture, diagrams and decisions**: **95 files**. Load your list from `project-control/documentation-repair/audit/categorized-update-plan.json` and keep only rows where `category_id == "02"` (this is the same list as this task's `scope` file in `tasks.json`). Each row gives `priority`, `confidence`, `action`, `required_change`, `owner` and `validation`.

Work order: P0 → P1 → P2 → P3. Rows marked **CONFIRMED** are fixes; **DOWNSTREAM** rows are generated outputs — do not hand-edit them, list them for DOC-17; **CANDIDATE / PLANNED_REVIEW** rows need reading in context, and you change them only if a present-tense claim is actually wrong.

Key named files in this category (from the audit plan):

| Priority | File | Action | Required change |
| --- | --- | --- | --- |
| P0 | `docs/14_SOLUTION_ARCHITECTURE/MASTER_ARCHITECTURE.md` | REWRITE CURRENT FACTS | Remove Zustand and PGlite runtime claims; describe React18/Vite6/Node22/Fastify5/Postgres16. Replace 64 RLS, 52 collections, 131 explicit routes, 103/164 relationships and 1/18 lifecycles with links to reconciled evidence. Replace two-thirds fixture claim, acknowledge accepted ADR009, current transition tables and implemented metrics. Correct token transport. |
| P1 | `docs/MASTER_ARCHITECTURE.md` | MERGE THEN POINTER | Preserve historical rationale; replace no-server/current-fixture narrative with an explicit archived date and canonical architecture pointer. Do not maintain a second current architecture. |
| P1 | `tools/docs/generators/architecture.mjs` | FIX GENERATED ARCHITECTURE SOURCE | Remove hard-coded Zustand and other obsolete stack facts; derive dependencies from manifests and link current architecture decisions and runtime evidence. |
| P2 | `platform/super-app/README.md` | CLARIFY TARGET PRODUCT BOUNDARY | State that wallet/super-app strategy is a separate future line, not the approved workshop MVP or the canonical production runtime; link owner-approved integration ADR when one exists. |

## Acceptance criteria

- [ ] `docs/14_SOLUTION_ARCHITECTURE/MASTER_ARCHITECTURE.md` no longer claims Zustand, PGlite, 64 RLS, 52 collections, 131 routes, 103/164 relationships or two-thirds fixtures; it links reconciled evidence and acknowledges ADR-009 and metrics.
- [ ] `docs/MASTER_ARCHITECTURE.md` is a dated historical pointer to the canonical document.
- [ ] `tools/docs/generators/architecture.mjs` derives the stack from manifests (no hard-coded Zustand).
- [ ] Super-app/platform material is clearly labelled TARGET, outside the workshop MVP.
- [ ] Diagrams and lifecycle models are reviewed; generated ones are only regenerated in DOC-17.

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
node project-control/documentation-repair/control.mjs progress DOC-04 --progress 25 --note "Read scope and evidence; plan ready"
node project-control/documentation-repair/control.mjs progress DOC-04 --progress 50 --note "P0/P1 items done"
node project-control/documentation-repair/control.mjs progress DOC-04 --progress 75 --note "P2/P3 reviews done; validating"
```

If you need an owner decision or something outside your scope blocks you:

```bash
node project-control/documentation-repair/control.mjs blocked DOC-04 --note "<what is blocked and the exact decision needed>"
```

(Report `progress` again to resume after the block is cleared.)

If the task cannot be completed:

```bash
node project-control/documentation-repair/control.mjs failed DOC-04 --note "<reason and state left behind>"
```

## Finish

1. Write `project-control/documentation-repair/reports/DOC-04.md` with: every file touched and its outcome; files reviewed and kept unchanged (with reason); commands run and their results; items handed to other tasks; open owner decisions.
2. Run validation: `node tools/docs/check.mjs` (in an exported snapshot if it would write files), any tests you added or changed, and `git diff --check`.
3. Mark the task done:

```bash
node project-control/documentation-repair/control.mjs done DOC-04 --note "<one-line summary>" --evidence "project-control/documentation-repair/reports/DOC-04.md"
```

Done requires `--evidence`. Do not mark done if any acceptance criterion is unmet — use `blocked` or `failed` instead.
