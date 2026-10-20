# DOC-12 — Governance and delivery

**Recommended model:** `gpt-6.1-sol` · **Reasoning:** High · **Depends on:** DOC-11 (must be DONE)

> Copy everything below this line into a new Codex session attached to the **same SalisAuto-Unified workspace** as the SAHEL dashboard.

---

You are working in the `SalisAuto-Unified` repository on documentation-repair task **DOC-12 — Governance and delivery**.

## Step 0 — Register on the dashboard (run this FIRST)

```bash
node project-control/documentation-repair/control.mjs start DOC-12 --model "gpt-6.1-sol" --note "Started DOC-12: Governance and delivery"
```

If this fails with "Dependencies not done", stop and tell the user that DOC-11 must be finished first. Do not edit any files.
If the dashboard runs elsewhere, set `SALIS_DASHBOARD_URL` (HTTPS or localhost) and `SALIS_DASHBOARD_TOKEN` before running the commands.

## Goal

Reconcile project-governance, ownership and delivery records (blockers, risks, dependencies, status, owner actions).

## Findings in scope

- **D03** — Incomplete requirements/acceptance evidence
- **D04** — Conflicting or stale release evidence
- **D08** — Unreconciled MVP/provider/channel scope

Full evidence: `project-control/documentation-repair/audit/AUDIT_REPORT.md` (read the sections for these findings before you start).

## File scope

Category **11 — Project governance, ownership and delivery**: **69 files**. Load your list from `project-control/documentation-repair/audit/categorized-update-plan.json` and keep only rows where `category_id == "11"` (this is the same list as this task's `scope` file in `tasks.json`). Each row gives `priority`, `confidence`, `action`, `required_change`, `owner` and `validation`.

Work order: P0 → P1 → P2 → P3. Rows marked **CONFIRMED** are fixes; **DOWNSTREAM** rows are generated outputs — do not hand-edit them, list them for DOC-17; **CANDIDATE / PLANNED_REVIEW** rows need reading in context, and you change them only if a present-tense claim is actually wrong.

Key named files in this category (from the audit plan):

| Priority | File | Action | Required change |
| --- | --- | --- | --- |
| P0 | `docs/03_PRINCE2_GOVERNANCE/OWNER_ACTIONS.md` | ADD EXPLICIT OWNER DECISIONS | Track MVP inclusion/deferral of four no-backend screens, provider substitution, native/mobile phase boundaries, pending RC scope sign-off and factual/legal approval boundaries. Do not fabricate decisions. |
| P0 | `project-control/BLOCKERS.json` | RECONCILE SCOPE | Confirm dispositions for F-202, F-203, F-045 and D-WorkflowBuilder; keep blocker open until functional work or an explicit owner-approved scope deferral justifies closure. |
| P1 | `project-control/RISK_REGISTER.json` | REVIEW REGISTER | Represent current live-provider, partial SOD, traceability and pending baseline acceptance risks; link scoped evidence and owner dispositions. |
| P1 | `project-control/STATUS.json` | REFRESH VIA OWNER TOOL | Rebuild static screen flags and attach separate runtime evidence. Explain denominator differences: 435 total = 376 product + 28 reference + 31 external; 302 dataBacked, 4 noBackend, 407 arabicVerified. Static imports/ratchets are not fresh E2E runs. |
| P2 | `project-control/DEPENDENCIES.json` | REVIEW REGISTER | Reconcile dependencies with canonical runtime and approved MVP/provider decisions; do not refresh timestamps without reviewing content. |

## Acceptance criteria

- [ ] `OWNER_ACTIONS.md` lists the pending decisions: four NO_BACKEND screens, provider substitution, native/mobile phase, RC scope sign-off, legal/factual approvals.
- [ ] `BLOCKERS.json` keeps BLK-013 open unless real work or an owner-approved deferral exists.
- [ ] Registers are refreshed by their owning tools, with history kept; timestamps are not bumped without real review.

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
node project-control/documentation-repair/control.mjs progress DOC-12 --progress 25 --note "Read scope and evidence; plan ready"
node project-control/documentation-repair/control.mjs progress DOC-12 --progress 50 --note "P0/P1 items done"
node project-control/documentation-repair/control.mjs progress DOC-12 --progress 75 --note "P2/P3 reviews done; validating"
```

If you need an owner decision or something outside your scope blocks you:

```bash
node project-control/documentation-repair/control.mjs blocked DOC-12 --note "<what is blocked and the exact decision needed>"
```

(Report `progress` again to resume after the block is cleared.)

If the task cannot be completed:

```bash
node project-control/documentation-repair/control.mjs failed DOC-12 --note "<reason and state left behind>"
```

## Finish

1. Write `project-control/documentation-repair/reports/DOC-12.md` with: every file touched and its outcome; files reviewed and kept unchanged (with reason); commands run and their results; items handed to other tasks; open owner decisions.
2. Run validation: `node tools/docs/check.mjs` (in an exported snapshot if it would write files), any tests you added or changed, and `git diff --check`.
3. Mark the task done:

```bash
node project-control/documentation-repair/control.mjs done DOC-12 --note "<one-line summary>" --evidence "project-control/documentation-repair/reports/DOC-12.md"
```

Done requires `--evidence`. Do not mark done if any acceptance criterion is unmet — use `blocked` or `failed` instead.
