<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/requirements.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts + server/src/routes/*.ts (functional behaviour)
       - packages/contract/src/rules/*.ts (business rules)
       - packages/contract/src/rbac.ts (security requirements)
       - server/src/db/schema.ts (data requirements)
       - server/drizzle/*.sql (isolation requirements)
       - project-control/MASTER_REGISTRY.json (interface requirements)
-->

# Requirements traceability matrix

**Status:** GENERATED · **Sources as of:** 2026-09-26

## The chain

```
STRATEGIC OBJECTIVE → BUSINESS CAPABILITY → REQUIREMENT → ENTITY → API → PERMISSION → SCREEN → TEST
```

Every link below is derived from a real identifier — a permission module, a table name, a route path. Nothing is linked on resemblance, so a blank cell means *no link exists in the source*, not *the generator could not find one*.

## Forward: objective down to test

| Objective | Capability | Requirement | Entities | Endpoints | Permissioned roles | Screens | Rules | Linked test suites |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| OBJ-THROUGHPUT | CAP-WORKSHOP | FR-WORKSHOP-001 | 18 | 128 | 12 | 25 | 0 | 33 |
| OBJ-RETENTION | CAP-CUSTOMERS | FR-CUSTOMERS-001 | 2 | 20 | 9 | 4 | 0 | 18 |
| OBJ-THROUGHPUT | CAP-VEHICLES | FR-VEHICLES-001 | 1 | 9 | 11 | 5 | 0 | 9 |
| OBJ-MARGIN | CAP-INVENTORY | FR-INVENTORY-001 | 2 | 22 | 9 | 9 | 5 | 15 |
| OBJ-MARGIN | CAP-PROCUREMENT | FR-PROCUREMENT-001 | 3 | 28 | 8 | 3 | 4 | 7 |
| OBJ-CASH | CAP-BILLING | FR-BILLING-001 | 4 | 25 | 9 | 6 | 0 | 18 |
| OBJ-CASH | CAP-ACCOUNTING | FR-ACCOUNTING-001 | 10 | 60 | 5 | 12 | 0 | 20 |
| OBJ-CAPACITY | CAP-HR | FR-HR-001 | 8 | 72 | 10 | 14 | 2 | 18 |
| OBJ-RETENTION | CAP-CRM | FR-CRM-001 | 7 | 57 | 7 | 15 | 0 | 11 |
| OBJ-VISIBILITY | CAP-REPORTING | FR-REPORTING-001 | 0 | 0 | 10 | 11 | 0 | **0** |
| OBJ-CONTROL | CAP-GOVERNANCE | FR-GOVERNANCE-001 | 1 | 6 | 9 | 2 | 4 | 3 |
| OBJ-RETENTION | CAP-PORTALS | FR-PORTALS-001 | 0 | 0 | 14 | 11 | 0 | **0** |
| OBJ-THROUGHPUT | CAP-AI | FR-AI-001 | 2 | 9 | 0 | 19 | 0 | 3 |
| OBJ-CONTROL | CAP-PLATFORM | FR-PLATFORM-001 | 10 | 81 | 14 | 35 | 0 | 24 |
| OBJ-CONTROL | CAP-IDENTITY | FR-IDENTITY-001 | 0 | 28 | 0 | 19 | 0 | 18 |
| OBJ-RETENTION | CAP-WEBSITE | FR-WEBSITE-001 | 0 | 0 | 0 | 39 | 0 | **0** |
| OBJ-RETENTION | CAP-CUSTOMERAPP | FR-CUSTOMERAPP-001 | 0 | 0 | 0 | 11 | 0 | **0** |
| OBJ-VISIBILITY | CAP-DESIGNSYSTEM | FR-DESIGNSYSTEM-001 | 0 | 0 | 0 | 195 | 0 | **0** |

## Reverse: from an artefact back to why it exists

Given a table, an endpoint, a permission or a screen, the registries answer the reverse question directly:

| Start from | Look in | Answers |
| --- | --- | --- |
| A database table | `project-control/ENTITY_REGISTRY.json` | Which endpoints read and write it, which relationships bind it, whether RLS protects it, which tests touch it |
| An endpoint | `project-control/API_REGISTRY.json` | Its capability, permission module and action, tenant scope, entity, and linked tests |
| A permission cell | `project-control/PERMISSION_REGISTRY.json` | Which role holds which action on which module, that role’s data scope and approval ceiling |
| A screen | `project-control/MASTER_REGISTRY.json` | Its route, module, permissions, data backing, states, and e2e coverage |
| A business rule | `project-control/BUSINESS_RULES.json` | The function that enforces it, the file it lives in, and the message a user sees |
| A test | `project-control/TEST_REGISTRY.json` | Its suite, kind, the paths and roles it exercises |

## Where the chain breaks

The honest part of a traceability matrix is the list of links that do not exist.

### Capabilities with no linked test suite (5 of 18)

| Capability | Endpoints | Screens |
| --- | --- | --- |
| CAP-REPORTING | 0 | 11 |
| CAP-PORTALS | 0 | 11 |
| CAP-WEBSITE | 0 | 39 |
| CAP-CUSTOMERAPP | 0 | 11 |
| CAP-DESIGNSYSTEM | 0 | 195 |

A capability with endpoints but no linked suite is a real gap. A capability with **no endpoints** — the website, the design system, the feature map — is linked through the screen registry’s end-to-end coverage instead, which is the appropriate evidence for a surface with no API behind it.

### Endpoints with no linked test (73 of 545)

Linkage here is by path match between a spec file and a route. A test that exercises an endpoint indirectly — through a helper, or through a golden path — will not match, so this over-reports. It is still the right number to drive down.

| Method | Path | Permission |
| --- | --- | --- |
| GET | `/api/v1/accounting/coa/:id/history` | accounting:v |
| GET | `/api/v1/accounting/expenses/:id/history` | accounting:v |
| GET | `/api/v1/accounting/journal-entries/:id/history` | accounting:v |
| GET | `/api/v1/admin/departments/:id/history` | departments:v |
| GET | `/api/v1/ai/agents/:id/history` | ai:v |
| GET | `/api/v1/ai/conversations/:id/history` | ai:v |
| GET | `/api/v1/appointments/:id/history` | appointments:v |
| GET | `/api/v1/approvals/lines/:id/history` | approvals:v |
| GET | `/api/v1/bank-statements/:id/history` | accounting:v |
| GET | `/api/v1/branches/:id/history` | dashboard:v |
| GET | `/api/v1/canned-jobs/:id/history` | estimates:v |
| GET | `/api/v1/crm/campaigns/:id/history` | crm:v |
| GET | `/api/v1/crm/leads/:id/history` | crm:v |
| GET | `/api/v1/crm/opportunities/:id/history` | crm:v |
| GET | `/api/v1/crm/segments/:id/history` | crm:v |
| GET | `/api/v1/crm/tasks/:id/history` | crm:v |
| GET | `/api/v1/customer-feedback/:id/history` | crm:v |
| GET | `/api/v1/customers/:id/history` | customers:v |
| GET | `/api/v1/dashboard-widgets/:id` | dashboard:v |
| GET | `/api/v1/dashboard-widgets/:id/history` | dashboard:v |
| PUT | `/api/v1/dashboard-widgets/:widgetKey` | dashboard:e |
| GET | `/api/v1/dashboard-widgets/export` | dashboard:x |
| GET | `/api/v1/declined-jobs/:id/history` | estimates:v |
| GET | `/api/v1/delivery-signoffs/:id/history` | jobcards:v |
| GET | `/api/v1/diagnostics/copies/:id/history` | jobcards:v |
| GET | `/api/v1/diagnostics/devices/:id/history` | jobcards:v |
| GET | `/api/v1/diagnostics/findings/:id/history` | jobcards:v |
| GET | `/api/v1/diagnostics/labour/:id/history` | jobcards:v |
| GET | `/api/v1/diagnostics/parts/:id/history` | jobcards:v |
| GET | `/api/v1/diagnostics/readings/:id/history` | jobcards:v |
| GET | `/api/v1/diagnostics/stages/:id/history` | jobcards:v |
| GET | `/api/v1/employees/:id/history` | hr:v |
| GET | `/api/v1/equipment-warranties/:id/history` | accounting:v |
| POST | `/api/v1/estimates/:id/lines/:lineId/decline` | estimates:a |
| GET | `/api/v1/fleets/:id/history` | customers:v |
| GET | `/api/v1/inspection-findings/:id/history` | jobcards:v |
| GET | `/api/v1/inspection-media/:id/history` | jobcards:v |
| GET | `/api/v1/insurance-claims/:id/history` | insurance:v |
| GET | `/api/v1/insurance-policies/:id/history` | insurance:v |
| GET | `/api/v1/integrations/:id/history` | settings:v |
| GET | `/api/v1/integrations/oem-tools/:id/history` | settings:v |
| GET | `/api/v1/inventory/:id/history` | inventory:v |
| GET | `/api/v1/invoice-lines/:id/history` | invoices:v |
| GET | `/api/v1/invoices/:id/history` | invoices:v |
| GET | `/api/v1/kb/dtc/:id/history` | jobcards:v |
| GET | `/api/v1/kb/procedures/:id/history` | jobcards:v |
| GET | `/api/v1/leave-requests/:id/history` | hr:v |
| GET | `/api/v1/loan-contracts/:id/history` | insurance:v |
| GET | `/api/v1/loan-repayments/:id/history` | insurance:v |
| GET | `/api/v1/notifications/:id/history` | dashboard:v |
| GET | `/api/v1/parts-network/members/:id/history` | network:v |
| GET | `/api/v1/parts-network/orders/:id/history` | network:v |
| GET | `/api/v1/parts-network/quotations/:id/history` | network:v |
| GET | `/api/v1/parts-network/requests/:id/history` | network:v |
| GET | `/api/v1/payments/:id/history` | payments:v |
| GET | `/api/v1/payroll/lines/:id/history` | hr:v |
| GET | `/api/v1/payroll/runs/:id/history` | hr:v |
| GET | `/api/v1/procurement/purchase-orders/:id/history` | procurement:v |
| GET | `/api/v1/procurement/requisitions/:id/history` | procurement:v |
| GET | `/api/v1/procurement/suppliers/:id/history` | procurement:v |

_…and 13 more. The full list is in `project-control/API_REGISTRY.json` — every endpoint whose `tests` array is empty._

### Rule guards with no test naming them (2 of 17)

| Rule | Statement | Enforced in |
| --- | --- | --- |
| BR-APPROVALS-checkApprovalCeiling | A value above the role's ceiling must escalate rather than be approved. | `packages/contract/src/rules/approvals.ts` |
| BR-INVENTORY-checkReceipt | Receiving quantity ≤ ordered quantity; over-receipt needs approval. | `packages/contract/src/rules/inventory.ts` |
