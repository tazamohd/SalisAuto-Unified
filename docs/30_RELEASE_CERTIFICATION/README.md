<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/control.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - the docs/ tree
       - tools/docs/lib/structure.mjs
       - tools/docs/lib/migration.mjs
-->

# Release and certification

**Status:** GENERATED · **Sources as of:** 2026-10-19

Release plan, readiness, known limitations, certification against evidence.

## In this section

| Document | Title | Kind |
| --- | --- | --- |
| [`CERTIFICATION_REPORT_2026-10-01.md`](CERTIFICATION_REPORT_2026-10-01.md) | Certification report — 2026-10-01 | authored |
| [`CERTIFICATION_REPORT_2026-10-03.md`](CERTIFICATION_REPORT_2026-10-03.md) | Certification report — 2026-10-03 (RS6) | authored |
| [`CERTIFICATION_REPORT_2026-10-05.md`](CERTIFICATION_REPORT_2026-10-05.md) | Certification report — 2026-10-05 (Batch 12, RC4) | authored |
| [`DOCUMENTATION_CERTIFICATION.md`](DOCUMENTATION_CERTIFICATION.md) | Documentation certification | generated |
| [`evidence/2026-10-02/RELEASE_GATES.pre-sprint0.json`](evidence/2026-10-02/RELEASE_GATES.pre-sprint0.json) | RELEASE_GATES.pre-sprint0.json | authored |
| [`evidence/2026-10-02/SPRINT0_BASELINE.md`](evidence/2026-10-02/SPRINT0_BASELINE.md) | Sprint 0 — RBAC Activation Baseline (2026-10-02) | authored |
| [`evidence/2026-10-03/FINAL_VALIDATION_VERDICT.md`](evidence/2026-10-03/FINAL_VALIDATION_VERDICT.md) | Final validation verdict — commit 9e4945898 (2026-10-03) | authored |
| [`evidence/2026-10-03/RELEASE_GATES.97c952142.json`](evidence/2026-10-03/RELEASE_GATES.97c952142.json) | RELEASE_GATES.97c952142.json | authored |
| [`evidence/2026-10-03/RELEASE_GATES.9e4945898.json`](evidence/2026-10-03/RELEASE_GATES.9e4945898.json) | RELEASE_GATES.9e4945898.json | authored |
| [`evidence/2026-10-05/LOAD_TEST.scaled.c1.after-0078.json`](evidence/2026-10-05/LOAD_TEST.scaled.c1.after-0078.json) | LOAD_TEST.scaled.c1.after-0078.json | authored |
| [`evidence/2026-10-05/LOAD_TEST.scaled.c1.json`](evidence/2026-10-05/LOAD_TEST.scaled.c1.json) | LOAD_TEST.scaled.c1.json | authored |
| [`evidence/2026-10-05/LOAD_TEST.seed-volume.c20.json`](evidence/2026-10-05/LOAD_TEST.seed-volume.c20.json) | LOAD_TEST.seed-volume.c20.json | authored |
| [`evidence/2026-10-05/RELEASE_GATES.80d8917c3.json`](evidence/2026-10-05/RELEASE_GATES.80d8917c3.json) | RELEASE_GATES.80d8917c3.json | authored |
| [`KNOWN_LIMITATIONS.md`](KNOWN_LIMITATIONS.md) | Known limitations | generated |
| [`NS8_ENDPOINT_TRACEABILITY_AUDIT.md`](NS8_ENDPOINT_TRACEABILITY_AUDIT.md) | NS8 Endpoint Traceability And Lifecycle Controls — Audit | authored |
| [`PRODUCTION_READINESS.md`](PRODUCTION_READINESS.md) | Production readiness | generated |
| [`RBAC_ACTIVATION_EVIDENCE.md`](RBAC_ACTIVATION_EVIDENCE.md) | RBAC Activation — Evidence Ledger | authored |
| [`RELEASE_GATES.md`](RELEASE_GATES.md) | Release gates | generated |
| [`REQUIREMENTS_BASELINE_SIGNOFF.md`](REQUIREMENTS_BASELINE_SIGNOFF.md) | Requirements Baseline — Trace and Owner Sign-Off | authored |
| [`V1_1_REPORT_2026-10-05.md`](V1_1_REPORT_2026-10-05.md) | v1.1 report — 2026-10-05 (Batch 13) | authored |

## Canonical registers

The documents here are views; these are the sources. When a number disagrees, the register wins.

- [`project-control/RELEASE_GATES.json`](../../project-control/RELEASE_GATES.json)
- [`project-control/SEVERITY_MAPPING.json`](../../project-control/SEVERITY_MAPPING.json)
- [`project-control/BLOCKERS.json`](../../project-control/BLOCKERS.json)
- [`project-control/FINDINGS.json`](../../project-control/FINDINGS.json)

## Pre-existing material destined for this section

| Document | Title | Disposition |
| --- | --- | --- |
| [`docs/management/pre-launch-plan.md`](../management/pre-launch-plan.md) | SALIS AUTO -- Pre-Launch Plan | `MOVE` |
| [`docs/MASTER_RELEASE_PLAN.md`](../MASTER_RELEASE_PLAN.md) | SALIS AUTO — Release Plan | `MOVE` |
| [`docs/salis/AUTHZ_MATRIX.md`](../salis/AUTHZ_MATRIX.md) | Authorization matrix over routes — recorded result (P7 readiness, V5-25) | `KEEP` |
| [`docs/salis/BACKUP_RESTORE_DRILL.json`](../salis/BACKUP_RESTORE_DRILL.json) | BACKUP_RESTORE_DRILL.json | `KEEP` |
| [`docs/salis/DEPLOYMENT_PROCEDURE.md`](../salis/DEPLOYMENT_PROCEDURE.md) | Deployment procedure — recorded result (P7 readiness, V5-25) | `KEEP` |
| [`docs/salis/LOAD_TEST.json`](../salis/LOAD_TEST.json) | LOAD_TEST.json | `KEEP` |
| [`docs/salis/MIGRATION_CHECKS.md`](../salis/MIGRATION_CHECKS.md) | Migration checks — recorded result (P7 readiness, V5-25) | `KEEP` |
| [`docs/salis/MONITORING_ALERTS.md`](../salis/MONITORING_ALERTS.md) | Monitoring and alert list — recorded result (P7 readiness, V5-25) | `KEEP` |
| [`docs/salis/PERFORMANCE.md`](../salis/PERFORMANCE.md) | Performance run — recorded result (P7 readiness, V5-25) | `KEEP` |
| [`docs/salis/README.md`](../salis/README.md) | Readiness checks (V5-25, items P7-02..P7-10) | `KEEP` |
| [`docs/salis/RELEASE_APPROVAL_CHECKLIST.md`](../salis/RELEASE_APPROVAL_CHECKLIST.md) | Release approval checklist (P7 readiness, V5-25) | `KEEP` |
| [`docs/salis/RLS_COVERAGE.json`](../salis/RLS_COVERAGE.json) | RLS_COVERAGE.json | `KEEP` |

Dispositions come from the [migration ledger](../00_DOCUMENT_CONTROL/MIGRATION_LEDGER.md); the reasoning is in the [migration manifest](../00_DOCUMENT_CONTROL/DOCUMENTATION_MIGRATION_MANIFEST.md). Material moves one section per change so each move stays reviewable.

## Around this section

- Previous: [Operations and DevOps](../29_OPERATIONS_DEVOPS/README.md)
- Next: [Architecture decisions](../31_ARCHITECTURE_DECISIONS/README.md)
- [Documentation index](../00_DOCUMENT_CONTROL/DOCS_INDEX.md) · [Gap report](../00_DOCUMENT_CONTROL/DOCUMENTATION_GAP_REPORT.md) · [Owner actions](../03_PRINCE2_GOVERNANCE/OWNER_ACTIONS.md)
