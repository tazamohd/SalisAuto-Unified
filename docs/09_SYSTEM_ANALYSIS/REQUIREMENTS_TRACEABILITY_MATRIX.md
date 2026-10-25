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

**Status:** GENERATED · **Sources as of:** 2026-10-25

## The chain

```
STRATEGIC OBJECTIVE → BUSINESS CAPABILITY → REQUIREMENT → ENTITY → API → PERMISSION → SCREEN → TEST
```

Every link below is derived from a real identifier — a permission module, a table name, a route path. Nothing is linked on resemblance, so a blank cell means *no link exists in the source*, not *the generator could not find one*.

## Forward: objective down to test

| Objective | Capability | Requirement | Entities | Endpoints | Permissioned roles | Screens | Rules | Linked test suites |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| OBJ-THROUGHPUT | CAP-WORKSHOP | FR-WORKSHOP-001 | 25 | 228 | 12 | 46 | 0 | 94 |
| OBJ-RETENTION | CAP-CUSTOMERS | FR-CUSTOMERS-001 | 2 | 24 | 9 | 4 | 0 | 41 |
| OBJ-THROUGHPUT | CAP-VEHICLES | FR-VEHICLES-001 | 4 | 64 | 11 | 18 | 0 | 34 |
| OBJ-MARGIN | CAP-INVENTORY | FR-INVENTORY-001 | 6 | 63 | 9 | 11 | 5 | 30 |
| OBJ-MARGIN | CAP-PROCUREMENT | FR-PROCUREMENT-001 | 3 | 33 | 8 | 15 | 4 | 18 |
| OBJ-CASH | CAP-BILLING | FR-BILLING-001 | 4 | 58 | 9 | 10 | 0 | 62 |
| OBJ-CASH | CAP-ACCOUNTING | FR-ACCOUNTING-001 | 22 | 169 | 5 | 35 | 0 | 39 |
| OBJ-CAPACITY | CAP-HR | FR-HR-001 | 12 | 130 | 10 | 22 | 16 | 40 |
| OBJ-RETENTION | CAP-CRM | FR-CRM-001 | 9 | 111 | 7 | 30 | 0 | 34 |
| OBJ-VISIBILITY | CAP-REPORTING | FR-REPORTING-001 | 0 | 5 | 10 | 17 | 0 | 1 |
| OBJ-CONTROL | CAP-GOVERNANCE | FR-GOVERNANCE-001 | 7 | 71 | 10 | 8 | 4 | 16 |
| OBJ-RETENTION | CAP-PORTALS | FR-PORTALS-001 | 0 | 20 | 14 | 51 | 0 | 10 |
| OBJ-THROUGHPUT | CAP-AI | FR-AI-001 | 5 | 42 | 6 | 22 | 0 | 16 |
| OBJ-CONTROL | CAP-PLATFORM | FR-PLATFORM-001 | 13 | 236 | 14 | 152 | 0 | 91 |
| OBJ-CONTROL | CAP-IDENTITY | FR-IDENTITY-001 | 0 | 24 | 0 | 0 | 0 | 30 |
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

### Endpoints with no linked test (98 of 1278)

Linkage is by normalised path — parameters and literal ids wildcarded on both sides — and by HTTP method where the spec states one. A test that exercises an endpoint indirectly, through a golden path or a wrapper that hides the path, will not match, so this over-reports. It is still the right number to drive down.

| Method | Path | Permission |
| --- | --- | --- |
| GET | `/api/v1/accounting/supplier-bills/:id/history` | accounting:v |
| GET | `/api/v1/admin/rbac-matrix/:id/history` | admin:v |
| GET | `/api/v1/admin/rbac-matrix/:module` | — |
| POST | `/api/v1/admin/rbac-matrix/bulk` | — |
| GET | `/api/v1/appointment-series/:id` | appointments:v |
| GET | `/api/v1/appointment-series/:id/history` | appointments:v |
| GET | `/api/v1/appointment-series/export` | appointments:x |
| GET | `/api/v1/call-logs/:id/history` | callcenter:v |
| GET | `/api/v1/commissions/rules` | hr:v |
| POST | `/api/v1/commissions/rules` | hr:c |
| PATCH | `/api/v1/commissions/rules/:id` | hr:e |
| GET | `/api/v1/commissions/statement` | hr:v |
| GET | `/api/v1/compliance/obligations/:id/history` | compliance:v |
| GET | `/api/v1/contracts/:id/history` | accounting:v |
| POST | `/api/v1/document-expiries/:id/acknowledge` | vehicles:e |
| GET | `/api/v1/document-expiry/settings` | vehicles:v |
| POST | `/api/v1/document-expiry/sweep` | vehicles:e |
| GET | `/api/v1/document-templates/:id/history` | admin:v |
| GET | `/api/v1/documents/:id/history` | admin:v |
| DELETE | `/api/v1/drivers/:id` | vehicles:d |
| GET | `/api/v1/drivers/:id/history` | vehicles:v |
| POST | `/api/v1/drivers/bulk-delete` | vehicles:d |
| POST | `/api/v1/drivers/bulk-update` | vehicles:e |
| GET | `/api/v1/emerging-technologies/:id/history` | ai:v |
| GET | `/api/v1/environment/waste-disposals/:id/history` | compliance:v |
| GET | `/api/v1/estimate-videos/:id/history` | estimates:v |
| GET | `/api/v1/franchise/units/:id/history` | admin:v |
| POST | `/api/v1/fuel-logs/import` | vehicles:c |
| GET | `/api/v1/gate-passes/:id/history` | jobcards:v |
| GET | `/api/v1/insurance-case-events/:id/history` | insurance:v |
| GET | `/api/v1/insurance-claim-supplements/:id/history` | insurance:v |
| GET | `/api/v1/insurance-incident-parties/:id/history` | insurance:v |
| GET | `/api/v1/insurance-incidents/:id/history` | insurance:v |
| GET | `/api/v1/insurance-providers/:id/history` | insurance:v |
| GET | `/api/v1/insurance-repair-authorizations/:id/history` | insurance:v |
| DELETE | `/api/v1/invoices/:id/apply-discount-code` | invoices:c |
| GET | `/api/v1/job-timer/reasons` | timeclock:v |
| GET | `/api/v1/job-timer/settings` | timeclock:v |
| GET | `/api/v1/jobs/:id/assignment` | jobcards:v |
| POST | `/api/v1/jobs/:id/assignment/answer` | jobcards:e |
| POST | `/api/v1/jobs/:id/assignment/respond` | jobcards:e |
| PATCH | `/api/v1/maintenance-templates/:id` | vehicles:e |
| GET | `/api/v1/next-gen-technologies/:id/history` | ai:v |
| GET | `/api/v1/performance-reviews/:id/history` | performance:v |
| GET | `/api/v1/performance/criteria/:id/history` | hr:v |
| GET | `/api/v1/quality-control/:id/history` | jobcards:v |
| GET | `/api/v1/quality/calibration/equipment/:id/history` | quality:v |
| GET | `/api/v1/quality/calibration/records/:id/history` | quality:v |
| GET | `/api/v1/quality/nonconformities/:id/history` | quality:v |
| GET | `/api/v1/reorder-rules/:id/history` | inventory:v |
| GET | `/api/v1/repair-case-decisions/:id` | insurance:v |
| GET | `/api/v1/repair-case-decisions/:id/history` | insurance:v |
| GET | `/api/v1/repair-case-decisions/export` | insurance:x |
| GET | `/api/v1/repair-case-lines` | insurance:v |
| GET | `/api/v1/repair-case-lines/:id` | insurance:v |
| GET | `/api/v1/repair-case-lines/:id/history` | insurance:v |
| GET | `/api/v1/repair-case-lines/export` | insurance:x |
| GET | `/api/v1/repair-case-photos` | insurance:v |
| GET | `/api/v1/repair-case-photos/:id` | insurance:v |
| GET | `/api/v1/repair-case-photos/:id/file` | insurance:v |

_…and 38 more. The full list is in `project-control/API_REGISTRY.json` — every endpoint whose `tests` array is empty._

### Rule guards with no test naming them (6 of 28)

| Rule | Statement | Enforced in |
| --- | --- | --- |
| BR-APPROVALS-checkApprovalCeiling | A value above the role's ceiling must escalate rather than be approved. | `packages/contract/src/rules/approvals.ts` |
| BR-FLEET-checkContractUsable | `canUseContract` as a `RuleFailure`, so a route surfaces the reason the way every other rule does and a form shows it on the customer field. `null` when the contract is usable. The message names which half failed — not active, or outside the term — so the refusal reads on its own. | `packages/contract/src/rules/fleet.ts` |
| BR-HR-checkShiftFree | Is the candidate shift clear of the employee's other shifts? Every shift becomes an absolute minute range from its day, so an overnight shift on the 1st that runs to 06:00 collides with a 05:00 start on the 2nd exactly as it should. Ranges are half-open — `[start, end)` — so a shift ending at 16:00 and one starting at 16:00 *touch* and are allowed, the same bounds the database's `tsrange` exclusion constraint uses, so the rule and the constraint cannot disagree. Pure: the caller passes the employee's name for the sentence and the shifts it could read, and gets the first clash back as the 422 shape. | `packages/contract/src/rules/hr.ts` |
| BR-INVENTORY-checkReceipt | Receiving quantity ≤ ordered quantity; over-receipt needs approval. | `packages/contract/src/rules/inventory.ts` |
| BR-PROMOTIONS-checkDiscountCode | Whether `code` may be applied to a document worth `subtotalHalalas` at `nowIso`, and if not, why — in the order a person would say it. Dates and status first (the code is not running), then the money floor, then the two caps. The failure names `code` because that is the field the request body carries; the caller renames nothing. A caller that wants a different field (a form with `promoCode`) rewrites it once, where it knows the name. | `packages/contract/src/rules/promotions.ts` |
| BR-WORKSHOP-checkCheckInPolicy | Whether `checkin → inspection` may proceed under this garage's policy. Three of the four flags gate the move: - `conditionLog` — the walkaround must have been recorded at all. A condition log with no photo yet still counts as logged; that is what makes it a different switch from the next one. - `requirePhoto` — that walkaround must carry at least one photo. The stricter of the two, and a garage may run either alone. - `lateArrivalApproval` — a car more than `LATE_ARRIVAL_GRACE_MINUTES` past its booked start may only be checked in by someone with approve authority. `addOnSuggestions` is deliberately not a gate: the decision it records ("whether the check-in offers add-on suggestions") is an offer the receiver may decline on the customer's behalf, so blocking a vehicle on it would invent a rule the owner was never asked for. It drives what the check-in screen shows, and is listed here so the shape stays the policy's shape. | `packages/contract/src/rules/workshop.ts` |
