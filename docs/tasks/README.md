# SALIS AUTO — sectioned task backlog

This is a topic-based split, not an execution order or new scope approval. Every task has exactly one home section; cross-section dependencies remain in force. Shared UI and repository-policy tasks remain shared rather than being duplicated into product sections.

**Preservation:** Original IDs, priorities, status, owner wording, dependencies, acceptance, preserved source notes and regression examples are unchanged. The earlier review findings remain unresolved; this split does not silently repair them. No application or repository changes, tracker actions, credentials, provider calls or deployments are authorized or performed.

**Before execution:** Read the shared rules, resolve the relevant source/decision prerequisites, and confirm the intended task scope. Section numbers group topics only: for example, baseline work, parity and Product decisions may be prerequisites across sections.

## Sections

| Section | Related work | Tasks |
|---|---|---:|
| [01 — Repository baseline & recovery](01-repository-baseline-and-recovery.md) | Authoritative tree, preservation, repository integrity, cleanup ownership and unmerged work. | 6 |
| [02 — Engineering, CI & test foundations](02-engineering-ci-and-test-foundations.md) | Missing tooling, compiler blockers, complete package suites, endpoint tests and maintainability. | 12 |
| [03 — Database, migrations & contracts](03-database-migrations-and-contracts.md) | Migration lineage, referential integrity, lifecycle contracts and request-validation boundaries. | 5 |
| [04 — Security, permissions & isolation](04-security-permissions-and-isolation.md) | Authorization, suspension, credentials, dependency risks, RLS, consent boundaries and audit access. | 10 |
| [05 — Design system, navigation & localization](05-design-system-navigation-and-localization.md) | Board authorization/source decisions, shared UI, shell/navigation, registry mapping and Arabic completeness. | 23 |
| [06 — Data provenance & demo-write policy](06-data-provenance-and-demo-policy.md) | One repository-wide data/write policy, fixture/API selection, screen wiring and truthful data claims. | 4 |
| [07 — Workshop, jobs & approvals](07-workshop-jobs-and-approvals.md) | Appointments, arrivals, technicians, inspection, estimate decisions, repair/QC and delivery workflows. | 39 |
| [08 — Customers, vehicles & CRM](08-customers-vehicles-and-crm.md) | Authentication/onboarding, customer and vehicle records, fleet relationships, leads, feedback and communications. | 25 |
| [09 — Inventory, procurement & suppliers](09-inventory-procurement-and-suppliers.md) | Parts requests/quotes, purchase orders, receiving, stock movement and supplier communications/performance. | 11 |
| [10 — Finance, dashboards & reporting](10-finance-dashboards-and-reporting.md) | Invoices/payments, claims, bank matching, accounting, dashboard reconciliation and report/export correctness. | 41 |
| [11 — Administration, HR & templates](11-administration-hr-and-templates.md) | Workshop/advanced settings, staff/branches, payroll, subscriptions, knowledge articles and document templates. | 16 |
| [12 — AI, automation & integrations](12-ai-automation-and-integrations.md) | AI and voice capabilities, automation, device/OEM/agent status, integration vocabulary and provider evidence. | 16 |
| [13 — Public content, legal & compliance](13-public-content-legal-and-compliance.md) | Public claims/resources/support/pricing, hosting-root policy, government identity and legal/privacy approvals. | 13 |
| [14 — QA, operations, documentation & release](14-qa-operations-documentation-and-release.md) | Cross-product verification, build provenance, staging, native/operational evidence, governance and final certification. | 20 |
| **Total** | Every original task has exactly one home section. | **241** |

## Shared material

- [Shared rules and source governance](00-SHARED-RULES.md)
- [Complete grouped backlog](SALIS-AUTO-Grouped-Backlog.md)
- [Task-to-section CSV](TASK-SECTION-MAP.csv)
- [Validation results and task manifest](MANIFEST.json)
- [Original source, unchanged](SOURCE-ORIGINAL.txt)

## Source aliases retained

| Source ID | Canonical task | Home section |
|---|---|---|
| SAL-04 | [API-005](08-customers-vehicles-and-crm.md#api-005) | 08 — Customers, vehicles & CRM |
| SAL-06 | [REM-T05](06-data-provenance-and-demo-policy.md#rem-t05) | 06 — Data provenance & demo-write policy |
| SAL-09 | [LIVE-D01](10-finance-dashboards-and-reporting.md#live-d01) | 10 — Finance, dashboards & reporting |
| SAL-10 | [LIVE-D05](12-ai-automation-and-integrations.md#live-d05) | 12 — AI, automation & integrations |

Source SHA-256: `0127904fb691dd927d466ec4930fd3aa835161827266901e1c11568c20de441b`.
