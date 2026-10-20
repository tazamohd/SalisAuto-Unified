# DOC-13 — Documentation migration

**Recommended model:** `gpt-6.1-sol` · **Reasoning:** Medium · **Depends on:** DOC-12 (must be DONE)

> Copy everything below this line into a new Codex session attached to the **same SalisAuto-Unified workspace** as the SAHEL dashboard.

---

You are working in the `SalisAuto-Unified` repository on documentation-repair task **DOC-13 — Documentation migration**.

## Step 0 — Register on the dashboard (run this FIRST)

```bash
node project-control/documentation-repair/control.mjs start DOC-13 --model "gpt-6.1-sol" --note "Started DOC-13: Documentation migration"
```

If this fails with "Dependencies not done", stop and tell the user that DOC-12 must be finished first. Do not edit any files.
If the dashboard runs elsewhere, set `SALIS_DASHBOARD_URL` (HTTPS or localhost) and `SALIS_DASHBOARD_TOKEN` before running the commands.

## Goal

Clean up documentation governance: authority map, standards, the migration backlog, duplicates and broken references.

## Findings in scope

- **D11** — Verification and coverage semantics
- **D12** — Duplicate authority or unclear document lifecycle
- **D13** — Broken references

Full evidence: `project-control/documentation-repair/audit/AUDIT_REPORT.md` (read the sections for these findings before you start).

## File scope

Category **12 — Documentation governance, migration and history**: **51 files**. Load your list from `project-control/documentation-repair/audit/categorized-update-plan.json` and keep only rows where `category_id == "12"` (this is the same list as this task's `scope` file in `tasks.json`). Each row gives `priority`, `confidence`, `action`, `required_change`, `owner` and `validation`.

Work order: P0 → P1 → P2 → P3. Rows marked **CONFIRMED** are fixes; **DOWNSTREAM** rows are generated outputs — do not hand-edit them, list them for DOC-17; **CANDIDATE / PLANNED_REVIEW** rows need reading in context, and you change them only if a present-tense claim is actually wrong.

Key named files in this category (from the audit plan):

| Priority | File | Action | Required change |
| --- | --- | --- | --- |
| P0 | `tools/docs/check.mjs` | EXPAND VALIDATION | Add runtime route parity, final migrated-schema parity, baseline reference existence, and authored current architecture checks. Scope HTML and repo instructions separately; report generated consistency without claiming semantic verification. Do not silently mutate the checkout during an audit. |
| P0 | `tools/docs/lib/model.mjs` | CORRECT MODEL | Build capabilities, entities and route links from reconciled runtime/schema inventories; do not treat extractor totals as proof of deployed surface. |
| P1 | `app/scripts/build-registry.mjs` | CORRECT EVIDENCE LABELS | Keep ownership and static screen detection; clearly label content/tablet/Arabic flags as source or ratchet-derived and associate dated runtime outcomes separately. Do not overwrite hand-authored baseline/sign-off registers. |
| P1 | `docs/00_DOCUMENT_CONTROL/DOCUMENTATION_REGISTRY.json` | REGENERATE INVENTORY | Regenerate scoped registry after updating classification and authoritative pointers; include HTML/instructions via repository map. |
| P1 | `docs/00_DOCUMENT_CONTROL/DOCUMENTATION_STANDARDS.md` | EXTEND SCOPE RULES | Require CURRENT/TARGET/HISTORICAL and commit/config/run provenance; define how inherited guides, HTML diagrams, platform plans and agent instructions are indexed. Approval labels alone are not external sign-off proof. |
| P1 | `docs/00_DOCUMENT_CONTROL/SOURCE_OF_TRUTH_MAP.md` | CORRECT AUTHORITIES | Replace claim that elicited requirements are absent with imported PRD/SRS baseline plus PENDING owner acceptance. Identify owner-authored registers vs generated registers and final migrated database vs TypeScript schema as distinct scopes. |
| P1 | `tools/docs/generators/control.mjs` | EXPAND INVENTORY AND STATUS | Inventory HTML and repo instructions with scoped classes, define dated evidence vs generated derivation, and index findings in this audit. No count of files may be mistaken for reviewed correctness. |
| P1 | `tools/docs/lib/staleness.mjs` | REFINE EVIDENCE FRESHNESS | Compare source commits/run configuration and claims, not dates alone. Exclude unchanged normative ratchet values from automatic factual staleness; retain blocker contradictions as review failures where release decisions depend on them. |
| P2 | `audits/README.md` | FIX 14 DEAD LINKS AND SCOPE | Replace links to absent source-repository documents with current equivalents, or label missing imported artifacts. Identify this audit app as a subproject, not product architecture authority. |
| P2 | `docs/00_DOCUMENT_CONTROL/REPOSITORY_DOCUMENTATION_MAP.md` | CREATE | Index workshop product, marketing sites, legacy quarry, audits, super-app target, design bundles and instruction packs. Name authority and CURRENT/TARGET/HISTORICAL status per family. |
| P2 | `project/handoff/README.md` | SCOPE HISTORICAL DESIGN HANDOFF | Keep design/brand authority and original dated requirements; distinguish old implementation handoff from current runtime/MVP acceptance. Link current baseline via a short scope notice or companion index. |
| P2 | `tools/docs/lib/migration.mjs` | REVALIDATE DISPOSITIONS | Do not assume every inherited MOVE/KEEP guide is accurate: several contain disproved PGlite/auth/provider instructions. Add exact survivor paths, redirects, provenance and completed dispositions after review. |

## Acceptance criteria

- [ ] Create `docs/00_DOCUMENT_CONTROL/REPOSITORY_DOCUMENTATION_MAP.md` with CURRENT/TARGET/HISTORICAL status per family.
- [ ] `DOCUMENTATION_STANDARDS.md` requires commit/config/run provenance and status labels.
- [ ] Each MOVE/MERGE/ARCHIVE is reviewed for accuracy first; moves keep a redirect and update inbound links. No deletion based on a duplicate hash alone.
- [ ] `audits/README.md` dead links (14) are fixed or explicitly recorded as unavailable imports.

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
node project-control/documentation-repair/control.mjs progress DOC-13 --progress 25 --note "Read scope and evidence; plan ready"
node project-control/documentation-repair/control.mjs progress DOC-13 --progress 50 --note "P0/P1 items done"
node project-control/documentation-repair/control.mjs progress DOC-13 --progress 75 --note "P2/P3 reviews done; validating"
```

If you need an owner decision or something outside your scope blocks you:

```bash
node project-control/documentation-repair/control.mjs blocked DOC-13 --note "<what is blocked and the exact decision needed>"
```

(Report `progress` again to resume after the block is cleared.)

If the task cannot be completed:

```bash
node project-control/documentation-repair/control.mjs failed DOC-13 --note "<reason and state left behind>"
```

## Finish

1. Write `project-control/documentation-repair/reports/DOC-13.md` with: every file touched and its outcome; files reviewed and kept unchanged (with reason); commands run and their results; items handed to other tasks; open owner decisions.
2. Run validation: `node tools/docs/check.mjs` (in an exported snapshot if it would write files), any tests you added or changed, and `git diff --check`.
3. Mark the task done:

```bash
node project-control/documentation-repair/control.mjs done DOC-13 --note "<one-line summary>" --evidence "project-control/documentation-repair/reports/DOC-13.md"
```

Done requires `--evidence`. Do not mark done if any acceptance criterion is unmet — use `blocked` or `failed` instead.
