# DOC-03 — MVP scope and acceptance

**Recommended model:** `gpt-6-astra` · **Reasoning:** High · **Depends on:** DOC-02 (must be DONE)

> Copy everything below this line into a new Codex session attached to the **same SalisAuto-Unified workspace** as the SAHEL dashboard.

---

You are working in the `SalisAuto-Unified` repository on documentation-repair task **DOC-03 — MVP scope and acceptance**.

## Step 0 — Register on the dashboard (run this FIRST)

```bash
node project-control/documentation-repair/control.mjs start DOC-03 --model "gpt-6-astra" --note "Started DOC-03: MVP scope and acceptance"
```

If this fails with "Dependencies not done", stop and tell the user that DOC-02 must be finished first. Do not edit any files.
If the dashboard runs elsewhere, set `SALIS_DASHBOARD_URL` (HTTPS or localhost) and `SALIS_DASHBOARD_TOKEN` before running the commands.

## Goal

Reconcile the requirements baseline, sign-off package and PRD/SRS with what is actually implemented, and create the MVP scope and FR-by-FR acceptance documents — while keeping every owner decision PENDING.

## Findings in scope

- **D03** — Incomplete requirements/acceptance evidence
- **D04** — Conflicting or stale release evidence
- **D08** — Unreconciled MVP/provider/channel scope
- **D09** — Unsupported commercial/legal/NFR claims

Full evidence: `project-control/documentation-repair/audit/AUDIT_REPORT.md` (read the sections for these findings before you start).

## File scope

Category **01 — MVP scope, requirements and acceptance**: **29 files**. Load your list from `project-control/documentation-repair/audit/categorized-update-plan.json` and keep only rows where `category_id == "01"` (this is the same list as this task's `scope` file in `tasks.json`). Each row gives `priority`, `confidence`, `action`, `required_change`, `owner` and `validation`.

Work order: P0 → P1 → P2 → P3. Rows marked **CONFIRMED** are fixes; **DOWNSTREAM** rows are generated outputs — do not hand-edit them, list them for DOC-17; **CANDIDATE / PLANNED_REVIEW** rows need reading in context, and you change them only if a present-tense claim is actually wrong.

Key named files in this category (from the audit plan):

| Priority | File | Action | Required change |
| --- | --- | --- | --- |
| P0 | `docs/08_PRODUCT/MVP_SCOPE_AND_ACCEPTANCE.md` | CREATE | Define Phase1 workshop MVP per Approved PRD/SRS and imported baseline; name each requirement inclusion, external dependency, optional native feature and all four NO_BACKEND screen dispositions. Keep proposed decisions visibly pending. |
| P0 | `docs/09_SYSTEM_ANALYSIS/MVP_ACCEPTANCE_MATRIX.md` | CREATE | Map each FR-SYS-001 through FR-SYS-093 and NFR to acceptance criteria, endpoint/module, valid test IDs, actual dated run evidence and disposition. Distinguish domain-level trace from requirement-level proof. |
| P0 | `docs/30_RELEASE_CERTIFICATION/REQUIREMENTS_BASELINE_SIGNOFF.md` | UPDATE SIGN-OFF PACKAGE | Remove current claim of zero blockers; replace stale 618/1217, 39/82 and 430/430 evidence with linked dated records after extractor repair. Name BLK-013 and pending provider/MVP decisions. Preserve owner decision PENDING. |
| P0 | `docs/requirements/prd.md` | CONTROLLED AMENDMENT | Keep v1 approved history. Propose versioned change for actual Moyasar/Unifonic adapters vs required Stripe/Twilio, Fatoora Basic CSID vs OAuth2, Node22/Postgres instead of PGlite, and Phase1 native-app exclusion vs existing Capacitor work. Mark commercial figures assumptions unless sourced; retain owner approval as a separate step. |
| P0 | `docs/requirements/srs.md` | CONTROLLED AMENDMENT | Version changes to runtime/auth/provider design, stale role/module/table numbers, SOD enforcement and retention claims. Keep normative requirements separate from verified implementation and map each FR-SYS ID to acceptance criteria and dated tests. |
| P0 | `project-control/REQUIREMENTS_BASELINE.json` | RECONCILE BASELINE | Replace nonexistent tests parts-auto-reorder.test.ts and customer-portal-feeds.test.ts with actual equivalent tests or mark evidence missing. Reconcile stale counts, provider choices and the four NO_BACKEND screens with release/MVP scope; preserve PENDING owner signature and distinguish proposed from accepted gaps. |
| P1 | `docs/MASTER_SRS.md` | RECONCILE THEN ARCHIVE/POINTER | Record 2026-09-03 draft scope; extract unique acceptance requirements into controlled MVP matrix. Remove current-authority implication and route readers to approved PRD/SRS and implementation evidence. |
| P2 | `project/2/prd.md` | LABEL HISTORICAL COPY | This is approximately 99% similar to docs/requirements/prd.md and has 30 broken links. Preserve immutable imported design provenance; add authoritative-current-baseline pointer in an index rather than maintaining a second approved PRD. |

## Acceptance criteria

- [ ] The two nonexistent test references (`server/tests/parts-auto-reorder.test.ts`, `server/tests/customer-portal-feeds.test.ts`) are replaced by real equivalent tests or marked evidence-missing.
- [ ] `MVP_SCOPE_AND_ACCEPTANCE.md` and `MVP_ACCEPTANCE_MATRIX.md` exist (FR-SYS-001…093 + NFRs mapped to criteria, valid test IDs, dated evidence, disposition).
- [ ] The four NO_BACKEND screens (F-202, F-203, F-045, D-WorkflowBuilder) have a visible pending owner disposition.
- [ ] PRD/SRS changes are proposed as versioned amendments (provider, Fatoora auth, runtime, native scope). Approved v1 history is preserved.
- [ ] No countersignature, acceptance or decision is fabricated.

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
node project-control/documentation-repair/control.mjs progress DOC-03 --progress 25 --note "Read scope and evidence; plan ready"
node project-control/documentation-repair/control.mjs progress DOC-03 --progress 50 --note "P0/P1 items done"
node project-control/documentation-repair/control.mjs progress DOC-03 --progress 75 --note "P2/P3 reviews done; validating"
```

If you need an owner decision or something outside your scope blocks you:

```bash
node project-control/documentation-repair/control.mjs blocked DOC-03 --note "<what is blocked and the exact decision needed>"
```

(Report `progress` again to resume after the block is cleared.)

If the task cannot be completed:

```bash
node project-control/documentation-repair/control.mjs failed DOC-03 --note "<reason and state left behind>"
```

## Finish

1. Write `project-control/documentation-repair/reports/DOC-03.md` with: every file touched and its outcome; files reviewed and kept unchanged (with reason); commands run and their results; items handed to other tasks; open owner decisions.
2. Run validation: `node tools/docs/check.mjs` (in an exported snapshot if it would write files), any tests you added or changed, and `git diff --check`.
3. Mark the task done:

```bash
node project-control/documentation-repair/control.mjs done DOC-03 --note "<one-line summary>" --evidence "project-control/documentation-repair/reports/DOC-03.md"
```

Done requires `--evidence`. Do not mark done if any acceptance criterion is unmet — use `blocked` or `failed` instead.
