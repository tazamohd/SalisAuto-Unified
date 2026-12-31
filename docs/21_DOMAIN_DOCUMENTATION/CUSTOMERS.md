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

**Status:** GENERATED · **Capability:** CAP-CUSTOMERS · **Sources as of:** 2026-12-31

## Purpose and scope

This domain serves the objective **OBJ-RETENTION** (Retain customers). It comprises 5 screens, 47 API endpoints and 3 entities, gated by the `customers` permission module.


## Actors

| Role | Data scope | Approval ceiling | Grants in this domain |
| --- | --- | --- | --- |
| owner | all | unlimited | `customers:vcedax` |
| superadmin | platform | unlimited | `customers:v` |
| manager | branch | SAR 50,000 | `customers:vcedx` |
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
| `fleets` | 27 | yes | yes | yes | yes | `contract_value_halalas`, `monthly_budget_halalas`, `auto_approval_limit_halalas`, `labour_rate_halalas`, `credit_limit_halalas` |
| `customers` | 22 | yes | yes | yes | yes | `total_spent_halalas` |
| `partners` | 45 | yes | yes | yes | yes | `credit_limit_halalas` |

### Relationships

| From | Column | To | Optionality | Enforcement |
| --- | --- | --- | --- | --- |
| `fleets` | `org_id` | `organizations` | mandatory | FK |
| `fleets` | `branch_id` | `branches` | optional | **convention only** |
| `customers` | `org_id` | `organizations` | mandatory | FK |
| `customers` | `branch_id` | `branches` | optional | **convention only** |
| `customers` | `fleet_id` | `fleets` | optional | FK |
| `partners` | `org_id` | `organizations` | mandatory | FK |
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
| GET | `/api/v1/customer-register` | customers:v | explicit | — | 8 |
| GET | `/api/v1/customer-register/:id` | customers:v | explicit | — | 2 |
| GET | `/api/v1/customer-register/:id/notes` | customers:v | explicit | — | 2 |
| POST | `/api/v1/customer-register/:id/notes` | customers:e | explicit | — | 2 |
| GET | `/api/v1/customer-register/figures` | customers:v | explicit | — | 2 |
| GET | `/api/v1/customers` | customers:? | generated | — | 54 |
| POST | `/api/v1/customers` | customers:? | generated | — | 71 |
| DELETE | `/api/v1/customers/:id` | customers:? | generated | — | 15 |
| GET | `/api/v1/customers/:id` | customers:? | generated | — | 20 |
| PATCH | `/api/v1/customers/:id` | customers:? | generated | — | 17 |
| GET | `/api/v1/customers/:id/history` | customers:v | explicit | — | 2 |
| POST | `/api/v1/customers/:id/portal-access` | customers:e | explicit | — | 4 |
| POST | `/api/v1/customers/bulk-delete` | customers:? | generated | — | 3 |
| POST | `/api/v1/customers/bulk-update` | customers:? | generated | — | 3 |
| GET | `/api/v1/customers/export` | customers:? | generated | — | 14 |
| GET | `/api/v1/fleets` | customers:? | generated | — | 6 |
| POST | `/api/v1/fleets` | customers:? | generated | — | 9 |
| DELETE | `/api/v1/fleets/:id` | customers:? | generated | — | 2 |
| GET | `/api/v1/fleets/:id` | customers:? | generated | — | 4 |
| PATCH | `/api/v1/fleets/:id` | customers:? | generated | — | 2 |
| GET | `/api/v1/fleets/:id/account` | customers:v | explicit | — | 1 |
| POST | `/api/v1/fleets/:id/customers` | customers:e | explicit | — | 1 |
| DELETE | `/api/v1/fleets/:id/customers/:customerId` | customers:e | explicit | — | 2 |
| GET | `/api/v1/fleets/:id/history` | customers:v | explicit | — | 2 |
| GET | `/api/v1/fleets/:id/metrics` | customers:v | explicit | — | 2 |
| GET | `/api/v1/fleets/:id/portal-decisions` | customers:v | explicit | — | 2 |
| GET | `/api/v1/fleets/:id/portal-settings` | customers:v | explicit | — | 2 |
| PUT | `/api/v1/fleets/:id/portal-settings` | customers:e | explicit | — | 2 |
| POST | `/api/v1/fleets/:id/renew` | customers:e | explicit | — | 5 |
| POST | `/api/v1/fleets/:id/statement` | customers:e | explicit | — | 1 |
| PUT | `/api/v1/fleets/:id/terms` | customers:e | explicit | — | 1 |
| GET | `/api/v1/fleets/:id/versions` | customers:v | explicit | — | 2 |
| POST | `/api/v1/fleets/:id/versions` | customers:e | explicit | — | 3 |
| POST | `/api/v1/fleets/:id/versions/:versionId/decide` | customers:e | explicit | — | 1 |
| POST | `/api/v1/fleets/bulk-delete` | customers:? | generated | — | 2 |
| POST | `/api/v1/fleets/bulk-update` | customers:? | generated | — | 2 |
| GET | `/api/v1/fleets/export` | customers:? | generated | — | 4 |
| GET | `/api/v1/inbox/customers/:id` | customers:v | explicit | — | 1 |
| POST | `/api/v1/inbox/customers/:id/pay-link` | customers:v | explicit | — | 1 |
| POST | `/api/v1/inbox/customers/:id/photos` | customers:v | explicit | — | 1 |
| GET | `/api/v1/partners` | customers:? | generated | — | 4 |
| POST | `/api/v1/partners` | customers:? | generated | — | 4 |
| GET | `/api/v1/partners/:id` | customers:? | generated | — | 6 |
| PATCH | `/api/v1/partners/:id` | customers:? | generated | — | 12 |
| GET | `/api/v1/partners/:id/history` | customers:v | explicit | — | 2 |
| POST | `/api/v1/partners/bulk-update` | customers:? | generated | — | 2 |
| GET | `/api/v1/partners/export` | customers:? | generated | — | 4 |

## Business rules

| ID | Rule | Kind | Enforced in |
| --- | --- | --- | --- |
| BR-CUSTOMER-BOOKING-customerBookingSlots | Every half-hour start whose visit ends by closing. | HELPER | `packages/contract/src/rules/customer-booking.ts` |
| BR-CUSTOMER-BOOKING-customerBookingWindow | Opening and closing on a `YYYY-MM-DD` day, or null when it is closed. | HELPER | `packages/contract/src/rules/customer-booking.ts` |
| BR-CUSTOMER-BOOKING-customerVisitMinutes | How long to hold for these services; the default when none is picked. | HELPER | `packages/contract/src/rules/customer-booking.ts` |
| BR-CUSTOMER-BOOKING-DEFAULT_SERVICE_MINUTES | What a service with no recorded time is counted as. | CONSTANT | `packages/contract/src/rules/customer-booking.ts` |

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

### `FLEET_VERSION_STATUS_TRANSITIONS` (fleet)

**Declared transition table** — 3 states, 2 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  draft --> approved
  draft --> rejected
```


## Screens

| Screen | Route | Surface | Wiring | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-CustomerDetail | `/customer-detail` | app | data-backed | yes | yes | yes | verified | yes |
| D-CustomerFeedback | `/customer-feedback` | app | data-backed | yes | yes | yes | verified | yes |
| D-Customers | `/customers` | app | data-backed | yes | yes | yes | verified | yes |
| D-NewCustomer | `/customers/new` | app | data-backed | yes | yes | yes | verified | yes |
| F-004 | `/customers-list` | app | data-backed | yes | yes | yes | verified | yes |

## Known gaps in this domain

- **3 of 13 relationships have no foreign key.** Integrity depends on application code; nothing cascades.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema/` |
| Endpoints and guards | `server/src/routes/customer-register.ts`, `server/src/routes/customer-notes.ts`, `server/src/routes/collections.ts (generated from server/src/registry.ts)`, `server/src/routes/history.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | `packages/contract/src/rules/customer-booking.ts` |
| Screens | `project-control/MASTER_REGISTRY.json` |
