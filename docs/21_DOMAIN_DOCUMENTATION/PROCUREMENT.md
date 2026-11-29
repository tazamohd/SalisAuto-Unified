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

# Domain — Procurement

**Status:** GENERATED · **Capability:** CAP-PROCUREMENT · **Sources as of:** 2026-11-29

## Purpose and scope

This domain serves the objective **OBJ-MARGIN** (Protect parts and labour margin). It comprises 19 screens, 48 API endpoints and 2 entities, gated by the `procurement` permission module.


## Actors

| Role | Data scope | Approval ceiling | Grants in this domain |
| --- | --- | --- | --- |
| owner | all | unlimited | `procurement:vcedax` |
| superadmin | platform | unlimited | `procurement:v` |
| manager | external | may not approve | `procurement:vcax` |
| parts | branch | SAR 10,000 | `procurement:vce` |
| accountant | all | SAR 25,000 | `procurement:vax` |
| procurement | all | SAR 20,000 | `procurement:vcedax` |
| supplier | external | may not approve | `procurement:v` |
| test | all | unlimited | `procurement:vcedax` |

The grant says *which module*. The data scope says *which rows*, and it is enforced by row-level security rather than by the grant.

## Entities

| Table | Columns | Tenant | Branch | Soft delete | RLS | Money columns |
| --- | --- | --- | --- | --- | --- | --- |
| `suppliers` | 17 | yes | yes | yes | yes | — |
| `requisitions` | 20 | yes | yes | yes | yes | `estimated_total_halalas` |

### Relationships

| From | Column | To | Optionality | Enforcement |
| --- | --- | --- | --- | --- |
| `suppliers` | `org_id` | `organizations` | mandatory | FK |
| `suppliers` | `branch_id` | `branches` | optional | **convention only** |
| `requisitions` | `org_id` | `organizations` | mandatory | FK |
| `requisitions` | `branch_id` | `branches` | optional | **convention only** |

Relationships marked *convention only* have no database constraint: an orphaned reference is possible and nothing cascades.

## API surface

| Method | Path | Permission | Kind | Idempotent | Tests |
| --- | --- | --- | --- | --- | --- |
| POST | `/api/v1/part-warranties/:id/claims` | procurement:c | explicit | — | 1 |
| GET | `/api/v1/part-warranty-claims` | procurement:? | generated | — | **0** |
| GET | `/api/v1/part-warranty-claims/:id` | procurement:? | generated | — | **0** |
| GET | `/api/v1/part-warranty-claims/:id/history` | procurement:v | explicit | — | **0** |
| POST | `/api/v1/part-warranty-claims/:id/transition` | — | explicit | — | 1 |
| GET | `/api/v1/part-warranty-claims/export` | procurement:? | generated | — | **0** |
| POST | `/api/v1/parts/goods-receipt-lines/:id/return` | procurement:e | explicit | — | 1 |
| POST | `/api/v1/parts/lines/:id/pick` | procurement:e | explicit | — | 1 |
| POST | `/api/v1/parts/lines/:id/rfq` | procurement:e | explicit | — | 1 |
| GET | `/api/v1/parts/purchase-orders/:id/match` | procurement:v | explicit | — | 1 |
| GET | `/api/v1/parts/requests` | procurement:v | explicit | — | 1 |
| GET | `/api/v1/parts/requests/:id` | procurement:v | explicit | — | 2 |
| POST | `/api/v1/parts/requests/:id/purchase-orders` | procurement:c | explicit | — | 1 |
| POST | `/api/v1/parts/requests/:id/send` | procurement:e | explicit | — | 1 |
| POST | `/api/v1/parts/rfqs/:id/quotes` | procurement:e | explicit | — | 1 |
| GET | `/api/v1/procurement/deliveries` | procurement:v | explicit | — | 2 |
| GET | `/api/v1/procurement/purchase-orders` | procurement:? | generated | — | 4 |
| POST | `/api/v1/procurement/purchase-orders` | procurement:c | explicit | — | 15 |
| GET | `/api/v1/procurement/purchase-orders/:id` | procurement:? | generated | — | 6 |
| PATCH | `/api/v1/procurement/purchase-orders/:id` | procurement:e | explicit | — | 4 |
| POST | `/api/v1/procurement/purchase-orders/:id/approve` | procurement:a | explicit | — | 14 |
| GET | `/api/v1/procurement/purchase-orders/:id/history` | procurement:v | explicit | — | 1 |
| GET | `/api/v1/procurement/purchase-orders/:id/lines` | procurement:v | explicit | — | 16 |
| POST | `/api/v1/procurement/purchase-orders/:id/receive` | procurement:e | explicit | yes | 17 |
| GET | `/api/v1/procurement/purchase-orders/export` | procurement:? | generated | — | 6 |
| GET | `/api/v1/procurement/reports/open-payables` | procurement:v | explicit | — | 1 |
| GET | `/api/v1/procurement/reports/summary` | procurement:v | explicit | — | 2 |
| GET | `/api/v1/procurement/requisitions` | procurement:? | generated | — | 4 |
| POST | `/api/v1/procurement/requisitions` | procurement:c | explicit | — | 7 |
| GET | `/api/v1/procurement/requisitions/:id` | procurement:? | generated | — | 7 |
| PATCH | `/api/v1/procurement/requisitions/:id` | procurement:e | explicit | — | 4 |
| POST | `/api/v1/procurement/requisitions/:id/approve` | procurement:a | explicit | — | 5 |
| GET | `/api/v1/procurement/requisitions/:id/history` | procurement:v | explicit | — | 1 |
| GET | `/api/v1/procurement/requisitions/:id/lines` | procurement:v | explicit | — | 3 |
| POST | `/api/v1/procurement/requisitions/:id/reject` | procurement:a | explicit | — | 2 |
| POST | `/api/v1/procurement/requisitions/:id/submit` | procurement:e | explicit | — | 7 |
| GET | `/api/v1/procurement/requisitions/:id/workflow` | procurement:v | explicit | — | 1 |
| GET | `/api/v1/procurement/requisitions/export` | procurement:? | generated | — | 7 |
| GET | `/api/v1/procurement/suppliers` | procurement:? | generated | — | 5 |
| POST | `/api/v1/procurement/suppliers` | procurement:? | generated | — | 15 |
| DELETE | `/api/v1/procurement/suppliers/:id` | procurement:? | generated | — | 2 |
| GET | `/api/v1/procurement/suppliers/:id` | procurement:? | generated | — | 2 |
| PATCH | `/api/v1/procurement/suppliers/:id` | procurement:? | generated | — | 4 |
| GET | `/api/v1/procurement/suppliers/:id/history` | procurement:v | explicit | — | 1 |
| POST | `/api/v1/procurement/suppliers/bulk-delete` | procurement:? | generated | — | 2 |
| POST | `/api/v1/procurement/suppliers/bulk-update` | procurement:? | generated | — | 2 |
| GET | `/api/v1/procurement/suppliers/export` | procurement:? | generated | — | 2 |
| GET | `/api/v1/procurement/tasks` | procurement:v | explicit | — | 1 |

## Business rules

| ID | Rule | Kind | Enforced in |
| --- | --- | --- | --- |
| BR-PROCUREMENT-checkPurchaseOrderApprovable | A purchase order may only be approved while it is a draft. | GUARD | `packages/contract/src/rules/procurement.ts` |
| BR-PROCUREMENT-checkReceive | Receiving quantity ≤ ordered quantity (§5b). An over-receipt is never returned as `ok`: the caller must refuse it or route it to approval. | GUARD | `packages/contract/src/rules/procurement.ts` |
| BR-PROCUREMENT-purchaseOrderTotals | `subtotal + VAT`, summed from the lines by the server. Never sent by the client — a purchase order's total is decided here. | HELPER | `packages/contract/src/rules/procurement.ts` |
| BR-PROCUREMENT-requisitionEstimatedTotalHalalas | The VAT-exclusive estimated value of a requisition's lines. | HELPER | `packages/contract/src/rules/procurement.ts` |

## Lifecycles

### `PART_WARRANTY_CLAIM_TRANSITIONS` (partWarranty)

**Declared transition table** — 6 states, 6 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  draft --> submitted
  draft --> cancelled
  submitted --> accepted
  submitted --> rejected
  submitted --> cancelled
  accepted --> settled
```

### `SUPPLIER_STATUS_TRANSITIONS` (procurement)

**Declared transition table** — 2 states, 2 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  active --> inactive
  inactive --> active
```

### `REQUISITION_STATUS_TRANSITIONS` (procurement)

**Declared transition table** — 5 states, 5 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  draft --> submitted
  draft --> rejected
  submitted --> approved
  submitted --> rejected
  approved --> ordered
```

### `PURCHASE_ORDER_STATUS_TRANSITIONS` (procurement)

**Declared transition table** — 6 states, 8 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  draft --> approved
  approved --> sent
  approved --> receiving
  approved --> received
  sent --> receiving
  sent --> received
  receiving --> received
  received --> closed
```


## Screens

| Screen | Route | Surface | Data-backed | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-PurchaseOrder | `/purchase-order` | app | yes | yes | yes | yes | verified | yes |
| D-Purchase-Order-Detail | `/purchase-order-detail` | app | yes | yes | yes | yes | verified | yes |
| D-Goods-Receipt | `/goods-receipt` | app | yes | yes | yes | yes | verified | yes |
| D-Parts-Desk | `/parts-desk` | app | yes | yes | yes | yes | verified | yes |
| D-Parts-Receiving | `/parts-receiving` | app | yes | yes | yes | yes | verified | yes |
| F-056 | `/parts-auto-reorder` | app | yes | yes | yes | yes | verified | yes |
| F-060 | `/automated-reordering` | app | yes | yes | yes | yes | verified | yes |
| F-068 | `/suppliers` | app | yes | yes | yes | yes | verified | yes |
| F-069 | `/purchase-orders` | app | yes | yes | yes | yes | verified | yes |
| F-079 | `/purchase-agent-dashboard` | app | yes | yes | yes | yes | verified | yes |
| F-080 | `/purchase-agent-tasks` | app | yes | yes | yes | yes | verified | yes |
| F-081 | `/purchase-agent-quotations` | app | yes | yes | yes | yes | verified | yes |
| F-082 | `/purchase-agent-payments` | app | yes | yes | yes | yes | verified | yes |
| F-083 | `/purchase-agent-delivery` | app | yes | yes | yes | yes | verified | yes |
| F-084 | `/purchase-agent-orders` | app | yes | yes | yes | yes | verified | yes |
| F-085 | `/purchase-agent-suppliers` | app | yes | yes | yes | yes | verified | yes |
| F-086 | `/purchase-agent-inventory` | app | yes | yes | yes | yes | verified | yes |
| F-088 | `/purchase-agent-tracking` | app | yes | yes | yes | yes | verified | yes |
| F-089 | `/purchase-agent-reports` | app | yes | yes | yes | yes | verified | yes |

## Known gaps in this domain

- **4 of 48 endpoints have no test matched to them by path.** Matching is by path string, so this over-reports where a test reaches the endpoint through a helper.
- **2 of 4 relationships have no foreign key.** Integrity depends on application code; nothing cascades.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema.ts` |
| Endpoints and guards | `server/src/routes/part-warranties.ts`, `server/src/routes/collections.ts (generated from server/src/registry.ts)`, `server/src/routes/history.ts`, `server/src/routes/parts-flow.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | `packages/contract/src/rules/procurement.ts` |
| Screens | `project-control/MASTER_REGISTRY.json` |
