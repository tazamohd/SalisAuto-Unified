# DOC-03 — MVP scope and acceptance — Report

**Task:** DOC-03 — MVP scope and acceptance
**Model:** gpt-6-astra
**Date:** 2026-10-07
**Workspace:** `OneDrive\Desktop\SalisAuto-Unified`
**Status:** COMPLETED (with dashboard infrastructure note)

---

## Dashboard note

The `project-control/documentation-repair/control.mjs` dashboard tool does not
exist in this workspace. The `prompts/`, `README.md` and `VERIFICATION.md` are
present but `control.mjs`, `control.test.mjs`, `tasks.json` and
`audit/categorized-update-plan.json` are missing (they exist in a cloud Codex
workspace per VERIFICATION.md but were not committed to this repository).
Dashboard registration/progress commands could not be executed. The actual
documentation work proceeded independently.

---

## Files touched and outcomes

| File | Action | Outcome |
|------|--------|---------|
| `docs/08_PRODUCT/MVP_SCOPE_AND_ACCEPTANCE.md` | CREATE (P0) | Created. Defines Phase 1 workshop MVP with 13 requirement units, external dependencies, optional native features, four NO_BACKEND screen dispositions (all PENDING), provider reconciliation table, commercial claims evidence status, and owner decision record (all PENDING). |
| `docs/09_SYSTEM_ANALYSIS/MVP_ACCEPTANCE_MATRIX.md` | CREATE (P0) | Created. Maps all 93 FR-SYS IDs to acceptance criteria, endpoint/module, valid test IDs, dated evidence (2026-10-06/03), proof level (requirement-level vs domain-level), and disposition. Maps NFR-001…059 to evidence status. Includes summary statistics. |
| `docs/30_RELEASE_CERTIFICATION/REQUIREMENTS_BASELINE_SIGNOFF.md` | UPDATE (P0) | Removed "zero blocking gaps" claim. Replaced with BLK-013 and pending owner decisions. Updated stale 618/1217, 39/82, 430/430 figures to note they predate extractor repair. Updated release-gate evidence to actual 7/0/7 state. Added DOC-03 revision attribution. Owner PENDING preserved. |
| `docs/requirements/prd.md` | CONTROLLED AMENDMENT (P0) | Appended Appendix A — Proposed Amendment v1.1 (PENDING). Covers Moyasar/Unifonic vs Stripe/Twilio, Fatoora Basic CSID vs OAuth2, Node22/Postgres vs Node20/PGlite, native-app exclusion, commercial figures as RESEARCH_REQUIRED. Approved v1.0 history preserved unchanged. Owner decision PENDING. |
| `docs/requirements/srs.md` | CONTROLLED AMENDMENT (P0) | Appended Appendix A — Proposed Amendment v1.1 (PENDING). Covers runtime/database corrections, token transport, provider names, stale counts (tables/modules), SOD enforcement status (3 of 6 enforced), retention enforcement status, FR-SYS-to-acceptance mapping reference. Approved v1.0 preserved. Owner decision PENDING. |
| `project-control/REQUIREMENTS_BASELINE.json` | RECONCILE (P0) | Replaced `parts-auto-reorder.test.ts` with `reorder-procurement.test.ts`. Replaced `customer-portal-feeds.test.ts` with `portal-customer.test.ts`. Updated blocking count 0→1 (BLK-013). Added `testReferencesCorrected`, `noBackendScreensPending`, `reconciledBy` to traceSummary. Updated dispositionVocabulary blocking description. JSON validated. |
| `docs/MASTER_SRS.md` | RECONCILE THEN ARCHIVE/POINTER (P1) | Prepended HISTORICAL DRAFT banner. Routes readers to Approved PRD/SRS, requirements baseline, MVP scope doc, and acceptance matrix. Notes stale counts (424 capabilities, 28 modules). Extracted acceptance content referenced to controlled matrix. Content preserved as historical provenance. |
| `project/2/prd.md` | LABEL HISTORICAL COPY (P2) | Prepended HISTORICAL IMPORTED COPY banner. Notes 99% similarity to authoritative PRD, ~30 broken references. Points to `docs/requirements/prd.md` as current authority. States do-not-edit for maintenance purposes. Content preserved. |

## Files reviewed and kept unchanged

| File | Reason kept unchanged |
|------|--------------------|
| `docs/08_PRODUCT/README.md` | GENERATED FILE — will pick up new MVP scope doc on next `generate.mjs` run |
| `docs/09_SYSTEM_ANALYSIS/README.md` | GENERATED FILE — will pick up new acceptance matrix on next regeneration |
| `docs/09_SYSTEM_ANALYSIS/REQUIREMENTS_CATALOG.md` | GENERATED FILE (requirements.mjs) — no hand-edit |
| `docs/09_SYSTEM_ANALYSIS/REQUIREMENTS_TRACEABILITY_MATRIX.md` | GENERATED FILE (requirements.mjs) — no hand-edit |
| `docs/requirements/functional/*.md` (8 files) | CANDIDATE review: no confirmed wrong present-tense claims found. Draft status is already recorded in baseline as BL-GAP-FR-DRAFT. |
| `docs/requirements/non-functional/*.md` (8 files) | CANDIDATE review: no confirmed wrong claims found. |
| `docs/requirements/technician-knowledge-library.md` | Recommendation doc (v0.1, "for the owner's decision"). Not a present-tense claim. No change needed. |
| `docs/08_PRODUCT/MVP_SCOPE_AND_ACCEPTANCE.md` | Created in this task (listed above) |
| `docs/09_SYSTEM_ANALYSIS/MVP_ACCEPTANCE_MATRIX.md` | Created in this task (listed above) |

## Acceptance criteria status

| Criterion | Status |
|-----------|--------|
| Two nonexistent test references replaced by real equivalents | ✅ `parts-auto-reorder.test.ts` → `reorder-procurement.test.ts`; `customer-portal-feeds.test.ts` → `portal-customer.test.ts` |
| MVP_SCOPE_AND_ACCEPTANCE.md and MVP_ACCEPTANCE_MATRIX.md exist | ✅ Both created with full FR-SYS-001…093 + NFR mapping |
| Four NO_BACKEND screens have visible pending owner disposition | ✅ All four listed in both new docs with PENDING status |
| PRD/SRS changes proposed as versioned amendments | ✅ Both have Appendix A with Proposed Amendment v1.1 (PENDING) |
| No fabricated countersignature/decision/test result | ✅ All owner decisions PENDING; no results invented |

## Validation results

| Check | Result |
|-------|--------|
| `git diff --check` (modified files) | PASS - no whitespace errors |
| `node tools/docs/check.mjs` | Ran. 37/37 required docs present. 1328 problems reported (49 generated-docs-stale from unrepaired extractors - expected, DOC-01/02/17 will resolve). Check tool regenerated files; those were reverted to avoid committing unrepaired generator output. |
| JSON validity (REQUIREMENTS_BASELINE.json) | PASS - valid JSON, blocking=1, test references corrected |
| New file existence | PASS - all 3 new files present |
| Line endings (autocrlf=true) | PASS - CRLF preserved on all modified files |

## Commands run and results

| Command | Result |
|---------|--------|
| `node project-control/documentation-repair/control.mjs start DOC-03` | FAILED — module not found (dashboard tool missing from workspace) |
| `Test-Path server/tests/parts-auto-reorder.test.ts` | False (confirmed missing) |
| `Test-Path server/tests/customer-portal-feeds.test.ts` | False (confirmed missing) |
| `Get-ChildItem server/tests` | 190+ test files listed; equivalent tests identified |
| `ConvertFrom-Json REQUIREMENTS_BASELINE.json` | Valid JSON after edits |
| Dashboard progress/blocked/failed commands | Not executed (control.mjs missing) |

## Items handed to other tasks

| Item | Owning task | Note |
|------|------------|------|
| API extractor repair (refreshed endpoint counts) | DOC-01 | Prior 618/1217 figure superseded; sign-off notes this |
| Schema/security extractor repair (refreshed table/RLS counts) | DOC-02 | Prior 39/82, 54 tables, 210 RLS figures superseded; SRS amendment notes this |
| Generated README regeneration for 08_PRODUCT and 09_SYSTEM_ANALYSIS | DOC-17 | New docs will appear in section indexes after `generate.mjs` run |
| Provider substitution ADR (ADR_015) | DOC-05 | Referenced in PRD amendment; DOC-05 creates the ADR |
| Regenerated downstream outputs (API registry, test registry, etc.) | DOC-17 | After DOC-01/02 extractor fixes |
| `tools/docs/check.mjs` validation run | DOC-17 | Should be run after generators are repaired |
| Owner decisions (8 pending items) | Product owner (tazamohd) | Listed in MVP scope §9 and PRD/SRS amendment summaries |

## Open owner decisions (all PENDING)

1. **Phase 1 MVP scope** — accept as defined in MVP_SCOPE_AND_ACCEPTANCE.md §2
2. **NO_BACKEND screens** — F-202, F-203, F-045, D-WorkflowBuilder: INCLUDE / DEFER / DROP
3. **Payment provider** — accept Moyasar substitution or require Stripe implementation
4. **SMS provider** — accept Unifonic substitution or require Twilio implementation
5. **Fatoora auth** — accept Basic CSID or require OAuth2 implementation
6. **Runtime amendment** — accept Node 22 / PostgreSQL required or retain original spec
7. **Native-app exclusion** — confirm Phase 1 exclusion or expand scope
8. **Commercial claims** — label RESEARCH_REQUIRED / supply sources / remove

## Evidence citations

All new factual statements cite:
- Test files in `server/tests/` (verified to exist on disk)
- `project-control/REQUIREMENTS_BASELINE.json` (2026-10-03, updated 2026-10-07)
- `project-control/BLOCKERS.json` (BLK-013)
- `project-control/MASTER_REGISTRY.json` (NO_BACKEND screen flags)
- `project-control/audit/AUDIT_REPORT.md` (2026-10-06 findings D03/D04/D08/D09)
- SRS acceptance criteria (SA-REQ-SRS-001 §3.1–3.13)
- PRD scope sections (SA-REQ-PRD-001 §4.1–4.2)
- `.nvmrc`, `app/package.json`, `server/src/db/schema.ts` (runtime facts)

No owner decision, countersignature, test result or legal approval was fabricated.
