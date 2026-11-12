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

**Status:** GENERATED · **Capability:** CAP-INVENTORY · **Sources as of:** 2026-11-12

## Purpose and scope

This domain serves the objective **OBJ-MARGIN** (Protect parts and labour margin). It comprises 11 screens, 65 API endpoints and 1 entities, gated by the `inventory` permission module.


## Actors

| Role | Data scope | Approval ceiling | Grants in this domain |
| --- | --- | --- | --- |
| owner | all | unlimited | `inventory:vcedax` |
| superadmin | platform | unlimited | `inventory:v` |
| manager | branch | SAR 50,000 | `inventory:vcedax` |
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
| `parts` | 19 | yes | yes | yes | yes | `price_halalas`, `cost_halalas` |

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
| GET | `/api/v1/inventory` | inventory:v | generated | — | 17 |
| POST | `/api/v1/inventory` | inventory:c | generated | — | 18 |
| DELETE | `/api/v1/inventory/:id` | inventory:d | generated | — | 2 |
| GET | `/api/v1/inventory/:id` | inventory:v | generated | — | 7 |
| PATCH | `/api/v1/inventory/:id` | inventory:e | generated | — | 3 |
| GET | `/api/v1/inventory/:id/history` | inventory:v | explicit | — | 1 |
| POST | `/api/v1/inventory/:id/movement` | inventory:e | explicit | yes | 8 |
| GET | `/api/v1/inventory/:id/movements` | inventory:v | explicit | — | 3 |
| DELETE | `/api/v1/inventory/:id/reservation` | inventory:e | explicit | — | 3 |
| POST | `/api/v1/inventory/:id/reservation` | inventory:e | explicit | — | 3 |
| POST | `/api/v1/inventory/bulk-delete` | inventory:d | generated | — | 2 |
| POST | `/api/v1/inventory/bulk-update` | inventory:e | generated | — | 2 |
| GET | `/api/v1/inventory/export` | inventory:x | generated | — | 7 |
| GET | `/api/v1/inventory/reports/availability` | inventory:v | explicit | — | 1 |
| POST | `/api/v1/part-requests/:id/issue` | inventory:e | explicit | — | 1 |
| GET | `/api/v1/predictive/pricing` | inventory:v | explicit | — | 1 |
| GET | `/api/v1/predictive/pricing/:partId/history` | inventory:v | explicit | — | 1 |
| POST | `/api/v1/procurement/reorder/evaluate` | inventory:v | explicit | — | 1 |
| GET | `/api/v1/procurement/reorder/status` | inventory:v | explicit | — | 1 |
| GET | `/api/v1/reorder-rules` | inventory:v | generated | — | 1 |
| POST | `/api/v1/reorder-rules` | inventory:c | generated | — | 2 |
| DELETE | `/api/v1/reorder-rules/:id` | inventory:d | generated | — | 1 |
| GET | `/api/v1/reorder-rules/:id` | inventory:v | generated | — | 2 |
| PATCH | `/api/v1/reorder-rules/:id` | inventory:e | generated | — | 1 |
| GET | `/api/v1/reorder-rules/:id/history` | inventory:v | explicit | — | **0** |
| POST | `/api/v1/reorder-rules/bulk-delete` | inventory:d | generated | — | 1 |
| POST | `/api/v1/reorder-rules/bulk-update` | inventory:e | generated | — | 1 |
| GET | `/api/v1/reorder-rules/export` | inventory:x | generated | — | 2 |
| GET | `/api/v1/warehouse-zones` | inventory:v | generated | — | 4 |
| POST | `/api/v1/warehouse-zones` | inventory:c | generated | — | 5 |
| DELETE | `/api/v1/warehouse-zones/:id` | inventory:d | generated | — | 2 |
| GET | `/api/v1/warehouse-zones/:id` | inventory:v | generated | — | 4 |
| PATCH | `/api/v1/warehouse-zones/:id` | inventory:e | generated | — | 3 |
| GET | `/api/v1/warehouse-zones/:id/history` | inventory:v | explicit | — | 1 |
| POST | `/api/v1/warehouse-zones/bulk-delete` | inventory:d | generated | — | 2 |
| POST | `/api/v1/warehouse-zones/bulk-update` | inventory:e | generated | — | 2 |
| GET | `/api/v1/warehouse-zones/export` | inventory:x | generated | — | 3 |
| GET | `/api/v1/workshop-tool-checkouts` | inventory:v | generated | — | 3 |
| GET | `/api/v1/workshop-tool-checkouts/:id` | inventory:v | generated | — | 1 |
| GET | `/api/v1/workshop-tool-checkouts/:id/history` | inventory:v | explicit | — | **0** |
| GET | `/api/v1/workshop-tool-checkouts/export` | inventory:x | generated | — | 1 |
| GET | `/api/v1/workshop-tool-requests` | inventory:v | generated | — | **0** |
| GET | `/api/v1/workshop-tool-requests/:id` | inventory:v | generated | — | 1 |
| POST | `/api/v1/workshop-tool-requests/:id/approve` | inventory:a | explicit | — | 1 |
| POST | `/api/v1/workshop-tool-requests/:id/cancel` | inventory:v | explicit | — | 1 |
| GET | `/api/v1/workshop-tool-requests/:id/history` | inventory:v | explicit | — | **0** |
| POST | `/api/v1/workshop-tool-requests/:id/reject` | inventory:a | explicit | — | 1 |
| GET | `/api/v1/workshop-tool-requests/export` | inventory:x | generated | — | 1 |
| GET | `/api/v1/workshop-tools` | inventory:v | generated | — | 1 |
| POST | `/api/v1/workshop-tools` | inventory:c | generated | — | 3 |
| DELETE | `/api/v1/workshop-tools/:id` | inventory:d | generated | — | 1 |
| GET | `/api/v1/workshop-tools/:id` | inventory:v | generated | — | 3 |
| PATCH | `/api/v1/workshop-tools/:id` | inventory:e | generated | — | 2 |
| POST | `/api/v1/workshop-tools/:id/checkout` | inventory:e | explicit | — | 3 |
| GET | `/api/v1/workshop-tools/:id/history` | inventory:v | explicit | — | **0** |
| POST | `/api/v1/workshop-tools/:id/requests` | inventory:v | explicit | — | 1 |
| POST | `/api/v1/workshop-tools/:id/return` | inventory:e | explicit | — | 2 |
| POST | `/api/v1/workshop-tools/:id/service` | inventory:e | explicit | — | 1 |
| POST | `/api/v1/workshop-tools/bulk-delete` | inventory:d | generated | — | 1 |
| POST | `/api/v1/workshop-tools/bulk-update` | inventory:e | generated | — | 1 |
| GET | `/api/v1/workshop-tools/export` | inventory:x | generated | — | 2 |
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
| BR-INVENTORY-STOCK_ACCOUNT | The accounts a stock movement posts to, by the code the seeded chart uses. Every code here is in the seeded chart (`1200`, `2000`, `5000`, `6000`), so the posting lands on accounts an organization already has rather than on ones it has to be given first. `5000` is the chart's "Cost of Services" and is the only cost-of-sales account the chart carries: parts consumed on a job are cost of sales, and a chart without a second cost account has one home for it. | CONSTANT | `packages/contract/src/rules/inventory.ts` |
| BR-INVENTORY-stockMovementPosting | What a stock movement does to the chart of accounts. A movement is a quantity until it is valued, and a valued movement is a double entry: stock is an asset, so every movement that changes what the organization holds has to move an asset and something else by the same amount. Without this rule the stock ledger and the trial balance describe two different organizations — the quantity is right and the value is missing, which is the failure this function exists to remove. Returns null when the movement posts nothing: - A transfer. The stock leaves one branch and arrives at another inside the same organization, so the organization's inventory does not change and an entry would only move value between two of its own rows. - A movement whose value is unknown. An unknown cost is not a zero cost: a zero-valued entry would leave the books looking right and the stock wrong, and the caller is told why instead. | HELPER | `packages/contract/src/rules/inventory.ts` |

## Lifecycles

### `REORDER_RULE_TRANSITIONS` (reorder)

**Declared transition table** — 2 states, 2 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  active --> paused
  paused --> active
```

### `WAREHOUSE_ZONE_STATUS_TRANSITIONS` (warehouse)

**Declared transition table** — 3 states, 5 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  active --> maintenance
  active --> closed
  maintenance --> active
  maintenance --> closed
```

### `RECEPTION_QUEUE_TRANSITIONS` (workshop-floor)

**Declared transition table** — 4 states, 7 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  waiting --> called
  waiting --> left
  called --> served
  called --> waiting
  called --> left
```

### `serviceBayStatus` (workshop-ops)

**State set only** — states: `active`, `blocked`. No transition table is declared; legal moves are whatever the route handlers check.

### `vehicleChecklistStatus` (workshop-ops)

**State set only** — states: `in_progress`, `completed`. No transition table is declared; legal moves are whatever the route handlers check.

### `tyreSetStatus` (workshop-ops)

**State set only** — states: `fitted`, `stored`, `disposed`. No transition table is declared; legal moves are whatever the route handlers check.

### `storageSlotStatus` (workshop-ops)

**State set only** — states: `active`, `closed`. No transition table is declared; legal moves are whatever the route handlers check.

### `storedItemStatus` (workshop-ops)

**State set only** — states: `stored`, `released`. No transition table is declared; legal moves are whatever the route handlers check.

### `loanerStatus` (workshop-ops)

**State set only** — states: `available`, `maintenance`, `retired`. No transition table is declared; legal moves are whatever the route handlers check.

### `loanerAgreementStatus` (workshop-ops)

**State set only** — states: `out`, `returned`, `cancelled`. No transition table is declared; legal moves are whatever the route handlers check.

### `toolStatus` (workshop-tool)

**State set only** — states: `available`, `checked_out`, `maintenance`, `retired`. No transition table is declared; legal moves are whatever the route handlers check.

### `toolWritableStatus` (workshop-tool)

**State set only** — states: `available`, `maintenance`, `retired`. No transition table is declared; legal moves are whatever the route handlers check.

### `toolRequestStatus` (workshop-tool)

**State set only** — states: `pending`, `approved`, `rejected`, `cancelled`, `fulfilled`. No transition table is declared; legal moves are whatever the route handlers check.


## Screens

| Screen | Route | Surface | Data-backed | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-Inventory | `/inventory` | app | yes | yes | yes | yes | verified | yes |
| F-054 | `/inventory-management` | app | yes | yes | yes | yes | verified | yes |
| F-055 | `/parts-availability` | app | yes | yes | yes | yes | verified | yes |
| F-059 | `/smart-inventory-forecasting` | app | yes | yes | yes | yes | verified | yes |
| F-061 | `/spare-parts` | app | yes | yes | yes | yes | verified | yes |
| F-062 | `/barcode-scanner` | app | yes | yes | yes | yes | verified | yes |
| F-063 | `/internal-warehouse` | app | yes | yes | yes | yes | verified | yes |
| F-064 | `/interactive-3-d-parts` | app | yes | yes | yes | yes | verified | yes |
| F-066 | `/dynamic-pricing` | app | yes | yes | yes | yes | verified | yes |
| F-067 | `/intelligent-price-optimizer` | app | yes | yes | yes | yes | verified | yes |
| F-232 | `/tools` | app | yes | yes | yes | yes | verified | yes |

## Known gaps in this domain

- **5 of 65 endpoints have no test matched to them by path.** Matching is by path string, so this over-reports where a test reaches the endpoint through a helper.
- **10 lifecycles (`serviceBayStatus`, `vehicleChecklistStatus`, `tyreSetStatus`, `storageSlotStatus`, `storedItemStatus`, `loanerStatus`, `loanerAgreementStatus`, `toolStatus`, `toolWritableStatus`, `toolRequestStatus`) declare states but no legal transitions.** An illegal move is refused only where a handler happens to check.
- **1 of 2 relationships have no foreign key.** Integrity depends on application code; nothing cascades.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema.ts` |
| Endpoints and guards | `server/src/routes/ai.ts`, `server/src/routes/collections.ts (generated from server/src/registry.ts)`, `server/src/routes/history.ts`, `server/src/routes/inventory.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | `packages/contract/src/rules/inventory.ts` |
| Screens | `project-control/MASTER_REGISTRY.json` |
