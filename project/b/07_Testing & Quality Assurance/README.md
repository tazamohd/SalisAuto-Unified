# 07_Testing & Quality Assurance — Index

This folder holds the QA program for SALIS AUTO: the strategy that says how the platform is tested, the plan that says what is covered and what is still open, and the checklists a release owner ticks before shipping. It is used by QA engineers, release owners, and engineering managers scoping hardening sprints. Historical production-readiness reports from October 2025 to January 2026 are summarised rather than reproduced.

| File | What it covers |
|---|---|
| `01_test_strategy.md` | Principles, test pyramid, tooling per layer (current Jest stack and target Vitest stack), environments, compliance-specific and manual testing |
| `02_test_plan_and_coverage_matrix.md` | The eight P0 journeys, coverage matrix by domain, readiness-report history, known defects carried forward, defect KPIs |
| `03_qa_checklists_and_release_gates.md` | Release cadence, the ten-line release gate, pre-merge and post-deploy checklists, compliance smoke tests, severity definitions, exploratory charters |

See also: `../08_Deployment & Maintenance/` for the deploy and rollback procedures the gates reference, `../09_Security & Compliance/` for the ZATCA and PDPL controls the compliance smoke tests exercise, and `../06_Product & Module Documentation/` for the modules named in the coverage matrix.
