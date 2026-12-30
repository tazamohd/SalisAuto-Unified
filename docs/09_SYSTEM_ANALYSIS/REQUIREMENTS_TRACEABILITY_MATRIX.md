<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/requirements.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts + server/src/routes/*.ts (functional behaviour)
       - packages/contract/src/rules/*.ts (business rules)
       - packages/contract/src/rbac.ts (security requirements)
       - server/src/db/schema/ (data requirements)
       - server/drizzle/*.sql (isolation requirements)
       - project-control/MASTER_REGISTRY.json (interface requirements)
-->

# Requirements traceability matrix

**Status:** GENERATED · **Sources as of:** 2026-12-29

## The chain

```
STRATEGIC OBJECTIVE → BUSINESS CAPABILITY → REQUIREMENT → ENTITY → API → PERMISSION → SCREEN → TEST
```

Every link below is derived from a real identifier — a permission module, a table name, a route path. Nothing is linked on resemblance, so a blank cell means *no link exists in the source*, not *the generator could not find one*.

## Forward: objective down to test

| Objective | Capability | Requirement | Entities | Endpoints | Permissioned roles | Screens | Rules | Linked test suites |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| OBJ-THROUGHPUT | CAP-WORKSHOP | FR-WORKSHOP-001 | 32 | 338 | 12 | 59 | 0 | 214 |
| OBJ-RETENTION | CAP-CUSTOMERS | FR-CUSTOMERS-001 | 3 | 41 | 9 | 5 | 4 | 108 |
| OBJ-THROUGHPUT | CAP-VEHICLES | FR-VEHICLES-001 | 13 | 139 | 11 | 19 | 4 | 80 |
| OBJ-MARGIN | CAP-INVENTORY | FR-INVENTORY-001 | 6 | 78 | 9 | 13 | 13 | 59 |
| OBJ-MARGIN | CAP-PROCUREMENT | FR-PROCUREMENT-001 | 4 | 44 | 8 | 19 | 8 | 40 |
| OBJ-CASH | CAP-BILLING | FR-BILLING-001 | 4 | 93 | 9 | 13 | 0 | 141 |
| OBJ-CASH | CAP-ACCOUNTING | FR-ACCOUNTING-001 | 29 | 255 | 6 | 46 | 14 | 100 |
| OBJ-CAPACITY | CAP-HR | FR-HR-001 | 12 | 171 | 10 | 23 | 24 | 72 |
| OBJ-RETENTION | CAP-CRM | FR-CRM-001 | 9 | 117 | 7 | 30 | 0 | 43 |
| OBJ-VISIBILITY | CAP-REPORTING | FR-REPORTING-001 | 0 | 5 | 10 | 18 | 0 | 5 |
| OBJ-CONTROL | CAP-GOVERNANCE | FR-GOVERNANCE-001 | 7 | 72 | 10 | 8 | 4 | 20 |
| OBJ-RETENTION | CAP-PORTALS | FR-PORTALS-001 | 0 | 19 | 14 | 44 | 0 | 18 |
| OBJ-THROUGHPUT | CAP-AI | FR-AI-001 | 6 | 51 | 6 | 22 | 0 | 22 |
| OBJ-CONTROL | CAP-PLATFORM | FR-PLATFORM-001 | 13 | 278 | 14 | 59 | 0 | 189 |
| OBJ-CONTROL | CAP-IDENTITY | FR-IDENTITY-001 | 0 | 51 | 0 | 30 | 0 | 63 |
| OBJ-RETENTION | CAP-WEBSITE | FR-WEBSITE-001 | 0 | 2 | 0 | 43 | 0 | 6 |
| OBJ-RETENTION | CAP-CUSTOMERAPP | FR-CUSTOMERAPP-001 | 0 | 30 | 0 | 11 | 0 | 22 |
| OBJ-VISIBILITY | CAP-DESIGNSYSTEM | FR-DESIGNSYSTEM-001 | 0 | 0 | 0 | 28 | 0 | **0** |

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

### Capabilities with no linked test suite (1 of 18)

| Capability | Endpoints | Screens |
| --- | --- | --- |
| CAP-DESIGNSYSTEM | 0 | 28 |

A capability with endpoints but no linked suite is a real gap. A capability with **no endpoints** — the website, the design system, the feature map — is linked through the screen registry’s end-to-end coverage instead, which is the appropriate evidence for a surface with no API behind it.

### Endpoints with no linked test (6 of 1784)

Linkage is by normalised path — parameters and literal ids wildcarded on both sides — and by HTTP method where the spec states one. A test that exercises an endpoint indirectly, through a golden path or a wrapper that hides the path, will not match, so this over-reports. It is still the right number to drive down.

| Method | Path | Permission |
| --- | --- | --- |
| GET | `/api/v1/arrival-signoffs/:id/history` | jobcards:v |
| GET | `/api/v1/billing/invoices/:id/disputes` | invoices:v |
| POST | `/api/v1/billing/invoices/:id/disputes` | invoices:e |
| GET | `/api/v1/service-catalog/:id/history` | appointments:v |
| POST | `/api/v1/service-catalog/bulk-delete` | appointments:? |
| POST | `/api/v1/service-catalog/bulk-update` | appointments:? |


### Rule guards with no test naming them (3 of 42)

| Rule | Statement | Enforced in |
| --- | --- | --- |
| BR-BILLING-checkExplicitAllocations | Why an explicit allocation list is refused, or null. | `packages/contract/src/rules/billing.ts` |
| BR-BILLING-computeExposure | A partner's exposure from its open cleared invoices. `today` is a YYYY-MM-DD; an invoice is overdue when its due date is before today. | `packages/contract/src/rules/billing.ts` |
| BR-WORKSHOP-checkPromisedTime | Whether a time may be promised to a customer now. Judged only when the promise is made or changed: one that has since passed is a late job, and stays on the card as it was given. | `packages/contract/src/rules/workshop.ts` |
