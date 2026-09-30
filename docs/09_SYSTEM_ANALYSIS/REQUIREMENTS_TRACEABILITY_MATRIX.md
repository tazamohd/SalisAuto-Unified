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

**Status:** GENERATED · **Sources as of:** 2026-09-27

## The chain

```
STRATEGIC OBJECTIVE → BUSINESS CAPABILITY → REQUIREMENT → ENTITY → API → PERMISSION → SCREEN → TEST
```

Every link below is derived from a real identifier — a permission module, a table name, a route path. Nothing is linked on resemblance, so a blank cell means *no link exists in the source*, not *the generator could not find one*.

## Top of the chain: stated need to capability

The baseline in `project-control/REQUIREMENTS_BASELINE.json` carries 20 business needs, each quoting the workspace document that states it. A need reaches capabilities through the objectives it maps to; the counts below are derived, not asserted.

| Need | Statement | Source document | Objectives | Capabilities | Endpoints | Screens |
| --- | --- | --- | --- | --- | --- | --- |
| BN-001 | A job card is findable and traceable through its whole life - booking, check-in, diagnosis, estimate, repair, quality control, invoice, delivery - so no job is ever lost the way a paper card is. | `docs/01_EXECUTIVE_STRATEGY/EXECUTIVE_SUMMARY.md` | OBJ-THROUGHPUT, OBJ-VISIBILITY | 5 | 148 | 255 |
| BN-002 | Stock is visible in real time and a part cannot be reserved twice: inventory moves through a signed-delta ledger that the server enforces. | `docs/01_EXECUTIVE_STRATEGY/EXECUTIVE_SUMMARY.md` | OBJ-MARGIN | 2 | 50 | 12 |
| BN-003 | An estimate is approved in writing, with an itemised record and an e-signature, so nothing is approved verbally and disputed at collection. | `docs/01_EXECUTIVE_STRATEGY/EXECUTIVE_SUMMARY.md` | OBJ-CASH, OBJ-CONTROL | 5 | 205 | 74 |
| BN-004 | Invoicing complies with ZATCA Phase 2 e-invoicing and VAT is computed and reported by the system, so a VAT return is never assembled by hand. | `docs/01_EXECUTIVE_STRATEGY/EXECUTIVE_SUMMARY.md` | OBJ-CASH, OBJ-CONTROL | 5 | 205 | 74 |
| BN-005 | The customer hears about status changes and approves work through the product - portals, the customer app, SMS - not through an unstructured WhatsApp thread. | `docs/01_EXECUTIVE_STRATEGY/EXECUTIVE_SUMMARY.md` | OBJ-RETENTION | 5 | 77 | 80 |
| BN-006 | One deployment serves many garage organizations, each with branches, and no organization can read another's data. | `docs/01_EXECUTIVE_STRATEGY/EXECUTIVE_SUMMARY.md` | OBJ-CONTROL | 3 | 119 | 56 |
| BN-007 | Financial control is auditable: approvals carry ceilings, duties are segregated, and the audit trail is append-only. | `docs/01_EXECUTIVE_STRATEGY/EXECUTIVE_SUMMARY.md` | OBJ-CONTROL | 3 | 119 | 56 |
| BN-008 | Procurement is controlled: requisitions move to purchase orders through approval with segregation of duties, so cost is visible and controlled. | `docs/01_EXECUTIVE_STRATEGY/EXECUTIVE_SUMMARY.md` | OBJ-MARGIN, OBJ-CONTROL | 5 | 169 | 68 |
| BN-009 | The sales pipeline from lead to opportunity to conversion is managed in the product, and service history drives repeat business through campaigns and segmentation. | `docs/01_EXECUTIVE_STRATEGY/EXECUTIVE_SUMMARY.md` | OBJ-RETENTION | 5 | 77 | 80 |
| BN-010 | Technician capacity is used well: profiles, assignment, schedules and timesheets live in the product so utilisation is measurable. | `docs/01_EXECUTIVE_STRATEGY/EXECUTIVE_SUMMARY.md` | OBJ-CAPACITY | 1 | 72 | 14 |
| BN-011 | Payroll runs in the product with salary data redacted from unauthorised roles and posting segregated from its approval. | `docs/requirements/functional/hr-team.md` | OBJ-CAPACITY, OBJ-CONTROL | 4 | 191 | 70 |
| BN-012 | Owners decide on current numbers: financial statements, operational and executive reports are generated from the ledger, not rebuilt by hand. | `docs/01_EXECUTIVE_STRATEGY/EXECUTIVE_SUMMARY.md` | OBJ-VISIBILITY | 2 | 0 | 206 |
| BN-013 | Insurance claims and vehicle loan workflows are tracked in the product end to end, alongside fleet contracts for corporate customers. | `docs/01_EXECUTIVE_STRATEGY/EXECUTIVE_SUMMARY.md` | OBJ-CASH, OBJ-RETENTION | 7 | 163 | 98 |
| BN-014 | AI assistance earns its place: a conversational assistant, a repair knowledge base and an agent registry automate work with a human confirmation gate. | `docs/01_EXECUTIVE_STRATEGY/EXECUTIVE_SUMMARY.md` | OBJ-THROUGHPUT | 3 | 148 | 49 |
| BN-015 | Every audience the workshop serves has its own surface: customer, technician, supplier and procurement portals, a kiosk for walk-ins, and a call-centre console. | `docs/01_EXECUTIVE_STRATEGY/EXECUTIVE_SUMMARY.md` | OBJ-RETENTION, OBJ-THROUGHPUT | 8 | 225 | 129 |
| BN-016 | Parts sourcing has a B2B network: RFQs go out, quotes come in, and members trade inside the product rather than by phone. | `docs/requirements/functional/inventory-procurement.md` | OBJ-MARGIN | 2 | 50 | 12 |
| BN-017 | Customer and vehicle records are the foundational data layer every other domain references: tenant-scoped, soft-deleted, concurrency-protected, with phone-based lookup. | `docs/requirements/functional/registry.md` | OBJ-CONTROL | 3 | 119 | 56 |
| BN-018 | Customer feedback is captured and scored (CSAT) so retention work has something to act on. | `docs/requirements/functional/registry.md` | OBJ-RETENTION | 5 | 77 | 80 |
| BN-019 | Appointments are scheduled in the product - a calendar of bookings feeding the workshop day - so bay time is planned rather than queued. | `docs/requirements/functional/workshop-operations.md` | OBJ-THROUGHPUT, OBJ-CAPACITY | 4 | 220 | 63 |
| BN-020 | Predefined, priced service packages (canned jobs) are maintained once and applied to estimates, so quoting is fast and consistent. | `docs/requirements/functional/workshop-operations.md` | OBJ-THROUGHPUT | 3 | 148 | 49 |

## Forward: objective down to test

| Objective | Capability | Requirement | Entities | Endpoints | Permissioned roles | Screens | Rules | Linked test suites |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| OBJ-THROUGHPUT | CAP-WORKSHOP | FR-WORKSHOP-001 | 18 | 130 | 12 | 25 | 0 | 35 |
| OBJ-RETENTION | CAP-CUSTOMERS | FR-CUSTOMERS-001 | 2 | 20 | 9 | 4 | 0 | 18 |
| OBJ-THROUGHPUT | CAP-VEHICLES | FR-VEHICLES-001 | 1 | 9 | 11 | 5 | 0 | 10 |
| OBJ-MARGIN | CAP-INVENTORY | FR-INVENTORY-001 | 2 | 22 | 9 | 9 | 5 | 16 |
| OBJ-MARGIN | CAP-PROCUREMENT | FR-PROCUREMENT-001 | 3 | 28 | 8 | 3 | 4 | 7 |
| OBJ-CASH | CAP-BILLING | FR-BILLING-001 | 4 | 26 | 9 | 6 | 0 | 18 |
| OBJ-CASH | CAP-ACCOUNTING | FR-ACCOUNTING-001 | 10 | 60 | 5 | 12 | 0 | 21 |
| OBJ-CAPACITY | CAP-HR | FR-HR-001 | 8 | 72 | 10 | 14 | 2 | 25 |
| OBJ-RETENTION | CAP-CRM | FR-CRM-001 | 7 | 57 | 7 | 15 | 0 | 16 |
| OBJ-VISIBILITY | CAP-REPORTING | FR-REPORTING-001 | 0 | 0 | 10 | 11 | 0 | **0** |
| OBJ-CONTROL | CAP-GOVERNANCE | FR-GOVERNANCE-001 | 1 | 6 | 9 | 2 | 4 | 4 |
| OBJ-RETENTION | CAP-PORTALS | FR-PORTALS-001 | 0 | 0 | 14 | 11 | 0 | **0** |
| OBJ-THROUGHPUT | CAP-AI | FR-AI-001 | 2 | 9 | 0 | 19 | 0 | 3 |
| OBJ-CONTROL | CAP-PLATFORM | FR-PLATFORM-001 | 10 | 85 | 14 | 35 | 0 | 33 |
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

### Baseline blind spots

_None — every stated need is served by at least one capability, and every capability answers at least one stated need._

What remains open on the baseline itself: the needs are **stated** (the workspace carries them) but not yet **signed** by the product owner. Elicitation from documents is done; sign-off is a human step that no generator can do.

### Capabilities with no linked test suite (5 of 18)

| Capability | Endpoints | Screens |
| --- | --- | --- |
| CAP-REPORTING | 0 | 11 |
| CAP-PORTALS | 0 | 11 |
| CAP-WEBSITE | 0 | 39 |
| CAP-CUSTOMERAPP | 0 | 11 |
| CAP-DESIGNSYSTEM | 0 | 195 |

A capability with endpoints but no linked suite is a real gap. A capability with **no endpoints** — the website, the design system, the feature map — is linked through the screen registry’s end-to-end coverage instead, which is the appropriate evidence for a surface with no API behind it.

### Endpoints with no linked test (0 of 552)

Linkage here is by path match between a spec file and a route. A test that exercises an endpoint indirectly — through a helper, or through a golden path — will not match, so this over-reports. It is still the right number to drive down.

_None._


### Rule guards with no test naming them (2 of 18)

| Rule | Statement | Enforced in |
| --- | --- | --- |
| BR-APPROVALS-checkApprovalCeiling | A value above the role's ceiling must escalate rather than be approved. | `packages/contract/src/rules/approvals.ts` |
| BR-INVENTORY-checkReceipt | Receiving quantity ≤ ordered quantity; over-receipt needs approval. | `packages/contract/src/rules/inventory.ts` |
