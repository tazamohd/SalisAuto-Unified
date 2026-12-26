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

# Domain — Customer mobile application

**Status:** GENERATED · **Capability:** CAP-CUSTOMERAPP · **Sources as of:** 2026-12-26

## Purpose and scope

This domain serves the objective **OBJ-RETENTION** (Retain customers). It comprises 11 screens, 30 API endpoints and 0 entities, with no permission module of its own — the customer app renders inside the portal's `portalcustomer` module.

**This domain has no permission module of its own.** Its screens are grouped by their registry `domain` instead — the registry files them that way because they are pre-authorization, unauthenticated, or reference material rather than a gated business surface.

## Actors

_No permission module gates this domain, so no grants apply. Access is controlled at the route level or the surface is unauthenticated._

The grant says *which module*. The data scope says *which rows*, and it is enforced by row-level security rather than by the grant.

## Entities

_No entity is owned exclusively by this domain._



## API surface

| Method | Path | Permission | Kind | Idempotent | Tests |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/customer-app/booking` | portalcustomer:v | explicit | — | 1 |
| GET | `/api/v1/customer-app/booking/slots` | portalcustomer:v | explicit | — | 1 |
| POST | `/api/v1/customer-app/bookings` | portalcustomer:v | explicit | — | 3 |
| GET | `/api/v1/customer-app/card-payments` | portalcustomer:v | explicit | — | 1 |
| POST | `/api/v1/customer-app/card-payments/:id/cancel` | portalcustomer:v | explicit | — | 1 |
| POST | `/api/v1/customer-app/card-payments/:id/confirm` | portalcustomer:v | explicit | — | 1 |
| PATCH | `/api/v1/customer-app/catalogue/canned-jobs/:id` | (dynamic: module):e | explicit | — | 1 |
| PATCH | `/api/v1/customer-app/catalogue/parts/:id` | (dynamic: module):e | explicit | — | 1 |
| POST | `/api/v1/customer-app/erasure-requests` | portalcustomer:v | explicit | — | 1 |
| GET | `/api/v1/customer-app/insurance` | portalcustomer:v | explicit | — | 4 |
| POST | `/api/v1/customer-app/insurance/incidents` | portalcustomer:v | explicit | — | 1 |
| POST | `/api/v1/customer-app/invoices/:id/card-payment` | portalcustomer:v | explicit | — | 1 |
| GET | `/api/v1/customer-app/loans` | portalcustomer:v | explicit | — | 5 |
| GET | `/api/v1/customer-app/marketplace` | portalcustomer:v | explicit | — | 1 |
| GET | `/api/v1/customer-app/notification-preferences` | portalcustomer:v | explicit | — | 1 |
| PUT | `/api/v1/customer-app/notification-preferences/:channel/:event` | portalcustomer:v | explicit | — | 1 |
| POST | `/api/v1/customer-app/notification-preferences/marketing-consent` | portalcustomer:v | explicit | — | 2 |
| GET | `/api/v1/customer-app/notifications` | portalcustomer:v | explicit | — | 3 |
| POST | `/api/v1/customer-app/notifications` | crm:c | explicit | — | 3 |
| POST | `/api/v1/customer-app/notifications/:id/read` | portalcustomer:v | explicit | — | 1 |
| POST | `/api/v1/customer-app/notifications/read-all` | portalcustomer:v | explicit | — | 1 |
| GET | `/api/v1/customer-app/privacy-requests` | portalcustomer:v | explicit | — | 1 |
| POST | `/api/v1/customer-app/privacy-requests` | portalcustomer:v | explicit | — | 1 |
| POST | `/api/v1/customer-app/privacy-requests/:id/withdraw` | portalcustomer:v | explicit | — | 1 |
| GET | `/api/v1/customer-app/wallet` | portalcustomer:v | explicit | — | 3 |
| POST | `/api/v1/customer-app/wallet/tokens` | portalcustomer:v | explicit | — | 1 |
| DELETE | `/api/v1/customer-app/wallet/tokens/:id` | portalcustomer:v | explicit | — | 1 |
| GET | `/api/v1/customer-app/work` | portalcustomer:v | explicit | — | 2 |
| GET | `/api/v1/customer-app/work/:id` | portalcustomer:v | explicit | — | 2 |
| POST | `/api/v1/customer-app/work/:id/approval-link` | portalcustomer:v | explicit | — | 3 |

## Business rules

_No rule guard in `packages/contract/src/rules` is specific to this domain. Any constraint is in the route handlers, or absent._

## Lifecycles

### `PAYMENT_TOKEN_STATUS_TRANSITIONS` (payment-token)

**Declared transition table** — 2 states, 1 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  active --> removed
```

### `DATA_SUBJECT_REQUEST_STATUS_TRANSITIONS` (pdpl)

**Declared transition table** — 6 states, 9 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  received --> verifying
  received --> refused
  received --> withdrawn
  verifying --> in_progress
  verifying --> refused
  verifying --> withdrawn
  in_progress --> completed
  in_progress --> refused
  in_progress --> withdrawn
```


## Screens

| Screen | Route | Surface | Wiring | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-CustomerApp.Appointments | `/customer-app/appointments` | customer-app | data-backed | yes | yes | yes | verified | yes |
| D-CustomerApp.Garage | `/customer-app/garage` | customer-app | data-backed | yes | yes | yes | verified | yes |
| D-CustomerApp.Home | `/customer-app/home` | customer-app | data-backed | yes | yes | yes | verified | yes |
| D-CustomerApp.Insurance | `/customer-app/insurance` | customer-app | data-backed | yes | yes | yes | verified | yes |
| D-CustomerApp.Loans | `/customer-app/loans` | customer-app | data-backed | yes | yes | yes | verified | yes |
| D-CustomerApp.Marketplace | `/customer-app/marketplace` | customer-app | data-backed | yes | yes | yes | verified | yes |
| D-CustomerApp.Notifications | `/customer-app/notifications` | customer-app | data-backed | yes | yes | yes | verified | yes |
| D-CustomerApp.Orders | `/customer-app/orders` | customer-app | data-backed | yes | yes | yes | verified | yes |
| D-CustomerApp.Profile | `/customer-app/profile` | customer-app | data-backed | yes | yes | yes | verified | yes |
| D-CustomerApp.ServiceTracking | `/customer-app/service-tracking` | customer-app | data-backed | yes | yes | yes | verified | yes |
| D-CustomerApp.Wallet | `/customer-app/wallet` | customer-app | data-backed | yes | yes | yes | verified | yes |

## Known gaps in this domain

- **No rule guard in the shared contract is specific to this domain.** Any business constraint lives in route handlers, where it is not reusable by the form and not asserted by a contract test.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema/` |
| Endpoints and guards | `server/src/routes/customer-booking.ts`, `server/src/routes/customer-payments.ts`, `server/src/routes/customer-app.ts`, `server/src/routes/pdpl.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | — |
| Screens | `project-control/MASTER_REGISTRY.json` |
