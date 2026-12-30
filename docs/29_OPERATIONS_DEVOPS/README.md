<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/control.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - the docs/ tree
       - tools/docs/lib/structure.mjs
       - tools/docs/lib/migration.mjs
-->

# Operations and DevOps

**Status:** GENERATED · **Sources as of:** 2026-12-30

Environments, deployment, observability, backup, runbooks.

## In this section

| Document | Title | Kind |
| --- | --- | --- |
| [`BACKUP_RESTORE_DRILL.md`](BACKUP_RESTORE_DRILL.md) | Backup, restore drill and deploy migration | authored |
| [`BRANCH_PROTECTION.md`](BRANCH_PROTECTION.md) | Branch protection for main | authored |
| [`DEPLOY_ROLLBACK_REHEARSAL.md`](DEPLOY_ROLLBACK_REHEARSAL.md) | Deployment, migration, rollback and recovery — the staging procedure set | authored |
| [`ENVIRONMENTS_AND_DEPLOYMENT.md`](ENVIRONMENTS_AND_DEPLOYMENT.md) | Environments and deployment | authored |
| [`ESTIMATE_APPROVAL_STAGING_TEST.md`](ESTIMATE_APPROVAL_STAGING_TEST.md) | How to prove the estimate approval journey on staging safely | authored |
| [`GITHUB_ACTIONS_OUTAGE_DEF-091.md`](GITHUB_ACTIONS_OUTAGE_DEF-091.md) | GitHub Actions outage on this repository — DEF-091 support package | authored |
| [`GO_LIVE_RUNBOOK.md`](GO_LIVE_RUNBOOK.md) | Go-live runbook | authored |
| [`INVENTORY_VALUATION_AND_SKU_CORRECTIONS.md`](INVENTORY_VALUATION_AND_SKU_CORRECTIONS.md) | Inventory valuation reconciliation and existing-data corrections | authored |
| [`MOBILE_BUILDS.md`](MOBILE_BUILDS.md) | Mobile builds — signing, versioning, CI | authored |
| [`OBSERVABILITY.md`](OBSERVABILITY.md) | Observability | authored |
| [`ON_CALL.md`](ON_CALL.md) | On-call | authored |
| [`PRODUCTION_SETUP_CHECKLIST.md`](PRODUCTION_SETUP_CHECKLIST.md) | Production setup — one page, commands filled in | authored |
| [`RUNBOOK_INDEX.md`](RUNBOOK_INDEX.md) | Runbook index | authored |
| [`STAGING_ACCEPTANCE_CHECKLIST_P0_P2.md`](STAGING_ACCEPTANCE_CHECKLIST_P0_P2.md) | Staging acceptance checklist: P0-1, P0-2, P0-3, P2-1 | authored |

## Canonical registers

The documents here are views; these are the sources. When a number disagrees, the register wins.

- [`project-control/SECRET_ROTATION_LOG.json`](../../project-control/SECRET_ROTATION_LOG.json)
- [`project-control/RELEASE_GATES.json`](../../project-control/RELEASE_GATES.json)

## Pre-existing material destined for this section

| Document | Title | Disposition |
| --- | --- | --- |
| [`docs/BACKUP_RESTORE.md`](../BACKUP_RESTORE.md) | Backup and Restore | `MOVE` |
| [`docs/DEPLOYMENT.md`](../DEPLOYMENT.md) | Deployment | `MERGE` → [`ENVIRONMENTS_AND_DEPLOYMENT.md`](ENVIRONMENTS_AND_DEPLOYMENT.md) |
| [`docs/DISASTER_RECOVERY.md`](../DISASTER_RECOVERY.md) | Disaster Recovery | `MOVE` |
| [`docs/OBSERVABILITY.md`](../OBSERVABILITY.md) | Observability | `MERGE` → [`OBSERVABILITY.md`](OBSERVABILITY.md) |
| [`docs/OPERATIONS.md`](../OPERATIONS.md) | Operations | `MOVE` |
| [`docs/orchestration/ARCHITECTURE.md`](../orchestration/ARCHITECTURE.md) | SALIS Fleet — architecture | `MOVE` |
| [`docs/system/operations/backup-recovery.md`](../system/operations/backup-recovery.md) | Backup and Recovery | `KEEP` |
| [`docs/system/operations/devops-guide.md`](../system/operations/devops-guide.md) | DevOps Guide | `KEEP` |
| [`docs/system/operations/environment-setup.md`](../system/operations/environment-setup.md) | Environment Setup | `KEEP` |
| [`docs/system/operations/monitoring-logging.md`](../system/operations/monitoring-logging.md) | Monitoring and Logging | `KEEP` |
| [`docs/system/runbooks/certificate-renewal.md`](../system/runbooks/certificate-renewal.md) | SALIS AUTO -- Certificate Renewal | `KEEP` |
| [`docs/system/runbooks/data-export-deletion.md`](../system/runbooks/data-export-deletion.md) | SALIS AUTO -- Data Export and Deletion (PDPL Compliance) | `KEEP` |
| [`docs/system/runbooks/database-failover.md`](../system/runbooks/database-failover.md) | SALIS AUTO -- Database Failover | `KEEP` |
| [`docs/system/runbooks/deployment-rollback.md`](../system/runbooks/deployment-rollback.md) | SALIS AUTO -- Deployment Rollback | `KEEP` |
| [`docs/system/runbooks/performance-degradation.md`](../system/runbooks/performance-degradation.md) | SALIS AUTO -- Performance Degradation Response | `KEEP` |
| [`docs/system/runbooks/security-breach-response.md`](../system/runbooks/security-breach-response.md) | SALIS AUTO -- Security Breach Response | `KEEP` |

Dispositions come from the [migration ledger](../00_DOCUMENT_CONTROL/MIGRATION_LEDGER.md); the reasoning is in the [migration manifest](../00_DOCUMENT_CONTROL/DOCUMENTATION_MIGRATION_MANIFEST.md). Material moves one section per change so each move stays reviewable.

## Around this section

- Previous: [ITIL service management](../28_ITIL_SERVICE_MANAGEMENT/README.md)
- Next: [Release and certification](../30_RELEASE_CERTIFICATION/README.md)
- [Documentation index](../00_DOCUMENT_CONTROL/DOCS_INDEX.md) · [Gap report](../00_DOCUMENT_CONTROL/DOCUMENTATION_GAP_REPORT.md) · [Owner actions](../03_PRINCE2_GOVERNANCE/OWNER_ACTIONS.md)
