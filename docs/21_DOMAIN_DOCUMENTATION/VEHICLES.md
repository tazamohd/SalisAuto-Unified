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

# Domain — Vehicle management

**Status:** GENERATED · **Capability:** CAP-VEHICLES · **Sources as of:** 2026-09-27

## Purpose and scope

This domain serves the objective **OBJ-THROUGHPUT** (Increase workshop throughput). It comprises 11 screens, 60 API endpoints and 1 entities, gated by the `vehicles` permission module.


## Actors

| Role | Data scope | Approval ceiling | Grants in this domain |
| --- | --- | --- | --- |
| owner | all | unlimited | `vehicles:vcedax` |
| superadmin | platform | unlimited | `vehicles:v` |
| manager | branch | SAR 50,000 | `vehicles:vcedx` |
| advisor | branch | SAR 5,000 | `vehicles:vce` |
| technician | own | may not approve | `vehicles:v` |
| qc | branch | may not approve | `vehicles:v` |
| accountant | all | SAR 25,000 | `vehicles:v` |
| frontdesk | branch | may not approve | `vehicles:vce` |
| callcenter | all | may not approve | `vehicles:v` |
| customer | self | may not approve | `vehicles:v` |
| test | all | unlimited | `vehicles:vcedax` |

The grant says *which module*. The data scope says *which rows*, and it is enforced by row-level security rather than by the grant.

## Entities

| Table | Columns | Tenant | Branch | Soft delete | RLS | Money columns |
| --- | --- | --- | --- | --- | --- | --- |
| `vehicles` | 18 | yes | yes | yes | yes | — |

### Relationships

| From | Column | To | Optionality | Enforcement |
| --- | --- | --- | --- | --- |
| `vehicles` | `org_id` | `organizations` | mandatory | FK |
| `vehicles` | `branch_id` | `branches` | optional | **convention only** |
| `vehicles` | `customer_id` | `customers` | optional | **convention only** |

Relationships marked *convention only* have no database constraint: an orphaned reference is possible and nothing cascades.

## API surface

| Method | Path | Permission | Kind | Idempotent | Tests |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/loaners/loans` | vehicles:v | generated | — | 1 |
| POST | `/api/v1/loaners/loans` | vehicles:c | generated | — | 1 |
| DELETE | `/api/v1/loaners/loans/:id` | vehicles:d | generated | — | **0** |
| GET | `/api/v1/loaners/loans/:id` | vehicles:v | generated | — | **0** |
| PATCH | `/api/v1/loaners/loans/:id` | vehicles:e | generated | — | **0** |
| GET | `/api/v1/loaners/loans/:id/history` | vehicles:v | explicit | — | **0** |
| POST | `/api/v1/loaners/loans/bulk-delete` | vehicles:d | generated | — | **0** |
| POST | `/api/v1/loaners/loans/bulk-update` | vehicles:e | generated | — | **0** |
| GET | `/api/v1/loaners/loans/export` | vehicles:x | generated | — | **0** |
| GET | `/api/v1/loaners/status` | vehicles:v | explicit | — | 1 |
| GET | `/api/v1/loaners/vehicles` | vehicles:v | generated | — | 9 |
| POST | `/api/v1/loaners/vehicles` | vehicles:c | generated | — | 9 |
| DELETE | `/api/v1/loaners/vehicles/:id` | vehicles:d | generated | — | **0** |
| GET | `/api/v1/loaners/vehicles/:id` | vehicles:v | generated | — | **0** |
| PATCH | `/api/v1/loaners/vehicles/:id` | vehicles:e | generated | — | **0** |
| GET | `/api/v1/loaners/vehicles/:id/history` | vehicles:v | explicit | — | **0** |
| POST | `/api/v1/loaners/vehicles/bulk-delete` | vehicles:d | generated | — | **0** |
| POST | `/api/v1/loaners/vehicles/bulk-update` | vehicles:e | generated | — | 1 |
| GET | `/api/v1/loaners/vehicles/export` | vehicles:x | generated | — | **0** |
| GET | `/api/v1/predictive/maintenance` | vehicles:v | explicit | — | 2 |
| GET | `/api/v1/tires/readings` | vehicles:v | generated | — | 1 |
| POST | `/api/v1/tires/readings` | vehicles:c | generated | — | 1 |
| DELETE | `/api/v1/tires/readings/:id` | vehicles:d | generated | — | **0** |
| GET | `/api/v1/tires/readings/:id` | vehicles:v | generated | — | **0** |
| PATCH | `/api/v1/tires/readings/:id` | vehicles:e | generated | — | **0** |
| GET | `/api/v1/tires/readings/:id/history` | vehicles:v | explicit | — | **0** |
| POST | `/api/v1/tires/readings/bulk-delete` | vehicles:d | generated | — | **0** |
| POST | `/api/v1/tires/readings/bulk-update` | vehicles:e | generated | — | **0** |
| GET | `/api/v1/tires/readings/export` | vehicles:x | generated | — | **0** |
| GET | `/api/v1/tires/records` | vehicles:v | generated | — | 1 |
| POST | `/api/v1/tires/records` | vehicles:c | generated | — | 1 |
| DELETE | `/api/v1/tires/records/:id` | vehicles:d | generated | — | **0** |
| GET | `/api/v1/tires/records/:id` | vehicles:v | generated | — | **0** |
| PATCH | `/api/v1/tires/records/:id` | vehicles:e | generated | — | **0** |
| GET | `/api/v1/tires/records/:id/history` | vehicles:v | explicit | — | **0** |
| POST | `/api/v1/tires/records/bulk-delete` | vehicles:d | generated | — | **0** |
| POST | `/api/v1/tires/records/bulk-update` | vehicles:e | generated | — | **0** |
| GET | `/api/v1/tires/records/export` | vehicles:x | generated | — | **0** |
| GET | `/api/v1/tires/status` | vehicles:v | explicit | — | 1 |
| GET | `/api/v1/vehicle-health` | vehicles:v | explicit | — | 1 |
| GET | `/api/v1/vehicle-lookup/vin` | vehicles:v | explicit | — | **0** |
| GET | `/api/v1/vehicle-storage/records` | vehicles:v | generated | — | 1 |
| POST | `/api/v1/vehicle-storage/records` | vehicles:c | generated | — | 1 |
| DELETE | `/api/v1/vehicle-storage/records/:id` | vehicles:d | generated | — | **0** |
| GET | `/api/v1/vehicle-storage/records/:id` | vehicles:v | generated | — | **0** |
| PATCH | `/api/v1/vehicle-storage/records/:id` | vehicles:e | generated | — | **0** |
| GET | `/api/v1/vehicle-storage/records/:id/history` | vehicles:v | explicit | — | **0** |
| POST | `/api/v1/vehicle-storage/records/bulk-delete` | vehicles:d | generated | — | **0** |
| POST | `/api/v1/vehicle-storage/records/bulk-update` | vehicles:e | generated | — | **0** |
| GET | `/api/v1/vehicle-storage/records/export` | vehicles:x | generated | — | **0** |
| GET | `/api/v1/vehicle-storage/summary` | vehicles:v | explicit | — | 1 |
| GET | `/api/v1/vehicles` | vehicles:v | generated | — | 11 |
| POST | `/api/v1/vehicles` | vehicles:c | generated | — | 11 |
| DELETE | `/api/v1/vehicles/:id` | vehicles:d | generated | — | **0** |
| GET | `/api/v1/vehicles/:id` | vehicles:v | generated | — | **0** |
| PATCH | `/api/v1/vehicles/:id` | vehicles:e | generated | — | **0** |
| GET | `/api/v1/vehicles/:id/history` | vehicles:v | explicit | — | **0** |
| POST | `/api/v1/vehicles/bulk-delete` | vehicles:d | generated | — | **0** |
| POST | `/api/v1/vehicles/bulk-update` | vehicles:e | generated | — | 1 |
| GET | `/api/v1/vehicles/export` | vehicles:x | generated | — | 1 |

## Business rules

_No rule guard in `packages/contract/src/rules` is specific to this domain. Any constraint is in the route handlers, or absent._

## Lifecycles

### `LOAN_CONTRACT_STATUS_TRANSITIONS` (loan)

**Declared transition table** — 4 states, 6 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  active --> settled
  active --> defaulted
  active --> cancelled
  defaulted --> settled
```

### `LOAN_REPAYMENT_STATUS_TRANSITIONS` (loan)

**Declared transition table** — 3 states, 4 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  due --> paid
  due --> overdue
  overdue --> paid
```

### `VEHICLE_STATUS_TRANSITIONS` (vehicle)

**Declared transition table** — 3 states, 6 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  active --> service
  active --> inactive
  service --> active
  service --> inactive
  inactive --> active
  inactive --> service
```


## Screens

| Screen | Route | Surface | Data-backed | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-FleetContract | `/fleet-contract` | app | yes | yes | yes | yes | verified | yes |
| D-FleetManagement | `/fleet-management` | app | yes | yes | yes | yes | verified | yes |
| D-VehicleDetail | `/vehicle-detail` | app | yes | yes | yes | yes | verified | yes |
| D-Vehicles | `/vehicles` | app | yes | yes | yes | yes | verified | yes |
| F-024 | `/vehicle-health-monitoring` | app | yes | yes | yes | yes | verified | yes |
| F-026 | `/vehicle-storage` | app | yes | yes | yes | yes | verified | yes |
| F-027 | `/vin-decoder` | app | yes | yes | yes | yes | verified | yes |
| F-030 | `/tire-management` | app | yes | yes | yes | yes | verified | yes |
| F-031 | `/loaner-vehicles` | app | yes | yes | yes | yes | verified | yes |
| F-039 | `/predictive-maintenance` | app | yes | yes | yes | yes | verified | yes |
| F-109 | `/client-portal-vehicles` | app | yes | yes | yes | yes | verified | yes |

## Known gaps in this domain

- **40 of 60 endpoints have no test matched to them by path.** Matching is by path string, so this over-reports where a test reaches the endpoint through a helper.
- **2 of 3 relationships have no foreign key.** Integrity depends on application code; nothing cascades.
- **No rule guard in the shared contract is specific to this domain.** Any business constraint lives in route handlers, where it is not reusable by the form and not asserted by a contract test.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema.ts` |
| Endpoints and guards | `server/src/routes/collections.ts (generated from server/src/registry.ts)`, `server/src/routes/history.ts`, `server/src/routes/mobility-reports.ts`, `server/src/routes/predictive.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | — |
| Screens | `project-control/MASTER_REGISTRY.json` |
