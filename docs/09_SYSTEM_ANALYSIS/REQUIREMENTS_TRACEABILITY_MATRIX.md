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

**Status:** GENERATED · **Sources as of:** 2026-12-15

## The chain

```
STRATEGIC OBJECTIVE → BUSINESS CAPABILITY → REQUIREMENT → ENTITY → API → PERMISSION → SCREEN → TEST
```

Every link below is derived from a real identifier — a permission module, a table name, a route path. Nothing is linked on resemblance, so a blank cell means *no link exists in the source*, not *the generator could not find one*.

## Forward: objective down to test

| Objective | Capability | Requirement | Entities | Endpoints | Permissioned roles | Screens | Rules | Linked test suites |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| OBJ-THROUGHPUT | CAP-WORKSHOP | FR-WORKSHOP-001 | 31 | 282 | 12 | 51 | 0 | 131 |
| OBJ-RETENTION | CAP-CUSTOMERS | FR-CUSTOMERS-001 | 3 | 34 | 9 | 5 | 0 | 69 |
| OBJ-THROUGHPUT | CAP-VEHICLES | FR-VEHICLES-001 | 13 | 135 | 11 | 19 | 0 | 60 |
| OBJ-MARGIN | CAP-INVENTORY | FR-INVENTORY-001 | 6 | 75 | 9 | 13 | 9 | 45 |
| OBJ-MARGIN | CAP-PROCUREMENT | FR-PROCUREMENT-001 | 4 | 40 | 8 | 17 | 6 | 32 |
| OBJ-CASH | CAP-BILLING | FR-BILLING-001 | 4 | 60 | 9 | 13 | 0 | 102 |
| OBJ-CASH | CAP-ACCOUNTING | FR-ACCOUNTING-001 | 29 | 251 | 5 | 43 | 0 | 77 |
| OBJ-CAPACITY | CAP-HR | FR-HR-001 | 12 | 130 | 10 | 22 | 16 | 48 |
| OBJ-RETENTION | CAP-CRM | FR-CRM-001 | 9 | 114 | 7 | 30 | 0 | 37 |
| OBJ-VISIBILITY | CAP-REPORTING | FR-REPORTING-001 | 0 | 5 | 10 | 18 | 0 | 2 |
| OBJ-CONTROL | CAP-GOVERNANCE | FR-GOVERNANCE-001 | 7 | 72 | 10 | 8 | 4 | 19 |
| OBJ-RETENTION | CAP-PORTALS | FR-PORTALS-001 | 0 | 17 | 14 | 42 | 0 | 10 |
| OBJ-THROUGHPUT | CAP-AI | FR-AI-001 | 6 | 51 | 6 | 22 | 0 | 22 |
| OBJ-CONTROL | CAP-PLATFORM | FR-PLATFORM-001 | 13 | 238 | 14 | 56 | 0 | 134 |
| OBJ-CONTROL | CAP-IDENTITY | FR-IDENTITY-001 | 0 | 39 | 0 | 30 | 0 | 46 |
| OBJ-RETENTION | CAP-WEBSITE | FR-WEBSITE-001 | 0 | 2 | 0 | 43 | 0 | 6 |
| OBJ-RETENTION | CAP-CUSTOMERAPP | FR-CUSTOMERAPP-001 | 0 | 23 | 0 | 11 | 0 | 12 |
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

### Endpoints with no linked test (0 of 1568)

Linkage is by normalised path — parameters and literal ids wildcarded on both sides — and by HTTP method where the spec states one. A test that exercises an endpoint indirectly, through a golden path or a wrapper that hides the path, will not match, so this over-reports. It is still the right number to drive down.

_None._


### Rule guards with no test naming them (10 of 32)

| Rule | Statement | Enforced in |
| --- | --- | --- |
| BR-APPROVALS-checkApprovalCeiling | A value above the role's ceiling must escalate rather than be approved. | `packages/contract/src/rules/approvals.ts` |
| BR-FLEET-checkContractUsable | `canUseContract` as a `RuleFailure`, so a route surfaces the reason the way every other rule does and a form shows it on the customer field. `null` when the contract is usable. The message names which half failed — not active, or outside the term — so the refusal reads on its own. | `packages/contract/src/rules/fleet.ts` |
| BR-HR-checkShiftFree | Is the candidate shift clear of the employee's other shifts? Every shift becomes an absolute minute range from its day, so an overnight shift on the 1st that runs to 06:00 collides with a 05:00 start on the 2nd exactly as it should. Ranges are half-open — `[start, end)` — so a shift ending at 16:00 and one starting at 16:00 *touch* and are allowed, the same bounds the database's `tsrange` exclusion constraint uses, so the rule and the constraint cannot disagree. Pure: the caller passes the employee's name for the sentence and the shifts it could read, and gets the first clash back as the 422 shape. | `packages/contract/src/rules/hr.ts` |
| BR-INVENTORY-checkReceipt | Receiving quantity ≤ ordered quantity; over-receipt needs approval. | `packages/contract/src/rules/inventory.ts` |
| BR-PROCUREMENT-checkPurchaseOrderExpectedDate | The expected delivery date cannot fall before the order date. An order cannot be expected to arrive before it was placed. The order date is the server's own — it stamps `orderedAt` — so the check is the server's; the form reuses this rule for its inline message rather than deciding a second time. Both dates are `YYYY-MM-DD`, the shape the API carries, and ISO dates order as strings — so this compares days, not instants. An order with no date yet is not checked: there is no order date to be before. | `packages/contract/src/rules/procurement.ts` |
| BR-PROCUREMENT-checkPurchaseOrderSendable | A purchase order may only be sent to the supplier once it is approved. Sending publishes the order to the supplier's portal, so an unapproved order must never reach a supplier: the ceiling and the segregation of duties around the approval are the controls that keep a commitment honest, and the supplier only sees the order after they have passed. | `packages/contract/src/rules/procurement.ts` |
| BR-PROMOTIONS-checkDiscountCode | Whether `code` may be applied to a document worth `subtotalHalalas` at `nowIso`, and if not, why — in the order a person would say it. Dates and status first (the code is not running), then the money floor, then the two caps. The failure names `code` because that is the field the request body carries; the caller renames nothing. A caller that wants a different field (a form with `promoCode`) rewrites it once, where it knows the name. | `packages/contract/src/rules/promotions.ts` |
| BR-WORKSHOP-checkCheckInPolicy | Whether `checkin → inspection` may proceed under this garage's policy. Three of the four flags gate the move: - `conditionLog` — the walkaround must have been recorded at all. A condition log with no photo yet still counts as logged; that is what makes it a different switch from the next one. - `requirePhoto` — that walkaround must carry at least one photo. The stricter of the two, and a garage may run either alone. - `lateArrivalApproval` — a car more than `LATE_ARRIVAL_GRACE_MINUTES` past its booked start may only be checked in by someone with approve authority. `addOnSuggestions` is deliberately not a gate: the decision it records ("whether the check-in offers add-on suggestions") is an offer the receiver may decline on the customer's behalf, so blocking a vehicle on it would invent a rule the owner was never asked for. It drives what the check-in screen shows, and is listed here so the shape stays the policy's shape. | `packages/contract/src/rules/workshop.ts` |
| BR-WORKSHOP-checkGatePassRelease | Whether a gate pass may be issued for a card, given its invoices. `requiresPayment` is the garage's D-221 answer. On, the car leaves only once the card has an issued invoice and none of its issued invoices is still unpaid — the same counting the invoiced → closed gate uses. Off, the pass is released on account (a fleet or an insurer settles later), and this rule never refuses. The stage rule (`delivery` or later) is the route's own and runs before this one. | `packages/contract/src/rules/workshop.ts` |
| BR-WORKSHOP-checkStageGates | The business gate on one stage edge, after `checkStageTransition` has said the edge exists. Pure, so the route and the automatic moves share it and it is tested without a database. A gate the garage switched off never fails. The `field` names the gate, so a screen can say which step is missing. | `packages/contract/src/rules/workshop.ts` |
