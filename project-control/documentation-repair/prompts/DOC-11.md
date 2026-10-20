# DOC-11 — Commercial and legal claims

**Recommended model:** `gpt-6.1-sol` · **Reasoning:** High · **Depends on:** DOC-10 (must be DONE)

> Copy everything below this line into a new Codex session attached to the **same SalisAuto-Unified workspace** as the SAHEL dashboard.

---

You are working in the `SalisAuto-Unified` repository on documentation-repair task **DOC-11 — Commercial and legal claims**.

## Step 0 — Register on the dashboard (run this FIRST)

```bash
node project-control/documentation-repair/control.mjs start DOC-11 --model "gpt-6.1-sol" --note "Started DOC-11: Commercial and legal claims"
```

If this fails with "Dependencies not done", stop and tell the user that DOC-10 must be finished first. Do not edit any files.
If the dashboard runs elsewhere, set `SALIS_DASHBOARD_URL` (HTTPS or localhost) and `SALIS_DASHBOARD_TOKEN` before running the commands.

## Goal

Restrict commercial, marketing and legal claims to what is evidenced, and label projections and targets as such.

## Findings in scope

- **D07** — Overstated security controls
- **D08** — Unreconciled MVP/provider/channel scope
- **D09** — Unsupported commercial/legal/NFR claims

Full evidence: `project-control/documentation-repair/audit/AUDIT_REPORT.md` (read the sections for these findings before you start).

## File scope

Category **10 — Commercial, marketing and legal claims**: **62 files**. Load your list from `project-control/documentation-repair/audit/categorized-update-plan.json` and keep only rows where `category_id == "10"` (this is the same list as this task's `scope` file in `tasks.json`). Each row gives `priority`, `confidence`, `action`, `required_change`, `owner` and `validation`.

Work order: P0 → P1 → P2 → P3. Rows marked **CONFIRMED** are fixes; **DOWNSTREAM** rows are generated outputs — do not hand-edit them, list them for DOC-17; **CANDIDATE / PLANNED_REVIEW** rows need reading in context, and you change them only if a present-tense claim is actually wrong.

Key named files in this category (from the audit plan):

| Priority | File | Action | Required change |
| --- | --- | --- | --- |
| P0 | `VERIFIED_CLAIMS.md` | RESTRICT APPROVED CLAIMS | Revalidate Approved table: six declared SOD pairs are not six enforced pairs; all rows do not universally carry org and branch; Fatoora clearance depends on configured mode and provider. Remove unconditional customer-signature-before-repair claim unless a specific enforcement test supports it. Derive changing totals. |
| P1 | `LEGAL_REVIEW_REQUIRED.md` | RECONCILE OPEN ITEMS | Review current owner/counsel items against code and public copy; link actual approvals and retain unresolved legal/commercial/data-residency decisions. Do not convert architecture evidence into legal certification. |

## Acceptance criteria

- [ ] `VERIFIED_CLAIMS.md` no longer states six enforced SOD pairs, universal org+branch rows, unconditional Fatoora clearance or an untested customer-signature claim.
- [ ] Market figures, penalties and KPIs without a primary source are tagged `RESEARCH_REQUIRED` or labelled as projections.
- [ ] `LEGAL_REVIEW_REQUIRED.md` keeps unresolved items open; nothing is presented as a legal determination.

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
node project-control/documentation-repair/control.mjs progress DOC-11 --progress 25 --note "Read scope and evidence; plan ready"
node project-control/documentation-repair/control.mjs progress DOC-11 --progress 50 --note "P0/P1 items done"
node project-control/documentation-repair/control.mjs progress DOC-11 --progress 75 --note "P2/P3 reviews done; validating"
```

If you need an owner decision or something outside your scope blocks you:

```bash
node project-control/documentation-repair/control.mjs blocked DOC-11 --note "<what is blocked and the exact decision needed>"
```

(Report `progress` again to resume after the block is cleared.)

If the task cannot be completed:

```bash
node project-control/documentation-repair/control.mjs failed DOC-11 --note "<reason and state left behind>"
```

## Finish

1. Write `project-control/documentation-repair/reports/DOC-11.md` with: every file touched and its outcome; files reviewed and kept unchanged (with reason); commands run and their results; items handed to other tasks; open owner decisions.
2. Run validation: `node tools/docs/check.mjs` (in an exported snapshot if it would write files), any tests you added or changed, and `git diff --check`.
3. Mark the task done:

```bash
node project-control/documentation-repair/control.mjs done DOC-11 --note "<one-line summary>" --evidence "project-control/documentation-repair/reports/DOC-11.md"
```

Done requires `--evidence`. Do not mark done if any acceptance criterion is unmet — use `blocked` or `failed` instead.
