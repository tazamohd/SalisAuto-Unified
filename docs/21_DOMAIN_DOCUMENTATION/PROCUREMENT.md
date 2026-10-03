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

**Status:** GENERATED · **Capability:** CAP-PROCUREMENT · **Sources as of:** 2026-10-03

## Purpose and scope

This domain serves the objective **OBJ-MARGIN** (Protect parts and labour margin). It comprises 14 screens, 64 API endpoints and 3 entities, gated by the `procurement` permission module.


## Actors

| Role | Data scope | Approval ceiling | Grants in this domain |
| --- | --- | --- | --- |
| owner | all | unlimited | `procurement:vcedax` |
| superadmin | platform | unlimited | `procurement:v` |
| manager | branch | SAR 50,000 | `procurement:vcax` |
| parts | branch | SAR 10,000 | `procurement:vc` |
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
| `shipments` | 20 | yes | yes | yes | yes | — |

### Relationships

| From | Column | To | Optionality | Enforcement |
| --- | --- | --- | --- | --- |
| `suppliers` | `org_id` | `organizations` | mandatory | FK |
| `suppliers` | `branch_id` | `branches` | optional | **convention only** |
| `requisitions` | `org_id` | `organizations` | mandatory | FK |
| `requisitions` | `branch_id` | `branches` | optional | **convention only** |
| `shipments` | `org_id` | `organizations` | mandatory | FK |
| `shipments` | `branch_id` | `branches` | optional | **convention only** |
| `shipments` | `purchase_order_id` | `purchase_orders` | optional | **convention only** |
| `shipments` | `supplier_id` | `suppliers` | optional | **convention only** |

Relationships marked *convention only* have no database constraint: an orphaned reference is possible and nothing cascades.

## API surface

| Method | Path | Permission | Kind | Idempotent | Tests |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/procurement/network-quotes` | procurement:v | generated | — | 1 |
| POST | `/api/v1/procurement/network-quotes` | procurement:c | generated | — | 1 |
| DELETE | `/api/v1/procurement/network-quotes/:id` | procurement:d | generated | — | **0** |
| GET | `/api/v1/procurement/network-quotes/:id` | procurement:v | generated | — | **0** |
| PATCH | `/api/v1/procurement/network-quotes/:id` | procurement:e | generated | — | **0** |
| GET | `/api/v1/procurement/network-quotes/:id/history` | procurement:v | explicit | — | **0** |
| POST | `/api/v1/procurement/network-quotes/bulk-delete` | procurement:d | generated | — | **0** |
| POST | `/api/v1/procurement/network-quotes/bulk-update` | procurement:e | generated | — | **0** |
| GET | `/api/v1/procurement/network-quotes/export` | procurement:x | generated | — | **0** |
| GET | `/api/v1/procurement/purchase-orders` | procurement:v | generated | — | **0** |
| POST | `/api/v1/procurement/purchase-orders` | procurement:c | explicit | — | 3 |
| GET | `/api/v1/procurement/purchase-orders/:id` | procurement:v | generated | — | 1 |
| PATCH | `/api/v1/procurement/purchase-orders/:id` | procurement:e | explicit | — | 1 |
| POST | `/api/v1/procurement/purchase-orders/:id/approve` | procurement:a | explicit | — | 1 |
| GET | `/api/v1/procurement/purchase-orders/:id/history` | procurement:v | explicit | — | **0** |
| GET | `/api/v1/procurement/purchase-orders/:id/lines` | procurement:v | explicit | — | 1 |
| POST | `/api/v1/procurement/purchase-orders/:id/receive` | procurement:e | explicit | yes | 2 |
| GET | `/api/v1/procurement/purchase-orders/export` | procurement:x | generated | — | 1 |
| GET | `/api/v1/procurement/reports` | procurement:v | generated | — | 1 |
| POST | `/api/v1/procurement/reports` | procurement:c | generated | — | 1 |
| DELETE | `/api/v1/procurement/reports/:id` | procurement:d | generated | — | **0** |
| GET | `/api/v1/procurement/reports/:id` | procurement:v | generated | — | **0** |
| PATCH | `/api/v1/procurement/reports/:id` | procurement:e | generated | — | **0** |
| GET | `/api/v1/procurement/reports/:id/history` | procurement:v | explicit | — | **0** |
| POST | `/api/v1/procurement/reports/bulk-delete` | procurement:d | generated | — | **0** |
| POST | `/api/v1/procurement/reports/bulk-update` | procurement:e | generated | — | **0** |
| GET | `/api/v1/procurement/reports/export` | procurement:x | generated | — | **0** |
| GET | `/api/v1/procurement/requisitions` | procurement:v | generated | — | **0** |
| POST | `/api/v1/procurement/requisitions` | procurement:c | explicit | — | 2 |
| GET | `/api/v1/procurement/requisitions/:id` | procurement:v | generated | — | 1 |
| PATCH | `/api/v1/procurement/requisitions/:id` | procurement:e | explicit | — | 1 |
| POST | `/api/v1/procurement/requisitions/:id/approve` | procurement:a | explicit | — | **0** |
| GET | `/api/v1/procurement/requisitions/:id/history` | procurement:v | explicit | — | **0** |
| GET | `/api/v1/procurement/requisitions/:id/lines` | procurement:v | explicit | — | **0** |
| POST | `/api/v1/procurement/requisitions/:id/reject` | procurement:a | explicit | — | **0** |
| POST | `/api/v1/procurement/requisitions/:id/submit` | procurement:e | explicit | — | 1 |
| GET | `/api/v1/procurement/requisitions/export` | procurement:x | generated | — | 1 |
| GET | `/api/v1/procurement/shipments` | procurement:v | generated | — | 1 |
| POST | `/api/v1/procurement/shipments` | procurement:c | generated | — | 1 |
| DELETE | `/api/v1/procurement/shipments/:id` | procurement:d | generated | — | **0** |
| GET | `/api/v1/procurement/shipments/:id` | procurement:v | generated | — | **0** |
| PATCH | `/api/v1/procurement/shipments/:id` | procurement:e | generated | — | **0** |
| GET | `/api/v1/procurement/shipments/:id/history` | procurement:v | explicit | — | **0** |
| POST | `/api/v1/procurement/shipments/bulk-delete` | procurement:d | generated | — | **0** |
| POST | `/api/v1/procurement/shipments/bulk-update` | procurement:e | generated | — | **0** |
| GET | `/api/v1/procurement/shipments/export` | procurement:x | generated | — | **0** |
| GET | `/api/v1/procurement/suppliers` | procurement:v | generated | — | 1 |
| POST | `/api/v1/procurement/suppliers` | procurement:c | generated | — | 3 |
| DELETE | `/api/v1/procurement/suppliers/:id` | procurement:d | generated | — | **0** |
| GET | `/api/v1/procurement/suppliers/:id` | procurement:v | generated | — | **0** |
| PATCH | `/api/v1/procurement/suppliers/:id` | procurement:e | generated | — | 1 |
| GET | `/api/v1/procurement/suppliers/:id/history` | procurement:v | explicit | — | **0** |
| POST | `/api/v1/procurement/suppliers/bulk-delete` | procurement:d | generated | — | **0** |
| POST | `/api/v1/procurement/suppliers/bulk-update` | procurement:e | generated | — | **0** |
| GET | `/api/v1/procurement/suppliers/export` | procurement:x | generated | — | **0** |
| GET | `/api/v1/procurement/tasks` | procurement:v | generated | — | 1 |
| POST | `/api/v1/procurement/tasks` | procurement:c | generated | — | 1 |
| DELETE | `/api/v1/procurement/tasks/:id` | procurement:d | generated | — | **0** |
| GET | `/api/v1/procurement/tasks/:id` | procurement:v | generated | — | **0** |
| PATCH | `/api/v1/procurement/tasks/:id` | procurement:e | generated | — | **0** |
| GET | `/api/v1/procurement/tasks/:id/history` | procurement:v | explicit | — | **0** |
| POST | `/api/v1/procurement/tasks/bulk-delete` | procurement:d | generated | — | **0** |
| POST | `/api/v1/procurement/tasks/bulk-update` | procurement:e | generated | — | **0** |
| GET | `/api/v1/procurement/tasks/export` | procurement:x | generated | — | **0** |

## Business rules

| ID | Rule | Kind | Enforced in |
| --- | --- | --- | --- |
| BR-PROCUREMENT-checkPurchaseOrderApprovable | A purchase order may only be approved while it is a draft. | GUARD | `packages/contract/src/rules/procurement.ts` |
| BR-PROCUREMENT-checkReceive | Receiving quantity ≤ ordered quantity (§5b). An over-receipt is never returned as `ok`: the caller must refuse it or route it to approval. | GUARD | `packages/contract/src/rules/procurement.ts` |
| BR-PROCUREMENT-purchaseOrderTotals | `subtotal + VAT`, summed from the lines by the server. Never sent by the client — a purchase order's total is decided here. | HELPER | `packages/contract/src/rules/procurement.ts` |
| BR-PROCUREMENT-requisitionEstimatedTotalHalalas | The VAT-exclusive estimated value of a requisition's lines. | HELPER | `packages/contract/src/rules/procurement.ts` |

## Lifecycles

### `SUPPLIER_STATUS_TRANSITIONS` (procurement)

**Declared transition table** — 2 states, 2 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  active --> inactive
  inactive --> active
```

### `REQUISITION_STATUS_TRANSITIONS` (procurement)

**Declared transition table** — 5 states, 7 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  draft --> submitted
  draft --> rejected
  submitted --> approved
  submitted --> rejected
  approved --> ordered
```

### `PURCHASE_ORDER_STATUS_TRANSITIONS` (procurement)

**Declared transition table** — 6 states, 9 legal transitions, enforced for every caller.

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

### `SUPPLIER_BILL_STATUS_TRANSITIONS` (supplierBill)

**Declared transition table** — 5 states, 8 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  draft --> posted
  draft --> void
  posted --> partially_paid
  posted --> paid
  posted --> void
  partially_paid --> paid
```


## Screens

| Screen | Route | Surface | Data-backed | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-PurchaseOrder | `/purchase-order` | app | yes | yes | yes | yes | verified | yes |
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
| F-087 | `/purchase-agent-price-compare` | app | yes | yes | yes | yes | verified | yes |
| F-088 | `/purchase-agent-tracking` | app | yes | yes | yes | yes | verified | yes |
| F-089 | `/purchase-agent-reports` | app | yes | yes | yes | yes | verified | yes |

## Known gaps in this domain

- **41 of 64 endpoints have no test matched to them by path.** Matching is by path string, so this over-reports where a test reaches the endpoint through a helper.
- **5 of 8 relationships have no foreign key.** Integrity depends on application code; nothing cascades.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema.ts` |
| Endpoints and guards | `server/src/routes/collections.ts (generated from server/src/registry.ts)`, `server/src/routes/history.ts`, `server/src/routes/procurement.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | `packages/contract/src/rules/procurement.ts` |
| Screens | `project-control/MASTER_REGISTRY.json` |
