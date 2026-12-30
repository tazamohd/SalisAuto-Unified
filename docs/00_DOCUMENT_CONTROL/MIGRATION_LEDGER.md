<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/control.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - the docs/ tree
       - tools/docs/lib/migration.mjs
-->

# Migration ledger

**Status:** GENERATED · **Sources as of:** 2026-12-29

Every one of the 649 documents outside the numbered architecture, with its disposition. The reasoning is in the [migration manifest](DOCUMENTATION_MIGRATION_MANIFEST.md); the rules that produce each row are `tools/docs/lib/migration.mjs`. A legacy document with no rule fails `docs:check`.

## Totals

| Action | Documents | Meaning |
| --- | --- | --- |
| `KEEP` | 320 | Accurate and correctly placed. Stays; indexed from its numbered section. |
| `MOVE` | 276 | Accurate, wrong place. Relocate into the target section unchanged. |
| `MERGE` | 11 | Overlaps a surviving document. Fold the accurate content in; archive the rest. |
| `SPLIT` | 1 | Covers several sections. Divide along the section boundaries. |
| `REGENERATE` | 3 | States facts a generator now derives. Superseded by the generated document. |
| `UPDATE` | 7 | Right destination, stale content. Rewrite against the implementation, then move. |
| `ARCHIVE` | 31 | Historical value only. Move to 99_ARCHIVE/; never cite as current. |
| `DELETE_DUPLICATE` | 0 | Byte-equal or near-equal copy of a surviving document. |
| _unclassified_ | 0 | Must be zero. |

Already executed and still in the tree as a pointer: 1. Already moved to `99_ARCHIVE/`: see [ARCHIVE_LOG.md](../99_ARCHIVE/ARCHIVE_LOG.md).

## By folder

### `docs/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`2026-10-20.md`](../2026-10-20.md) | 2026-10-20.md | `ARCHIVE` | `99_ARCHIVE` | An empty (0-byte) editor daily note; nothing to migrate. |
| [`2026-10-25.md`](../2026-10-25.md) | 2026-10-25.md | `ARCHIVE` | `99_ARCHIVE` | An empty (0-byte) editor daily note; nothing to migrate. |
| [`A11Y_AUDIT.md`](../A11Y_AUDIT.md) | Accessibility Audit — SALIS AUTO ERP | `ARCHIVE` | `99_ARCHIVE` | A static accessibility pass made without a browser; superseded by the axe sweeps CI runs on every route. |
| [`AI_GOVERNANCE.md`](../AI_GOVERNANCE.md) | AI Governance | `MOVE` | `26_LEGAL_COMPLIANCE` | Governance of AI features — a compliance concern. |
| [`AI_PROJECT_HANDOFF.md`](../AI_PROJECT_HANDOFF.md) | SALIS AUTO AI Project Handoff | `KEEP` | `00_DOCUMENT_CONTROL` | AI-facing operating map over the generated registries. Orientation prose, not derived fact — when it and a registry disagree, the registry wins. |
| [`api.md`](../api.md) | SALIS AUTO — API Reference | `UPDATE` | `17_API_INTEGRATION/API_OVERVIEW.md` | Hand-written API reference overlapping the generated API overview and endpoint pages; keep only what the generator cannot derive. |
| [`architecture.md`](../architecture.md) | SALIS AUTO — Architecture Overview | `MERGE` | `14_SOLUTION_ARCHITECTURE/MASTER_ARCHITECTURE.md` | An older architecture overview with overlapping scope. |
| [`BACKUP_RESTORE.md`](../BACKUP_RESTORE.md) | Backup and Restore | `MOVE` | `29_OPERATIONS_DEVOPS` | Backup and restore procedure. |
| [`brand-guidelines.md`](../brand-guidelines.md) | SALIS AUTO — Brand Guidelines | `KEEP` | `20_UI_UX_EXPERIENCE` | Brand rules, paired with brand-kit/ and the HTML brand boards. |
| [`certification-report.md`](../certification-report.md) | SALIS AUTO — W5 Certification Report | `ARCHIVE` | `99_ARCHIVE` | W5 certification report dated 2026-08-29; a point-in-time audit. |
| [`components.md`](../components.md) | SALIS AUTO — Component Reference | `UPDATE` | `20_UI_UX_EXPERIENCE/SCREEN_REGISTRY.md` | Overlaps the generated screen registry; keep the rationale worth keeping. |
| [`Customer Testimonials..md`](../Customer%20Testimonials..md) | Customer Testimonials..md | `ARCHIVE` | `99_ARCHIVE` | An empty (0-byte) note; nothing to migrate. |
| [`DATA_MODEL.md`](../DATA_MODEL.md) | Data Model | `MERGE` | `13_DATA_MODELING/ENTITY_CATALOG.md` | Keep the modelling rationale; the table facts are generated. |
| [`DATABASE.md`](../DATABASE.md) | Database | `MERGE` | `18_DATABASE/DATABASE_DESIGN.md` | Keep the design rationale; drop the transcribed schema. |
| [`DEPLOYMENT.md`](../DEPLOYMENT.md) | Deployment | `MERGE` | `29_OPERATIONS_DEVOPS/ENVIRONMENTS_AND_DEPLOYMENT.md` | Overlaps the numbered environments and deployment document. |
| [`DESIGN_SYSTEM.md`](../DESIGN_SYSTEM.md) | Design System | `KEEP` | `20_UI_UX_EXPERIENCE` | Engineering entry point rescued from docs/docs/ (manifest §3). |
| [`development.md`](../development.md) | SALIS AUTO — Development Guide | `MERGE` | `16_SYSTEM_DESIGN` | Overlaps developer/local-development.md; the survivor stays in developer/. |
| [`DISASTER_RECOVERY.md`](../DISASTER_RECOVERY.md) | Disaster Recovery | `MOVE` | `29_OPERATIONS_DEVOPS` | Disaster recovery. |
| [`DOCS_INDEX.md`](../DOCS_INDEX.md) | Engineering Documentation Index | `MERGE` | `00_DOCUMENT_CONTROL/DOCS_INDEX.md` | Older engineering index; fold any link the generated index lacks, then archive. |
| [`DOCUMENTATION_MIGRATION_MANIFEST.md`](../DOCUMENTATION_MIGRATION_MANIFEST.md) | SALIS AUTO — Documentation Migration Manifest | `KEEP` | `00_DOCUMENT_CONTROL` | The migration plan in prose; this file is the same plan per document. |
| [`documentation-index.md`](../documentation-index.md) | SALIS AUTO -- Documentation Index | `MERGE` | `00_DOCUMENT_CONTROL/DOCS_INDEX.md` | An older hand-kept index; fold any link the generated index lacks, then archive. |
| [`domains.md`](../domains.md) | SALIS AUTO — Domain Reference | `UPDATE` | `21_DOMAIN_DOCUMENTATION` | Overlaps the generated domain documents; keep the rationale worth keeping. |
| [`ERROR_HANDLING.md`](../ERROR_HANDLING.md) | Error Handling | `MOVE` | `16_SYSTEM_DESIGN` | Cross-cutting mechanism. |
| [`FILES_STORAGE.md`](../FILES_STORAGE.md) | Files and Storage | `MOVE` | `16_SYSTEM_DESIGN` | Cross-cutting mechanism. |
| [`I18N_RTL.md`](../I18N_RTL.md) | Internationalisation and RTL | `MOVE` | `20_UI_UX_EXPERIENCE` | Arabic and RTL. |
| [`INTEGRATIONS.md`](../INTEGRATIONS.md) | Integrations | `KEEP` | `17_API_INTEGRATION` | Engineering entry point rescued from docs/docs/ (manifest §3). |
| [`MASTER_AGENT_OWNERSHIP.md`](../MASTER_AGENT_OWNERSHIP.md) | SALIS AUTO — Agent Ownership | `MOVE` | `04_PROJECT_MANAGEMENT` | Agent ownership; the canonical form is project-control/OWNERSHIP.json. |
| [`MASTER_ARCHITECTURE.md`](../MASTER_ARCHITECTURE.md) | SALIS AUTO — Architecture (summary) | `MERGE` | `14_SOLUTION_ARCHITECTURE/MASTER_ARCHITECTURE.md` | Second architecture document with overlapping scope. |
| [`MASTER_BUSINESS_RULES.md`](../MASTER_BUSINESS_RULES.md) | SALIS AUTO — Business Rules | `SPLIT` | `07_BUSINESS_ANALYSIS` | Rule statements regenerate from BUSINESS_RULES.json; the rationale prose is normative and moves. |
| [`MASTER_DEFINITION_OF_DONE.md`](../MASTER_DEFINITION_OF_DONE.md) | SALIS AUTO — Definition of Done | `MOVE` | `06_AGILE_DELIVERY` | Definition of done. |
| [`MASTER_DEPENDENCY_GRAPH.md`](../MASTER_DEPENDENCY_GRAPH.md) | SALIS AUTO — Dependency Graph | `MOVE` | `05_PLANNING` | Work-package dependency graph. |
| [`MASTER_GAP_REPORT.md`](../MASTER_GAP_REPORT.md) | SALIS AUTO — Master Gap Report | `UPDATE` | `00_DOCUMENT_CONTROL/DOCUMENTATION_GAP_REPORT.md` | Superseded by the generated gap report, but may name gaps the generator cannot see. Review, then archive. |
| [`MASTER_RBAC_MATRIX.md`](../MASTER_RBAC_MATRIX.md) | SALIS AUTO — RBAC Matrix (live) | `REGENERATE` | `19_SECURITY/RBAC_MATRIX.md` | Hand-copied grant table; the generated matrix is diffed against rbac.ts. |
| [`MASTER_RELEASE_PLAN.md`](../MASTER_RELEASE_PLAN.md) | SALIS AUTO — Release Plan | `MOVE` | `30_RELEASE_CERTIFICATION` | Release plan. |
| [`MASTER_SCOPE_REGISTRY.md`](../MASTER_SCOPE_REGISTRY.md) | SALIS AUTO — Scope Registry | `MOVE` | `04_PROJECT_MANAGEMENT` | Scope registry. |
| [`MASTER_SRS.md`](../MASTER_SRS.md) | SALIS AUTO — Software Requirements Specification | `UPDATE` | `09_SYSTEM_ANALYSIS` | Largest inherited document; check against the generated requirements catalogue before treating as current. Reviewed last. |
| [`MASTER_TEST_STRATEGY.md`](../MASTER_TEST_STRATEGY.md) | SALIS AUTO — Test Strategy | `MOVE` | `27_TESTING_VALIDATION` | Test strategy. |
| [`MOBILE_RESPONSIVE.md`](../MOBILE_RESPONSIVE.md) | Mobile, Tablet and Responsive | `MOVE` | `20_UI_UX_EXPERIENCE` | Responsive layout. |
| [`NOTIFICATIONS.md`](../NOTIFICATIONS.md) | Notifications and Message Delivery | `MOVE` | `16_SYSTEM_DESIGN` | Cross-cutting mechanism. |
| [`OBSERVABILITY.md`](../OBSERVABILITY.md) | Observability | `MERGE` | `29_OPERATIONS_DEVOPS/OBSERVABILITY.md` | Same title and subject as the numbered document. |
| [`OPERATIONS.md`](../OPERATIONS.md) | Operations | `MOVE` | `29_OPERATIONS_DEVOPS` | Operations guide. |
| [`performance-report.md`](../performance-report.md) | SALIS AUTO — Performance Audit Report | `ARCHIVE` | `99_ARCHIVE` | Performance audit dated 2026-08-29 against a Vite 5 build; point-in-time. |
| [`pr48-reconciliation.md`](../pr48-reconciliation.md) | PR #48 reconciliation — create-forms work vs. the parallel CRUD effort | `ARCHIVE` | `99_ARCHIVE` | Record of what happened to the closed PR #48 (2026-08-29); historical by nature. |
| [`registry-audit.md`](../registry-audit.md) | SALIS AUTO — Screen Registry Audit | `ARCHIVE` | `99_ARCHIVE` | Screen registry audit dated 2026-08-29; the generated screen registry supersedes it. |
| [`release-blockers.md`](../release-blockers.md) | SALIS AUTO — Release Blocker Checklist | `ARCHIVE` | `99_ARCHIVE` | Release blocker checklist dated 2026-08-29; the live list is project-control/BLOCKERS.json. |
| [`REPO_DIVERGENCE_REPORT.md`](../REPO_DIVERGENCE_REPORT.md) | SALIS AUTO — Repository Divergence Report | `ARCHIVE` | `99_ARCHIVE` | Generated 2026-09-16 by app/scripts/compare-repos.mjs for the consolidation; a point-in-time comparison. |
| [`REPO_MERGE_PLAN.md`](../REPO_MERGE_PLAN.md) | SALIS AUTO — Repository Merge Plan | `ARCHIVE` | `99_ARCHIVE` | Repository consolidation plan; the consolidation is done, historical by nature like unification/. |
| [`SALIS_AUTO_EXECUTION_PLAN.md`](../SALIS_AUTO_EXECUTION_PLAN.md) | SALIS AUTO — Master Rebuild & Production Execution Plan | `MOVE` | `05_PLANNING` | Execution plan. |
| [`SALIS_AUTO_MASTER_MATRIX.md`](../SALIS_AUTO_MASTER_MATRIX.md) | SALIS AUTO — Master Capability Matrix | `UPDATE` | `07_BUSINESS_ANALYSIS/BUSINESS_CAPABILITY_MAP.md` | Hand-kept capability matrix overlapping the generated capability map; keep only what the generator cannot derive. |
| [`SALIS_V5_BUILD_PLAN.md`](../SALIS_V5_BUILD_PLAN.md) | SALIS AUTO — v5.0 Build Plan | `KEEP` | `05_PLANNING` | The v5.0 build plan the task programme runs against. |
| [`SALIS_V5_HANDOFF.md`](../SALIS_V5_HANDOFF.md) | SALIS AUTO v5.0 — Session Handoff | `KEEP` | `04_PROJECT_MANAGEMENT` | v5.0 session handoff; a working record beside salis/. |
| [`salis-auto_yt_video_overview_1920x1080_en_v01.mp4, _ar_v01.mp4.md`](../salis-auto_yt_video_overview_1920x1080_en_v01.mp4,%20_ar_v01.mp4.md) | salis-auto_yt_video_overview_1920x1080_en_v01.mp4, _ar_v01.mp4.md | `ARCHIVE` | `99_ARCHIVE` | An empty (0-byte) note named after two video files; nothing to migrate. |
| [`security-report.md`](../security-report.md) | SALIS AUTO — Security Audit Report | `ARCHIVE` | `99_ARCHIVE` | Security audit dated 2026-08-29; point-in-time. Current security material lives in 19_SECURITY. |
| [`SECURITY.md`](../SECURITY.md) | Security | `KEEP` | `19_SECURITY` | Engineering entry point rescued from docs/docs/ (manifest §3); indexed from the security section. |
| [`server-request-lifecycle.sequence.json`](../server-request-lifecycle.sequence.json) | server-request-lifecycle.sequence.json | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Diagram source for server-request-lifecycle.html. |
| [`STATE_MACHINES.md`](../STATE_MACHINES.md) | State Machines | `REGENERATE` | `12_UML_BPMN_MODELS/STATE_MACHINES.md` | Lifecycles are generated from the contract entities. |
| [`step-templates-design.md`](../step-templates-design.md) | CC-11 — Step-level service templates (design only) | `KEEP` | `16_SYSTEM_DESIGN` | CC-11 step-level service templates: a design proposal awaiting approval, no code yet. |
| [`TESTING.md`](../TESTING.md) | Testing | `KEEP` | `27_TESTING_VALIDATION` | Engineering entry point rescued from docs/docs/ (manifest §3). |

### `docs/ADR/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`ADR/0001-shared-contract-package.md`](../ADR/0001-shared-contract-package.md) | ADR-0001: One package defines every shape | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADR-0001 to ADR-0022, rescued from docs/docs/ (manifest §3); immutable by convention, indexed, never rewritten. |
| [`ADR/0002-money-as-integer-halalas.md`](../ADR/0002-money-as-integer-halalas.md) | ADR-0002: Money is an integer count of halalas | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADR-0001 to ADR-0022, rescued from docs/docs/ (manifest §3); immutable by convention, indexed, never rewritten. |
| [`ADR/0003-ulid-identifiers.md`](../ADR/0003-ulid-identifiers.md) | ADR-0003: ULIDs, not serial integers, as primary keys | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADR-0001 to ADR-0022, rescued from docs/docs/ (manifest §3); immutable by convention, indexed, never rewritten. |
| [`ADR/0004-rls-tenant-isolation.md`](../ADR/0004-rls-tenant-isolation.md) | ADR-0004: Tenant isolation lives in the database, not in query code | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADR-0001 to ADR-0022, rescued from docs/docs/ (manifest §3); immutable by convention, indexed, never rewritten. |
| [`ADR/0005-restrictive-rls-policies.md`](../ADR/0005-restrictive-rls-policies.md) | ADR-0005: Narrowing RLS policies are RESTRICTIVE, not PERMISSIVE | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADR-0001 to ADR-0022, rescued from docs/docs/ (manifest §3); immutable by convention, indexed, never rewritten. |
| [`ADR/0006-not-found-for-cross-tenant.md`](../ADR/0006-not-found-for-cross-tenant.md) | ADR-0006: A cross-tenant read is 404, never 403 | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADR-0001 to ADR-0022, rescued from docs/docs/ (manifest §3); immutable by convention, indexed, never rewritten. |
| [`ADR/0007-statement-level-audit-immutability.md`](../ADR/0007-statement-level-audit-immutability.md) | ADR-0007: Audit immutability is enforced by statement-level triggers | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADR-0001 to ADR-0022, rescued from docs/docs/ (manifest §3); immutable by convention, indexed, never rewritten. |
| [`ADR/0008-two-token-authentication.md`](../ADR/0008-two-token-authentication.md) | ADR-0008: Short bearer access token, database-backed refresh session | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADR-0001 to ADR-0022, rescued from docs/docs/ (manifest §3); immutable by convention, indexed, never rewritten. |
| [`ADR/0009-optimistic-concurrency.md`](../ADR/0009-optimistic-concurrency.md) | ADR-0009: Optimistic concurrency via a claimed row version | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADR-0001 to ADR-0022, rescued from docs/docs/ (manifest §3); immutable by convention, indexed, never rewritten. |
| [`ADR/0010-idempotency-keys.md`](../ADR/0010-idempotency-keys.md) | ADR-0010: A reused idempotency key with a different body is refused, not replayed | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADR-0001 to ADR-0022, rescued from docs/docs/ (manifest §3); immutable by convention, indexed, never rewritten. |
| [`ADR/0011-unconfigured-integrations-refuse.md`](../ADR/0011-unconfigured-integrations-refuse.md) | ADR-0011: An unconfigured integration refuses; it never simulates | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADR-0001 to ADR-0022, rescued from docs/docs/ (manifest §3); immutable by convention, indexed, never rewritten. |
| [`ADR/0012-fail-fast-configuration.md`](../ADR/0012-fail-fast-configuration.md) | ADR-0012: Configuration is validated once at boot, and no secret has a default | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADR-0001 to ADR-0022, rescued from docs/docs/ (manifest §3); immutable by convention, indexed, never rewritten. |
| [`ADR/0013-json-logs-with-redaction.md`](../ADR/0013-json-logs-with-redaction.md) | ADR-0013: JSON logs in every environment, redacted at the serialiser | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADR-0001 to ADR-0022, rescued from docs/docs/ (manifest §3); immutable by convention, indexed, never rewritten. |
| [`ADR/0014-liveness-and-readiness-are-separate.md`](../ADR/0014-liveness-and-readiness-are-separate.md) | ADR-0014: Liveness and readiness are separate endpoints | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADR-0001 to ADR-0022, rescued from docs/docs/ (manifest §3); immutable by convention, indexed, never rewritten. |
| [`ADR/0015-ratcheting-static-gates.md`](../ADR/0015-ratcheting-static-gates.md) | ADR-0015: Static gates ratchet against a baseline instead of demanding zero | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADR-0001 to ADR-0022, rescued from docs/docs/ (manifest §3); immutable by convention, indexed, never rewritten. |
| [`ADR/0016-arabic-from-the-same-markup.md`](../ADR/0016-arabic-from-the-same-markup.md) | ADR-0016: Arabic renders from the same markup, and the English literal is the key | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADR-0001 to ADR-0022, rescued from docs/docs/ (manifest §3); immutable by convention, indexed, never rewritten. |
| [`ADR/0017-job-card-status-and-stage.md`](../ADR/0017-job-card-status-and-stage.md) | ADR-0017: A job card carries both a status and a stage | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADR-0001 to ADR-0022, rescued from docs/docs/ (manifest §3); immutable by convention, indexed, never rewritten. |
| [`ADR/0018-generated-security-headers.md`](../ADR/0018-generated-security-headers.md) | ADR-0018: One security header set, replicated into every host config | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADR-0001 to ADR-0022, rescued from docs/docs/ (manifest §3); immutable by convention, indexed, never rewritten. |
| [`ADR/0019-repository-seam.md`](../ADR/0019-repository-seam.md) | ADR-0019: Screens reach data only through a repository seam | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADR-0001 to ADR-0022, rescued from docs/docs/ (manifest §3); immutable by convention, indexed, never rewritten. |
| [`ADR/0020-soft-deletes.md`](../ADR/0020-soft-deletes.md) | ADR-0020: Records are soft-deleted, never physically removed | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADR-0001 to ADR-0022, rescued from docs/docs/ (manifest §3); immutable by convention, indexed, never rewritten. |
| [`ADR/0021-blue-and-orange-only-palette.md`](../ADR/0021-blue-and-orange-only-palette.md) | ADR-0021: The palette permits blue and orange, and a hue-band check enforces it | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADR-0001 to ADR-0022, rescued from docs/docs/ (manifest §3); immutable by convention, indexed, never rewritten. |
| [`ADR/0022-shared-tenant-columns.md`](../ADR/0022-shared-tenant-columns.md) | ADR-0022: One shared column set on every tenant-owned table | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADR-0001 to ADR-0022, rescued from docs/docs/ (manifest §3); immutable by convention, indexed, never rewritten. |
| [`ADR/README.md`](../ADR/README.md) | Architecture Decision Records | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADR-0001 to ADR-0022, rescued from docs/docs/ (manifest §3); immutable by convention, indexed, never rewritten. |

### `docs/architecture/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`architecture/archive-integration-map.md`](../architecture/archive-integration-map.md) | Archive Integration Map | `KEEP` | `14_SOLUTION_ARCHITECTURE` | Map of the archived applications to the capabilities integrated from them. |

### `docs/brand-kit/colour/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`brand-kit/colour/salis-auto_colours.json`](../brand-kit/colour/salis-auto_colours.json) | salis-auto_colours.json | `KEEP` | `20_UI_UX_EXPERIENCE` | Vector masters and their notes. |

### `docs/brand-kit/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`brand-kit/README.md`](../brand-kit/README.md) | SALIS AUTO — Brand kit (vector masters) | `KEEP` | `20_UI_UX_EXPERIENCE` | Vector masters and their notes. |

### `docs/customer/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`customer/account-management-guide.md`](../customer/account-management-guide.md) | SALIS AUTO -- Account Management Guide | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Customer-facing account guides. |
| [`customer/data-portability-guide.md`](../customer/data-portability-guide.md) | SALIS AUTO -- Data Portability Guide | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Customer-facing account guides. |
| [`customer/release-notes.md`](../customer/release-notes.md) | SALIS AUTO -- Release Notes v1.0.0 | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Customer-facing account guides. |
| [`customer/system-status-guide.md`](../customer/system-status-guide.md) | SALIS AUTO -- System Status Guide | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Customer-facing account guides. |

### `docs/data-import/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`data-import/README.md`](../data-import/README.md) | Bulk data entry and migration into SALIS AUTO | `KEEP` | `23_BUSINESS_OPERATIONS` | The onboarding guide for bulk data entry and migration from another system, beside the template files it documents (generated from the contract and tested against the importer). Living operational record, correctly placed; indexed from the business-operations section. |

### `docs/departments/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`departments/customer-service.md`](../departments/customer-service.md) | SALIS AUTO -- Customer Service Department Plan | `KEEP` | `23_BUSINESS_OPERATIONS` | Departmental operating documents. |
| [`departments/finance-accounting.md`](../departments/finance-accounting.md) | SALIS AUTO -- Finance & Accounting Department Plan | `KEEP` | `23_BUSINESS_OPERATIONS` | Departmental operating documents. |
| [`departments/hr-administration.md`](../departments/hr-administration.md) | SALIS AUTO -- HR & Administration Department Plan | `KEEP` | `23_BUSINESS_OPERATIONS` | Departmental operating documents. |
| [`departments/it-technology.md`](../departments/it-technology.md) | SALIS AUTO -- IT & Technology Department Plan | `KEEP` | `23_BUSINESS_OPERATIONS` | Departmental operating documents. |
| [`departments/sales-marketing.md`](../departments/sales-marketing.md) | SALIS AUTO -- Sales & Marketing Department Plan | `KEEP` | `23_BUSINESS_OPERATIONS` | Departmental operating documents. |
| [`departments/workshop-operations.md`](../departments/workshop-operations.md) | SALIS AUTO -- Workshop Operations Department Plan | `KEEP` | `23_BUSINESS_OPERATIONS` | Departmental operating documents. |

### `docs/developer/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`developer/codebase-tour.md`](../developer/codebase-tour.md) | SALIS AUTO -- Codebase Tour | `KEEP` | `16_SYSTEM_DESIGN` | Developer onboarding; a different audience from the architecture. |
| [`developer/contributing-guide.md`](../developer/contributing-guide.md) | SALIS AUTO -- Contributing Guide | `KEEP` | `16_SYSTEM_DESIGN` | Developer onboarding; a different audience from the architecture. |
| [`developer/debugging-guide.md`](../developer/debugging-guide.md) | SALIS AUTO -- Debugging Guide | `KEEP` | `16_SYSTEM_DESIGN` | Developer onboarding; a different audience from the architecture. |
| [`developer/local-development.md`](../developer/local-development.md) | SALIS AUTO -- Local Development Guide | `KEEP` | `16_SYSTEM_DESIGN` | Developer onboarding; a different audience from the architecture. |
| [`developer/onboarding-guide.md`](../developer/onboarding-guide.md) | SALIS AUTO -- New Developer Onboarding Guide | `KEEP` | `16_SYSTEM_DESIGN` | Developer onboarding; a different audience from the architecture. |
| [`developer/release-process.md`](../developer/release-process.md) | SALIS AUTO -- Release Process | `KEEP` | `16_SYSTEM_DESIGN` | Developer onboarding; a different audience from the architecture. |

### `docs/enablement/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`enablement/glossary.md`](../enablement/glossary.md) | Glossary / المسرد | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/README.md`](../enablement/README.md) | SALIS AUTO — Enablement Index / فهرس التمكين | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/training-guide.md`](../enablement/training-guide.md) | First-Week Training Plan / خطة تدريب الأسبوع الأول | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/user-manual.md`](../enablement/user-manual.md) | User Manual — Index / دليل المستخدم — الفهرس | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |

### `docs/enablement/how-to/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`enablement/how-to/01-check-in-a-vehicle.md`](../enablement/how-to/01-check-in-a-vehicle.md) | 01 · Check in a vehicle / استقبال مركبة | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/how-to/02-run-an-inspection.md`](../enablement/how-to/02-run-an-inspection.md) | 02 · Run an inspection / إجراء الفحص | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/how-to/03-build-an-estimate.md`](../enablement/how-to/03-build-an-estimate.md) | 03 · Build an estimate / إعداد عرض سعر | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/how-to/04-send-an-estimate-for-approval.md`](../enablement/how-to/04-send-an-estimate-for-approval.md) | 04 · Send an estimate for approval / إرسال عرض السعر للاعتماد | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/how-to/05-approve-from-the-customer-app.md`](../enablement/how-to/05-approve-from-the-customer-app.md) | 05 · Approve an estimate from the customer app / اعتماد عرض السعر من تطبيق العميل | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/how-to/06-assign-a-technician.md`](../enablement/how-to/06-assign-a-technician.md) | 06 · Assign a technician / إسناد فني | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/how-to/07-request-parts-from-a-job-card.md`](../enablement/how-to/07-request-parts-from-a-job-card.md) | 07 · Request parts from a job card / طلب قطع من بطاقة العمل | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/how-to/08-receive-a-purchase-order.md`](../enablement/how-to/08-receive-a-purchase-order.md) | 08 · Create and receive a purchase order / إنشاء أمر شراء واستلامه | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/how-to/09-issue-a-zatca-invoice.md`](../enablement/how-to/09-issue-a-zatca-invoice.md) | 09 · Issue a ZATCA invoice / إصدار فاتورة إلكترونية | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/how-to/10-take-a-payment.md`](../enablement/how-to/10-take-a-payment.md) | 10 · Take a payment and raise a receipt / تحصيل دفعة وإصدار سند قبض | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/how-to/11-correct-an-invoice.md`](../enablement/how-to/11-correct-an-invoice.md) | 11 · Correct an issued invoice (credit notes) / تصحيح فاتورة صادرة (الإشعار الدائن) | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/how-to/12-close-a-job-and-deliver.md`](../enablement/how-to/12-close-a-job-and-deliver.md) | 12 · Pass QC, close the job and deliver / اجتياز الجودة وإغلاق العمل والتسليم | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/how-to/13-post-a-payroll-run.md`](../enablement/how-to/13-post-a-payroll-run.md) | 13 · Post a payroll run / ترحيل دورة الرواتب | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/how-to/14-export-the-vat-return.md`](../enablement/how-to/14-export-the-vat-return.md) | 14 · Export the VAT return / تصدير إقرار ضريبة القيمة المضافة | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/how-to/15-add-a-branch.md`](../enablement/how-to/15-add-a-branch.md) | 15 · Add a branch / إضافة فرع | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/how-to/16-add-a-user-and-role.md`](../enablement/how-to/16-add-a-user-and-role.md) | 16 · Add a user and assign a role / إضافة مستخدم وإسناد دور | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/how-to/17-set-an-approval-ceiling.md`](../enablement/how-to/17-set-an-approval-ceiling.md) | 17 · Approval ceilings / حدود الاعتماد | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/how-to/18-add-a-fleet-contract.md`](../enablement/how-to/18-add-a-fleet-contract.md) | 18 · Open and renew a fleet contract / فتح عقد أسطول وتجديده | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/how-to/19-read-the-bay-board.md`](../enablement/how-to/19-read-the-bay-board.md) | 19 · Read the bay board / قراءة لوحة الخلجان | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/how-to/20-use-the-ai-assistant.md`](../enablement/how-to/20-use-the-ai-assistant.md) | 20 · Use the AI Assistant / استخدام المساعد الذكي | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/how-to/21-switch-language-and-theme.md`](../enablement/how-to/21-switch-language-and-theme.md) | 21 · Switch language and theme / تبديل اللغة والمظهر | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/how-to/22-kiosk-check-in.md`](../enablement/how-to/22-kiosk-check-in.md) | 22 · Kiosk check-in / الاستقبال الذاتي على الكشك | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/how-to/23-technician-time-clock.md`](../enablement/how-to/23-technician-time-clock.md) | 23 · Technician time clock / ساعة دوام الفني | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/how-to/24-supplier-portal-order-confirmation.md`](../enablement/how-to/24-supplier-portal-order-confirmation.md) | 24 · Confirm an order in the supplier portal / تأكيد أمر في بوابة المورّد | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |

### `docs/enablement/manual/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`enablement/manual/01-today-front-desk.md`](../enablement/manual/01-today-front-desk.md) | Manual Part 1 — Today · Front Desk / اليوم · الاستقبال | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/manual/02-workshop.md`](../enablement/manual/02-workshop.md) | Manual Part 2 — Workshop / الورشة | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/manual/03-parts-billing.md`](../enablement/manual/03-parts-billing.md) | Manual Part 3 — Parts · Billing / القطع · الفوترة | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/manual/04-accounting-reports-growth.md`](../enablement/manual/04-accounting-reports-growth.md) | Manual Part 4 — Accounting · Reports · Growth / المحاسبة · التقارير · النمو | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |
| [`enablement/manual/05-people-portals-ai-admin.md`](../enablement/manual/05-people-portals-ai-admin.md) | Manual Part 5 — People · Portals · AI Platform · Administration · Account / الأشخاص · البوابات · منصة الذكاء الاصطناعي · الإدارة · الحساب | `KEEP` | `23_BUSINESS_OPERATIONS` | Bilingual enablement manual and how-tos. |

### `docs/finance/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`finance/BACKLOG.md`](../finance/BACKLOG.md) | SALIS AUTO — Finance & Accounting backlog (Odoo-style) | `KEEP` | `24_COMMERCIAL_FINANCIAL` | Living build record for the finance and accounting programme (backlog, decisions D1-D12, one plan and verification log per package). Written as the work lands and read by the orchestrator and implementer sessions; indexed from the commercial and financial section. |
| [`finance/DECISIONS.md`](../finance/DECISIONS.md) | Finance build — decisions | `KEEP` | `24_COMMERCIAL_FINANCIAL` | Living build record for the finance and accounting programme (backlog, decisions D1-D12, one plan and verification log per package). Written as the work lands and read by the orchestrator and implementer sessions; indexed from the commercial and financial section. |
| [`finance/duplicate-invoice-correction.md`](../finance/duplicate-invoice-correction.md) | Correcting a duplicate invoice and a negative bank balance on staging | `KEEP` | `24_COMMERCIAL_FINANCIAL` | Living build record for the finance and accounting programme (backlog, decisions D1-D12, one plan and verification log per package). Written as the work lands and read by the orchestrator and implementer sessions; indexed from the commercial and financial section. |
| [`finance/outstanding-clearing.md`](../finance/outstanding-clearing.md) | Clearing an outstanding payment onto the bank — open questions | `KEEP` | `24_COMMERCIAL_FINANCIAL` | Living build record for the finance and accounting programme (backlog, decisions D1-D12, one plan and verification log per package). Written as the work lands and read by the orchestrator and implementer sessions; indexed from the commercial and financial section. |
| [`finance/PHASE1_REPORT.md`](../finance/PHASE1_REPORT.md) | Finance Phase 1 report: Odoo-style accounting in the workshop flow | `KEEP` | `24_COMMERCIAL_FINANCIAL` | Living build record for the finance and accounting programme (backlog, decisions D1-D12, one plan and verification log per package). Written as the work lands and read by the orchestrator and implementer sessions; indexed from the commercial and financial section. |
| [`finance/report-scheduling.md`](../finance/report-scheduling.md) | Report scheduling — open questions | `KEEP` | `24_COMMERCIAL_FINANCIAL` | Living build record for the finance and accounting programme (backlog, decisions D1-D12, one plan and verification log per package). Written as the work lands and read by the orchestrator and implementer sessions; indexed from the commercial and financial section. |

### `docs/finance/packages/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`finance/packages/F1-01.md`](../finance/packages/F1-01.md) | F1-01 · Chart of accounts model and groups (A1, A2, A3) | `KEEP` | `24_COMMERCIAL_FINANCIAL` | Living build record for the finance and accounting programme (backlog, decisions D1-D12, one plan and verification log per package). Written as the work lands and read by the orchestrator and implementer sessions; indexed from the commercial and financial section. |
| [`finance/packages/F1-02.md`](../finance/packages/F1-02.md) | F1-02 · Saudi garage template + seed at sign-up (A4, A5) | `KEEP` | `24_COMMERCIAL_FINANCIAL` | Living build record for the finance and accounting programme (backlog, decisions D1-D12, one plan and verification log per package). Written as the work lands and read by the orchestrator and implementer sessions; indexed from the commercial and financial section. |
| [`finance/packages/F1-03.md`](../finance/packages/F1-03.md) | F1-03 · Default accounts, journals, sequences (A6, A7, A8) | `KEEP` | `24_COMMERCIAL_FINANCIAL` | Living build record for the finance and accounting programme (backlog, decisions D1-D12, one plan and verification log per package). Written as the work lands and read by the orchestrator and implementer sessions; indexed from the commercial and financial section. |
| [`finance/packages/F1-04.md`](../finance/packages/F1-04.md) | F1-04 · Moves and items (A9, A10) | `KEEP` | `24_COMMERCIAL_FINANCIAL` | Living build record for the finance and accounting programme (backlog, decisions D1-D12, one plan and verification log per package). Written as the work lands and read by the orchestrator and implementer sessions; indexed from the commercial and financial section. |
| [`finance/packages/F1-05.md`](../finance/packages/F1-05.md) | F1-05 · Partners and payment terms (B1, B2, B3, B4, B5) | `KEEP` | `24_COMMERCIAL_FINANCIAL` | Living build record for the finance and accounting programme (backlog, decisions D1-D12, one plan and verification log per package). Written as the work lands and read by the orchestrator and implementer sessions; indexed from the commercial and financial section. |
| [`finance/packages/F1-06.md`](../finance/packages/F1-06.md) | F1-06 · Taxes and invoices as moves (D2, C1, C2, C3) | `KEEP` | `24_COMMERCIAL_FINANCIAL` | Living build record for the finance and accounting programme (backlog, decisions D1-D12, one plan and verification log per package). Written as the work lands and read by the orchestrator and implementer sessions; indexed from the commercial and financial section. |
| [`finance/packages/F1-07.md`](../finance/packages/F1-07.md) | F1-07 · Payments, matching, cash/bank journals, on-account (C4, C5, C6, C7, D1) | `KEEP` | `24_COMMERCIAL_FINANCIAL` | Living build record for the finance and accounting programme (backlog, decisions D1-D12, one plan and verification log per package). Written as the work lands and read by the orchestrator and implementer sessions; indexed from the commercial and financial section. |
| [`finance/packages/F1-08.md`](../finance/packages/F1-08.md) | F1-08 · Import from Odoo: chart, partners, external IDs (G1, G2, G3) | `KEEP` | `24_COMMERCIAL_FINANCIAL` | Living build record for the finance and accounting programme (backlog, decisions D1-D12, one plan and verification log per package). Written as the work lands and read by the orchestrator and implementer sessions; indexed from the commercial and financial section. |
| [`finance/packages/F1-09.md`](../finance/packages/F1-09.md) | F1-09 · UX shell, roles, core reports, cleanup (H1, H2, H3, H4, H6, H7, F1, F2) | `KEEP` | `24_COMMERCIAL_FINANCIAL` | Living build record for the finance and accounting programme (backlog, decisions D1-D12, one plan and verification log per package). Written as the work lands and read by the orchestrator and implementer sessions; indexed from the commercial and financial section. |

### `docs/gov-access/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`gov-access/accounting-erp-export.md`](../gov-access/accounting-erp-export.md) | Accounting / ERP export — open questions | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/admin-ip-allowlist.md`](../gov-access/admin-ip-allowlist.md) | OC-06 — administrator IP allowlist: open questions | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/auth-device-history.md`](../gov-access/auth-device-history.md) | Sign-in device history — open questions | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/bank-feed.md`](../gov-access/bank-feed.md) | Live bank feed — open questions | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/branded-documents.md`](../gov-access/branded-documents.md) | Branded documents and ZATCA — open questions (V5-02) | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/commercial-registry.md`](../gov-access/commercial-registry.md) | Commercial registry / licence check — open questions | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/control-room-signup-review.md`](../gov-access/control-room-signup-review.md) | Control Room sign-up review — open questions | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/customer-segments.md`](../gov-access/customer-segments.md) | Customer segments and marketing consent — open questions (V5-SEG) | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/document-expiry.md`](../gov-access/document-expiry.md) | Document expiry alerts (MM-02) — open questions | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/driver-licence-and-iqama.md`](../gov-access/driver-licence-and-iqama.md) | Driver licence and residence permit — open questions | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/employee-performance-kpis.md`](../gov-access/employee-performance-kpis.md) | Employee performance KPIs — open questions | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/field-encryption.md`](../gov-access/field-encryption.md) | Field-level encryption — open questions (OC-02) | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/identity-verification.md`](../gov-access/identity-verification.md) | Identity verification — open questions | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/impersonation-audit-retention.md`](../gov-access/impersonation-audit-retention.md) | Impersonation audit rows and PDPL retention — open questions | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/inbound-messaging.md`](../gov-access/inbound-messaging.md) | Inbound messaging — open questions | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/integration-center.md`](../gov-access/integration-center.md) | Integration Center — open questions | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/ledger-immutability.md`](../gov-access/ledger-immutability.md) | Ledger immutability — open questions | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/maps-geocoding-routing.md`](../gov-access/maps-geocoding-routing.md) | Maps, geocoding and routing — two separate dependencies | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/marketing-consent-pdpl.md`](../gov-access/marketing-consent-pdpl.md) | Marketing consent as PDPL evidence — open questions | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/messaging-and-otp.md`](../gov-access/messaging-and-otp.md) | Outbound SMS, WhatsApp and one-time codes — open questions | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/mm-13-entry.md`](../gov-access/mm-13-entry.md) | mm-13-entry.md | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/mojaz-inspection-records.md`](../gov-access/mojaz-inspection-records.md) | Mojaz — periodic technical inspection records | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/moroor-traffic-records.md`](../gov-access/moroor-traffic-records.md) | Moroor (General Department of Traffic) — traffic records and report references | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/mvp-canvas-dependencies.md`](../gov-access/mvp-canvas-dependencies.md) | MVP design canvas — open questions for dependencies without an earlier row | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/najm-accident-reports.md`](../gov-access/najm-accident-reports.md) | Najm — accident reports and liability determination | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/native-store-release.md`](../gov-access/native-store-release.md) | Native store release — Google Play Console and App Store Connect — open questions | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/obd-bridge.md`](../gov-access/obd-bridge.md) | The on-prem OBD scan-tool bridge — open questions | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/object-storage.md`](../gov-access/object-storage.md) | Object storage and the local document volume — open questions | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/online-payment.md`](../gov-access/online-payment.md) | Online payment of an invoice balance | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/otp-alternatives-api.md`](../gov-access/otp-alternatives-api.md) | API: alternatives to a texted code (passkey, PIN, staff on behalf) | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/part-warranty.md`](../gov-access/part-warranty.md) | Part warranties and supplier/OEM claims: open questions (GL-07) | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/payer-payment-rails.md`](../gov-access/payer-payment-rails.md) | Payer payment rails — SADAD, mada, Apple Pay for fleet statements and insurance deductibles | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/payment-acceptance.md`](../gov-access/payment-acceptance.md) | Payment acceptance — decision pack, operator run and evidence | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/pdpl-attendance-location.md`](../gov-access/pdpl-attendance-location.md) | PDPL and the attendance punch (CC-05) | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/pdpl-consent-requests.md`](../gov-access/pdpl-consent-requests.md) | PDPL consent register and access/correction requests — open questions | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/pdpl-retention.md`](../gov-access/pdpl-retention.md) | PDPL data retention — open questions | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/platform-integration-health.md`](../gov-access/platform-integration-health.md) | Platform integration health (Control Room · health group) | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/REGISTER.md`](../gov-access/REGISTER.md) | Government access register | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/store-tax-invoices.md`](../gov-access/store-tax-invoices.md) | Tax invoices for store orders — ZATCA, and the Salla order link | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/supplier-order-notification.md`](../gov-access/supplier-order-notification.md) | Supplier order notification — open questions | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/supplier-payment-capture.md`](../gov-access/supplier-payment-capture.md) | Supplier payment capture — what the boundary is and what is still open | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/tam-unidentified-service.md`](../gov-access/tam-unidentified-service.md) | "TAM" — named in the V5-22 brief, not identifiable from this repository | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/taqdeer-damage-estimates.md`](../gov-access/taqdeer-damage-estimates.md) | Taqdeer — damage estimates and repair-cost assessment | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/tecdoc.md`](../gov-access/tecdoc.md) | TecDoc parts catalogue (TecAlliance) — open questions | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/telephony.md`](../gov-access/telephony.md) | Inbound telephony / CTI — open questions | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/tool-calibration.md`](../gov-access/tool-calibration.md) | Tool calibration and metrology — open questions (G-08) | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/transactional-email.md`](../gov-access/transactional-email.md) | Transactional email relay — open questions | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/vehicle-driver-documents.md`](../gov-access/vehicle-driver-documents.md) | Vehicle and driver documents — open questions for an official source | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/vin-service.md`](../gov-access/vin-service.md) | The external VIN service (NHTSA vPIC) — open questions | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/whatsapp-template-review.md`](../gov-access/whatsapp-template-review.md) | WhatsApp template review, announcements and ticket conversations (Control Room) | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/workshop-floor-pdpl.md`](../gov-access/workshop-floor-pdpl.md) | Workshop floor (CC-10): open PDPL questions | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/workshop-vehicle-external-dependencies.md`](../gov-access/workshop-vehicle-external-dependencies.md) | Workshop & vehicle external dependencies — the seven future/external screens | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/zatca-billing-core.md`](../gov-access/zatca-billing-core.md) | ZATCA and billing core (C3): open questions | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/zatca-sandbox-onboarding.md`](../gov-access/zatca-sandbox-onboarding.md) | ZATCA sandbox onboarding — the owner's checklist | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |
| [`gov-access/zatca-tax-mode.md`](../gov-access/zatca-tax-mode.md) | ZATCA tax mode and readiness — what is decided, what is built, what is blocked | `KEEP` | `17_API_INTEGRATION` | The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section. |

### `docs/knowledge-base/how-to/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`knowledge-base/how-to/configure-branches.md`](../knowledge-base/how-to/configure-branches.md) | How To: Configure Branches | `KEEP` | `23_BUSINESS_OPERATIONS` | Support and how-to material for operators. |
| [`knowledge-base/how-to/customize-workflows.md`](../knowledge-base/how-to/customize-workflows.md) | How To: Customize Workflows | `KEEP` | `23_BUSINESS_OPERATIONS` | Support and how-to material for operators. |
| [`knowledge-base/how-to/generate-reports.md`](../knowledge-base/how-to/generate-reports.md) | How To: Generate Reports | `KEEP` | `23_BUSINESS_OPERATIONS` | Support and how-to material for operators. |
| [`knowledge-base/how-to/manage-inventory.md`](../knowledge-base/how-to/manage-inventory.md) | How To: Manage Inventory | `KEEP` | `23_BUSINESS_OPERATIONS` | Support and how-to material for operators. |
| [`knowledge-base/how-to/manage-users-roles.md`](../knowledge-base/how-to/manage-users-roles.md) | How To: Manage Users & Roles | `KEEP` | `23_BUSINESS_OPERATIONS` | Support and how-to material for operators. |
| [`knowledge-base/how-to/setup-integrations.md`](../knowledge-base/how-to/setup-integrations.md) | How To: Setup Integrations | `KEEP` | `23_BUSINESS_OPERATIONS` | Support and how-to material for operators. |

### `docs/knowledge-base/library/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`knowledge-base/library/customer-retention-strategies.md`](../knowledge-base/library/customer-retention-strategies.md) | SALIS AUTO -- Customer Retention Strategies | `KEEP` | `23_BUSINESS_OPERATIONS` | Support and how-to material for operators. |
| [`knowledge-base/library/data-driven-decisions.md`](../knowledge-base/library/data-driven-decisions.md) | SALIS AUTO -- Data-Driven Decisions | `KEEP` | `23_BUSINESS_OPERATIONS` | Support and how-to material for operators. |
| [`knowledge-base/library/financial-reporting-guide.md`](../knowledge-base/library/financial-reporting-guide.md) | SALIS AUTO -- Financial Reporting Guide | `KEEP` | `23_BUSINESS_OPERATIONS` | Support and how-to material for operators. |
| [`knowledge-base/library/migration-from-legacy-systems.md`](../knowledge-base/library/migration-from-legacy-systems.md) | SALIS AUTO -- Migration from Legacy Systems | `KEEP` | `23_BUSINESS_OPERATIONS` | Support and how-to material for operators. |
| [`knowledge-base/library/multi-branch-management.md`](../knowledge-base/library/multi-branch-management.md) | SALIS AUTO -- Multi-Branch Management | `KEEP` | `23_BUSINESS_OPERATIONS` | Support and how-to material for operators. |
| [`knowledge-base/library/parts-inventory-optimization.md`](../knowledge-base/library/parts-inventory-optimization.md) | SALIS AUTO -- Parts Inventory Optimization | `KEEP` | `23_BUSINESS_OPERATIONS` | Support and how-to material for operators. |
| [`knowledge-base/library/quality-control-standards.md`](../knowledge-base/library/quality-control-standards.md) | SALIS AUTO -- Quality Control Standards | `KEEP` | `23_BUSINESS_OPERATIONS` | Support and how-to material for operators. |
| [`knowledge-base/library/saudi-automotive-market-guide.md`](../knowledge-base/library/saudi-automotive-market-guide.md) | SALIS AUTO -- Saudi Automotive Market Guide | `KEEP` | `02_MARKET_BUSINESS_RESEARCH` | Operator reading; indexed from market research. |
| [`knowledge-base/library/security-best-practices.md`](../knowledge-base/library/security-best-practices.md) | SALIS AUTO -- Security Best Practices | `KEEP` | `23_BUSINESS_OPERATIONS` | Support and how-to material for operators. |
| [`knowledge-base/library/standard-operating-procedures.md`](../knowledge-base/library/standard-operating-procedures.md) | SALIS AUTO -- Standard Operating Procedures | `KEEP` | `23_BUSINESS_OPERATIONS` | SOPs; indexed from business operations. |
| [`knowledge-base/library/technician-productivity-tips.md`](../knowledge-base/library/technician-productivity-tips.md) | SALIS AUTO -- Technician Productivity Tips | `KEEP` | `23_BUSINESS_OPERATIONS` | Support and how-to material for operators. |
| [`knowledge-base/library/workflow-optimization-patterns.md`](../knowledge-base/library/workflow-optimization-patterns.md) | SALIS AUTO -- Workflow Optimization Patterns | `KEEP` | `23_BUSINESS_OPERATIONS` | Support and how-to material for operators. |
| [`knowledge-base/library/workshop-efficiency-best-practices.md`](../knowledge-base/library/workshop-efficiency-best-practices.md) | SALIS AUTO -- Workshop Efficiency Best Practices | `KEEP` | `23_BUSINESS_OPERATIONS` | Support and how-to material for operators. |
| [`knowledge-base/library/zatca-compliance-checklist.md`](../knowledge-base/library/zatca-compliance-checklist.md) | SALIS AUTO -- ZATCA Compliance Checklist | `KEEP` | `26_LEGAL_COMPLIANCE` | Operator checklist; indexed from legal and compliance. |

### `docs/knowledge-base/reference/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`knowledge-base/reference/api-cookbook.md`](../knowledge-base/reference/api-cookbook.md) | API Cookbook | `KEEP` | `23_BUSINESS_OPERATIONS` | Support and how-to material for operators. |
| [`knowledge-base/reference/changelog-template.md`](../knowledge-base/reference/changelog-template.md) | Changelog Template | `KEEP` | `23_BUSINESS_OPERATIONS` | Support and how-to material for operators. |
| [`knowledge-base/reference/configuration-reference.md`](../knowledge-base/reference/configuration-reference.md) | Configuration Reference | `KEEP` | `23_BUSINESS_OPERATIONS` | Support and how-to material for operators. |
| [`knowledge-base/reference/data-dictionary.md`](../knowledge-base/reference/data-dictionary.md) | Data Dictionary | `KEEP` | `23_BUSINESS_OPERATIONS` | Support and how-to material for operators. |
| [`knowledge-base/reference/design-system.md`](../knowledge-base/reference/design-system.md) | Design System Reference | `KEEP` | `20_UI_UX_EXPERIENCE` | Design system reference. |
| [`knowledge-base/reference/faq.md`](../knowledge-base/reference/faq.md) | Frequently Asked Questions | `KEEP` | `23_BUSINESS_OPERATIONS` | Support and how-to material for operators. |
| [`knowledge-base/reference/glossary.md`](../knowledge-base/reference/glossary.md) | Glossary | `KEEP` | `23_BUSINESS_OPERATIONS` | Support and how-to material for operators. |
| [`knowledge-base/reference/keyboard-shortcuts.md`](../knowledge-base/reference/keyboard-shortcuts.md) | Keyboard Shortcuts & Interactions | `KEEP` | `23_BUSINESS_OPERATIONS` | Support and how-to material for operators. |
| [`knowledge-base/reference/rbac-matrix.md`](../knowledge-base/reference/rbac-matrix.md) | RBAC Matrix | `REGENERATE` (done) | `19_SECURITY/RBAC_MATRIX.md` | Reduced to a pointer at the generated matrix. |
| [`knowledge-base/reference/screen-catalog.md`](../knowledge-base/reference/screen-catalog.md) | Screen Catalog | `KEEP` | `23_BUSINESS_OPERATIONS` | Support and how-to material for operators. |

### `docs/knowledge-base/troubleshooting/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`knowledge-base/troubleshooting/common-issues.md`](../knowledge-base/troubleshooting/common-issues.md) | Common Issues & Solutions | `KEEP` | `23_BUSINESS_OPERATIONS` | Support and how-to material for operators. |
| [`knowledge-base/troubleshooting/error-codes.md`](../knowledge-base/troubleshooting/error-codes.md) | API Error Code Reference | `KEEP` | `23_BUSINESS_OPERATIONS` | Support and how-to material for operators. |
| [`knowledge-base/troubleshooting/integration-issues.md`](../knowledge-base/troubleshooting/integration-issues.md) | Integration Issues | `KEEP` | `23_BUSINESS_OPERATIONS` | Support and how-to material for operators. |
| [`knowledge-base/troubleshooting/performance-issues.md`](../knowledge-base/troubleshooting/performance-issues.md) | Performance Issues | `KEEP` | `23_BUSINESS_OPERATIONS` | Support and how-to material for operators. |

### `docs/legal/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`legal/acceptable-use-policy.md`](../legal/acceptable-use-policy.md) | SALIS AUTO -- Acceptable Use Policy | `KEEP` | `26_LEGAL_COMPLIANCE` | Legal ownership, not documentation ownership — moving needs the owner’s agreement (OWNER_ACTIONS.md). |
| [`legal/cookie-policy.md`](../legal/cookie-policy.md) | SALIS AUTO -- Cookie Policy | `KEEP` | `26_LEGAL_COMPLIANCE` | Legal ownership, not documentation ownership — moving needs the owner’s agreement (OWNER_ACTIONS.md). |
| [`legal/counsel-handoff-dpa-moyasar-2026-10-15.md`](../legal/counsel-handoff-dpa-moyasar-2026-10-15.md) | Counsel Handoff Package — Payment Processor Correction (Stripe → Moyasar) | `KEEP` | `26_LEGAL_COMPLIANCE` | Legal ownership, not documentation ownership — moving needs the owner’s agreement (OWNER_ACTIONS.md). |
| [`legal/counsel-handoff-dpa-subprocessors-2026-11-12.md`](../legal/counsel-handoff-dpa-subprocessors-2026-11-12.md) | Counsel Handoff Package — Sub-processor Identification and Residency Constraint | `KEEP` | `26_LEGAL_COMPLIANCE` | Legal ownership, not documentation ownership — moving needs the owner’s agreement (OWNER_ACTIONS.md). |
| [`legal/data-processing-agreement.md`](../legal/data-processing-agreement.md) | SALIS AUTO -- Data Processing Agreement | `KEEP` | `26_LEGAL_COMPLIANCE` | Legal ownership, not documentation ownership — moving needs the owner’s agreement (OWNER_ACTIONS.md). |
| [`legal/end-user-license-agreement.md`](../legal/end-user-license-agreement.md) | SALIS AUTO -- End User License Agreement | `KEEP` | `26_LEGAL_COMPLIANCE` | Legal ownership, not documentation ownership — moving needs the owner’s agreement (OWNER_ACTIONS.md). |
| [`legal/privacy-policy.md`](../legal/privacy-policy.md) | SALIS AUTO -- Privacy Policy | `KEEP` | `26_LEGAL_COMPLIANCE` | Legal ownership, not documentation ownership — moving needs the owner’s agreement (OWNER_ACTIONS.md). |
| [`legal/terms-of-service.md`](../legal/terms-of-service.md) | SALIS AUTO -- Terms of Service | `KEEP` | `26_LEGAL_COMPLIANCE` | Legal ownership, not documentation ownership — moving needs the owner’s agreement (OWNER_ACTIONS.md). |

### `docs/management/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`management/business-plan.md`](../management/business-plan.md) | SALIS AUTO -- Business Plan | `MOVE` | `01_EXECUTIVE_STRATEGY` | Business plan. |
| [`management/compliance-management-plan.md`](../management/compliance-management-plan.md) | SALIS AUTO -- Compliance Management Plan | `MOVE` | `26_LEGAL_COMPLIANCE` | Compliance. |
| [`management/data-governance-plan.md`](../management/data-governance-plan.md) | SALIS AUTO -- Data Governance Plan | `MOVE` | `13_DATA_MODELING` | Data ownership and governance. |
| [`management/financial-plan.md`](../management/financial-plan.md) | SALIS AUTO -- Financial Plan and Projections | `MOVE` | `24_COMMERCIAL_FINANCIAL` | Financial projections — label as projections. |
| [`management/integration-management-plan.md`](../management/integration-management-plan.md) | SALIS AUTO -- Integration Management Plan | `MOVE` | `17_API_INTEGRATION` | Integration management. |
| [`management/marketing-management-plan.md`](../management/marketing-management-plan.md) | SALIS AUTO -- Marketing Management Plan | `MOVE` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Marketing. |
| [`management/operations-management-plan.md`](../management/operations-management-plan.md) | SALIS AUTO -- Operations Management Plan | `MOVE` | `23_BUSINESS_OPERATIONS` | Operating and vendor management. |
| [`management/pre-launch-plan.md`](../management/pre-launch-plan.md) | SALIS AUTO -- Pre-Launch Plan | `MOVE` | `30_RELEASE_CERTIFICATION` | Launch readiness. |
| [`management/quality-management-plan.md`](../management/quality-management-plan.md) | SALIS AUTO -- Quality Management Plan | `MOVE` | `03_PRINCE2_GOVERNANCE` | Quality management approach. |
| [`management/risk-management-plan.md`](../management/risk-management-plan.md) | SALIS AUTO -- Risk Management Plan | `MOVE` | `04_PROJECT_MANAGEMENT` | Risk management; the live register is RISK_REGISTER.json. |
| [`management/sales-management-plan.md`](../management/sales-management-plan.md) | SALIS AUTO -- Sales Management Plan | `MOVE` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Sales. |
| [`management/strategic-plan.md`](../management/strategic-plan.md) | SALIS AUTO -- Strategic Plan 2026-2029 | `MOVE` | `01_EXECUTIVE_STRATEGY` | Strategy. |
| [`management/vendor-management-plan.md`](../management/vendor-management-plan.md) | SALIS AUTO -- Vendor Management Plan | `MOVE` | `23_BUSINESS_OPERATIONS` | Operating and vendor management. |

### `docs/marketing/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`marketing/case-study-template.md`](../marketing/case-study-template.md) | SALIS AUTO -- Case Study Template | `MOVE` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Sales and marketing collateral. |
| [`marketing/competitive-analysis.md`](../marketing/competitive-analysis.md) | SALIS AUTO -- Competitive Analysis | `MOVE` | `02_MARKET_BUSINESS_RESEARCH` | Competitor research. |
| [`marketing/demo-script.md`](../marketing/demo-script.md) | SALIS AUTO -- Demo Script | `MOVE` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Sales and marketing collateral. |
| [`marketing/feature-highlights.md`](../marketing/feature-highlights.md) | SALIS AUTO -- Feature Highlights | `MOVE` | `08_PRODUCT` | Feature summary. |
| [`marketing/market-analysis.md`](../marketing/market-analysis.md) | SALIS AUTO -- Market Analysis | `MOVE` | `02_MARKET_BUSINESS_RESEARCH` | Market research — mark claims by evidence level. |
| [`marketing/partnership-program.md`](../marketing/partnership-program.md) | SALIS AUTO -- Partnership Program | `MOVE` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Sales and marketing collateral. |
| [`marketing/press-kit.md`](../marketing/press-kit.md) | SALIS AUTO -- Press Kit | `MOVE` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Sales and marketing collateral. |
| [`marketing/pricing-guide.md`](../marketing/pricing-guide.md) | SALIS AUTO -- Pricing Guide | `MOVE` | `24_COMMERCIAL_FINANCIAL` | Pricing. |
| [`marketing/product-overview.md`](../marketing/product-overview.md) | SALIS AUTO -- Product Overview | `MOVE` | `08_PRODUCT` | Product overview. |
| [`marketing/roi-calculator.md`](../marketing/roi-calculator.md) | SALIS AUTO -- ROI Calculator | `MOVE` | `24_COMMERCIAL_FINANCIAL` | ROI model. |
| [`marketing/sales-playbook.md`](../marketing/sales-playbook.md) | SALIS AUTO -- Sales Playbook | `MOVE` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Sales and marketing collateral. |

### `docs/marketing/media/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`marketing/media/carousels/01-lifecycle.md`](../marketing/media/carousels/01-lifecycle.md) | Carousel 01 · Check-in to delivery | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/carousels/02-zatca.md`](../marketing/media/carousels/02-zatca.md) | Carousel 02 · What every invoice carries | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/carousels/03-roles.md`](../marketing/media/carousels/03-roles.md) | Carousel 03 · One job card, five screens | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/carousels/04-paper-to-platform.md`](../marketing/media/carousels/04-paper-to-platform.md) | Carousel 04 · From paper to platform | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/carousels/05-faq.md`](../marketing/media/carousels/05-faq.md) | Carousel 05 · Four questions owners ask | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/photo-brief.md`](../marketing/media/photo-brief.md) | Photography brief (SA-MKT-021) | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/production-checklist.md`](../marketing/media/production-checklist.md) | Production checklist (SA-MKT-023) | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/README.md`](../marketing/media/README.md) | SALIS AUTO — Media Library (SA-MKT-020) | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/screenshot-guide.md`](../marketing/media/screenshot-guide.md) | Product screenshot guide (SA-MKT-022) | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/shorts/01-estimate-48h-to-4h.md`](../marketing/media/shorts/01-estimate-48h-to-4h.md) | 01 · Estimate approval, 48 h to 4 h | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/shorts/02-invoice-15min-to-2min.md`](../marketing/media/shorts/02-invoice-15min-to-2min.md) | 02 · Invoice at the counter, 15 min to 2 min | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/shorts/03-throughput-25.md`](../marketing/media/shorts/03-throughput-25.md) | 03 · Throughput +25 % | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/shorts/04-six-stages.md`](../marketing/media/shorts/04-six-stages.md) | 04 · Six stages, one job card | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/shorts/05-zatca-plain.md`](../marketing/media/shorts/05-zatca-plain.md) | 05 · ZATCA in plain language | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/shorts/06-arabic-first.md`](../marketing/media/shorts/06-arabic-first.md) | 06 · Arabic first, not translated | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/shorts/07-audit-trail.md`](../marketing/media/shorts/07-audit-trail.md) | 07 · Who changed this | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/shorts/08-bay-board.md`](../marketing/media/shorts/08-bay-board.md) | 08 · The bay board | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/shorts/09-payroll.md`](../marketing/media/shorts/09-payroll.md) | 09 · Payroll on the same audit trail | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/shorts/10-vat-export.md`](../marketing/media/shorts/10-vat-export.md) | 10 · Export the VAT return | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/shorts/11-reorder.md`](../marketing/media/shorts/11-reorder.md) | 11 · Reorder under minimum | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/shorts/12-fleet-utilisation.md`](../marketing/media/shorts/12-fleet-utilisation.md) | 12 · Fleet utilisation without a spreadsheet | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/shorts/13-ai-assistant.md`](../marketing/media/shorts/13-ai-assistant.md) | 13 · Ask the workshop a question | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/shorts/14-sign-from-phone.md`](../marketing/media/shorts/14-sign-from-phone.md) | 14 · Signed from the customer's phone | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/shorts/15-national-day.md`](../marketing/media/shorts/15-national-day.md) | 15 · National Day | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/shorts/16-hiring.md`](../marketing/media/shorts/16-hiring.md) | 16 · Three open roles | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/shorts/17-salisco-family.md`](../marketing/media/shorts/17-salisco-family.md) | 17 · One family, four products | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/shorts/18-technician-one-hand.md`](../marketing/media/shorts/18-technician-one-hand.md) | 18 · One hand, one tap | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/shorts/19-qc-second-person.md`](../marketing/media/shorts/19-qc-second-person.md) | 19 · Quality control is a second person | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/shorts/20-paper-to-platform.md`](../marketing/media/shorts/20-paper-to-platform.md) | 20 · From paper to platform | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/video-scripts/01-overview-90s.md`](../marketing/media/video-scripts/01-overview-90s.md) | 01 · Overview film · 90 s | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/video-scripts/02-lifecycle-walkthrough-4min.md`](../marketing/media/video-scripts/02-lifecycle-walkthrough-4min.md) | 02 · Lifecycle walkthrough · 4 min | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/video-scripts/03-zatca-explainer-2min.md`](../marketing/media/video-scripts/03-zatca-explainer-2min.md) | 03 · ZATCA Phase 2 explainer · 2 min | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/video-scripts/04-customer-app-60s.md`](../marketing/media/video-scripts/04-customer-app-60s.md) | 04 · Customer app · 60 s | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/video-scripts/05-technician-portal-60s.md`](../marketing/media/video-scripts/05-technician-portal-60s.md) | 05 · Technician portal · 60 s | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |
| [`marketing/media/video-scripts/06-fleet-60s.md`](../marketing/media/video-scripts/06-fleet-60s.md) | 06 · Fleet · 60 s | `KEEP` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Production library for campaign media; indexed, not interleaved. |

### `docs/mermaid/project/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`mermaid/project/approval-escalation-ladder.md`](../mermaid/project/approval-escalation-ladder.md) | Approval Escalation Ladder | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source, sorted by diagram type. |
| [`mermaid/project/ci-cd-pipeline.md`](../mermaid/project/ci-cd-pipeline.md) | CI/CD Pipeline | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source, sorted by diagram type. |
| [`mermaid/project/database-er-diagram.md`](../mermaid/project/database-er-diagram.md) | Database ER Diagram | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source, sorted by diagram type. |
| [`mermaid/project/deployment-architecture.md`](../mermaid/project/deployment-architecture.md) | Deployment Architecture | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source, sorted by diagram type. |
| [`mermaid/project/domain-model.md`](../mermaid/project/domain-model.md) | Domain Model | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source, sorted by diagram type. |
| [`mermaid/project/integration-architecture.md`](../mermaid/project/integration-architecture.md) | Integration Architecture | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source, sorted by diagram type. |
| [`mermaid/project/job-card-state-machine.md`](../mermaid/project/job-card-state-machine.md) | Job Card State Machine | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source, sorted by diagram type. |
| [`mermaid/project/org-chart.md`](../mermaid/project/org-chart.md) | Organization Chart | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source, sorted by diagram type. |
| [`mermaid/project/purchase-order-state-machine.md`](../mermaid/project/purchase-order-state-machine.md) | Purchase Order State Machine | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source, sorted by diagram type. |
| [`mermaid/project/rbac-overview.md`](../mermaid/project/rbac-overview.md) | RBAC Overview | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source, sorted by diagram type. |
| [`mermaid/project/README.md`](../mermaid/project/README.md) | Project Charts (Mermaid) | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source, sorted by diagram type. |
| [`mermaid/project/release-roadmap.md`](../mermaid/project/release-roadmap.md) | Release Roadmap | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source, sorted by diagram type. |
| [`mermaid/project/system-architecture.md`](../mermaid/project/system-architecture.md) | System Architecture | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source, sorted by diagram type. |
| [`mermaid/project/wbs.md`](../mermaid/project/wbs.md) | Work Breakdown Structure | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source, sorted by diagram type. |

### `docs/mermaid/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`mermaid/README.md`](../mermaid/README.md) | SALIS AUTO — Mermaid Diagram Library | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source, sorted by diagram type. |

### `docs/mermaid/user-experience/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`mermaid/user-experience/accountant.md`](../mermaid/user-experience/accountant.md) | Accountant — User Experience Journey | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source, sorted by diagram type. |
| [`mermaid/user-experience/branch-manager.md`](../mermaid/user-experience/branch-manager.md) | Branch Manager — User Experience Journey | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source, sorted by diagram type. |
| [`mermaid/user-experience/cross-role-touchpoints.md`](../mermaid/user-experience/cross-role-touchpoints.md) | Cross-Role Touchpoints — Moments of Truth | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source, sorted by diagram type. |
| [`mermaid/user-experience/customer.md`](../mermaid/user-experience/customer.md) | Customer — User Experience Journey | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source, sorted by diagram type. |
| [`mermaid/user-experience/owner-ceo.md`](../mermaid/user-experience/owner-ceo.md) | Owner / CEO — User Experience Journey | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source, sorted by diagram type. |
| [`mermaid/user-experience/qc-inspector.md`](../mermaid/user-experience/qc-inspector.md) | QC Inspector — User Experience Journey | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source, sorted by diagram type. |
| [`mermaid/user-experience/README.md`](../mermaid/user-experience/README.md) | User Experience Journey Maps | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source, sorted by diagram type. |
| [`mermaid/user-experience/service-advisor.md`](../mermaid/user-experience/service-advisor.md) | Service Advisor — User Experience Journey | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source, sorted by diagram type. |
| [`mermaid/user-experience/supplier.md`](../mermaid/user-experience/supplier.md) | Supplier — User Experience Journey | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source, sorted by diagram type. |
| [`mermaid/user-experience/technician.md`](../mermaid/user-experience/technician.md) | Technician — User Experience Journey | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source, sorted by diagram type. |

### `docs/mermaid/user-flows/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`mermaid/user-flows/diagnostic-report.md`](../mermaid/user-flows/diagnostic-report.md) | Diagnostic Report Workflow | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source; indexed from process flows. |
| [`mermaid/user-flows/estimate-approval.md`](../mermaid/user-flows/estimate-approval.md) | Estimate Approval Workflow | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source; indexed from process flows. |
| [`mermaid/user-flows/how-to-configure-branches.md`](../mermaid/user-flows/how-to-configure-branches.md) | How To: Configure Branches | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source; indexed from process flows. |
| [`mermaid/user-flows/how-to-customize-workflows.md`](../mermaid/user-flows/how-to-customize-workflows.md) | How To: Customize Workflows | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source; indexed from process flows. |
| [`mermaid/user-flows/how-to-generate-reports.md`](../mermaid/user-flows/how-to-generate-reports.md) | How To: Generate Reports | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source; indexed from process flows. |
| [`mermaid/user-flows/how-to-manage-inventory.md`](../mermaid/user-flows/how-to-manage-inventory.md) | How To: Manage Inventory | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source; indexed from process flows. |
| [`mermaid/user-flows/how-to-manage-users-roles.md`](../mermaid/user-flows/how-to-manage-users-roles.md) | How To: Manage Users & Roles | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source; indexed from process flows. |
| [`mermaid/user-flows/how-to-setup-integrations.md`](../mermaid/user-flows/how-to-setup-integrations.md) | How To: Setup Integrations | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source; indexed from process flows. |
| [`mermaid/user-flows/invoice-payment.md`](../mermaid/user-flows/invoice-payment.md) | Invoice & Payment Workflow | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source; indexed from process flows. |
| [`mermaid/user-flows/job-lifecycle.md`](../mermaid/user-flows/job-lifecycle.md) | Job Lifecycle Workflow | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source; indexed from process flows. |
| [`mermaid/user-flows/onboarding-flows.md`](../mermaid/user-flows/onboarding-flows.md) | Onboarding Flows | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source; indexed from process flows. |
| [`mermaid/user-flows/README.md`](../mermaid/user-flows/README.md) | User Flow Diagrams | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source; indexed from process flows. |

### `docs/mermaid/user-scenarios/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`mermaid/user-scenarios/journey-accountant.md`](../mermaid/user-scenarios/journey-accountant.md) | Accountant Journey | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source; indexed from scenarios. |
| [`mermaid/user-scenarios/journey-branch-manager.md`](../mermaid/user-scenarios/journey-branch-manager.md) | Branch Manager Journey | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source; indexed from scenarios. |
| [`mermaid/user-scenarios/journey-customer.md`](../mermaid/user-scenarios/journey-customer.md) | Customer Journey | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source; indexed from scenarios. |
| [`mermaid/user-scenarios/journey-owner-ceo.md`](../mermaid/user-scenarios/journey-owner-ceo.md) | Owner / CEO Journey | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source; indexed from scenarios. |
| [`mermaid/user-scenarios/journey-qc-inspector.md`](../mermaid/user-scenarios/journey-qc-inspector.md) | QC Inspector Journey | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source; indexed from scenarios. |
| [`mermaid/user-scenarios/journey-service-advisor.md`](../mermaid/user-scenarios/journey-service-advisor.md) | Service Advisor Journey | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source; indexed from scenarios. |
| [`mermaid/user-scenarios/journey-supplier.md`](../mermaid/user-scenarios/journey-supplier.md) | Supplier Journey | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source; indexed from scenarios. |
| [`mermaid/user-scenarios/journey-technician.md`](../mermaid/user-scenarios/journey-technician.md) | Technician Journey | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source; indexed from scenarios. |
| [`mermaid/user-scenarios/README.md`](../mermaid/user-scenarios/README.md) | User Scenario Diagrams | `MOVE` | `33_MASTER_DIAGRAM_LIBRARY` | Mermaid source; indexed from scenarios. |

### `docs/messaging/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`messaging/inbox-open-questions.md`](../messaging/inbox-open-questions.md) | Inbox — open questions (WhatsApp, SMS, templates) | `KEEP` | `22_PORTALS_CHANNELS` | Open questions for the call-center inbox (WhatsApp, SMS and e-mail providers, retention, consent) written where the Workshop Flow inbox stops short of a live channel; AGENTS.md keeps such questions in docs rather than code comments. Indexed from the portals and channels section. |

### `docs/orchestration/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`orchestration/AGENCY-AGENT-PLAN.md`](../orchestration/AGENCY-AGENT-PLAN.md) | The agent operating plan | `KEEP` | `04_PROJECT_MANAGEMENT` | Execution plan for the remediation backlog: agent guide, lane assignments, decision gates and the append-only run log. A living working record beside tasks/. |
| [`orchestration/AGENCY-AGENTS.md`](../orchestration/AGENCY-AGENTS.md) | Agency agents in SALIS AUTO | `KEEP` | `04_PROJECT_MANAGEMENT` | Execution plan for the remediation backlog: agent guide, lane assignments, decision gates and the append-only run log. A living working record beside tasks/. |
| [`orchestration/AGENT-GUIDE.md`](../orchestration/AGENT-GUIDE.md) | Agent guide — read this before you touch a file | `KEEP` | `04_PROJECT_MANAGEMENT` | Execution plan for the remediation backlog: agent guide, lane assignments, decision gates and the append-only run log. A living working record beside tasks/. |
| [`orchestration/ARCHITECTURE.md`](../orchestration/ARCHITECTURE.md) | SALIS Fleet — architecture | `MOVE` | `29_OPERATIONS_DEVOPS` | Documents how the fleet (tools/orchestrator/) coordinates contributors — an operations mechanism, not product architecture. |
| [`orchestration/ASSIGNMENTS.md`](../orchestration/ASSIGNMENTS.md) | Assignment matrix — 241 tasks | `KEEP` | `04_PROJECT_MANAGEMENT` | Execution plan for the remediation backlog: agent guide, lane assignments, decision gates and the append-only run log. A living working record beside tasks/. |
| [`orchestration/DECISION-GATES.md`](../orchestration/DECISION-GATES.md) | Decision gates — work no agent can close | `KEEP` | `04_PROJECT_MANAGEMENT` | Execution plan for the remediation backlog: agent guide, lane assignments, decision gates and the append-only run log. A living working record beside tasks/. |
| [`orchestration/EVALUATION.md`](../orchestration/EVALUATION.md) | SALIS AUTO — project evaluation for the fleet | `ARCHIVE` | `99_ARCHIVE` | A dated (2026-10-03) snapshot of the registries, used once to pick fleet work; point-in-time by nature. |
| [`orchestration/LANE-BRIEFS.md`](../orchestration/LANE-BRIEFS.md) | Lane briefs | `KEEP` | `04_PROJECT_MANAGEMENT` | Execution plan for the remediation backlog: agent guide, lane assignments, decision gates and the append-only run log. A living working record beside tasks/. |
| [`orchestration/PARKED.md`](../orchestration/PARKED.md) | SALIS Fleet — parked (2026-10-12) | `ARCHIVE` | `99_ARCHIVE` | Owner decision dated 2026-10-12 to park the fleet; a point-in-time record, not a living document. |
| [`orchestration/README.md`](../orchestration/README.md) | SALIS AUTO — backlog orchestration plan | `KEEP` | `04_PROJECT_MANAGEMENT` | Execution plan for the remediation backlog: agent guide, lane assignments, decision gates and the append-only run log. A living working record beside tasks/. |
| [`orchestration/RUN-LOG.md`](../orchestration/RUN-LOG.md) | Run log | `KEEP` | `04_PROJECT_MANAGEMENT` | Execution plan for the remediation backlog: agent guide, lane assignments, decision gates and the append-only run log. A living working record beside tasks/. |
| [`orchestration/S-04-CREDENTIAL-EXPOSURE-RUNBOOK.md`](../orchestration/S-04-CREDENTIAL-EXPOSURE-RUNBOOK.md) | S-04 — the committed database dump: purge and rotation runbook | `KEEP` | `19_SECURITY` | Purge-and-rotation runbook for the committed database dump (S-04); a security procedure awaiting the owner, indexed from the security section. |

### `docs/project-management/agile/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`project-management/agile/definition-of-done.md`](../project-management/agile/definition-of-done.md) | SALIS AUTO -- Definition of Done | `MOVE` | `06_AGILE_DELIVERY` | Backlog, epics, stories. |
| [`project-management/agile/epic-breakdown.md`](../project-management/agile/epic-breakdown.md) | SALIS AUTO -- Epic Breakdown | `MOVE` | `06_AGILE_DELIVERY` | Backlog, epics, stories. |
| [`project-management/agile/product-backlog.md`](../project-management/agile/product-backlog.md) | SALIS AUTO -- Product Backlog | `MOVE` | `06_AGILE_DELIVERY` | Backlog, epics, stories. |
| [`project-management/agile/sprint-template.md`](../project-management/agile/sprint-template.md) | SALIS AUTO -- Sprint Template | `MOVE` | `06_AGILE_DELIVERY` | Backlog, epics, stories. |
| [`project-management/agile/user-stories.md`](../project-management/agile/user-stories.md) | SALIS AUTO -- User Stories | `MOVE` | `06_AGILE_DELIVERY` | Backlog, epics, stories. |

### `docs/project-management/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`project-management/change-management.md`](../project-management/change-management.md) | SALIS AUTO -- Change Management Plan | `MOVE` | `04_PROJECT_MANAGEMENT` | Governance, change, procurement and resource management. |
| [`project-management/closure-report.md`](../project-management/closure-report.md) | SALIS AUTO -- Project Closure Report Template | `MOVE` | `03_PRINCE2_GOVERNANCE` | Closing a project (PRINCE2 CP). |
| [`project-management/governance-framework.md`](../project-management/governance-framework.md) | SALIS AUTO -- Governance Framework | `MOVE` | `04_PROJECT_MANAGEMENT` | Governance, change, procurement and resource management. |
| [`project-management/lessons-learned.md`](../project-management/lessons-learned.md) | SALIS AUTO -- Lessons Learned Register | `MOVE` | `03_PRINCE2_GOVERNANCE` | Lessons log. |
| [`project-management/procurement-management.md`](../project-management/procurement-management.md) | SALIS AUTO -- Procurement Management Plan | `MOVE` | `04_PROJECT_MANAGEMENT` | Governance, change, procurement and resource management. |
| [`project-management/resource-management.md`](../project-management/resource-management.md) | SALIS AUTO -- Resource Management Plan | `MOVE` | `04_PROJECT_MANAGEMENT` | Governance, change, procurement and resource management. |

### `docs/project-management/planning/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`project-management/planning/capacity-rollback-plan.md`](../project-management/planning/capacity-rollback-plan.md) | SALIS AUTO -- Capacity & Rollback Plan | `MOVE` | `05_PLANNING` | Release, deployment, migration and training plans. |
| [`project-management/planning/customer-success-plan.md`](../project-management/planning/customer-success-plan.md) | SALIS AUTO -- Customer Success Plan | `MOVE` | `25_SALES_MARKETING_CUSTOMER_SUCCESS` | Customer success. |
| [`project-management/planning/deployment-plan.md`](../project-management/planning/deployment-plan.md) | SALIS AUTO -- Deployment Plan | `MOVE` | `05_PLANNING` | Release, deployment, migration and training plans. |
| [`project-management/planning/go-to-market-plan.md`](../project-management/planning/go-to-market-plan.md) | SALIS AUTO -- Go-to-Market Plan | `MOVE` | `05_PLANNING` | Release, deployment, migration and training plans. |
| [`project-management/planning/migration-plan.md`](../project-management/planning/migration-plan.md) | SALIS AUTO -- Migration Plan | `MOVE` | `05_PLANNING` | Release, deployment, migration and training plans. |
| [`project-management/planning/release-plan.md`](../project-management/planning/release-plan.md) | SALIS AUTO -- Release Plan | `MOVE` | `05_PLANNING` | Release, deployment, migration and training plans. |
| [`project-management/planning/test-plan.md`](../project-management/planning/test-plan.md) | SALIS AUTO -- Test Plan | `MOVE` | `05_PLANNING` | Release, deployment, migration and training plans. |
| [`project-management/planning/training-rollout-plan.md`](../project-management/planning/training-rollout-plan.md) | SALIS AUTO -- Training Rollout Plan | `MOVE` | `05_PLANNING` | Release, deployment, migration and training plans. |

### `docs/project-management/pmp/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`project-management/pmp/communication-plan.md`](../project-management/pmp/communication-plan.md) | SALIS AUTO -- Communication Plan | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/00_GOVERNANCE/DECISION_AUTHORITY.md`](../project-management/pmp/New%20folder/00_GOVERNANCE/DECISION_AUTHORITY.md) | Decision Authority Matrix | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/00_GOVERNANCE/DOCUMENT_CONTROL.md`](../project-management/pmp/New%20folder/00_GOVERNANCE/DOCUMENT_CONTROL.md) | Document Control Policy | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/00_GOVERNANCE/GOVERNANCE_MODEL.md`](../project-management/pmp/New%20folder/00_GOVERNANCE/GOVERNANCE_MODEL.md) | Governance Model | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/00_GOVERNANCE/OBJECTIVES_OKRS.md`](../project-management/pmp/New%20folder/00_GOVERNANCE/OBJECTIVES_OKRS.md) | Objectives & Key Results (OKRs) | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/00_GOVERNANCE/PROJECT_CHARTER.md`](../project-management/pmp/New%20folder/00_GOVERNANCE/PROJECT_CHARTER.md) | Project Charter | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/00_GOVERNANCE/PROJECT_VISION.md`](../project-management/pmp/New%20folder/00_GOVERNANCE/PROJECT_VISION.md) | Project Vision | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/00_GOVERNANCE/SUCCESS_CRITERIA.md`](../project-management/pmp/New%20folder/00_GOVERNANCE/SUCCESS_CRITERIA.md) | Success Criteria | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/01_SCOPE/ASSUMPTIONS.md`](../project-management/pmp/New%20folder/01_SCOPE/ASSUMPTIONS.md) | Assumptions | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/01_SCOPE/CONSTRAINTS.md`](../project-management/pmp/New%20folder/01_SCOPE/CONSTRAINTS.md) | Constraints | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/01_SCOPE/DELIVERABLES.md`](../project-management/pmp/New%20folder/01_SCOPE/DELIVERABLES.md) | Deliverables | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/01_SCOPE/IN_SCOPE.md`](../project-management/pmp/New%20folder/01_SCOPE/IN_SCOPE.md) | In Scope | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/01_SCOPE/OUT_OF_SCOPE.md`](../project-management/pmp/New%20folder/01_SCOPE/OUT_OF_SCOPE.md) | Out of Scope | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/01_SCOPE/PROJECT_SCOPE.md`](../project-management/pmp/New%20folder/01_SCOPE/PROJECT_SCOPE.md) | Project Scope Statement | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/01_SCOPE/REQUIREMENTS_TRACEABILITY.md`](../project-management/pmp/New%20folder/01_SCOPE/REQUIREMENTS_TRACEABILITY.md) | Requirements Traceability Matrix | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/02_PLANNING/CRITICAL_PATH.md`](../project-management/pmp/New%20folder/02_PLANNING/CRITICAL_PATH.md) | Critical Path | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/02_PLANNING/DEPENDENCY_PLAN.md`](../project-management/pmp/New%20folder/02_PLANNING/DEPENDENCY_PLAN.md) | Dependency Plan | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/02_PLANNING/MASTER_PROJECT_PLAN.md`](../project-management/pmp/New%20folder/02_PLANNING/MASTER_PROJECT_PLAN.md) | Master Project Plan | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/02_PLANNING/MILESTONES.md`](../project-management/pmp/New%20folder/02_PLANNING/MILESTONES.md) | Milestones | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/02_PLANNING/PRODUCTION_READINESS_PLAN.md`](../project-management/pmp/New%20folder/02_PLANNING/PRODUCTION_READINESS_PLAN.md) | Production Readiness Plan | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/02_PLANNING/RELEASE_PLAN.md`](../project-management/pmp/New%20folder/02_PLANNING/RELEASE_PLAN.md) | Release Plan | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/02_PLANNING/ROADMAP.md`](../project-management/pmp/New%20folder/02_PLANNING/ROADMAP.md) | Roadmap | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/02_PLANNING/WORK_BREAKDOWN_STRUCTURE.md`](../project-management/pmp/New%20folder/02_PLANNING/WORK_BREAKDOWN_STRUCTURE.md) | Work Breakdown Structure (WBS) | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/03_SPRINTS/BACKLOG.md`](../project-management/pmp/New%20folder/03_SPRINTS/BACKLOG.md) | Product/Engineering Backlog | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/03_SPRINTS/CURRENT_SPRINT.md`](../project-management/pmp/New%20folder/03_SPRINTS/CURRENT_SPRINT.md) | Current Sprint | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/03_SPRINTS/SPRINT_001/RETROSPECTIVE.md`](../project-management/pmp/New%20folder/03_SPRINTS/SPRINT_001/RETROSPECTIVE.md) | Sprint 001 — Retrospective | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/03_SPRINTS/SPRINT_001/REVIEW.md`](../project-management/pmp/New%20folder/03_SPRINTS/SPRINT_001/REVIEW.md) | Sprint 001 — Review | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/03_SPRINTS/SPRINT_001/SPRINT_PLAN.md`](../project-management/pmp/New%20folder/03_SPRINTS/SPRINT_001/SPRINT_PLAN.md) | Sprint 001 — Plan | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/03_SPRINTS/SPRINT_001/TASKS.md`](../project-management/pmp/New%20folder/03_SPRINTS/SPRINT_001/TASKS.md) | Sprint 001 — Tasks | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/03_SPRINTS/SPRINT_MASTER_PLAN.md`](../project-management/pmp/New%20folder/03_SPRINTS/SPRINT_MASTER_PLAN.md) | Sprint Master Plan | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/04_WORKSTREAMS/ACCOUNTING_FINANCE.md`](../project-management/pmp/New%20folder/04_WORKSTREAMS/ACCOUNTING_FINANCE.md) | Accounting & Finance | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/04_WORKSTREAMS/AI_AUTOMATION.md`](../project-management/pmp/New%20folder/04_WORKSTREAMS/AI_AUTOMATION.md) | AI & Automation (SAHEL) | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/04_WORKSTREAMS/ARABIC_RTL.md`](../project-management/pmp/New%20folder/04_WORKSTREAMS/ARABIC_RTL.md) | Arabic / RTL | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/04_WORKSTREAMS/CRM_CUSTOMERS.md`](../project-management/pmp/New%20folder/04_WORKSTREAMS/CRM_CUSTOMERS.md) | CRM & Customers | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/04_WORKSTREAMS/DOCUMENTATION.md`](../project-management/pmp/New%20folder/04_WORKSTREAMS/DOCUMENTATION.md) | Documentation | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/04_WORKSTREAMS/FLEET_INSURANCE_LOANS.md`](../project-management/pmp/New%20folder/04_WORKSTREAMS/FLEET_INSURANCE_LOANS.md) | Fleet, Insurance & Loans | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/04_WORKSTREAMS/FOUNDATION.md`](../project-management/pmp/New%20folder/04_WORKSTREAMS/FOUNDATION.md) | Foundation | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/04_WORKSTREAMS/HR_PAYROLL.md`](../project-management/pmp/New%20folder/04_WORKSTREAMS/HR_PAYROLL.md) | HR & Payroll | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/04_WORKSTREAMS/MOBILE.md`](../project-management/pmp/New%20folder/04_WORKSTREAMS/MOBILE.md) | Mobile | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/04_WORKSTREAMS/PARTS_INVENTORY.md`](../project-management/pmp/New%20folder/04_WORKSTREAMS/PARTS_INVENTORY.md) | Parts & Inventory | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/04_WORKSTREAMS/PORTALS.md`](../project-management/pmp/New%20folder/04_WORKSTREAMS/PORTALS.md) | Portals | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/04_WORKSTREAMS/PROCUREMENT.md`](../project-management/pmp/New%20folder/04_WORKSTREAMS/PROCUREMENT.md) | Procurement | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/04_WORKSTREAMS/SECURITY.md`](../project-management/pmp/New%20folder/04_WORKSTREAMS/SECURITY.md) | Security | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/04_WORKSTREAMS/TESTING_QA.md`](../project-management/pmp/New%20folder/04_WORKSTREAMS/TESTING_QA.md) | Testing & QA | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/04_WORKSTREAMS/WEBSITE.md`](../project-management/pmp/New%20folder/04_WORKSTREAMS/WEBSITE.md) | Website | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/04_WORKSTREAMS/WORKSHOP_MINI_ERP.md`](../project-management/pmp/New%20folder/04_WORKSTREAMS/WORKSHOP_MINI_ERP.md) | Workshop / Mini-ERP | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/04_WORKSTREAMS/WORKSTREAM_REGISTER.md`](../project-management/pmp/New%20folder/04_WORKSTREAMS/WORKSTREAM_REGISTER.md) | Workstream Register | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/05_TASK_MANAGEMENT/ACTIVE_TASKS.md`](../project-management/pmp/New%20folder/05_TASK_MANAGEMENT/ACTIVE_TASKS.md) | Active Tasks | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/05_TASK_MANAGEMENT/BLOCKED_TASKS.md`](../project-management/pmp/New%20folder/05_TASK_MANAGEMENT/BLOCKED_TASKS.md) | Blocked Tasks | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/05_TASK_MANAGEMENT/COMPLETED_TASKS.md`](../project-management/pmp/New%20folder/05_TASK_MANAGEMENT/COMPLETED_TASKS.md) | Completed Tasks | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/05_TASK_MANAGEMENT/MASTER_TASK_REGISTER.md`](../project-management/pmp/New%20folder/05_TASK_MANAGEMENT/MASTER_TASK_REGISTER.md) | Master Task Register | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/05_TASK_MANAGEMENT/READY_QUEUE.md`](../project-management/pmp/New%20folder/05_TASK_MANAGEMENT/READY_QUEUE.md) | Ready Queue | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/05_TASK_MANAGEMENT/TASK_DEPENDENCIES.md`](../project-management/pmp/New%20folder/05_TASK_MANAGEMENT/TASK_DEPENDENCIES.md) | Task Dependencies | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/05_TASK_MANAGEMENT/TASK_PRIORITIES.md`](../project-management/pmp/New%20folder/05_TASK_MANAGEMENT/TASK_PRIORITIES.md) | Task Priorities | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/06_TEAM/AGENT_OWNERSHIP.md`](../project-management/pmp/New%20folder/06_TEAM/AGENT_OWNERSHIP.md) | AI Agent Ownership | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/06_TEAM/CAPACITY_PLAN.md`](../project-management/pmp/New%20folder/06_TEAM/CAPACITY_PLAN.md) | Capacity Plan | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/06_TEAM/COMMUNICATION_PLAN.md`](../project-management/pmp/New%20folder/06_TEAM/COMMUNICATION_PLAN.md) | Communication Plan | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/06_TEAM/ORGANIZATION_CHART.md`](../project-management/pmp/New%20folder/06_TEAM/ORGANIZATION_CHART.md) | Organization Chart | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/06_TEAM/RACI_MATRIX.md`](../project-management/pmp/New%20folder/06_TEAM/RACI_MATRIX.md) | RACI Matrix | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/06_TEAM/RESOURCE_PLAN.md`](../project-management/pmp/New%20folder/06_TEAM/RESOURCE_PLAN.md) | Resource Plan | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/06_TEAM/ROLES_RESPONSIBILITIES.md`](../project-management/pmp/New%20folder/06_TEAM/ROLES_RESPONSIBILITIES.md) | Roles & Responsibilities | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/06_TEAM/TEAM_STRUCTURE.md`](../project-management/pmp/New%20folder/06_TEAM/TEAM_STRUCTURE.md) | Team Structure | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/07_RISK_ISSUES/BLOCKER_REGISTER.md`](../project-management/pmp/New%20folder/07_RISK_ISSUES/BLOCKER_REGISTER.md) | Blocker Register | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/07_RISK_ISSUES/DEPENDENCY_REGISTER.md`](../project-management/pmp/New%20folder/07_RISK_ISSUES/DEPENDENCY_REGISTER.md) | Dependency Register (Risk View) | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/07_RISK_ISSUES/ESCALATION_MATRIX.md`](../project-management/pmp/New%20folder/07_RISK_ISSUES/ESCALATION_MATRIX.md) | Escalation Matrix | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/07_RISK_ISSUES/ISSUE_REGISTER.md`](../project-management/pmp/New%20folder/07_RISK_ISSUES/ISSUE_REGISTER.md) | Issue Register | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/07_RISK_ISSUES/MITIGATION_PLAN.md`](../project-management/pmp/New%20folder/07_RISK_ISSUES/MITIGATION_PLAN.md) | Mitigation Plan | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/07_RISK_ISSUES/RISK_REGISTER.md`](../project-management/pmp/New%20folder/07_RISK_ISSUES/RISK_REGISTER.md) | Risk Register | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/08_CHANGE_DECISIONS/APPROVAL_LOG.md`](../project-management/pmp/New%20folder/08_CHANGE_DECISIONS/APPROVAL_LOG.md) | Approval Log | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/08_CHANGE_DECISIONS/ASSUMPTION_LOG.md`](../project-management/pmp/New%20folder/08_CHANGE_DECISIONS/ASSUMPTION_LOG.md) | Assumption Log (Change Context) | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/08_CHANGE_DECISIONS/CHANGE_REGISTER.md`](../project-management/pmp/New%20folder/08_CHANGE_DECISIONS/CHANGE_REGISTER.md) | Change Register | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/08_CHANGE_DECISIONS/DECISION_LOG.md`](../project-management/pmp/New%20folder/08_CHANGE_DECISIONS/DECISION_LOG.md) | Decision Log | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/08_CHANGE_DECISIONS/SCOPE_CHANGE_LOG.md`](../project-management/pmp/New%20folder/08_CHANGE_DECISIONS/SCOPE_CHANGE_LOG.md) | Scope Change Log | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/09_QUALITY/ACCEPTANCE_CRITERIA.md`](../project-management/pmp/New%20folder/09_QUALITY/ACCEPTANCE_CRITERIA.md) | Acceptance Criteria (Template) | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/09_QUALITY/DEFINITION_OF_DONE.md`](../project-management/pmp/New%20folder/09_QUALITY/DEFINITION_OF_DONE.md) | Definition of Done | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/09_QUALITY/DEFINITION_OF_READY.md`](../project-management/pmp/New%20folder/09_QUALITY/DEFINITION_OF_READY.md) | Definition of Ready | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/09_QUALITY/PRODUCTION_CERTIFICATION.md`](../project-management/pmp/New%20folder/09_QUALITY/PRODUCTION_CERTIFICATION.md) | Production Certification | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/09_QUALITY/QA_PLAN.md`](../project-management/pmp/New%20folder/09_QUALITY/QA_PLAN.md) | QA Plan | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/09_QUALITY/QUALITY_MANAGEMENT_PLAN.md`](../project-management/pmp/New%20folder/09_QUALITY/QUALITY_MANAGEMENT_PLAN.md) | Quality Management Plan | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/09_QUALITY/RELEASE_GATES.md`](../project-management/pmp/New%20folder/09_QUALITY/RELEASE_GATES.md) | Release Gates | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/10_STATUS_REPORTING/CURRENT_STATUS.md`](../project-management/pmp/New%20folder/10_STATUS_REPORTING/CURRENT_STATUS.md) | Current Status | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/10_STATUS_REPORTING/EXECUTIVE_SUMMARY.md`](../project-management/pmp/New%20folder/10_STATUS_REPORTING/EXECUTIVE_SUMMARY.md) | Executive Summary | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/10_STATUS_REPORTING/MILESTONE_STATUS.md`](../project-management/pmp/New%20folder/10_STATUS_REPORTING/MILESTONE_STATUS.md) | Milestone Status | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/10_STATUS_REPORTING/PROJECT_DASHBOARD.md`](../project-management/pmp/New%20folder/10_STATUS_REPORTING/PROJECT_DASHBOARD.md) | Project Dashboard | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/10_STATUS_REPORTING/WEEKLY_STATUS.md`](../project-management/pmp/New%20folder/10_STATUS_REPORTING/WEEKLY_STATUS.md) | Weekly Status Report (Template) | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/10_STATUS_REPORTING/WORKSTREAM_STATUS.md`](../project-management/pmp/New%20folder/10_STATUS_REPORTING/WORKSTREAM_STATUS.md) | Workstream Status | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/11_MEETINGS/ACTION_ITEMS.md`](../project-management/pmp/New%20folder/11_MEETINGS/ACTION_ITEMS.md) | Action Items | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/11_MEETINGS/MEETING_REGISTER.md`](../project-management/pmp/New%20folder/11_MEETINGS/MEETING_REGISTER.md) | Meeting Register | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/12_BUDGET_RESOURCES/BUDGET_VS_ACTUAL.md`](../project-management/pmp/New%20folder/12_BUDGET_RESOURCES/BUDGET_VS_ACTUAL.md) | Budget vs Actual | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/12_BUDGET_RESOURCES/INFRASTRUCTURE_COSTS.md`](../project-management/pmp/New%20folder/12_BUDGET_RESOURCES/INFRASTRUCTURE_COSTS.md) | Infrastructure Costs | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/12_BUDGET_RESOURCES/MARKETING_BUDGET.md`](../project-management/pmp/New%20folder/12_BUDGET_RESOURCES/MARKETING_BUDGET.md) | Marketing Budget | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/12_BUDGET_RESOURCES/PROJECT_BUDGET.md`](../project-management/pmp/New%20folder/12_BUDGET_RESOURCES/PROJECT_BUDGET.md) | Project Budget | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/12_BUDGET_RESOURCES/RESOURCE_COSTS.md`](../project-management/pmp/New%20folder/12_BUDGET_RESOURCES/RESOURCE_COSTS.md) | Resource Costs | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/12_BUDGET_RESOURCES/STAFF_BUDGET.md`](../project-management/pmp/New%20folder/12_BUDGET_RESOURCES/STAFF_BUDGET.md) | Staff Budget | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/12_BUDGET_RESOURCES/VENDOR_COSTS.md`](../project-management/pmp/New%20folder/12_BUDGET_RESOURCES/VENDOR_COSTS.md) | Vendor Costs | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/13_VENDORS_STAKEHOLDERS/APPROVAL_MATRIX.md`](../project-management/pmp/New%20folder/13_VENDORS_STAKEHOLDERS/APPROVAL_MATRIX.md) | Approval Matrix | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/13_VENDORS_STAKEHOLDERS/COMMUNICATION_MATRIX.md`](../project-management/pmp/New%20folder/13_VENDORS_STAKEHOLDERS/COMMUNICATION_MATRIX.md) | Communication Matrix | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/13_VENDORS_STAKEHOLDERS/PARTNER_REGISTER.md`](../project-management/pmp/New%20folder/13_VENDORS_STAKEHOLDERS/PARTNER_REGISTER.md) | Partner Register | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/13_VENDORS_STAKEHOLDERS/STAKEHOLDER_MAP.md`](../project-management/pmp/New%20folder/13_VENDORS_STAKEHOLDERS/STAKEHOLDER_MAP.md) | Stakeholder Map | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/13_VENDORS_STAKEHOLDERS/STAKEHOLDER_REGISTER.md`](../project-management/pmp/New%20folder/13_VENDORS_STAKEHOLDERS/STAKEHOLDER_REGISTER.md) | Stakeholder Register | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/13_VENDORS_STAKEHOLDERS/VENDOR_REGISTER.md`](../project-management/pmp/New%20folder/13_VENDORS_STAKEHOLDERS/VENDOR_REGISTER.md) | Vendor Register | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/14_RELEASES/GO_NO_GO.md`](../project-management/pmp/New%20folder/14_RELEASES/GO_NO_GO.md) | Go / No-Go Decision Record | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/14_RELEASES/RELEASE_CHECKLIST.md`](../project-management/pmp/New%20folder/14_RELEASES/RELEASE_CHECKLIST.md) | Release Checklist | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/14_RELEASES/RELEASE_REGISTER.md`](../project-management/pmp/New%20folder/14_RELEASES/RELEASE_REGISTER.md) | Release Register | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/14_RELEASES/RELEASE_ROADMAP.md`](../project-management/pmp/New%20folder/14_RELEASES/RELEASE_ROADMAP.md) | Release Roadmap | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/15_KPI_METRICS/BUSINESS_VALUE.md`](../project-management/pmp/New%20folder/15_KPI_METRICS/BUSINESS_VALUE.md) | Business Value Metrics | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/15_KPI_METRICS/DEFECT_METRICS.md`](../project-management/pmp/New%20folder/15_KPI_METRICS/DEFECT_METRICS.md) | Defect Metrics | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/15_KPI_METRICS/DELIVERY_METRICS.md`](../project-management/pmp/New%20folder/15_KPI_METRICS/DELIVERY_METRICS.md) | Delivery Metrics | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/15_KPI_METRICS/KPI_REGISTER.md`](../project-management/pmp/New%20folder/15_KPI_METRICS/KPI_REGISTER.md) | KPI Register | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/15_KPI_METRICS/PRODUCTION_READINESS.md`](../project-management/pmp/New%20folder/15_KPI_METRICS/PRODUCTION_READINESS.md) | Production Readiness Metrics | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/15_KPI_METRICS/QUALITY_METRICS.md`](../project-management/pmp/New%20folder/15_KPI_METRICS/QUALITY_METRICS.md) | Quality Metrics | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/15_KPI_METRICS/VELOCITY.md`](../project-management/pmp/New%20folder/15_KPI_METRICS/VELOCITY.md) | Velocity | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/16_CLOSURE/FINAL_ACCEPTANCE.md`](../project-management/pmp/New%20folder/16_CLOSURE/FINAL_ACCEPTANCE.md) | Final Acceptance | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/16_CLOSURE/FINAL_PROJECT_REPORT.md`](../project-management/pmp/New%20folder/16_CLOSURE/FINAL_PROJECT_REPORT.md) | Final Project Report | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/16_CLOSURE/HANDOVER_PLAN.md`](../project-management/pmp/New%20folder/16_CLOSURE/HANDOVER_PLAN.md) | Handover Plan | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/16_CLOSURE/LESSONS_LEARNED.md`](../project-management/pmp/New%20folder/16_CLOSURE/LESSONS_LEARNED.md) | Lessons Learned | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/16_CLOSURE/POST_IMPLEMENTATION_REVIEW.md`](../project-management/pmp/New%20folder/16_CLOSURE/POST_IMPLEMENTATION_REVIEW.md) | Post-Implementation Review | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/New folder/16_CLOSURE/PROJECT_CLOSURE_PLAN.md`](../project-management/pmp/New%20folder/16_CLOSURE/PROJECT_CLOSURE_PLAN.md) | Project Closure Plan | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/project-charter.md`](../project-management/pmp/project-charter.md) | SALIS AUTO -- Project Charter | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/risk-register.md`](../project-management/pmp/risk-register.md) | SALIS AUTO -- Risk Register | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/schedule-management.md`](../project-management/pmp/schedule-management.md) | SALIS AUTO -- Schedule Management Plan | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/scope-statement.md`](../project-management/pmp/scope-statement.md) | SALIS AUTO -- Scope Statement | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/stakeholder-register.md`](../project-management/pmp/stakeholder-register.md) | SALIS AUTO -- Stakeholder Register | `MOVE` | `04_PROJECT_MANAGEMENT` | PMP plans and registers. |
| [`project-management/pmp/wbs.md`](../project-management/pmp/wbs.md) | SALIS AUTO -- Work Breakdown Structure | `MOVE` | `05_PLANNING` | Work breakdown structure. |

### `docs/project-management/prince2/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`project-management/prince2/business-case.md`](../project-management/prince2/business-case.md) | SALIS AUTO -- Business Case | `MOVE` | `03_PRINCE2_GOVERNANCE` | PRINCE2 products. |
| [`project-management/prince2/product-descriptions.md`](../project-management/prince2/product-descriptions.md) | SALIS AUTO -- Product Descriptions | `MOVE` | `03_PRINCE2_GOVERNANCE` | PRINCE2 products. |
| [`project-management/prince2/project-initiation-document.md`](../project-management/prince2/project-initiation-document.md) | SALIS AUTO -- Project Initiation Document (PID) | `MOVE` | `03_PRINCE2_GOVERNANCE` | PRINCE2 products. |
| [`project-management/prince2/quality-register.md`](../project-management/prince2/quality-register.md) | SALIS AUTO -- Quality Register | `MOVE` | `03_PRINCE2_GOVERNANCE` | PRINCE2 products. |
| [`project-management/prince2/stage-plans.md`](../project-management/prince2/stage-plans.md) | SALIS AUTO -- Stage Plans | `MOVE` | `03_PRINCE2_GOVERNANCE` | PRINCE2 products. |

### `docs/release/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`release/RELEASE_PLAN.md`](../release/RELEASE_PLAN.md) | Release plan — backup, rollback, first-24h monitoring and alerts | `KEEP` | `30_RELEASE_CERTIFICATION` | Authored release plan for backup, rollback, first-24h monitoring and alerts; links to docs/29_OPERATIONS_DEVOPS and deploy/stack, indexed from release certification. |

### `docs/requirements/functional/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`requirements/functional/admin-portals.md`](../requirements/functional/admin-portals.md) | Administration & Portals — Functional Requirements | `MOVE` | `09_SYSTEM_ANALYSIS` | Functional and non-functional requirements; cross-linked from the generated catalogue. |
| [`requirements/functional/ai-platform.md`](../requirements/functional/ai-platform.md) | AI Platform — Functional Requirements | `MOVE` | `09_SYSTEM_ANALYSIS` | Functional and non-functional requirements; cross-linked from the generated catalogue. |
| [`requirements/functional/crm-marketing.md`](../requirements/functional/crm-marketing.md) | CRM & Marketing — Functional Requirements | `MOVE` | `09_SYSTEM_ANALYSIS` | Functional and non-functional requirements; cross-linked from the generated catalogue. |
| [`requirements/functional/finance-accounting.md`](../requirements/functional/finance-accounting.md) | Finance & Accounting — Functional Requirements | `MOVE` | `09_SYSTEM_ANALYSIS` | Functional and non-functional requirements; cross-linked from the generated catalogue. |
| [`requirements/functional/hr-team.md`](../requirements/functional/hr-team.md) | HR & Team — Functional Requirements | `MOVE` | `09_SYSTEM_ANALYSIS` | Functional and non-functional requirements; cross-linked from the generated catalogue. |
| [`requirements/functional/inventory-procurement.md`](../requirements/functional/inventory-procurement.md) | Inventory & Procurement — Functional Requirements | `MOVE` | `09_SYSTEM_ANALYSIS` | Functional and non-functional requirements; cross-linked from the generated catalogue. |
| [`requirements/functional/registry.md`](../requirements/functional/registry.md) | Registry — Functional Requirements | `MOVE` | `09_SYSTEM_ANALYSIS` | Functional and non-functional requirements; cross-linked from the generated catalogue. |
| [`requirements/functional/workshop-operations.md`](../requirements/functional/workshop-operations.md) | Workshop Operations — Functional Requirements | `MOVE` | `09_SYSTEM_ANALYSIS` | Functional and non-functional requirements; cross-linked from the generated catalogue. |

### `docs/requirements/non-functional/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`requirements/non-functional/accessibility.md`](../requirements/non-functional/accessibility.md) | Accessibility — Non-Functional Requirements | `MOVE` | `09_SYSTEM_ANALYSIS` | Functional and non-functional requirements; cross-linked from the generated catalogue. |
| [`requirements/non-functional/compliance.md`](../requirements/non-functional/compliance.md) | Compliance — Non-Functional Requirements | `MOVE` | `09_SYSTEM_ANALYSIS` | Functional and non-functional requirements; cross-linked from the generated catalogue. |
| [`requirements/non-functional/localization.md`](../requirements/non-functional/localization.md) | Localization — Non-Functional Requirements | `MOVE` | `09_SYSTEM_ANALYSIS` | Functional and non-functional requirements; cross-linked from the generated catalogue. |
| [`requirements/non-functional/performance.md`](../requirements/non-functional/performance.md) | Performance — Non-Functional Requirements | `MOVE` | `09_SYSTEM_ANALYSIS` | Functional and non-functional requirements; cross-linked from the generated catalogue. |
| [`requirements/non-functional/reliability.md`](../requirements/non-functional/reliability.md) | Reliability — Non-Functional Requirements | `MOVE` | `09_SYSTEM_ANALYSIS` | Functional and non-functional requirements; cross-linked from the generated catalogue. |
| [`requirements/non-functional/scalability.md`](../requirements/non-functional/scalability.md) | Scalability — Non-Functional Requirements | `MOVE` | `09_SYSTEM_ANALYSIS` | Functional and non-functional requirements; cross-linked from the generated catalogue. |
| [`requirements/non-functional/security.md`](../requirements/non-functional/security.md) | Security — Non-Functional Requirements | `MOVE` | `09_SYSTEM_ANALYSIS` | Functional and non-functional requirements; cross-linked from the generated catalogue. |
| [`requirements/non-functional/usability.md`](../requirements/non-functional/usability.md) | Usability — Non-Functional Requirements | `MOVE` | `09_SYSTEM_ANALYSIS` | Functional and non-functional requirements; cross-linked from the generated catalogue. |

### `docs/requirements/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`requirements/prd.md`](../requirements/prd.md) | SALIS AUTO -- Product Requirements Document (PRD) | `MOVE` | `08_PRODUCT` | Product requirements. |
| [`requirements/srs.md`](../requirements/srs.md) | SALIS AUTO — Software Requirements Specification (SRS) | `MOVE` | `09_SYSTEM_ANALYSIS` | Functional and non-functional requirements; cross-linked from the generated catalogue. |
| [`requirements/technician-knowledge-library.md`](../requirements/technician-knowledge-library.md) | SALIS AUTO — Technician Knowledge Base and Library | `MOVE` | `08_PRODUCT` | Product requirement for one capability. |

### `docs/research/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`research/image-to-code-skill-research.md`](../research/image-to-code-skill-research.md) | Image-to-Code Skill Research | `ARCHIVE` | `99_ARCHIVE` | Tooling research, not product documentation. |

### `docs/salis/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`salis/AUTHZ_MATRIX.md`](../salis/AUTHZ_MATRIX.md) | Authorization matrix over routes — recorded result (P7 readiness, V5-25) | `KEEP` | `04_PROJECT_MANAGEMENT` | V5 task-programme working records (discovery findings, the human-action list); the task briefs write to these paths by name. |
| [`salis/BACKUP_RESTORE_DRILL.json`](../salis/BACKUP_RESTORE_DRILL.json) | BACKUP_RESTORE_DRILL.json | `KEEP` | `04_PROJECT_MANAGEMENT` | V5 task-programme working records (discovery findings, the human-action list); the task briefs write to these paths by name. |
| [`salis/DECISIONS.md`](../salis/DECISIONS.md) | SALIS decisions | `KEEP` | `04_PROJECT_MANAGEMENT` | V5 task-programme working records (discovery findings, the human-action list); the task briefs write to these paths by name. |
| [`salis/DEPLOYMENT_PROCEDURE.md`](../salis/DEPLOYMENT_PROCEDURE.md) | Deployment procedure — recorded result (P7 readiness, V5-25) | `KEEP` | `04_PROJECT_MANAGEMENT` | V5 task-programme working records (discovery findings, the human-action list); the task briefs write to these paths by name. |
| [`salis/DISCOVERY.md`](../salis/DISCOVERY.md) | Discovery — security gate re-check (V5-00, checklist P0-01 step 0) | `KEEP` | `04_PROJECT_MANAGEMENT` | V5 task-programme working records (discovery findings, the human-action list); the task briefs write to these paths by name. |
| [`salis/HUMAN_ACTIONS.md`](../salis/HUMAN_ACTIONS.md) | Human actions — security gate re-check (V5-00) | `KEEP` | `04_PROJECT_MANAGEMENT` | V5 task-programme working records (discovery findings, the human-action list); the task briefs write to these paths by name. |
| [`salis/LOAD_TEST.json`](../salis/LOAD_TEST.json) | LOAD_TEST.json | `KEEP` | `04_PROJECT_MANAGEMENT` | V5 task-programme working records (discovery findings, the human-action list); the task briefs write to these paths by name. |
| [`salis/MIGRATION_CHECKS.md`](../salis/MIGRATION_CHECKS.md) | Migration checks — recorded result (P7 readiness, V5-25) | `KEEP` | `04_PROJECT_MANAGEMENT` | V5 task-programme working records (discovery findings, the human-action list); the task briefs write to these paths by name. |
| [`salis/MONITORING_ALERTS.md`](../salis/MONITORING_ALERTS.md) | Monitoring and alert list — recorded result (P7 readiness, V5-25) | `KEEP` | `04_PROJECT_MANAGEMENT` | V5 task-programme working records (discovery findings, the human-action list); the task briefs write to these paths by name. |
| [`salis/PERFORMANCE.md`](../salis/PERFORMANCE.md) | Performance runs — recorded results | `KEEP` | `04_PROJECT_MANAGEMENT` | V5 task-programme working records (discovery findings, the human-action list); the task briefs write to these paths by name. |
| [`salis/README.md`](../salis/README.md) | Readiness checks (V5-25, items P7-02..P7-10) | `KEEP` | `04_PROJECT_MANAGEMENT` | V5 task-programme working records (discovery findings, the human-action list); the task briefs write to these paths by name. |
| [`salis/RELEASE_APPROVAL_CHECKLIST.md`](../salis/RELEASE_APPROVAL_CHECKLIST.md) | Release approval checklist (P7 readiness, V5-25) | `KEEP` | `04_PROJECT_MANAGEMENT` | V5 task-programme working records (discovery findings, the human-action list); the task briefs write to these paths by name. |
| [`salis/RLS_COVERAGE.json`](../salis/RLS_COVERAGE.json) | RLS_COVERAGE.json | `KEEP` | `04_PROJECT_MANAGEMENT` | V5 task-programme working records (discovery findings, the human-action list); the task briefs write to these paths by name. |

### `docs/system/adr/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`system/adr/adr-001-react-spa.md`](../system/adr/adr-001-react-spa.md) | SALIS AUTO — ADR-001: React 18 Single-Page Application over Next.js/SSR | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADRs are immutable by convention; indexed, never rewritten. |
| [`system/adr/adr-002-pglite-dev-mode.md`](../system/adr/adr-002-pglite-dev-mode.md) | SALIS AUTO — ADR-002: PGlite for Local Development Mode | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADRs are immutable by convention; indexed, never rewritten. |
| [`system/adr/adr-003-repository-seam.md`](../system/adr/adr-003-repository-seam.md) | SALIS AUTO — ADR-003: Repository Seam Pattern for Data Access | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADRs are immutable by convention; indexed, never rewritten. |
| [`system/adr/adr-004-drizzle-orm.md`](../system/adr/adr-004-drizzle-orm.md) | SALIS AUTO — ADR-004: Drizzle ORM over Prisma and TypeORM | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADRs are immutable by convention; indexed, never rewritten. |
| [`system/adr/adr-005-jwt-httponly.md`](../system/adr/adr-005-jwt-httponly.md) | SALIS AUTO -- ADR-005: JWT Authentication with httpOnly Cookies | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADRs are immutable by convention; indexed, never rewritten. |
| [`system/adr/adr-006-integer-halalas.md`](../system/adr/adr-006-integer-halalas.md) | SALIS AUTO -- ADR-006: Money Storage as Integer Halalas | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADRs are immutable by convention; indexed, never rewritten. |
| [`system/adr/adr-007-multi-tenant-orgid.md`](../system/adr/adr-007-multi-tenant-orgid.md) | SALIS AUTO -- ADR-007: Multi-Tenancy via org_id with Row-Level Security | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADRs are immutable by convention; indexed, never rewritten. |
| [`system/adr/adr-008-zatca-xml-generation.md`](../system/adr/adr-008-zatca-xml-generation.md) | SALIS AUTO -- ADR-008: ZATCA Phase 2 E-Invoicing XML Generation | `KEEP` | `31_ARCHITECTURE_DECISIONS` | ADRs are immutable by convention; indexed, never rewritten. |

### `docs/system/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`system/api-versioning.md`](../system/api-versioning.md) | SALIS AUTO -- API Versioning Strategy | `MOVE` | `17_API_INTEGRATION` | API versioning. |
| [`system/business-continuity.md`](../system/business-continuity.md) | SALIS AUTO -- Business Continuity Plan | `MOVE` | `28_ITIL_SERVICE_MANAGEMENT` | SLA, incident response and business continuity. |
| [`system/coding-standards.md`](../system/coding-standards.md) | SALIS AUTO -- Coding Standards | `MOVE` | `16_SYSTEM_DESIGN` | Coding standards. |
| [`system/incident-response.md`](../system/incident-response.md) | SALIS AUTO -- Incident Response Plan | `MOVE` | `28_ITIL_SERVICE_MANAGEMENT` | SLA, incident response and business continuity. |
| [`system/sla-document.md`](../system/sla-document.md) | SALIS AUTO -- Service Level Agreement | `MOVE` | `28_ITIL_SERVICE_MANAGEMENT` | SLA, incident response and business continuity. |
| [`system/testing-strategy.md`](../system/testing-strategy.md) | SALIS AUTO -- Testing Strategy | `MERGE` | `27_TESTING_VALIDATION` | Overlaps MASTER_TEST_STRATEGY.md. |

### `docs/system/architecture/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`system/architecture/auth-architecture.md`](../system/architecture/auth-architecture.md) | Auth Architecture | `MOVE` | `16_SYSTEM_DESIGN` | Per-mechanism design. |
| [`system/architecture/backend-architecture.md`](../system/architecture/backend-architecture.md) | Backend Architecture | `MOVE` | `16_SYSTEM_DESIGN` | Per-mechanism design. |
| [`system/architecture/data-flow.md`](../system/architecture/data-flow.md) | Data Flow | `MOVE` | `16_SYSTEM_DESIGN` | Per-mechanism design. |
| [`system/architecture/database-design.md`](../system/architecture/database-design.md) | Database Design | `MERGE` | `18_DATABASE/DATABASE_DESIGN.md` | Keep the design rationale; drop the transcribed schema. |
| [`system/architecture/frontend-architecture.md`](../system/architecture/frontend-architecture.md) | Frontend Architecture | `MOVE` | `16_SYSTEM_DESIGN` | Per-mechanism design. |
| [`system/architecture/supplier-tenancy-design.md`](../system/architecture/supplier-tenancy-design.md) | External-Partner Tenancy Design (Supplier, Fleet, Insurance) | `MOVE` | `16_SYSTEM_DESIGN` | Per-mechanism design. |

### `docs/system/integration/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`system/integration/payment-gateway.md`](../system/integration/payment-gateway.md) | Payment Gateway | `MOVE` | `17_API_INTEGRATION` | Integration designs. |
| [`system/integration/third-party-services.md`](../system/integration/third-party-services.md) | Third-Party Services | `MOVE` | `17_API_INTEGRATION` | Integration designs. |
| [`system/integration/zatca-integration.md`](../system/integration/zatca-integration.md) | ZATCA Integration | `MOVE` | `17_API_INTEGRATION` | Integration designs. |

### `docs/system/operations/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`system/operations/backup-recovery.md`](../system/operations/backup-recovery.md) | Backup and Recovery | `KEEP` | `29_OPERATIONS_DEVOPS` | Environment, monitoring, backup and recovery; indexed. |
| [`system/operations/devops-guide.md`](../system/operations/devops-guide.md) | DevOps Guide | `KEEP` | `29_OPERATIONS_DEVOPS` | Environment, monitoring, backup and recovery; indexed. |
| [`system/operations/environment-setup.md`](../system/operations/environment-setup.md) | Environment Setup | `KEEP` | `29_OPERATIONS_DEVOPS` | Environment, monitoring, backup and recovery; indexed. |
| [`system/operations/monitoring-logging.md`](../system/operations/monitoring-logging.md) | Monitoring and Logging | `KEEP` | `29_OPERATIONS_DEVOPS` | Environment, monitoring, backup and recovery; indexed. |

### `docs/system/runbooks/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`system/runbooks/certificate-renewal.md`](../system/runbooks/certificate-renewal.md) | SALIS AUTO -- Certificate Renewal | `KEEP` | `29_OPERATIONS_DEVOPS` | Accurate procedures; indexed from RUNBOOK_INDEX.md. |
| [`system/runbooks/data-export-deletion.md`](../system/runbooks/data-export-deletion.md) | SALIS AUTO -- Data Export and Deletion (PDPL Compliance) | `KEEP` | `29_OPERATIONS_DEVOPS` | Accurate procedures; indexed from RUNBOOK_INDEX.md. |
| [`system/runbooks/database-failover.md`](../system/runbooks/database-failover.md) | SALIS AUTO -- Database Failover | `KEEP` | `29_OPERATIONS_DEVOPS` | Accurate procedures; indexed from RUNBOOK_INDEX.md. |
| [`system/runbooks/deployment-rollback.md`](../system/runbooks/deployment-rollback.md) | SALIS AUTO -- Deployment Rollback | `KEEP` | `29_OPERATIONS_DEVOPS` | Accurate procedures; indexed from RUNBOOK_INDEX.md. |
| [`system/runbooks/performance-degradation.md`](../system/runbooks/performance-degradation.md) | SALIS AUTO -- Performance Degradation Response | `KEEP` | `29_OPERATIONS_DEVOPS` | Accurate procedures; indexed from RUNBOOK_INDEX.md. |
| [`system/runbooks/security-breach-response.md`](../system/runbooks/security-breach-response.md) | SALIS AUTO -- Security Breach Response | `KEEP` | `29_OPERATIONS_DEVOPS` | Accurate procedures; indexed from RUNBOOK_INDEX.md. |

### `docs/system/security/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`system/security/authentication-guide.md`](../system/security/authentication-guide.md) | Authentication Guide | `MOVE` | `19_SECURITY` | Security guides. |
| [`system/security/authorization-matrix.md`](../system/security/authorization-matrix.md) | Authorization Matrix | `MOVE` | `19_SECURITY` | Security guides. |
| [`system/security/data-protection.md`](../system/security/data-protection.md) | Data Protection | `MOVE` | `19_SECURITY` | Security guides. |
| [`system/security/security-architecture.md`](../system/security/security-architecture.md) | Security Architecture | `MOVE` | `19_SECURITY` | Security guides. |

### `docs/tasks/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`tasks/00-SHARED-RULES.md`](../tasks/00-SHARED-RULES.md) | Shared rules and source governance | `KEEP` | `05_PLANNING` | The sectioned remediation backlog (shared rules, fourteen topic sections, manifest). Task briefs are planning records; their IDs are cited by orchestration/. |
| [`tasks/01-repository-baseline-and-recovery.md`](../tasks/01-repository-baseline-and-recovery.md) | 01 — Repository baseline & recovery | `KEEP` | `05_PLANNING` | The sectioned remediation backlog (shared rules, fourteen topic sections, manifest). Task briefs are planning records; their IDs are cited by orchestration/. |
| [`tasks/02-engineering-ci-and-test-foundations.md`](../tasks/02-engineering-ci-and-test-foundations.md) | 02 — Engineering, CI & test foundations | `KEEP` | `05_PLANNING` | The sectioned remediation backlog (shared rules, fourteen topic sections, manifest). Task briefs are planning records; their IDs are cited by orchestration/. |
| [`tasks/03-database-migrations-and-contracts.md`](../tasks/03-database-migrations-and-contracts.md) | 03 — Database, migrations & contracts | `KEEP` | `05_PLANNING` | The sectioned remediation backlog (shared rules, fourteen topic sections, manifest). Task briefs are planning records; their IDs are cited by orchestration/. |
| [`tasks/04-security-permissions-and-isolation.md`](../tasks/04-security-permissions-and-isolation.md) | 04 — Security, permissions & isolation | `KEEP` | `05_PLANNING` | The sectioned remediation backlog (shared rules, fourteen topic sections, manifest). Task briefs are planning records; their IDs are cited by orchestration/. |
| [`tasks/05-design-system-navigation-and-localization.md`](../tasks/05-design-system-navigation-and-localization.md) | 05 — Design system, navigation & localization | `KEEP` | `05_PLANNING` | The sectioned remediation backlog (shared rules, fourteen topic sections, manifest). Task briefs are planning records; their IDs are cited by orchestration/. |
| [`tasks/06-data-provenance-and-demo-policy.md`](../tasks/06-data-provenance-and-demo-policy.md) | 06 — Data provenance & demo-write policy | `KEEP` | `05_PLANNING` | The sectioned remediation backlog (shared rules, fourteen topic sections, manifest). Task briefs are planning records; their IDs are cited by orchestration/. |
| [`tasks/07-workshop-jobs-and-approvals.md`](../tasks/07-workshop-jobs-and-approvals.md) | 07 — Workshop, jobs & approvals | `KEEP` | `05_PLANNING` | The sectioned remediation backlog (shared rules, fourteen topic sections, manifest). Task briefs are planning records; their IDs are cited by orchestration/. |
| [`tasks/08-customers-vehicles-and-crm.md`](../tasks/08-customers-vehicles-and-crm.md) | 08 — Customers, vehicles & CRM | `KEEP` | `05_PLANNING` | The sectioned remediation backlog (shared rules, fourteen topic sections, manifest). Task briefs are planning records; their IDs are cited by orchestration/. |
| [`tasks/09-inventory-procurement-and-suppliers.md`](../tasks/09-inventory-procurement-and-suppliers.md) | 09 — Inventory, procurement & suppliers | `KEEP` | `05_PLANNING` | The sectioned remediation backlog (shared rules, fourteen topic sections, manifest). Task briefs are planning records; their IDs are cited by orchestration/. |
| [`tasks/10-finance-dashboards-and-reporting.md`](../tasks/10-finance-dashboards-and-reporting.md) | 10 — Finance, dashboards & reporting | `KEEP` | `05_PLANNING` | The sectioned remediation backlog (shared rules, fourteen topic sections, manifest). Task briefs are planning records; their IDs are cited by orchestration/. |
| [`tasks/11-administration-hr-and-templates.md`](../tasks/11-administration-hr-and-templates.md) | 11 — Administration, HR & templates | `KEEP` | `05_PLANNING` | The sectioned remediation backlog (shared rules, fourteen topic sections, manifest). Task briefs are planning records; their IDs are cited by orchestration/. |
| [`tasks/12-ai-automation-and-integrations.md`](../tasks/12-ai-automation-and-integrations.md) | 12 — AI, automation & integrations | `KEEP` | `05_PLANNING` | The sectioned remediation backlog (shared rules, fourteen topic sections, manifest). Task briefs are planning records; their IDs are cited by orchestration/. |
| [`tasks/13-public-content-legal-and-compliance.md`](../tasks/13-public-content-legal-and-compliance.md) | 13 — Public content, legal & compliance | `KEEP` | `05_PLANNING` | The sectioned remediation backlog (shared rules, fourteen topic sections, manifest). Task briefs are planning records; their IDs are cited by orchestration/. |
| [`tasks/14-qa-operations-documentation-and-release.md`](../tasks/14-qa-operations-documentation-and-release.md) | 14 — QA, operations, documentation & release | `KEEP` | `05_PLANNING` | The sectioned remediation backlog (shared rules, fourteen topic sections, manifest). Task briefs are planning records; their IDs are cited by orchestration/. |
| [`tasks/MANIFEST.json`](../tasks/MANIFEST.json) | MANIFEST.json | `KEEP` | `05_PLANNING` | The sectioned remediation backlog (shared rules, fourteen topic sections, manifest). Task briefs are planning records; their IDs are cited by orchestration/. |
| [`tasks/README.md`](../tasks/README.md) | SALIS AUTO — sectioned task backlog | `KEEP` | `05_PLANNING` | The sectioned remediation backlog (shared rules, fourteen topic sections, manifest). Task briefs are planning records; their IDs are cited by orchestration/. |
| [`tasks/SALIS-AUTO-Grouped-Backlog.md`](../tasks/SALIS-AUTO-Grouped-Backlog.md) | SALIS AUTO — grouped task backlog | `KEEP` | `05_PLANNING` | The sectioned remediation backlog (shared rules, fourteen topic sections, manifest). Task briefs are planning records; their IDs are cited by orchestration/. |

### `docs/testing/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`testing/load-testing-plan.md`](../testing/load-testing-plan.md) | SALIS AUTO -- Load Testing Plan | `MOVE` | `27_TESTING_VALIDATION` | Test plans. |
| [`testing/regression-test-suite.md`](../testing/regression-test-suite.md) | SALIS AUTO -- Regression Test Suite | `MOVE` | `27_TESTING_VALIDATION` | Test plans. |
| [`testing/security-testing-plan.md`](../testing/security-testing-plan.md) | SALIS AUTO -- Security Testing Plan | `MOVE` | `27_TESTING_VALIDATION` | Test plans. |
| [`testing/uat-test-scripts.md`](../testing/uat-test-scripts.md) | SALIS AUTO -- UAT Test Scripts | `MOVE` | `27_TESTING_VALIDATION` | Test plans. |

### `docs/training/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`training/admin-course.md`](../training/admin-course.md) | SALIS AUTO -- Super Admin Training Course | `KEEP` | `23_BUSINESS_OPERATIONS` | Self-contained course set. |
| [`training/assessment-bank.md`](../training/assessment-bank.md) | SALIS AUTO -- Assessment Question Bank | `KEEP` | `23_BUSINESS_OPERATIONS` | Self-contained course set. |
| [`training/certification-framework.md`](../training/certification-framework.md) | SALIS AUTO -- Certification Framework | `KEEP` | `23_BUSINESS_OPERATIONS` | Self-contained course set. |
| [`training/customer-course.md`](../training/customer-course.md) | SALIS AUTO -- Customer Portal Training Course | `KEEP` | `23_BUSINESS_OPERATIONS` | Self-contained course set. |
| [`training/finance-course.md`](../training/finance-course.md) | SALIS AUTO -- Finance & Inventory Training Course | `KEEP` | `23_BUSINESS_OPERATIONS` | Self-contained course set. |
| [`training/manager-course.md`](../training/manager-course.md) | SALIS AUTO -- Branch Manager Training Course | `KEEP` | `23_BUSINESS_OPERATIONS` | Self-contained course set. |
| [`training/owner-ceo-course.md`](../training/owner-ceo-course.md) | SALIS AUTO -- Owner/CEO Training Course | `KEEP` | `23_BUSINESS_OPERATIONS` | Self-contained course set. |
| [`training/program-overview.md`](../training/program-overview.md) | SALIS AUTO -- Training Program Overview | `KEEP` | `23_BUSINESS_OPERATIONS` | Self-contained course set. |
| [`training/qc-inspector-course.md`](../training/qc-inspector-course.md) | SALIS AUTO -- QC Inspector Training Course | `KEEP` | `23_BUSINESS_OPERATIONS` | Self-contained course set. |
| [`training/service-advisor-course.md`](../training/service-advisor-course.md) | SALIS AUTO -- Service Advisor Training Course | `KEEP` | `23_BUSINESS_OPERATIONS` | Self-contained course set. |
| [`training/supplier-course.md`](../training/supplier-course.md) | SALIS AUTO -- Supplier Portal Training Course | `KEEP` | `23_BUSINESS_OPERATIONS` | Self-contained course set. |
| [`training/support-staff-course.md`](../training/support-staff-course.md) | SALIS AUTO -- Support Staff Training Course | `KEEP` | `23_BUSINESS_OPERATIONS` | Self-contained course set. |
| [`training/technician-course.md`](../training/technician-course.md) | SALIS AUTO -- Technician Training Course | `KEEP` | `23_BUSINESS_OPERATIONS` | Self-contained course set. |
| [`training/train-the-trainer.md`](../training/train-the-trainer.md) | SALIS AUTO -- Train-the-Trainer Guide | `KEEP` | `23_BUSINESS_OPERATIONS` | Self-contained course set. |

### `docs/unification/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`unification/ARCHITECTURE_DECISIONS.md`](../unification/ARCHITECTURE_DECISIONS.md) | ARCHITECTURE_DECISIONS | `UPDATE` | `31_ARCHITECTURE_DECISIONS` | Decisions from the consolidation; each still in force becomes an ADR. |
| [`unification/AUDIT_2026-06_RECONCILIATION.md`](../unification/AUDIT_2026-06_RECONCILIATION.md) | AUDIT 2026-06 RECONCILIATION — the Manus findings against the root server | `ARCHIVE` | `99_ARCHIVE` | Consolidation records dated 2026-06 to 2026-09-20; historical by nature. |
| [`unification/CONSOLIDATION_2026-09-20.md`](../unification/CONSOLIDATION_2026-09-20.md) | CONSOLIDATION 2026-09-20 — second sync of every tazamohd source into SalisAuto-Unified | `ARCHIVE` | `99_ARCHIVE` | Consolidation records dated 2026-06 to 2026-09-20; historical by nature. |
| [`unification/DOCUMENTATION_REVIEW_2026-09-20.md`](../unification/DOCUMENTATION_REVIEW_2026-09-20.md) | DOCUMENTATION REVIEW 2026-09-20 — every document read, summarised, contradictions listed | `ARCHIVE` | `99_ARCHIVE` | Consolidation records dated 2026-06 to 2026-09-20; historical by nature. |
| [`unification/EXECUTION_LEDGER.md`](../unification/EXECUTION_LEDGER.md) | EXECUTION_LEDGER | `ARCHIVE` | `99_ARCHIVE` | Consolidation records dated 2026-06 to 2026-09-20; historical by nature. |
| [`unification/FINAL_VERIFICATION.md`](../unification/FINAL_VERIFICATION.md) | FINAL_VERIFICATION | `ARCHIVE` | `99_ARCHIVE` | Consolidation records dated 2026-06 to 2026-09-20; historical by nature. |
| [`unification/HYGIENE_RUNBOOK_2026-09-26.md`](../unification/HYGIENE_RUNBOOK_2026-09-26.md) | Hygiene batch 11 — owner runbook | `ARCHIVE` | `99_ARCHIVE` | Consolidation records dated 2026-06 to 2026-09-20; historical by nature. |
| [`unification/MIGRATION_MAP.md`](../unification/MIGRATION_MAP.md) | MIGRATION_MAP | `ARCHIVE` | `99_ARCHIVE` | Consolidation records dated 2026-06 to 2026-09-20; historical by nature. |
| [`unification/SOURCE_INVENTORY.md`](../unification/SOURCE_INVENTORY.md) | SOURCE_INVENTORY | `ARCHIVE` | `99_ARCHIVE` | Consolidation records dated 2026-06 to 2026-09-20; historical by nature. |

### `docs/unification/scan/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`unification/scan/A-architecture.md`](../unification/scan/A-architecture.md) | A — Architecture & repository cartography (read-only scan) | `ARCHIVE` | `99_ARCHIVE` | Consolidation records dated 2026-06 to 2026-09-20; historical by nature. |
| [`unification/scan/B-data-security.md`](../unification/scan/B-data-security.md) | Agent B — Data model, multi-tenancy, security, Saudi compliance | `ARCHIVE` | `99_ARCHIVE` | Consolidation records dated 2026-06 to 2026-09-20; historical by nature. |
| [`unification/scan/C-garage-journey.md`](../unification/scan/C-garage-journey.md) | Agent C — Garage operations & customer journey scan | `ARCHIVE` | `99_ARCHIVE` | Consolidation records dated 2026-06 to 2026-09-20; historical by nature. |
| [`unification/scan/D-parts-procurement.md`](../unification/scan/D-parts-procurement.md) | Agent D — Spare parts, warehouse and procurement scan | `ARCHIVE` | `99_ARCHIVE` | Consolidation records dated 2026-06 to 2026-09-20; historical by nature. |
| [`unification/scan/E-finance-erp.md`](../unification/scan/E-finance-erp.md) | Agent E — Finance, Mini ERP, HR, Fleet, Insurance | `ARCHIVE` | `99_ARCHIVE` | Consolidation records dated 2026-06 to 2026-09-20; historical by nature. |
| [`unification/scan/F-frontend.md`](../unification/scan/F-frontend.md) | Agent F — Frontend, Design System, Accessibility, Localization | `ARCHIVE` | `99_ARCHIVE` | Consolidation records dated 2026-06 to 2026-09-20; historical by nature. |
| [`unification/scan/G-quality-release.md`](../unification/scan/G-quality-release.md) | G — Quality, CI/CD, Observability and Release | `ARCHIVE` | `99_ARCHIVE` | Consolidation records dated 2026-06 to 2026-09-20; historical by nature. |

### `docs/user-documentation/guides/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`user-documentation/guides/finance-staff-guide.md`](../user-documentation/guides/finance-staff-guide.md) | Finance & Procurement Staff Guide | `KEEP` | `23_BUSINESS_OPERATIONS` | Role guides for end users. |
| [`user-documentation/guides/getting-started.md`](../user-documentation/guides/getting-started.md) | Getting Started with SALIS AUTO | `KEEP` | `23_BUSINESS_OPERATIONS` | Role guides for end users. |
| [`user-documentation/guides/manager-guide.md`](../user-documentation/guides/manager-guide.md) | Branch Manager Guide | `KEEP` | `23_BUSINESS_OPERATIONS` | Role guides for end users. |
| [`user-documentation/guides/owner-superadmin-guide.md`](../user-documentation/guides/owner-superadmin-guide.md) | Owner & Super Admin Guide | `KEEP` | `23_BUSINESS_OPERATIONS` | Role guides for end users. |
| [`user-documentation/guides/support-staff-guide.md`](../user-documentation/guides/support-staff-guide.md) | Support & Administrative Staff Guide | `KEEP` | `23_BUSINESS_OPERATIONS` | Role guides for end users. |
| [`user-documentation/guides/workshop-staff-guide.md`](../user-documentation/guides/workshop-staff-guide.md) | Workshop Staff Guide | `KEEP` | `23_BUSINESS_OPERATIONS` | Role guides for end users. |

### `docs/user-documentation/portals/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`user-documentation/portals/customer-app-guide.md`](../user-documentation/portals/customer-app-guide.md) | Customer App Guide | `KEEP` | `22_PORTALS_CHANNELS` | End-user portal guides. |
| [`user-documentation/portals/supplier-portal-guide.md`](../user-documentation/portals/supplier-portal-guide.md) | Supplier Portal Guide | `KEEP` | `22_PORTALS_CHANNELS` | End-user portal guides. |
| [`user-documentation/portals/technician-portal-guide.md`](../user-documentation/portals/technician-portal-guide.md) | Technician Portal Guide | `KEEP` | `22_PORTALS_CHANNELS` | End-user portal guides. |

### `docs/user-documentation/workflows/`

| Document | Title | Action | Target | Why |
| --- | --- | --- | --- | --- |
| [`user-documentation/workflows/diagnostic-report.md`](../user-documentation/workflows/diagnostic-report.md) | Diagnostic Report Workflow | `KEEP` | `10_SCENARIOS_USE_CASES` | End-user workflow walkthroughs. |
| [`user-documentation/workflows/estimate-approval.md`](../user-documentation/workflows/estimate-approval.md) | Estimate Approval Workflow | `KEEP` | `10_SCENARIOS_USE_CASES` | End-user workflow walkthroughs. |
| [`user-documentation/workflows/invoice-payment.md`](../user-documentation/workflows/invoice-payment.md) | Invoice & Payment Workflow | `KEEP` | `10_SCENARIOS_USE_CASES` | End-user workflow walkthroughs. |
| [`user-documentation/workflows/job-lifecycle.md`](../user-documentation/workflows/job-lifecycle.md) | Job Lifecycle Workflow | `KEEP` | `10_SCENARIOS_USE_CASES` | End-user workflow walkthroughs. |
| [`user-documentation/workflows/onboarding-flows.md`](../user-documentation/workflows/onboarding-flows.md) | Onboarding Flows | `KEEP` | `10_SCENARIOS_USE_CASES` | End-user workflow walkthroughs. |
