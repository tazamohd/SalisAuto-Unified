<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/control.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - the docs/ tree
       - tools/docs/lib/structure.mjs
       - tools/docs/lib/migration.mjs
-->

# Security

**Status:** GENERATED · **Sources as of:** 2026-11-17

Authentication, authorization, isolation, audit, threat model.

## In this section

| Document | Title | Kind |
| --- | --- | --- |
| [`INCIDENT_2026-09-25_PUBLIC_DB_DUMP.md`](INCIDENT_2026-09-25_PUBLIC_DB_DUMP.md) | Incident INC-2026-09-25-01 — Production-shaped database dump published in a public repository | authored |
| [`PENTEST_SCOPE.md`](PENTEST_SCOPE.md) | Penetration test scope | authored |
| [`PERMISSIONS_POLICY.md`](PERMISSIONS_POLICY.md) | Permissions-Policy — what the delivered app is allowed to ask for | authored |
| [`RBAC_MATRIX.md`](RBAC_MATRIX.md) | RBAC matrix | generated |
| [`REGISTRATION_LEVELS_AND_ACCESS_MODEL_2026-11-07.md`](REGISTRATION_LEVELS_AND_ACCESS_MODEL_2026-11-07.md) | Registration by user kind, and the access model in force | authored |
| [`SECURITY_ARCHITECTURE.md`](SECURITY_ARCHITECTURE.md) | Security architecture | authored |
| [`TENANT_ISOLATION.md`](TENANT_ISOLATION.md) | Tenant and branch isolation | generated |

## Canonical registers

The documents here are views; these are the sources. When a number disagrees, the register wins.

- [`project-control/PERMISSION_REGISTRY.json`](../../project-control/PERMISSION_REGISTRY.json)
- [`project-control/SECURITY_REGISTRY.json`](../../project-control/SECURITY_REGISTRY.json)
- [`project-control/SECRET_ROTATION_LOG.json`](../../project-control/SECRET_ROTATION_LOG.json)

## Pre-existing material destined for this section

| Document | Title | Disposition |
| --- | --- | --- |
| [`docs/knowledge-base/reference/rbac-matrix.md`](../knowledge-base/reference/rbac-matrix.md) | RBAC Matrix | `REGENERATE` (done) → [`RBAC_MATRIX.md`](RBAC_MATRIX.md) |
| [`docs/MASTER_RBAC_MATRIX.md`](../MASTER_RBAC_MATRIX.md) | SALIS AUTO — RBAC Matrix (live) | `REGENERATE` → [`RBAC_MATRIX.md`](RBAC_MATRIX.md) |
| [`docs/orchestration/S-04-CREDENTIAL-EXPOSURE-RUNBOOK.md`](../orchestration/S-04-CREDENTIAL-EXPOSURE-RUNBOOK.md) | S-04 — the committed database dump: purge and rotation runbook | `KEEP` |
| [`docs/SECURITY.md`](../SECURITY.md) | Security | `KEEP` |
| [`docs/system/security/authentication-guide.md`](../system/security/authentication-guide.md) | Authentication Guide | `MOVE` |
| [`docs/system/security/authorization-matrix.md`](../system/security/authorization-matrix.md) | Authorization Matrix | `MOVE` |
| [`docs/system/security/data-protection.md`](../system/security/data-protection.md) | Data Protection | `MOVE` |
| [`docs/system/security/security-architecture.md`](../system/security/security-architecture.md) | Security Architecture | `MOVE` |

Dispositions come from the [migration ledger](../00_DOCUMENT_CONTROL/MIGRATION_LEDGER.md); the reasoning is in the [migration manifest](../00_DOCUMENT_CONTROL/DOCUMENTATION_MIGRATION_MANIFEST.md). Material moves one section per change so each move stays reviewable.

## Around this section

- Previous: [Database](../18_DATABASE/README.md)
- Next: [UI and UX](../20_UI_UX_EXPERIENCE/README.md)
- [Documentation index](../00_DOCUMENT_CONTROL/DOCS_INDEX.md) · [Gap report](../00_DOCUMENT_CONTROL/DOCUMENTATION_GAP_REPORT.md) · [Owner actions](../03_PRINCE2_GOVERNANCE/OWNER_ACTIONS.md)
