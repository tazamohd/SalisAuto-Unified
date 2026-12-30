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

**Status:** GENERATED · **Capability:** CAP-VEHICLES · **Sources as of:** 2026-12-30

## Purpose and scope

This domain serves the objective **OBJ-THROUGHPUT** (Increase workshop throughput). It comprises 19 screens, 139 API endpoints and 3 entities, gated by the `vehicles` permission module.


## Actors

| Role | Data scope | Approval ceiling | Grants in this domain |
| --- | --- | --- | --- |
| owner | all | unlimited | `vehicles:vcedax` |
| superadmin | platform | unlimited | `vehicles:v` |
| manager | self | may not approve | `vehicles:vcedx` |
| advisor | branch | SAR 5,000 | `vehicles:vce` |
| technician | own | may not approve | `vehicles:v` |
| qc | branch | may not approve | `vehicles:v` |
| accountant | all | SAR 25,000 | `vehicles:v` |
| frontdesk | branch | may not approve | `vehicles:vce` |
| callcenter | all | may not approve | `vehicles:v` |
| customer | self | may not approve | `vehicles:vc` |
| test | all | unlimited | `vehicles:vcedax` |

The grant says *which module*. The data scope says *which rows*, and it is enforced by row-level security rather than by the grant.

## Entities

| Table | Columns | Tenant | Branch | Soft delete | RLS | Money columns |
| --- | --- | --- | --- | --- | --- | --- |
| `drivers` | 21 | yes | yes | yes | yes | — |
| `vehicles` | 32 | yes | yes | yes | yes | — |
| `tyres` | 17 | yes | yes | yes | yes | — |

### Relationships

| From | Column | To | Optionality | Enforcement |
| --- | --- | --- | --- | --- |
| `drivers` | `org_id` | `organizations` | mandatory | FK |
| `drivers` | `branch_id` | `branches` | optional | **convention only** |
| `drivers` | `vehicle_id` | `vehicles` | optional | **convention only** |
| `vehicles` | `org_id` | `organizations` | mandatory | FK |
| `vehicles` | `branch_id` | `branches` | optional | **convention only** |
| `vehicles` | `customer_id` | `customers` | optional | FK |
| `tyres` | `org_id` | `organizations` | mandatory | FK |
| `tyres` | `branch_id` | `branches` | optional | **convention only** |
| `tyres` | `tyre_set_id` | `tyre_sets` | mandatory | FK |
| `tyres` | `vehicle_id` | `vehicles` | mandatory | FK |

Relationships marked *convention only* have no database constraint: an orphaned reference is possible and nothing cascades.

## API surface

| Method | Path | Permission | Kind | Idempotent | Tests |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/ai/predict/maintenance` | vehicles:v | explicit | — | 1 |
| GET | `/api/v1/document-expiries` | vehicles:v | explicit | — | 4 |
| POST | `/api/v1/document-expiries/:id/acknowledge` | vehicles:e | explicit | — | 2 |
| GET | `/api/v1/document-expiry/settings` | vehicles:v | explicit | — | 1 |
| PUT | `/api/v1/document-expiry/settings` | vehicles:e | explicit | — | 1 |
| POST | `/api/v1/document-expiry/sweep` | vehicles:e | explicit | — | 2 |
| GET | `/api/v1/drivers` | vehicles:? | generated | — | 5 |
| POST | `/api/v1/drivers` | vehicles:? | generated | — | 5 |
| DELETE | `/api/v1/drivers/:id` | vehicles:? | generated | — | 1 |
| GET | `/api/v1/drivers/:id` | vehicles:? | generated | — | 3 |
| PATCH | `/api/v1/drivers/:id` | vehicles:? | generated | — | 2 |
| GET | `/api/v1/drivers/:id/history` | vehicles:v | explicit | — | 2 |
| POST | `/api/v1/drivers/bulk-delete` | vehicles:? | generated | — | 1 |
| POST | `/api/v1/drivers/bulk-update` | vehicles:? | generated | — | 1 |
| GET | `/api/v1/drivers/export` | vehicles:? | generated | — | 3 |
| GET | `/api/v1/fuel-logs` | vehicles:? | generated | — | 2 |
| POST | `/api/v1/fuel-logs` | vehicles:c | explicit | — | 2 |
| GET | `/api/v1/fuel-logs/:id` | vehicles:? | generated | — | 2 |
| GET | `/api/v1/fuel-logs/:id/history` | vehicles:v | explicit | — | 1 |
| GET | `/api/v1/fuel-logs/export` | vehicles:? | generated | — | 1 |
| POST | `/api/v1/fuel-logs/import` | vehicles:c | explicit | — | 1 |
| GET | `/api/v1/fuel-logs/reconciliation` | vehicles:v | explicit | — | 2 |
| GET | `/api/v1/loaner-agreements` | vehicles:? | generated | — | 1 |
| GET | `/api/v1/loaner-agreements/:id` | vehicles:? | generated | — | 1 |
| GET | `/api/v1/loaner-agreements/:id/history` | vehicles:v | explicit | — | 1 |
| GET | `/api/v1/loaner-agreements/export` | vehicles:? | generated | — | 1 |
| GET | `/api/v1/loaner-vehicles` | vehicles:? | generated | — | 3 |
| POST | `/api/v1/loaner-vehicles` | vehicles:? | generated | — | 4 |
| DELETE | `/api/v1/loaner-vehicles/:id` | vehicles:? | generated | — | 1 |
| GET | `/api/v1/loaner-vehicles/:id` | vehicles:? | generated | — | 2 |
| PATCH | `/api/v1/loaner-vehicles/:id` | vehicles:? | generated | — | 2 |
| GET | `/api/v1/loaner-vehicles/:id/history` | vehicles:v | explicit | — | 1 |
| POST | `/api/v1/loaner-vehicles/bulk-delete` | vehicles:? | generated | — | 1 |
| POST | `/api/v1/loaner-vehicles/bulk-update` | vehicles:? | generated | — | 1 |
| GET | `/api/v1/loaner-vehicles/export` | vehicles:? | generated | — | 2 |
| POST | `/api/v1/loaners/agreements` | vehicles:c | explicit | — | 2 |
| POST | `/api/v1/loaners/agreements/:id/return` | vehicles:e | explicit | — | 1 |
| GET | `/api/v1/loaners/summary` | vehicles:v | explicit | — | 1 |
| POST | `/api/v1/maintenance-schedules/:id/serviced` | vehicles:e | explicit | — | 1 |
| POST | `/api/v1/maintenance-schedules/:id/snooze` | vehicles:e | explicit | — | 1 |
| POST | `/api/v1/maintenance-schedules/:id/unsnooze` | vehicles:e | explicit | — | 1 |
| POST | `/api/v1/maintenance-schedules/remind` | vehicles:e | explicit | — | 1 |
| GET | `/api/v1/maintenance-templates` | vehicles:v | explicit | — | 1 |
| POST | `/api/v1/maintenance-templates` | vehicles:c | explicit | — | 2 |
| PATCH | `/api/v1/maintenance-templates/:id` | vehicles:e | explicit | — | 1 |
| GET | `/api/v1/odometer-readings` | vehicles:? | generated | — | 5 |
| GET | `/api/v1/odometer-readings/:id` | vehicles:? | generated | — | 1 |
| GET | `/api/v1/odometer-readings/:id/history` | vehicles:v | explicit | — | 1 |
| GET | `/api/v1/odometer-readings/export` | vehicles:? | generated | — | 1 |
| GET | `/api/v1/service-reminders` | vehicles:v | explicit | — | 1 |
| POST | `/api/v1/service-reminders` | vehicles:c | explicit | — | 4 |
| POST | `/api/v1/service-reminders/:id/send` | vehicles:e | explicit | — | 1 |
| PATCH | `/api/v1/service-reminders/:id/status` | vehicles:e | explicit | — | 2 |
| GET | `/api/v1/storage-slots` | vehicles:? | generated | — | 1 |
| POST | `/api/v1/storage-slots` | vehicles:? | generated | — | 3 |
| DELETE | `/api/v1/storage-slots/:id` | vehicles:? | generated | — | 1 |
| GET | `/api/v1/storage-slots/:id` | vehicles:? | generated | — | 1 |
| PATCH | `/api/v1/storage-slots/:id` | vehicles:? | generated | — | 1 |
| GET | `/api/v1/storage-slots/:id/history` | vehicles:v | explicit | — | 1 |
| POST | `/api/v1/storage-slots/bulk-delete` | vehicles:? | generated | — | 1 |
| POST | `/api/v1/storage-slots/bulk-update` | vehicles:? | generated | — | 1 |
| GET | `/api/v1/storage-slots/export` | vehicles:? | generated | — | 1 |
| GET | `/api/v1/stored-items` | vehicles:? | generated | — | 1 |
| GET | `/api/v1/stored-items/:id` | vehicles:? | generated | — | 2 |
| GET | `/api/v1/stored-items/:id/history` | vehicles:v | explicit | — | 2 |
| GET | `/api/v1/stored-items/export` | vehicles:? | generated | — | 2 |
| GET | `/api/v1/tyre-measurements` | vehicles:? | generated | — | 1 |
| GET | `/api/v1/tyre-measurements/:id` | vehicles:? | generated | — | 1 |
| GET | `/api/v1/tyre-measurements/:id/history` | vehicles:v | explicit | — | 1 |
| GET | `/api/v1/tyre-measurements/export` | vehicles:? | generated | — | 1 |
| GET | `/api/v1/tyre-sets` | vehicles:? | generated | — | 1 |
| POST | `/api/v1/tyre-sets` | vehicles:? | generated | — | 3 |
| DELETE | `/api/v1/tyre-sets/:id` | vehicles:? | generated | — | 1 |
| GET | `/api/v1/tyre-sets/:id` | vehicles:? | generated | — | 1 |
| PATCH | `/api/v1/tyre-sets/:id` | vehicles:? | generated | — | 1 |
| GET | `/api/v1/tyre-sets/:id/history` | vehicles:v | explicit | — | 1 |
| POST | `/api/v1/tyre-sets/bulk-delete` | vehicles:? | generated | — | 1 |
| POST | `/api/v1/tyre-sets/bulk-update` | vehicles:? | generated | — | 1 |
| GET | `/api/v1/tyre-sets/export` | vehicles:? | generated | — | 1 |
| GET | `/api/v1/tyres` | vehicles:? | generated | — | 1 |
| POST | `/api/v1/tyres` | vehicles:? | generated | — | 3 |
| DELETE | `/api/v1/tyres/:id` | vehicles:? | generated | — | 1 |
| GET | `/api/v1/tyres/:id` | vehicles:? | generated | — | 2 |
| PATCH | `/api/v1/tyres/:id` | vehicles:? | generated | — | 1 |
| GET | `/api/v1/tyres/:id/history` | vehicles:v | explicit | — | 1 |
| POST | `/api/v1/tyres/:id/measurements` | — | explicit | — | 2 |
| POST | `/api/v1/tyres/bulk-delete` | vehicles:? | generated | — | 1 |
| POST | `/api/v1/tyres/bulk-update` | vehicles:? | generated | — | 1 |
| GET | `/api/v1/tyres/export` | vehicles:? | generated | — | 2 |
| GET | `/api/v1/vehicle-costs` | vehicles:v | explicit | — | 2 |
| GET | `/api/v1/vehicle-costs/export` | vehicles:v | explicit | — | 2 |
| GET | `/api/v1/vehicle-documents` | vehicles:v | explicit | — | 2 |
| POST | `/api/v1/vehicle-documents` | vehicles:c | explicit | — | 5 |
| DELETE | `/api/v1/vehicle-documents/:id` | vehicles:d | explicit | — | 1 |
| PATCH | `/api/v1/vehicle-documents/:id` | vehicles:e | explicit | — | 2 |
| POST | `/api/v1/vehicle-documents/:id/remind` | vehicles:e | explicit | — | 1 |
| GET | `/api/v1/vehicle-driver-documents` | vehicles:v | explicit | — | 1 |
| POST | `/api/v1/vehicle-driver-documents` | vehicles:c | explicit | — | 2 |
| POST | `/api/v1/vehicle-driver-documents/:id/verify` | vehicles:e | explicit | — | 1 |
| POST | `/api/v1/vehicle-driver-documents/:id/verify-official` | vehicles:e | explicit | — | 1 |
| GET | `/api/v1/vehicle-health` | vehicles:v | explicit | — | 2 |
| GET | `/api/v1/vehicle-parties` | vehicles:? | generated | — | 3 |
| POST | `/api/v1/vehicle-parties` | vehicles:? | generated | — | 3 |
| DELETE | `/api/v1/vehicle-parties/:id` | vehicles:? | generated | — | 1 |
| GET | `/api/v1/vehicle-parties/:id` | vehicles:? | generated | — | 1 |
| PATCH | `/api/v1/vehicle-parties/:id` | vehicles:? | generated | — | 1 |
| GET | `/api/v1/vehicle-parties/:id/history` | vehicles:v | explicit | — | 1 |
| POST | `/api/v1/vehicle-parties/bulk-delete` | vehicles:? | generated | — | 1 |
| POST | `/api/v1/vehicle-parties/bulk-update` | vehicles:? | generated | — | 1 |
| GET | `/api/v1/vehicle-parties/export` | vehicles:? | generated | — | 1 |
| GET | `/api/v1/vehicle-register` | vehicles:v | explicit | — | 1 |
| GET | `/api/v1/vehicle-register/figures` | vehicles:v | explicit | — | 1 |
| POST | `/api/v1/vehicle-storage/items` | vehicles:c | explicit | — | 2 |
| POST | `/api/v1/vehicle-storage/items/:id/release` | vehicles:e | explicit | — | 1 |
| GET | `/api/v1/vehicle-storage/summary` | vehicles:v | explicit | — | 1 |
| GET | `/api/v1/vehicles` | vehicles:? | generated | — | 35 |
| POST | `/api/v1/vehicles` | vehicles:? | generated | — | 48 |
| DELETE | `/api/v1/vehicles/:id` | vehicles:? | generated | — | 7 |
| GET | `/api/v1/vehicles/:id` | vehicles:? | generated | — | 14 |
| PATCH | `/api/v1/vehicles/:id` | vehicles:? | generated | — | 13 |
| GET | `/api/v1/vehicles/:id/history` | vehicles:v | explicit | — | 1 |
| GET | `/api/v1/vehicles/:id/history-shares` | vehicles:v | explicit | — | 1 |
| POST | `/api/v1/vehicles/:id/history-shares` | vehicles:e | explicit | — | 1 |
| POST | `/api/v1/vehicles/:id/history-shares/:shareId/revoke` | vehicles:e | explicit | — | 1 |
| GET | `/api/v1/vehicles/:id/maintenance` | vehicles:v | explicit | — | 1 |
| POST | `/api/v1/vehicles/:id/maintenance` | vehicles:c | explicit | — | 1 |
| POST | `/api/v1/vehicles/:id/transfer-owner` | vehicles:e | explicit | — | 1 |
| PUT | `/api/v1/vehicles/:id/vehicle-type` | vehicles:e | explicit | — | 1 |
| POST | `/api/v1/vehicles/bulk-delete` | vehicles:? | generated | — | 6 |
| POST | `/api/v1/vehicles/bulk-update` | vehicles:? | generated | — | 7 |
| GET | `/api/v1/vehicles/export` | vehicles:? | generated | — | 14 |
| GET | `/api/v1/vehicles/tyres/summary` | vehicles:v | explicit | — | 1 |
| POST | `/api/v1/vin/decode` | vehicles:c | explicit | — | 2 |
| GET | `/api/v1/vin/decodes` | vehicles:? | generated | — | 1 |
| GET | `/api/v1/vin/decodes/:id` | vehicles:? | generated | — | 2 |
| GET | `/api/v1/vin/decodes/:id/history` | vehicles:v | explicit | — | 1 |
| POST | `/api/v1/vin/decodes/:id/save-to-vehicle` | vehicles:e | explicit | — | 1 |
| GET | `/api/v1/vin/decodes/export` | vehicles:? | generated | — | 2 |
| GET | `/api/v1/vin/decodes/summary` | vehicles:v | explicit | — | 2 |

## Business rules

| ID | Rule | Kind | Enforced in |
| --- | --- | --- | --- |
| BR-VEHICLE-LINKS-JOB_VEHICLE_REQUIRED | Asked when a job card is opened with neither a vehicle picked from the register nor a plate. A card opened from a booking is not asked: it takes what the booking knows, and is marked until it is linked. | CONSTANT | `packages/contract/src/rules/vehicle-links.ts` |
| BR-VEHICLE-LINKS-JOB_VEHICLE_REQUIRED_AR | `JOB_VEHICLE_REQUIRED_AR` | CONSTANT | `packages/contract/src/rules/vehicle-links.ts` |
| BR-VEHICLE-LINKS-VEHICLE_OWNER_REQUIRED | Asked when staff add a vehicle. A customer adding their own car is its owner already, and an import may bring a car whose owner is not known. | CONSTANT | `packages/contract/src/rules/vehicle-links.ts` |
| BR-VEHICLE-LINKS-VEHICLE_OWNER_REQUIRED_AR | `VEHICLE_OWNER_REQUIRED_AR` | CONSTANT | `packages/contract/src/rules/vehicle-links.ts` |

## Lifecycles

### `DRIVER_STATUS_TRANSITIONS` (driver)

**Declared transition table** — 4 states, 12 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  active --> on_leave
  active --> suspended
  active --> inactive
  on_leave --> active
  on_leave --> suspended
  on_leave --> inactive
  suspended --> active
  suspended --> on_leave
  suspended --> inactive
  inactive --> active
  inactive --> on_leave
  inactive --> suspended
```

### `SERVICE_REMINDER_STATUS_TRANSITIONS` (service-reminder)

**Declared transition table** — 5 states, 7 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  pending --> due
  pending --> dismissed
  due --> sent
  due --> done
  due --> dismissed
  sent --> done
  sent --> dismissed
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

### `STORED_ITEM_STATUS_TRANSITIONS` (workshop-ops)

**Declared transition table** — 2 states, 1 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  stored --> released
```

### `LOANER_AGREEMENT_STATUS_TRANSITIONS` (workshop-ops)

**Declared transition table** — 3 states, 1 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  out --> returned
```

### `documentVerificationStatus` (document-verification)

**State set only** — states: `unverified`, `verified`, `failed`. No transition table is declared; legal moves are whatever the route handlers check.

### `vinCheckDigitStatus` (vin)

**State set only** — states: `valid`, `invalid`, `not_applicable`. No transition table is declared; legal moves are whatever the route handlers check.

### `tyreSetStatus` (workshop-ops)

**State set only** — states: `fitted`, `stored`, `disposed`. No transition table is declared; legal moves are whatever the route handlers check.

### `storageSlotStatus` (workshop-ops)

**State set only** — states: `active`, `closed`. No transition table is declared; legal moves are whatever the route handlers check.

### `loanerStatus` (workshop-ops)

**State set only** — states: `available`, `maintenance`, `retired`. No transition table is declared; legal moves are whatever the route handlers check.


## Screens

| Screen | Route | Surface | Wiring | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-FleetContract | `/fleet-contract` | app | data-backed | yes | yes | yes | verified | yes |
| D-FleetManagement | `/fleet-management` | app | data-backed | yes | yes | yes | verified | yes |
| D-VehicleDetail | `/vehicle-detail` | app | data-backed | yes | yes | yes | verified | yes |
| D-Vehicles | `/vehicles` | app | data-backed | yes | yes | yes | verified | yes |
| D-FleetPlan | `/fleet-plan` | app | data-backed | yes | yes | yes | verified | yes |
| F-020 | `/vehicles-list` | app | data-backed | yes | yes | yes | verified | yes |
| F-023 | `/vehicle-history` | app | data-backed | yes | yes | yes | verified | yes |
| F-024 | `/vehicle-health-monitoring` | app | data-backed | yes | yes | yes | verified | yes |
| F-025 | `/vehicle-tracking` | app | external dependency | — | — | — | verified | yes |
| F-026 | `/vehicle-storage` | app | data-backed | yes | yes | yes | verified | yes |
| F-027 | `/vin-decoder` | app | data-backed | yes | yes | yes | verified | yes |
| F-029 | `/fleet-tracking` | app | external dependency | — | — | yes | verified | yes |
| F-030 | `/tire-management` | app | data-backed | yes | yes | yes | verified | yes |
| F-031 | `/loaner-vehicles` | app | data-backed | yes | yes | yes | verified | yes |
| F-034 | `/telematics-integration` | app | external dependency | — | — | — | verified | yes |
| F-036 | `/license-plate-recognition` | app | external dependency | — | — | — | verified | yes |
| F-039 | `/predictive-maintenance` | app | data-backed | yes | yes | yes | verified | yes |
| F-211 | `/blockchain-service-history` | app | external dependency | — | — | — | verified | yes |
| F-237 | `/fuel-log` | app | data-backed | yes | yes | yes | verified | yes |

## Known gaps in this domain

- **5 lifecycles (`documentVerificationStatus`, `vinCheckDigitStatus`, `tyreSetStatus`, `storageSlotStatus`, `loanerStatus`) declare states but no legal transitions.** An illegal move is refused only where a handler happens to check.
- **4 of 10 relationships have no foreign key.** Integrity depends on application code; nothing cascades.
- **5 of 19 screens declare no error state**, and 5 declare no loading state. Acceptable for a static reference screen; a defect for one that fetches.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema/` |
| Endpoints and guards | `server/src/routes/ai.ts`, `server/src/routes/document-expiry.ts`, `server/src/routes/collections.ts (generated from server/src/registry.ts)`, `server/src/routes/history.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | `packages/contract/src/rules/vehicle-links.ts` |
| Screens | `project-control/MASTER_REGISTRY.json` |
