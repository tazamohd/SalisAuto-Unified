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

# Domain — Customer management

**Status:** GENERATED · **Capability:** CAP-CUSTOMERS · **Sources as of:** 2026-11-29

## Purpose and scope

This domain serves the objective **OBJ-RETENTION** (Retain customers). It comprises 5 screens, 36 API endpoints and 3 entities, gated by the `customers` permission module.


## Actors

| Role | Data scope | Approval ceiling | Grants in this domain |
| --- | --- | --- | --- |
| owner | all | unlimited | `customers:vcedax` |
| superadmin | platform | unlimited | `customers:v` |
| manager | self | may not approve | `customers:vcedx` |
| advisor | branch | SAR 5,000 | `customers:vce` |
| technician | own | may not approve | `customers:v` |
| accountant | all | SAR 25,000 | `customers:vx` |
| frontdesk | branch | may not approve | `customers:vce` |
| callcenter | all | may not approve | `customers:vce` |
| test | all | unlimited | `customers:vcedax` |

The grant says *which module*. The data scope says *which rows*, and it is enforced by row-level security rather than by the grant.

## Entities

| Table | Columns | Tenant | Branch | Soft delete | RLS | Money columns |
| --- | --- | --- | --- | --- | --- | --- |
| `fleets` | 32 | yes | yes | yes | yes | `contract_value_halalas`, `monthly_budget_halalas`, `auto_approval_limit_halalas` |
| `customers` | 20 | yes | yes | yes | yes | `total_spent_halalas` |
| `partners` | 47 | yes | yes | yes | yes | `credit_limit_halalas` |

### Relationships

| From | Column | To | Optionality | Enforcement |
| --- | --- | --- | --- | --- |
| `fleets` | `org_id` | `organizations` | mandatory | FK |
| `fleets` | `branch_id` | `branches` | optional | **convention only** |
| `fleets` | `partner_id` | `partners` | optional | **convention only** |
| `customers` | `org_id` | `fleets` | mandatory | FK |
| `customers` | `branch_id` | `branches` | optional | **convention only** |
| `customers` | `fleet_id` | `fleets` | optional | FK |
| `partners` | `org_id` | `customers` | mandatory | FK |
| `partners` | `branch_id` | `branches` | optional | **convention only** |
| `partners` | `customer_id` | `customers` | optional | FK |
| `partners` | `supplier_id` | `suppliers` | optional | FK |
| `partners` | `receivable_account_id` | `chart_of_accounts` | optional | FK |
| `partners` | `payment_term_id` | `payment_terms` | optional | FK |
| `partners` | `payable_account_id` | `chart_of_accounts` | optional | FK |
| `partners` | `supplier_payment_term_id` | `payment_terms` | optional | FK |

Relationships marked *convention only* have no database constraint: an orphaned reference is possible and nothing cascades.

## API surface

| Method | Path | Permission | Kind | Idempotent | Tests |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/customers` | customers:? | generated | — | 37 |
| POST | `/api/v1/customers` | customers:? | generated | — | 47 |
| DELETE | `/api/v1/customers/:id` | customers:? | generated | — | 10 |
| GET | `/api/v1/customers/:id` | customers:? | generated | — | 16 |
| PATCH | `/api/v1/customers/:id` | customers:? | generated | — | 11 |
| GET | `/api/v1/customers/:id/history` | customers:v | explicit | — | 1 |
| POST | `/api/v1/customers/:id/portal-access` | customers:e | explicit | — | 4 |
| POST | `/api/v1/customers/bulk-delete` | customers:? | generated | — | 3 |
| POST | `/api/v1/customers/bulk-update` | customers:? | generated | — | 3 |
| GET | `/api/v1/customers/export` | customers:? | generated | — | 14 |
| GET | `/api/v1/fleets` | customers:? | generated | — | 6 |
| POST | `/api/v1/fleets` | customers:? | generated | — | 8 |
| DELETE | `/api/v1/fleets/:id` | customers:? | generated | — | 2 |
| GET | `/api/v1/fleets/:id` | customers:? | generated | — | 3 |
| PATCH | `/api/v1/fleets/:id` | customers:? | generated | — | 2 |
| GET | `/api/v1/fleets/:id/account` | customers:v | explicit | — | 1 |
| GET | `/api/v1/fleets/:id/history` | customers:v | explicit | — | 1 |
| GET | `/api/v1/fleets/:id/metrics` | customers:v | explicit | — | 1 |
| GET | `/api/v1/fleets/:id/portal-decisions` | customers:v | explicit | — | 1 |
| GET | `/api/v1/fleets/:id/portal-settings` | customers:v | explicit | — | 1 |
| PUT | `/api/v1/fleets/:id/portal-settings` | customers:e | explicit | — | 2 |
| PUT | `/api/v1/fleets/:id/release-terms` | customers:e | explicit | — | 1 |
| POST | `/api/v1/fleets/:id/renew` | customers:e | explicit | — | 4 |
| GET | `/api/v1/fleets/:id/versions` | customers:v | explicit | — | 1 |
| POST | `/api/v1/fleets/:id/versions` | customers:e | explicit | — | 1 |
| POST | `/api/v1/fleets/:id/versions/:versionId/decide` | customers:e | explicit | — | 1 |
| POST | `/api/v1/fleets/bulk-delete` | customers:? | generated | — | 2 |
| POST | `/api/v1/fleets/bulk-update` | customers:? | generated | — | 2 |
| GET | `/api/v1/fleets/export` | customers:? | generated | — | 3 |
| GET | `/api/v1/partners` | customers:? | generated | — | 1 |
| POST | `/api/v1/partners` | customers:? | generated | — | 1 |
| GET | `/api/v1/partners/:id` | customers:? | generated | — | 2 |
| PATCH | `/api/v1/partners/:id` | customers:? | generated | — | 6 |
| GET | `/api/v1/partners/:id/history` | customers:v | explicit | — | **0** |
| POST | `/api/v1/partners/bulk-update` | customers:? | generated | — | **0** |
| GET | `/api/v1/partners/export` | customers:? | generated | — | 1 |

## Business rules

_No rule guard in `packages/contract/src/rules` is specific to this domain. Any constraint is in the route handlers, or absent._

## Lifecycles

### `CONTRACT_TRANSITIONS` (compliance)

**Declared transition table** — 4 states, 3 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  draft --> active
  active --> expired
  active --> terminated
```

### `FLEET_CONTRACT_STATUS_TRANSITIONS` (fleet)

**Declared transition table** — 4 states, 9 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  active --> renewal
  active --> expired
  active --> suspended
  renewal --> active
  renewal --> expired
  renewal --> suspended
  suspended --> active
  suspended --> expired
  expired --> active
```

### `fleetVersionStatus` (fleet)

**State set only** — states: `draft`, `approved`, `rejected`. No transition table is declared; legal moves are whatever the route handlers check.


## Screens

| Screen | Route | Surface | Data-backed | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-CustomerDetail | `/customer-detail` | app | yes | yes | yes | yes | verified | yes |
| D-CustomerFeedback | `/customer-feedback` | app | yes | yes | yes | yes | verified | yes |
| D-Customers | `/customers` | app | yes | yes | yes | yes | verified | yes |
| D-NewCustomer | `/customers/new` | app | yes | yes | yes | yes | verified | yes |
| F-004 | `/customers-list` | app | yes | yes | yes | yes | verified | yes |

## Known gaps in this domain

- **2 of 36 endpoints have no test matched to them by path.** Matching is by path string, so this over-reports where a test reaches the endpoint through a helper.
- **1 lifecycle (`fleetVersionStatus`) declare states but no legal transitions.** An illegal move is refused only where a handler happens to check.
- **4 of 14 relationships have no foreign key.** Integrity depends on application code; nothing cascades.
- **No rule guard in the shared contract is specific to this domain.** Any business constraint lives in route handlers, where it is not reusable by the form and not asserted by a contract test.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema.ts` |
| Endpoints and guards | `server/src/routes/collections.ts (generated from server/src/registry.ts)`, `server/src/routes/history.ts`, `server/src/auth/routes.ts`, `server/src/routes/fleet-flow.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | — |
| Screens | `project-control/MASTER_REGISTRY.json` |
