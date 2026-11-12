<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/control.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - the docs/ tree
       - tools/docs/lib/structure.mjs
       - tools/docs/lib/migration.mjs
-->

# Testing and validation

**Status:** GENERATED · **Sources as of:** 2026-10-26

Strategy, catalogue, coverage and the requirement-to-test trace.

## In this section

| Document | Title | Kind |
| --- | --- | --- |
| [`TEST_CATALOG.md`](TEST_CATALOG.md) | Test catalogue | generated |
| [`UAT/DEF-013-ARABIC-REVIEW.md`](UAT/DEF-013-ARABIC-REVIEW.md) | DEF-013 Arabic review sheet / ورقة مراجعة الترجمة العربية | authored |
| [`UAT/FEEDBACK_TRIAGE.md`](UAT/FEEDBACK_TRIAGE.md) | UAT feedback triage — from a finding to a DEFECTS.json entry | authored |
| [`UAT/README.md`](UAT/README.md) | Pilot-workshop UAT pack | authored |
| [`UAT/scripts/UAT-01-new-customer-to-paid-invoice.md`](UAT/scripts/UAT-01-new-customer-to-paid-invoice.md) | UAT-01 — New customer to paid invoice | authored |
| [`UAT/scripts/UAT-02-existing-customer-service.md`](UAT/scripts/UAT-02-existing-customer-service.md) | UAT-02 — Existing customer service | authored |
| [`UAT/scripts/UAT-03-mobile-customer-booking.md`](UAT/scripts/UAT-03-mobile-customer-booking.md) | UAT-03 — Mobile customer booking | authored |
| [`UAT/scripts/UAT-04-technician-job-completion.md`](UAT/scripts/UAT-04-technician-job-completion.md) | UAT-04 — Technician job completion | authored |
| [`UAT/scripts/UAT-05-customer-estimate-approval.md`](UAT/scripts/UAT-05-customer-estimate-approval.md) | UAT-05 — Customer estimate approval | authored |
| [`UAT/scripts/UAT-06-parts-procurement.md`](UAT/scripts/UAT-06-parts-procurement.md) | UAT-06 — Parts procurement | authored |
| [`UAT/scripts/UAT-07-inventory-receiving.md`](UAT/scripts/UAT-07-inventory-receiving.md) | UAT-07 — Inventory receiving | authored |
| [`UAT/scripts/UAT-08-inventory-consumption.md`](UAT/scripts/UAT-08-inventory-consumption.md) | UAT-08 — Inventory consumption | authored |
| [`UAT/scripts/UAT-09-supplier-order.md`](UAT/scripts/UAT-09-supplier-order.md) | UAT-09 — Supplier order | authored |
| [`UAT/scripts/UAT-10-crm-lead-conversion.md`](UAT/scripts/UAT-10-crm-lead-conversion.md) | UAT-10 — CRM lead conversion | authored |
| [`UAT/scripts/UAT-11-insurance-claim.md`](UAT/scripts/UAT-11-insurance-claim.md) | UAT-11 — Insurance claim | authored |
| [`UAT/scripts/UAT-12-fleet-contract.md`](UAT/scripts/UAT-12-fleet-contract.md) | UAT-12 — Fleet contract | authored |
| [`UAT/scripts/UAT-13-loan-workflow.md`](UAT/scripts/UAT-13-loan-workflow.md) | UAT-13 — Loan workflow | authored |
| [`UAT/scripts/UAT-14-employee-onboarding.md`](UAT/scripts/UAT-14-employee-onboarding.md) | UAT-14 — Employee onboarding | authored |
| [`UAT/scripts/UAT-15-organization-branch-setup.md`](UAT/scripts/UAT-15-organization-branch-setup.md) | UAT-15 — Organization / branch setup | authored |
| [`UAT/scripts/UAT-16-user-invitation-rbac.md`](UAT/scripts/UAT-16-user-invitation-rbac.md) | UAT-16 — User invitation + RBAC | authored |
| [`UAT/scripts/UAT-17-accounting-reconciliation.md`](UAT/scripts/UAT-17-accounting-reconciliation.md) | UAT-17 — Accounting reconciliation | authored |
| [`UAT/scripts/UAT-18-report-generation.md`](UAT/scripts/UAT-18-report-generation.md) | UAT-18 — Report generation | authored |
| [`UAT/scripts/UAT-19-customer-portal.md`](UAT/scripts/UAT-19-customer-portal.md) | UAT-19 — Customer portal | authored |
| [`UAT/scripts/UAT-20-technician-portal.md`](UAT/scripts/UAT-20-technician-portal.md) | UAT-20 — Technician portal | authored |
| [`UAT/scripts/UAT-21-supplier-portal.md`](UAT/scripts/UAT-21-supplier-portal.md) | UAT-21 — Supplier portal | authored |
| [`UAT/scripts/UAT-22-call-center.md`](UAT/scripts/UAT-22-call-center.md) | UAT-22 — Call center | authored |
| [`UAT/scripts/UAT-23-kiosk.md`](UAT/scripts/UAT-23-kiosk.md) | UAT-23 — Kiosk | authored |
| [`UAT/UAT_EXIT_REPORT_TEMPLATE.md`](UAT/UAT_EXIT_REPORT_TEMPLATE.md) | UAT exit report — template | authored |

## Canonical registers

The documents here are views; these are the sources. When a number disagrees, the register wins.

- [`project-control/TEST_REGISTRY.json`](../../project-control/TEST_REGISTRY.json)
- [`project-control/TEST_STATUS.json`](../../project-control/TEST_STATUS.json)
- [`project-control/GOLDEN_PATHS.json`](../../project-control/GOLDEN_PATHS.json)

## Pre-existing material destined for this section

| Document | Title | Disposition |
| --- | --- | --- |
| [`docs/MASTER_TEST_STRATEGY.md`](../MASTER_TEST_STRATEGY.md) | SALIS AUTO — Test Strategy | `MOVE` |
| [`docs/system/testing-strategy.md`](../system/testing-strategy.md) | SALIS AUTO -- Testing Strategy | `MERGE` |
| [`docs/TESTING.md`](../TESTING.md) | Testing | `KEEP` |
| [`docs/testing/load-testing-plan.md`](../testing/load-testing-plan.md) | SALIS AUTO -- Load Testing Plan | `MOVE` |
| [`docs/testing/regression-test-suite.md`](../testing/regression-test-suite.md) | SALIS AUTO -- Regression Test Suite | `MOVE` |
| [`docs/testing/security-testing-plan.md`](../testing/security-testing-plan.md) | SALIS AUTO -- Security Testing Plan | `MOVE` |
| [`docs/testing/uat-test-scripts.md`](../testing/uat-test-scripts.md) | SALIS AUTO -- UAT Test Scripts | `MOVE` |

Dispositions come from the [migration ledger](../00_DOCUMENT_CONTROL/MIGRATION_LEDGER.md); the reasoning is in the [migration manifest](../00_DOCUMENT_CONTROL/DOCUMENTATION_MIGRATION_MANIFEST.md). Material moves one section per change so each move stays reviewable.

## Around this section

- Previous: [Legal and compliance](../26_LEGAL_COMPLIANCE/README.md)
- Next: [ITIL service management](../28_ITIL_SERVICE_MANAGEMENT/README.md)
- [Documentation index](../00_DOCUMENT_CONTROL/DOCS_INDEX.md) · [Gap report](../00_DOCUMENT_CONTROL/DOCUMENTATION_GAP_REPORT.md) · [Owner actions](../03_PRINCE2_GOVERNANCE/OWNER_ACTIONS.md)
