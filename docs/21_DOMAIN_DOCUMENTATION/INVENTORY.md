<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/domains.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/CAPABILITY_REGISTRY.json
       - project-control/API_REGISTRY.json
       - project-control/ENTITY_REGISTRY.json
       - project-control/PERMISSION_REGISTRY.json
       - project-control/BUSINESS_RULES.json
       - project-control/MASTER_REGISTRY.json
-->

# Domain — Parts and inventory

**Status:** GENERATED · **Capability:** CAP-INVENTORY · **Sources as of:** 2026-12-30

## Purpose and scope

This domain serves the objective **OBJ-MARGIN** (Protect parts and labour margin). It comprises 13 screens, 78 API endpoints and 1 entities, gated by the `inventory` permission module.


## Actors

| Role | Data scope | Approval ceiling | Grants in this domain |
| --- | --- | --- | --- |
| owner | all | unlimited | `inventory:vcedax` |
| superadmin | platform | unlimited | `inventory:v` |
| manager | self | may not approve | `inventory:vcedax` |
| advisor | branch | SAR 5,000 | `inventory:v` |
| technician | own | may not approve | `inventory:v` |
| parts | branch | SAR 10,000 | `inventory:vcedax` |
| accountant | all | SAR 25,000 | `inventory:vx` |
| procurement | all | SAR 20,000 | `inventory:vcex` |
| test | all | unlimited | `inventory:vcedax` |

The grant says *which module*. The data scope says *which rows*, and it is enforced by row-level security rather than by the grant.

## Entities

| Table | Columns | Tenant | Branch | Soft delete | RLS | Money columns |
| --- | --- | --- | --- | --- | --- | --- |
| `parts` | 21 | yes | yes | yes | yes | `price_halalas`, `cost_halalas` |

### Relationships

| From | Column | To | Optionality | Enforcement |
| --- | --- | --- | --- | --- |
| `parts` | `org_id` | `organizations` | mandatory | FK |
| `parts` | `branch_id` | `branches` | optional | **convention only** |

Relationships marked *convention only* have no database constraint: an orphaned reference is possible and nothing cascades.

## API surface

| Method | Path | Permission | Kind | Idempotent | Tests |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/ai/predict/inventory` | inventory:v | explicit | — | 2 |
| GET | `/api/v1/inventory` | inventory:? | generated | — | 30 |
| POST | `/api/v1/inventory` | inventory:? | generated | — | 37 |
| DELETE | `/api/v1/inventory/:id` | inventory:? | generated | — | 2 |
| GET | `/api/v1/inventory/:id` | inventory:? | generated | — | 12 |
| PATCH | `/api/v1/inventory/:id` | inventory:? | generated | — | 5 |
| GET | `/api/v1/inventory/:id/history` | inventory:v | explicit | — | 2 |
| POST | `/api/v1/inventory/:id/movement` | inventory:e | explicit | yes | 14 |
| GET | `/api/v1/inventory/:id/movements` | inventory:v | explicit | — | 5 |
| DELETE | `/api/v1/inventory/:id/reservation` | inventory:e | explicit | — | 3 |
| POST | `/api/v1/inventory/:id/reservation` | inventory:e | explicit | — | 5 |
| GET | `/api/v1/inventory/branch-stock` | inventory:v | explicit | — | 12 |
| POST | `/api/v1/inventory/bulk-delete` | inventory:? | generated | — | 2 |
| POST | `/api/v1/inventory/bulk-update` | inventory:? | generated | — | 2 |
| GET | `/api/v1/inventory/export` | inventory:? | generated | — | 12 |
| GET | `/api/v1/inventory/reports/availability` | inventory:v | explicit | — | 1 |
| GET | `/api/v1/inventory/reports/low-stock` | inventory:v | explicit | — | 1 |
| GET | `/api/v1/inventory/reports/valuation` | inventory:v | explicit | — | 1 |
| POST | `/api/v1/part-requests/:id/issue` | inventory:e | explicit | — | 3 |
| GET | `/api/v1/parts-catalog/lookups` | inventory:v | explicit | — | 1 |
| GET | `/api/v1/parts-catalog/search` | inventory:v | explicit | — | 1 |
| GET | `/api/v1/parts-catalog/status` | inventory:v | explicit | — | 1 |
| GET | `/api/v1/parts-catalog/vehicles/:vehicleId/articles` | inventory:v | explicit | — | 1 |
| GET | `/api/v1/parts/:partId/catalog-references` | inventory:v | explicit | — | 4 |
| POST | `/api/v1/parts/:partId/catalog-references` | inventory:e | explicit | — | 2 |
| DELETE | `/api/v1/parts/:partId/catalog-references/:id` | inventory:d | explicit | — | 2 |
| POST | `/api/v1/parts/issue` | inventory:e | explicit | — | 5 |
| POST | `/api/v1/parts/lines/:id/return` | inventory:e | explicit | — | 3 |
| POST | `/api/v1/parts/requests` | inventory:e | explicit | — | 5 |
| GET | `/api/v1/predictive/pricing` | inventory:v | explicit | — | 2 |
| GET | `/api/v1/predictive/pricing/:partId/history` | inventory:v | explicit | — | 2 |
| POST | `/api/v1/procurement/reorder/evaluate` | inventory:v | explicit | — | 1 |
| GET | `/api/v1/procurement/reorder/status` | inventory:v | explicit | — | 1 |
| GET | `/api/v1/reorder-rules` | inventory:? | generated | — | 1 |
| POST | `/api/v1/reorder-rules` | inventory:? | generated | — | 2 |
| DELETE | `/api/v1/reorder-rules/:id` | inventory:? | generated | — | 1 |
| GET | `/api/v1/reorder-rules/:id` | inventory:? | generated | — | 2 |
| PATCH | `/api/v1/reorder-rules/:id` | inventory:? | generated | — | 1 |
| GET | `/api/v1/reorder-rules/:id/history` | inventory:v | explicit | — | 1 |
| POST | `/api/v1/reorder-rules/bulk-delete` | inventory:? | generated | — | 1 |
| POST | `/api/v1/reorder-rules/bulk-update` | inventory:? | generated | — | 1 |
| GET | `/api/v1/reorder-rules/export` | inventory:? | generated | — | 2 |
| GET | `/api/v1/warehouse-zones` | inventory:? | generated | — | 4 |
| POST | `/api/v1/warehouse-zones` | inventory:? | generated | — | 5 |
| DELETE | `/api/v1/warehouse-zones/:id` | inventory:? | generated | — | 2 |
| GET | `/api/v1/warehouse-zones/:id` | inventory:? | generated | — | 4 |
| PATCH | `/api/v1/warehouse-zones/:id` | inventory:? | generated | — | 3 |
| GET | `/api/v1/warehouse-zones/:id/history` | inventory:v | explicit | — | 1 |
| POST | `/api/v1/warehouse-zones/bulk-delete` | inventory:? | generated | — | 2 |
| POST | `/api/v1/warehouse-zones/bulk-update` | inventory:? | generated | — | 2 |
| GET | `/api/v1/warehouse-zones/export` | inventory:? | generated | — | 3 |
| GET | `/api/v1/workshop-tool-checkouts` | inventory:? | generated | — | 3 |
| GET | `/api/v1/workshop-tool-checkouts/:id` | inventory:? | generated | — | 1 |
| GET | `/api/v1/workshop-tool-checkouts/:id/history` | inventory:v | explicit | — | 1 |
| GET | `/api/v1/workshop-tool-checkouts/export` | inventory:? | generated | — | 1 |
| GET | `/api/v1/workshop-tool-requests` | inventory:? | generated | — | 1 |
| GET | `/api/v1/workshop-tool-requests/:id` | inventory:? | generated | — | 2 |
| POST | `/api/v1/workshop-tool-requests/:id/approve` | inventory:a | explicit | — | 1 |
| POST | `/api/v1/workshop-tool-requests/:id/cancel` | inventory:v | explicit | — | 1 |
| GET | `/api/v1/workshop-tool-requests/:id/history` | inventory:v | explicit | — | 2 |
| POST | `/api/v1/workshop-tool-requests/:id/reject` | inventory:a | explicit | — | 1 |
| GET | `/api/v1/workshop-tool-requests/export` | inventory:? | generated | — | 2 |
| GET | `/api/v1/workshop-tools` | inventory:? | generated | — | 1 |
| POST | `/api/v1/workshop-tools` | inventory:? | generated | — | 4 |
| DELETE | `/api/v1/workshop-tools/:id` | inventory:? | generated | — | 1 |
| GET | `/api/v1/workshop-tools/:id` | inventory:? | generated | — | 3 |
| PATCH | `/api/v1/workshop-tools/:id` | inventory:? | generated | — | 2 |
| POST | `/api/v1/workshop-tools/:id/checkout` | inventory:e | explicit | — | 3 |
| GET | `/api/v1/workshop-tools/:id/history` | inventory:v | explicit | — | 1 |
| POST | `/api/v1/workshop-tools/:id/requests` | inventory:v | explicit | — | 2 |
| POST | `/api/v1/workshop-tools/:id/return` | inventory:e | explicit | — | 2 |
| POST | `/api/v1/workshop-tools/:id/service` | inventory:e | explicit | — | 1 |
| POST | `/api/v1/workshop-tools/bulk-delete` | inventory:? | generated | — | 1 |
| POST | `/api/v1/workshop-tools/bulk-update` | inventory:? | generated | — | 1 |
| GET | `/api/v1/workshop-tools/export` | inventory:? | generated | — | 2 |
| GET | `/api/v1/workshop-tools/late-returns` | inventory:v | explicit | — | 3 |
| GET | `/api/v1/workshop-tools/maintenance-due` | inventory:v | explicit | — | 3 |
| GET | `/api/v1/workshop-tools/summary` | inventory:v | explicit | — | 3 |

## Business rules

| ID | Rule | Kind | Enforced in |
| --- | --- | --- | --- |
| BR-INVENTORY-checkMovement | No negative stock unless the part is explicitly backorderable, and never a consumption larger than what is unreserved — unless it consumes a reservation, in which case the reservation is the bound. | GUARD | `packages/contract/src/rules/inventory.ts` |
| BR-INVENTORY-checkReceipt | Receiving quantity ≤ ordered quantity; over-receipt needs approval. | GUARD | `packages/contract/src/rules/inventory.ts` |
| BR-INVENTORY-checkReservation | `Reserved ≤ Available`. | GUARD | `packages/contract/src/rules/inventory.ts` |
| BR-INVENTORY-checkReservationRelease | A release cannot give back more than is held. | GUARD | `packages/contract/src/rules/inventory.ts` |
| BR-INVENTORY-movementDelta | The sign a movement type applies to on-hand quantity. For a transfer this is the sign of the *debit* row. The route writes the paired credit row (+qty against the destination branch) in the same transaction, so the org's books conserve; this function answers "what does the requested row do", which is also the feasibility question the guard below asks. | HELPER | `packages/contract/src/rules/inventory.ts` |
| BR-INVENTORY-nextMovingAverageCost | The moving-average unit cost after stock arrives at a stated cost. The first valued receipt into an empty part establishes its basis. Later receipts against known positive stock average the old and new value, rounded to the nearest halala. Positive stock whose existing cost is unknown stays unknown rather than pretending the new receipt valued the old units too. Negative-stock receipts retain their existing basis; backorder settlement needs its own accounting policy and must not be hidden in this average. | HELPER | `packages/contract/src/rules/inventory.ts` |
| BR-INVENTORY-partNameKey | A part name reduced to the words that identify it: letters and digits only, lower-cased, runs of spacing/punctuation folded to one space. Arabic-Indic digits fold to ASCII the same way `salis_sku_key` folds a SKU, so "Brake Pads (Front)", "brake pads — front" and "BRAKE PADS FRONT" are the same part name. Used only to compare a request's description with the catalogue part its SKU names — never to look a part up. | HELPER | `packages/contract/src/rules/inventory.ts` |
| BR-INVENTORY-partRequestDescriptionMatches | Whether a part request's description names the catalogue part its SKU binds it to. A technician can ask for "Air filter" and bind the request to a brake-pad SKU; the row then says one thing in words and another in its SKU, and a storekeeper issuing "the part the request names" hands over brake pads for an air-filter request (RP10). A request that recorded its part's id needs no such check, and must not have one: the part may have been renamed since. This rule is for the older rows that carry only words and a SKU. | HELPER | `packages/contract/src/rules/inventory.ts` |
| BR-INVENTORY-sellsBelowCost | Whether a sell price is below what the part cost. False while either figure is unknown: an unknown cost is not zero, and nothing can be said about a margin nobody can compute. It warns and never blocks — a clearance price is a decision a workshop may take. Only shown to a role that may see cost. | HELPER | `packages/contract/src/rules/inventory.ts` |
| BR-INVENTORY-shelfDraw | How a quantity leaving a branch's shelf is sourced (2030-XBS, 0137). A branch draws first on its own shelf and then on the stock not yet allocated to any branch — the stock a part created organization-wide, or held before 0137 on a part with no home branch, still has. It never draws on another branch's shelf: that stock has to be transferred first, which is the whole reason the split exists. A backorderable part may go past zero, and the shortfall lands in the unallocated remainder, never on a shelf. `branchHeld` is null when the movement names no branch at all, so only the unallocated remainder is in play. | HELPER | `packages/contract/src/rules/inventory.ts` |
| BR-INVENTORY-STOCK_ACCOUNT | The accounts a stock movement posts to, by the code the seeded chart uses. Every code here is in the seeded chart (`1200`, `2000`, `5000`, `6000`), so the posting lands on accounts an organization already has rather than on ones it has to be given first. `5000` is the chart's "Cost of Services" and is the only cost-of-sales account the chart carries: parts consumed on a job are cost of sales, and a chart without a second cost account has one home for it. | CONSTANT | `packages/contract/src/rules/inventory.ts` |
| BR-INVENTORY-stockMovementPosting | What a stock movement does to the chart of accounts. A movement is a quantity until it is valued, and a valued movement is a double entry: stock is an asset, so every movement that changes what the organization holds has to move an asset and something else by the same amount. Without this rule the stock ledger and the trial balance describe two different organizations — the quantity is right and the value is missing, which is the failure this function exists to remove. Returns null when the movement posts nothing: - A transfer. The stock leaves one branch and arrives at another inside the same organization, so the organization's inventory does not change and an entry would only move value between two of its own rows. - A movement whose value is unknown. An unknown cost is not a zero cost: a zero-valued entry would leave the books looking right and the stock wrong, and the caller is told why instead. | HELPER | `packages/contract/src/rules/inventory.ts` |
| BR-INVENTORY-uncoveredIssuedQty | How many units of each issued part no approved estimate line covers. Matched on SKU and quantity, in the order given (oldest issue first): two brake pads quoted and three issued leaves one uncovered, on the last issue. A part with no SKU, or a quoted line with none, matches nothing: the two descriptions are words, and words are not proof the part was quoted. | HELPER | `packages/contract/src/rules/inventory.ts` |

## Lifecycles

### `REORDER_RULE_TRANSITIONS` (reorder)

**Declared transition table** — 2 states, 2 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  active --> paused
  paused --> active
```

### `WAREHOUSE_ZONE_STATUS_TRANSITIONS` (warehouse)

**Declared transition table** — 3 states, 4 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  active --> maintenance
  active --> closed
  maintenance --> active
  maintenance --> closed
```

### `TOOL_STATUS_TRANSITIONS` (workshop-tool)

**Declared transition table** — 4 states, 8 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  available --> checked_out
  available --> maintenance
  available --> retired
  checked_out --> available
  maintenance --> available
  maintenance --> retired
  retired --> available
  retired --> maintenance
```

### `TOOL_REQUEST_STATUS_TRANSITIONS` (workshop-tool)

**Declared transition table** — 5 states, 4 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  pending --> approved
  pending --> rejected
  pending --> cancelled
  approved --> fulfilled
```

### `partsRequestStatus` (parts-flow)

**State set only** — states: `open`, `sent_to_customer`, `customer_approved`, `customer_rejected`. No transition table is declared; legal moves are whatever the route handlers check.

### `toolWritableStatus` (workshop-tool)

**State set only** — states: `available`, `maintenance`, `retired`. No transition table is declared; legal moves are whatever the route handlers check.


## Screens

| Screen | Route | Surface | Wiring | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-Parts-Catalogue | `/parts-catalogue` | app | data-backed | yes | yes | yes | verified | yes |
| D-Inventory | `/inventory` | app | data-backed | yes | yes | yes | verified | yes |
| D-Part-Detail | `/part-detail` | app | data-backed | yes | yes | yes | verified | yes |
| F-054 | `/inventory-management` | app | data-backed | yes | yes | yes | verified | yes |
| F-055 | `/parts-availability` | app | data-backed | yes | yes | yes | verified | yes |
| F-059 | `/smart-inventory-forecasting` | app | data-backed | yes | yes | yes | verified | yes |
| F-061 | `/spare-parts` | app | data-backed | yes | yes | yes | verified | yes |
| F-062 | `/barcode-scanner` | app | data-backed | yes | yes | yes | verified | yes |
| F-063 | `/internal-warehouse` | app | data-backed | yes | yes | yes | verified | yes |
| F-064 | `/interactive-3-d-parts` | app | data-backed | yes | yes | yes | verified | yes |
| F-066 | `/dynamic-pricing` | app | data-backed | yes | yes | yes | verified | yes |
| F-067 | `/intelligent-price-optimizer` | app | data-backed | yes | yes | yes | verified | yes |
| F-232 | `/tools` | app | data-backed | yes | yes | yes | verified | yes |

## Known gaps in this domain

- **2 lifecycles (`partsRequestStatus`, `toolWritableStatus`) declare states but no legal transitions.** An illegal move is refused only where a handler happens to check.
- **1 of 2 relationships have no foreign key.** Integrity depends on application code; nothing cascades.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema/` |
| Endpoints and guards | `server/src/routes/ai.ts`, `server/src/routes/collections.ts (generated from server/src/registry.ts)`, `server/src/routes/history.ts`, `server/src/routes/inventory.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | `packages/contract/src/rules/inventory.ts` |
| Screens | `project-control/MASTER_REGISTRY.json` |
