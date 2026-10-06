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

**Status:** GENERATED · **Sources as of:** 2026-10-05

## The chain

```
STRATEGIC OBJECTIVE → BUSINESS CAPABILITY → REQUIREMENT → ENTITY → API → PERMISSION → SCREEN → TEST
```

Every link below is derived from a real identifier — a permission module, a table name, a route path. Nothing is linked on resemblance, so a blank cell means *no link exists in the source*, not *the generator could not find one*.

## Forward: objective down to test

| Objective | Capability | Requirement | Entities | Endpoints | Permissioned roles | Screens | Rules | Linked test suites |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| OBJ-THROUGHPUT | CAP-WORKSHOP | FR-WORKSHOP-001 | 23 | 161 | 12 | 46 | 0 | 60 |
| OBJ-RETENTION | CAP-CUSTOMERS | FR-CUSTOMERS-001 | 2 | 18 | 9 | 4 | 0 | 28 |
| OBJ-THROUGHPUT | CAP-VEHICLES | FR-VEHICLES-001 | 2 | 16 | 11 | 17 | 0 | 19 |
| OBJ-MARGIN | CAP-INVENTORY | FR-INVENTORY-001 | 5 | 48 | 9 | 11 | 5 | 23 |
| OBJ-MARGIN | CAP-PROCUREMENT | FR-PROCUREMENT-001 | 3 | 28 | 8 | 15 | 4 | 12 |
| OBJ-CASH | CAP-BILLING | FR-BILLING-001 | 4 | 48 | 9 | 10 | 0 | 43 |
| OBJ-CASH | CAP-ACCOUNTING | FR-ACCOUNTING-001 | 18 | 109 | 5 | 34 | 0 | 27 |
| OBJ-CAPACITY | CAP-HR | FR-HR-001 | 12 | 103 | 10 | 22 | 3 | 23 |
| OBJ-RETENTION | CAP-CRM | FR-CRM-001 | 9 | 93 | 7 | 30 | 0 | 24 |
| OBJ-VISIBILITY | CAP-REPORTING | FR-REPORTING-001 | 0 | 4 | 10 | 17 | 0 | 1 |
| OBJ-CONTROL | CAP-GOVERNANCE | FR-GOVERNANCE-001 | 7 | 58 | 10 | 7 | 4 | 7 |
| OBJ-RETENTION | CAP-PORTALS | FR-PORTALS-001 | 0 | 6 | 14 | 49 | 0 | 5 |
| OBJ-THROUGHPUT | CAP-AI | FR-AI-001 | 5 | 34 | 6 | 22 | 0 | 7 |
| OBJ-CONTROL | CAP-PLATFORM | FR-PLATFORM-001 | 13 | 167 | 14 | 151 | 0 | 57 |
| OBJ-CONTROL | CAP-IDENTITY | FR-IDENTITY-001 | 0 | 24 | 0 | 0 | 0 | 21 |
| OBJ-RETENTION | CAP-WEBSITE | FR-WEBSITE-001 | 0 | 0 | 0 | 0 | 0 | **0** |
| OBJ-RETENTION | CAP-CUSTOMERAPP | FR-CUSTOMERAPP-001 | 0 | 0 | 0 | 0 | 0 | **0** |
| OBJ-VISIBILITY | CAP-DESIGNSYSTEM | FR-DESIGNSYSTEM-001 | 0 | 0 | 0 | 0 | 0 | **0** |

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
| CAP-WEBSITE | 0 | 0 |
| CAP-CUSTOMERAPP | 0 | 0 |
| CAP-DESIGNSYSTEM | 0 | 0 |

A capability with endpoints but no linked suite is a real gap. A capability with **no endpoints** — the website, the design system, the feature map — is linked through the screen registry’s end-to-end coverage instead, which is the appropriate evidence for a surface with no API behind it.

### Endpoints with no linked test (134 of 917)

Linkage is by normalised path — parameters and literal ids wildcarded on both sides — and by HTTP method where the spec states one. A test that exercises an endpoint indirectly, through a golden path or a wrapper that hides the path, will not match, so this over-reports. It is still the right number to drive down.

| Method | Path | Permission |
| --- | --- | --- |
| GET | `/api/v1/admin/rbac-matrix/:module` | — |
| GET | `/api/v1/admin/rbac-matrix/:module/:role` | — |
| POST | `/api/v1/admin/rbac-matrix/bulk` | — |
| DELETE | `/api/v1/appointments/:id` | appointments:d |
| POST | `/api/v1/appointments/bulk-delete` | appointments:d |
| POST | `/api/v1/appointments/bulk-update` | appointments:e |
| POST | `/api/v1/call-logs/bulk-delete` | callcenter:d |
| DELETE | `/api/v1/contracts/:id` | accounting:d |
| PATCH | `/api/v1/contracts/:id` | accounting:e |
| POST | `/api/v1/contracts/bulk-delete` | accounting:d |
| POST | `/api/v1/contracts/bulk-update` | accounting:e |
| GET | `/api/v1/contracts/export` | accounting:x |
| GET | `/api/v1/dashboard-widgets/:id` | dashboard:v |
| GET | `/api/v1/dashboard-widgets/export` | dashboard:x |
| GET | `/api/v1/delivery-signoffs` | jobcards:v |
| DELETE | `/api/v1/document-templates/:id` | admin:d |
| POST | `/api/v1/document-templates/bulk-delete` | admin:d |
| POST | `/api/v1/document-templates/bulk-update` | admin:e |
| POST | `/api/v1/documents/bulk-delete` | admin:d |
| POST | `/api/v1/documents/bulk-update` | admin:e |
| DELETE | `/api/v1/environment/waste-disposals/:id` | compliance:d |
| GET | `/api/v1/environment/waste-disposals/:id` | compliance:v |
| PATCH | `/api/v1/environment/waste-disposals/:id` | compliance:e |
| POST | `/api/v1/environment/waste-disposals/bulk-delete` | compliance:d |
| POST | `/api/v1/environment/waste-disposals/bulk-update` | compliance:e |
| GET | `/api/v1/environment/waste-disposals/export` | compliance:x |
| POST | `/api/v1/equipment-warranties/bulk-delete` | accounting:d |
| POST | `/api/v1/equipment-warranties/bulk-update` | accounting:e |
| DELETE | `/api/v1/fleets/:id` | customers:d |
| GET | `/api/v1/fleets/:id` | customers:v |
| POST | `/api/v1/fleets/bulk-delete` | customers:d |
| POST | `/api/v1/fleets/bulk-update` | customers:e |
| GET | `/api/v1/fleets/export` | customers:x |
| DELETE | `/api/v1/franchise/units/:id` | admin:d |
| POST | `/api/v1/franchise/units/bulk-delete` | admin:d |
| POST | `/api/v1/franchise/units/bulk-update` | admin:e |
| GET | `/api/v1/gateway-payments/:id/refunds` | payments:v |
| POST | `/api/v1/inspection-media` | jobcards:c |
| GET | `/api/v1/insurance-case-events` | insurance:v |
| GET | `/api/v1/insurance-case-events/:id` | insurance:v |
| GET | `/api/v1/insurance-case-events/export` | insurance:x |
| GET | `/api/v1/insurance-claim-supplements` | insurance:v |
| GET | `/api/v1/insurance-claim-supplements/:id` | insurance:v |
| GET | `/api/v1/insurance-claim-supplements/export` | insurance:x |
| POST | `/api/v1/insurance-claims/:id/events` | insurance:c |
| GET | `/api/v1/insurance-incident-parties/:id` | insurance:v |
| GET | `/api/v1/insurance-incident-parties/export` | insurance:x |
| GET | `/api/v1/insurance-incidents/:id` | insurance:v |
| POST | `/api/v1/insurance-incidents/:id/events` | insurance:c |
| GET | `/api/v1/insurance-incidents/export` | insurance:x |
| DELETE | `/api/v1/insurance-providers/:id` | insurance:d |
| GET | `/api/v1/insurance-providers/:id` | insurance:v |
| POST | `/api/v1/insurance-providers/bulk-delete` | insurance:d |
| POST | `/api/v1/insurance-providers/bulk-update` | insurance:e |
| GET | `/api/v1/insurance-providers/export` | insurance:x |
| GET | `/api/v1/insurance-repair-authorizations` | insurance:v |
| GET | `/api/v1/insurance-repair-authorizations/:id` | insurance:v |
| GET | `/api/v1/insurance-repair-authorizations/export` | insurance:x |
| GET | `/api/v1/invoices/:id/gateway-payments` | payments:v |
| DELETE | `/api/v1/jobs/:id` | jobcards:d |

_…and 74 more. The full list is in `project-control/API_REGISTRY.json` — every endpoint whose `tests` array is empty._

### Rule guards with no test naming them (3 of 23)

| Rule | Statement | Enforced in |
| --- | --- | --- |
| BR-APPROVALS-checkApprovalCeiling | A value above the role's ceiling must escalate rather than be approved. | `packages/contract/src/rules/approvals.ts` |
| BR-HR-checkShiftFree | Is the candidate shift clear of the employee's other shifts? Every shift becomes an absolute minute range from its day, so an overnight shift on the 1st that runs to 06:00 collides with a 05:00 start on the 2nd exactly as it should. Ranges are half-open — `[start, end)` — so a shift ending at 16:00 and one starting at 16:00 *touch* and are allowed, the same bounds the database's `tsrange` exclusion constraint uses, so the rule and the constraint cannot disagree. Pure: the caller passes the employee's name for the sentence and the shifts it could read, and gets the first clash back as the 422 shape. | `packages/contract/src/rules/hr.ts` |
| BR-INVENTORY-checkReceipt | Receiving quantity ≤ ordered quantity; over-receipt needs approval. | `packages/contract/src/rules/inventory.ts` |
