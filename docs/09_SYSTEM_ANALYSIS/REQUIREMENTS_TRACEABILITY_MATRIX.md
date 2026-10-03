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

**Status:** GENERATED · **Sources as of:** 2026-10-03

## The chain

```
STRATEGIC OBJECTIVE → BUSINESS CAPABILITY → REQUIREMENT → ENTITY → API → PERMISSION → SCREEN → TEST
```

Every link below is derived from a real identifier — a permission module, a table name, a route path. Nothing is linked on resemblance, so a blank cell means *no link exists in the source*, not *the generator could not find one*.

## Forward: objective down to test

| Objective | Capability | Requirement | Entities | Endpoints | Permissioned roles | Screens | Rules | Linked test suites |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| OBJ-THROUGHPUT | CAP-WORKSHOP | FR-WORKSHOP-001 | 24 | 193 | 12 | 48 | 0 | 44 |
| OBJ-RETENTION | CAP-CUSTOMERS | FR-CUSTOMERS-001 | 3 | 29 | 9 | 5 | 0 | 23 |
| OBJ-THROUGHPUT | CAP-VEHICLES | FR-VEHICLES-001 | 2 | 18 | 11 | 16 | 0 | 18 |
| OBJ-MARGIN | CAP-INVENTORY | FR-INVENTORY-001 | 8 | 75 | 9 | 13 | 5 | 19 |
| OBJ-MARGIN | CAP-PROCUREMENT | FR-PROCUREMENT-001 | 7 | 64 | 8 | 14 | 4 | 7 |
| OBJ-CASH | CAP-BILLING | FR-BILLING-001 | 4 | 45 | 9 | 8 | 0 | 34 |
| OBJ-CASH | CAP-ACCOUNTING | FR-ACCOUNTING-001 | 17 | 126 | 5 | 32 | 0 | 19 |
| OBJ-CAPACITY | CAP-HR | FR-HR-001 | 16 | 151 | 10 | 24 | 3 | 17 |
| OBJ-RETENTION | CAP-CRM | FR-CRM-001 | 9 | 98 | 7 | 29 | 0 | 19 |
| OBJ-VISIBILITY | CAP-REPORTING | FR-REPORTING-001 | 5 | 45 | 10 | 16 | 0 | 1 |
| OBJ-CONTROL | CAP-GOVERNANCE | FR-GOVERNANCE-001 | 1 | 7 | 9 | 2 | 4 | 5 |
| OBJ-RETENTION | CAP-PORTALS | FR-PORTALS-001 | 4 | 37 | 14 | 42 | 0 | 6 |
| OBJ-THROUGHPUT | CAP-AI | FR-AI-001 | 5 | 54 | 6 | 24 | 0 | 5 |
| OBJ-CONTROL | CAP-PLATFORM | FR-PLATFORM-001 | 20 | 209 | 14 | 77 | 0 | 39 |
| OBJ-CONTROL | CAP-IDENTITY | FR-IDENTITY-001 | 0 | 29 | 0 | 19 | 0 | 16 |
| OBJ-RETENTION | CAP-WEBSITE | FR-WEBSITE-001 | 0 | 0 | 0 | 40 | 0 | **0** |
| OBJ-RETENTION | CAP-CUSTOMERAPP | FR-CUSTOMERAPP-001 | 0 | 0 | 0 | 0 | 0 | **0** |
| OBJ-VISIBILITY | CAP-DESIGNSYSTEM | FR-DESIGNSYSTEM-001 | 0 | 0 | 0 | 22 | 0 | **0** |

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

### Capabilities with no linked test suite (3 of 18)

| Capability | Endpoints | Screens |
| --- | --- | --- |
| CAP-WEBSITE | 0 | 40 |
| CAP-CUSTOMERAPP | 0 | 0 |
| CAP-DESIGNSYSTEM | 0 | 22 |

A capability with endpoints but no linked suite is a real gap. A capability with **no endpoints** — the website, the design system, the feature map — is linked through the screen registry’s end-to-end coverage instead, which is the appropriate evidence for a surface with no API behind it.

### Endpoints with no linked test (592 of 1180)

Linkage is by normalised path — parameters and literal ids wildcarded on both sides — and by HTTP method where the spec states one. A test that exercises an endpoint indirectly, through a golden path or a wrapper that hides the path, will not match, so this over-reports. It is still the right number to drive down.

| Method | Path | Permission |
| --- | --- | --- |
| GET | `/api/v1/accounting/coa/:id/history` | accounting:v |
| DELETE | `/api/v1/accounting/contracts/:id` | accounting:d |
| GET | `/api/v1/accounting/contracts/:id` | accounting:v |
| PATCH | `/api/v1/accounting/contracts/:id` | accounting:e |
| GET | `/api/v1/accounting/contracts/:id/history` | accounting:v |
| POST | `/api/v1/accounting/contracts/bulk-delete` | accounting:d |
| POST | `/api/v1/accounting/contracts/bulk-update` | accounting:e |
| GET | `/api/v1/accounting/contracts/export` | accounting:x |
| GET | `/api/v1/accounting/expenses/:id` | accounting:v |
| GET | `/api/v1/accounting/expenses/:id/history` | accounting:v |
| GET | `/api/v1/accounting/expenses/export` | accounting:x |
| GET | `/api/v1/accounting/journal-entries/:id` | accounting:v |
| GET | `/api/v1/accounting/journal-entries/:id/history` | accounting:v |
| GET | `/api/v1/accounting/journal-entries/export` | accounting:x |
| DELETE | `/api/v1/accounting/partners-account/:id` | accounting:d |
| GET | `/api/v1/accounting/partners-account/:id` | accounting:v |
| PATCH | `/api/v1/accounting/partners-account/:id` | accounting:e |
| GET | `/api/v1/accounting/partners-account/:id/history` | accounting:v |
| POST | `/api/v1/accounting/partners-account/bulk-delete` | accounting:d |
| POST | `/api/v1/accounting/partners-account/bulk-update` | accounting:e |
| GET | `/api/v1/accounting/partners-account/export` | accounting:x |
| GET | `/api/v1/accounting/supplier-bills/:id/history` | accounting:v |
| GET | `/api/v1/admin/departments` | departments:v |
| GET | `/api/v1/admin/departments/:id` | departments:v |
| GET | `/api/v1/admin/departments/:id/history` | departments:v |
| POST | `/api/v1/admin/departments/bulk-delete` | departments:d |
| POST | `/api/v1/admin/departments/bulk-update` | departments:e |
| GET | `/api/v1/admin/departments/export` | departments:x |
| DELETE | `/api/v1/admin/workflow-builder/:id` | admin:d |
| GET | `/api/v1/admin/workflow-builder/:id` | admin:v |
| PATCH | `/api/v1/admin/workflow-builder/:id` | admin:e |
| GET | `/api/v1/admin/workflow-builder/:id/history` | admin:v |
| POST | `/api/v1/admin/workflow-builder/bulk-delete` | admin:d |
| POST | `/api/v1/admin/workflow-builder/bulk-update` | admin:e |
| GET | `/api/v1/admin/workflow-builder/export` | admin:x |
| GET | `/api/v1/ai/agents/:id` | ai:v |
| GET | `/api/v1/ai/agents/:id/history` | ai:v |
| GET | `/api/v1/ai/agents/export` | ai:x |
| GET | `/api/v1/ai/conversations/:id` | ai:v |
| GET | `/api/v1/ai/conversations/:id/history` | ai:v |
| GET | `/api/v1/ai/conversations/export` | ai:x |
| DELETE | `/api/v1/ai/price-optimizer/:id` | ai:d |
| GET | `/api/v1/ai/price-optimizer/:id` | ai:v |
| PATCH | `/api/v1/ai/price-optimizer/:id` | ai:e |
| GET | `/api/v1/ai/price-optimizer/:id/history` | ai:v |
| POST | `/api/v1/ai/price-optimizer/bulk-delete` | ai:d |
| POST | `/api/v1/ai/price-optimizer/bulk-update` | ai:e |
| GET | `/api/v1/ai/price-optimizer/export` | ai:x |
| DELETE | `/api/v1/appointments/:id` | appointments:d |
| GET | `/api/v1/appointments/:id/history` | appointments:v |
| POST | `/api/v1/appointments/bulk-delete` | appointments:d |
| POST | `/api/v1/appointments/bulk-update` | appointments:e |
| GET | `/api/v1/approvals/lines` | approvals:v |
| GET | `/api/v1/approvals/lines/:id` | approvals:v |
| GET | `/api/v1/approvals/lines/:id/history` | approvals:v |
| GET | `/api/v1/approvals/lines/export` | approvals:x |
| GET | `/api/v1/bank-statements/:id` | accounting:v |
| GET | `/api/v1/bank-statements/:id/history` | accounting:v |
| GET | `/api/v1/bank-statements/export` | accounting:x |
| DELETE | `/api/v1/bi/dashboard-widgets/:id` | execreports:d |

_…and 532 more. The full list is in `project-control/API_REGISTRY.json` — every endpoint whose `tests` array is empty._

### Rule guards with no test naming them (3 of 23)

| Rule | Statement | Enforced in |
| --- | --- | --- |
| BR-APPROVALS-checkApprovalCeiling | A value above the role's ceiling must escalate rather than be approved. | `packages/contract/src/rules/approvals.ts` |
| BR-HR-checkShiftFree | Is the candidate shift clear of the employee's other shifts? Every shift becomes an absolute minute range from its day, so an overnight shift on the 1st that runs to 06:00 collides with a 05:00 start on the 2nd exactly as it should. Ranges are half-open — `[start, end)` — so a shift ending at 16:00 and one starting at 16:00 *touch* and are allowed, the same bounds the database's `tsrange` exclusion constraint uses, so the rule and the constraint cannot disagree. Pure: the caller passes the employee's name for the sentence and the shifts it could read, and gets the first clash back as the 422 shape. | `packages/contract/src/rules/hr.ts` |
| BR-INVENTORY-checkReceipt | Receiving quantity ≤ ordered quantity; over-receipt needs approval. | `packages/contract/src/rules/inventory.ts` |
