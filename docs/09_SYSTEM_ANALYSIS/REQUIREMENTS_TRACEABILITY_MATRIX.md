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
| OBJ-THROUGHPUT | CAP-WORKSHOP | FR-WORKSHOP-001 | 18 | 135 | 12 | 31 | 0 | 43 |
| OBJ-RETENTION | CAP-CUSTOMERS | FR-CUSTOMERS-001 | 2 | 20 | 9 | 4 | 0 | 24 |
| OBJ-THROUGHPUT | CAP-VEHICLES | FR-VEHICLES-001 | 1 | 10 | 11 | 6 | 0 | 13 |
| OBJ-MARGIN | CAP-INVENTORY | FR-INVENTORY-001 | 2 | 23 | 9 | 10 | 5 | 18 |
| OBJ-MARGIN | CAP-PROCUREMENT | FR-PROCUREMENT-001 | 3 | 28 | 8 | 3 | 4 | 12 |
| OBJ-CASH | CAP-BILLING | FR-BILLING-001 | 4 | 33 | 9 | 7 | 0 | 30 |
| OBJ-CASH | CAP-ACCOUNTING | FR-ACCOUNTING-001 | 11 | 72 | 5 | 13 | 0 | 28 |
| OBJ-CAPACITY | CAP-HR | FR-HR-001 | 12 | 115 | 10 | 18 | 3 | 25 |
| OBJ-RETENTION | CAP-CRM | FR-CRM-001 | 8 | 67 | 7 | 15 | 0 | 14 |
| OBJ-VISIBILITY | CAP-REPORTING | FR-REPORTING-001 | 0 | 0 | 10 | 11 | 0 | **0** |
| OBJ-CONTROL | CAP-GOVERNANCE | FR-GOVERNANCE-001 | 1 | 6 | 9 | 2 | 4 | 3 |
| OBJ-RETENTION | CAP-PORTALS | FR-PORTALS-001 | 0 | 2 | 14 | 13 | 0 | 1 |
| OBJ-THROUGHPUT | CAP-AI | FR-AI-001 | 2 | 27 | 0 | 15 | 0 | 9 |
| OBJ-CONTROL | CAP-PLATFORM | FR-PLATFORM-001 | 10 | 92 | 14 | 36 | 0 | 32 |
| OBJ-CONTROL | CAP-IDENTITY | FR-IDENTITY-001 | 0 | 28 | 0 | 19 | 0 | 28 |
| OBJ-RETENTION | CAP-WEBSITE | FR-WEBSITE-001 | 0 | 0 | 0 | 39 | 0 | **0** |
| OBJ-RETENTION | CAP-CUSTOMERAPP | FR-CUSTOMERAPP-001 | 0 | 0 | 0 | 11 | 0 | **0** |
| OBJ-VISIBILITY | CAP-DESIGNSYSTEM | FR-DESIGNSYSTEM-001 | 0 | 0 | 0 | 179 | 0 | **0** |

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

### Capabilities with no linked test suite (4 of 18)

| Capability | Endpoints | Screens |
| --- | --- | --- |
| CAP-REPORTING | 0 | 11 |
| CAP-WEBSITE | 0 | 39 |
| CAP-CUSTOMERAPP | 0 | 11 |
| CAP-DESIGNSYSTEM | 0 | 179 |

A capability with endpoints but no linked suite is a real gap. A capability with **no endpoints** — the website, the design system, the feature map — is linked through the screen registry’s end-to-end coverage instead, which is the appropriate evidence for a surface with no API behind it.

### Endpoints with no linked test (131 of 658)

Linkage here is by path match between a spec file and a route. A test that exercises an endpoint indirectly — through a helper, or through a golden path — will not match, so this over-reports. It is still the right number to drive down.

| Method | Path | Permission |
| --- | --- | --- |
| GET | `/api/v1/accounting/coa/:id/history` | accounting:v |
| GET | `/api/v1/accounting/expenses/:id/history` | accounting:v |
| POST | `/api/v1/accounting/expenses/:id/pay` | accounting:e |
| GET | `/api/v1/accounting/journal-entries/:id/history` | accounting:v |
| GET | `/api/v1/accounting/supplier-bills/:id` | accounting:v |
| PATCH | `/api/v1/accounting/supplier-bills/:id` | accounting:e |
| GET | `/api/v1/accounting/supplier-bills/:id/history` | accounting:v |
| POST | `/api/v1/accounting/supplier-bills/:id/post` | accounting:a |
| POST | `/api/v1/accounting/supplier-bills/:id/void` | accounting:v |
| GET | `/api/v1/accounting/supplier-bills/export` | accounting:x |
| GET | `/api/v1/admin/departments/:id/history` | departments:v |
| GET | `/api/v1/ai/agents/:id/history` | ai:v |
| POST | `/api/v1/ai/assistant/actions/:id/confirm` | ai:v |
| GET | `/api/v1/ai/assistant/threads/:id` | ai:v |
| POST | `/api/v1/ai/assistant/threads/:id/messages` | ai:v |
| DELETE | `/api/v1/ai/automation/rules/:id` | aiadmin:d |
| PATCH | `/api/v1/ai/automation/rules/:id` | aiadmin:e |
| POST | `/api/v1/ai/automation/rules/:id/test` | aiadmin:e |
| GET | `/api/v1/ai/conversations/:id/history` | ai:v |
| POST | `/api/v1/ai/damage-assessments/:id/discard` | jobcards:e |
| GET | `/api/v1/ai/predict/diagnostics` | jobcards:v |
| GET | `/api/v1/ai/recommend/assignment` | jobcards:v |
| GET | `/api/v1/ai/recommend/schedule` | appointments:v |
| GET | `/api/v1/appointments/:id/history` | appointments:v |
| GET | `/api/v1/approvals/lines/:id/history` | approvals:v |
| GET | `/api/v1/bank-statements/:id/history` | accounting:v |
| GET | `/api/v1/branches/:id/history` | dashboard:v |
| DELETE | `/api/v1/call-logs/:id` | callcenter:d |
| GET | `/api/v1/call-logs/:id` | callcenter:v |
| PATCH | `/api/v1/call-logs/:id` | callcenter:e |
| GET | `/api/v1/call-logs/:id/history` | callcenter:v |
| POST | `/api/v1/call-logs/bulk-delete` | callcenter:d |
| GET | `/api/v1/canned-jobs/:id/history` | estimates:v |
| GET | `/api/v1/credit-notes/:id` | invoices:v |
| POST | `/api/v1/credit-notes/:id/cancel` | invoices:e |
| POST | `/api/v1/credit-notes/:id/issue` | invoices:e |
| POST | `/api/v1/credit-notes/:id/refund` | payments:c |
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

_…and 71 more. The full list is in `project-control/API_REGISTRY.json` — every endpoint whose `tests` array is empty._

### Rule guards with no test naming them (3 of 22)

| Rule | Statement | Enforced in |
| --- | --- | --- |
| BR-APPROVALS-checkApprovalCeiling | A value above the role's ceiling must escalate rather than be approved. | `packages/contract/src/rules/approvals.ts` |
| BR-HR-checkShiftFree | Is the candidate shift clear of the employee's other shifts? Every shift becomes an absolute minute range from its day, so an overnight shift on the 1st that runs to 06:00 collides with a 05:00 start on the 2nd exactly as it should. Ranges are half-open — `[start, end)` — so a shift ending at 16:00 and one starting at 16:00 *touch* and are allowed, the same bounds the database's `tsrange` exclusion constraint uses, so the rule and the constraint cannot disagree. Pure: the caller passes the employee's name for the sentence and the shifts it could read, and gets the first clash back as the 422 shape. | `packages/contract/src/rules/hr.ts` |
| BR-INVENTORY-checkReceipt | Receiving quantity ≤ ordered quantity; over-receipt needs approval. | `packages/contract/src/rules/inventory.ts` |
