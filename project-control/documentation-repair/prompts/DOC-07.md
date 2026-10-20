# DOC-07 — Security and privacy

**Recommended model:** `gpt-6-astra` · **Reasoning:** High · **Depends on:** DOC-06 (must be DONE)

> Copy everything below this line into a new Codex session attached to the **same SalisAuto-Unified workspace** as the SAHEL dashboard.

---

You are working in the `SalisAuto-Unified` repository on documentation-repair task **DOC-07 — Security and privacy**.

## Step 0 — Register on the dashboard (run this FIRST)

```bash
node project-control/documentation-repair/control.mjs start DOC-07 --model "gpt-6-astra" --note "Started DOC-07: Security and privacy"
```

If this fails with "Dependencies not done", stop and tell the user that DOC-06 must be finished first. Do not edit any files.
If the dashboard runs elsewhere, set `SALIS_DASHBOARD_URL` (HTTPS or localhost) and `SALIS_DASHBOARD_TOKEN` before running the commands.

## Goal

Correct security, auth-transport and privacy documentation so that it claims only the controls that are actually enforced and tested.

## Findings in scope

- **D02** — Incorrect final-schema/security inventory
- **D06** — Incorrect setup or runtime guidance
- **D07** — Overstated security controls

Full evidence: `project-control/documentation-repair/audit/AUDIT_REPORT.md` (read the sections for these findings before you start).

## File scope

Category **05 — Security, authentication and privacy**: **18 files**. Load your list from `project-control/documentation-repair/audit/categorized-update-plan.json` and keep only rows where `category_id == "05"` (this is the same list as this task's `scope` file in `tasks.json`). Each row gives `priority`, `confidence`, `action`, `required_change`, `owner` and `validation`.

Work order: P0 → P1 → P2 → P3. Rows marked **CONFIRMED** are fixes; **DOWNSTREAM** rows are generated outputs — do not hand-edit them, list them for DOC-17; **CANDIDATE / PLANNED_REVIEW** rows need reading in context, and you change them only if a present-tense claim is actually wrong.

Key named files in this category (from the audit plan):

| Priority | File | Action | Required change |
| --- | --- | --- | --- |
| P0 | `docs/19_SECURITY/SECURITY_ARCHITECTURE.md` | CORRECT SECURITY CLAIMS | Describe declared versus observable/enforced SOD pairs; six pairs are declared but supplier-payment, journal approval and payroll approval counterparts remain unobservable. Replace 103/164 and no database integrity assertions with reconciled FK evidence. |
| P0 | `tools/docs/lib/extract-security.mjs` | FIX GENERATOR | Model ALTER/RENAME/DROP across ordered SQL migrations; distinguish active tables from retained *_ns_retired tables and compare final enabled/FORCE RLS sets with PostgreSQL catalogs. |
| P1 | `docs/16_SYSTEM_DESIGN/AUTH_TOKEN_TRANSPORT.md` | CREATE | Document access bearer token in memory, refresh body/localStorage default vs optional httpOnly cookie, CSRF/same-site/native restrictions and actual refresh tests. |
| P1 | `docs/31_ARCHITECTURE_DECISIONS/ADR_010_PLATFORM_TABLES_OUTSIDE_TENANT_RLS.md` | APPEND IMPLEMENTATION STATUS | Keep 2026-09-25 historical context; recheck platform-table routes and grants plus bound-OTP defect status, and append current follow-up completion status. Do not treat historical absence of routes as a present security proof. |
| P1 | `docs/31_ARCHITECTURE_DECISIONS/ADR_014_TOKEN_TRANSPORT.md` | CREATE | Supersede or qualify ADR005 dual-cookie claim with actual access/refresh transport choices and security tradeoffs. Do not invent an owner acceptance. |

## Acceptance criteria

- [ ] SOD is described as six DECLARED pairs, with supplier-payment, journal and payroll approval counterparts listed as not yet observable/enforced.
- [ ] Create `docs/16_SYSTEM_DESIGN/AUTH_TOKEN_TRANSPORT.md` and `ADR_014_TOKEN_TRANSPORT.md` (proposed): bearer access token in memory; refresh in body/localStorage by default, optional httpOnly cookie.
- [ ] ADR-010 gets an appended current status (platform-table routes/grants, bound-OTP defect).
- [ ] No statement claims an RLS bypass or a legal/compliance certification.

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
node project-control/documentation-repair/control.mjs progress DOC-07 --progress 25 --note "Read scope and evidence; plan ready"
node project-control/documentation-repair/control.mjs progress DOC-07 --progress 50 --note "P0/P1 items done"
node project-control/documentation-repair/control.mjs progress DOC-07 --progress 75 --note "P2/P3 reviews done; validating"
```

If you need an owner decision or something outside your scope blocks you:

```bash
node project-control/documentation-repair/control.mjs blocked DOC-07 --note "<what is blocked and the exact decision needed>"
```

(Report `progress` again to resume after the block is cleared.)

If the task cannot be completed:

```bash
node project-control/documentation-repair/control.mjs failed DOC-07 --note "<reason and state left behind>"
```

## Finish

1. Write `project-control/documentation-repair/reports/DOC-07.md` with: every file touched and its outcome; files reviewed and kept unchanged (with reason); commands run and their results; items handed to other tasks; open owner decisions.
2. Run validation: `node tools/docs/check.mjs` (in an exported snapshot if it would write files), any tests you added or changed, and `git diff --check`.
3. Mark the task done:

```bash
node project-control/documentation-repair/control.mjs done DOC-07 --note "<one-line summary>" --evidence "project-control/documentation-repair/reports/DOC-07.md"
```

Done requires `--evidence`. Do not mark done if any acceptance criterion is unmet — use `blocked` or `failed` instead.
