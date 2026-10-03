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

# Domain — Portals and channels

**Status:** GENERATED · **Capability:** CAP-PORTALS · **Sources as of:** 2026-10-03

## Purpose and scope

This domain serves the objective **OBJ-RETENTION** (Retain customers). It comprises 42 screens, 37 API endpoints and 1 entities, gated by the `portaltech`, `portalcustomer`, `portalsupplier`, `portalprocure`, `kiosk` permission modules.


## Actors

| Role | Data scope | Approval ceiling | Grants in this domain |
| --- | --- | --- | --- |
| owner | all | unlimited | `portaltech:v` `portalcustomer:vce` `portalsupplier:v` `portalprocure:v` `kiosk:v` |
| superadmin | platform | unlimited | `portaltech:v` `portalcustomer:v` `portalsupplier:v` `portalprocure:v` `kiosk:v` |
| manager | branch | SAR 50,000 | `portaltech:v` `portalcustomer:vce` `portalsupplier:v` `portalprocure:v` `kiosk:v` |
| advisor | branch | SAR 5,000 | `portaltech:v` `portalcustomer:vce` `kiosk:v` |
| technician | own | may not approve | `portaltech:vx` |
| qc | branch | may not approve | `portaltech:vx` |
| parts | branch | SAR 10,000 | `portalsupplier:v` `portalprocure:v` |
| accountant | all | SAR 25,000 | `portalprocure:v` |
| frontdesk | branch | may not approve | `portalcustomer:vce` `kiosk:vcex` |
| callcenter | all | may not approve | `portalcustomer:vce` `kiosk:v` |
| procurement | all | SAR 20,000 | `portalsupplier:v` `portalprocure:vx` |
| supplier | external | may not approve | `portalsupplier:vx` |
| customer | self | may not approve | `portalcustomer:vx` |
| test | all | unlimited | `portaltech:vcedax` `portalcustomer:vcedax` `portalsupplier:vcedax` `portalprocure:vcedax` `kiosk:vcedax` |

The grant says *which module*. The data scope says *which rows*, and it is enforced by row-level security rather than by the grant.

## Entities

| Table | Columns | Tenant | Branch | Soft delete | RLS | Money columns |
| --- | --- | --- | --- | --- | --- | --- |
| `suppliers` | 17 | yes | yes | yes | yes | — |

### Relationships

| From | Column | To | Optionality | Enforcement |
| --- | --- | --- | --- | --- |
| `suppliers` | `org_id` | `organizations` | mandatory | FK |
| `suppliers` | `branch_id` | `branches` | optional | **convention only** |

Relationships marked *convention only* have no database constraint: an orphaned reference is possible and nothing cascades.

## API surface

| Method | Path | Permission | Kind | Idempotent | Tests |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/customer-app/marketplace` | portalcustomer:v | explicit | — | 1 |
| GET | `/api/v1/customer/profiles` | portalcustomer:v | generated | — | 2 |
| POST | `/api/v1/customer/profiles` | portalcustomer:c | generated | — | 2 |
| DELETE | `/api/v1/customer/profiles/:id` | portalcustomer:d | generated | — | **0** |
| GET | `/api/v1/customer/profiles/:id` | portalcustomer:v | generated | — | **0** |
| PATCH | `/api/v1/customer/profiles/:id` | portalcustomer:e | generated | — | **0** |
| GET | `/api/v1/customer/profiles/:id/history` | portalcustomer:v | explicit | — | **0** |
| POST | `/api/v1/customer/profiles/bulk-delete` | portalcustomer:d | generated | — | **0** |
| POST | `/api/v1/customer/profiles/bulk-update` | portalcustomer:e | generated | — | **0** |
| GET | `/api/v1/customer/profiles/export` | portalcustomer:x | generated | — | **0** |
| GET | `/api/v1/customer/reminders` | portalcustomer:v | generated | — | 2 |
| POST | `/api/v1/customer/reminders` | portalcustomer:c | generated | — | 2 |
| DELETE | `/api/v1/customer/reminders/:id` | portalcustomer:d | generated | — | **0** |
| GET | `/api/v1/customer/reminders/:id` | portalcustomer:v | generated | — | **0** |
| PATCH | `/api/v1/customer/reminders/:id` | portalcustomer:e | generated | — | **0** |
| GET | `/api/v1/customer/reminders/:id/history` | portalcustomer:v | explicit | — | **0** |
| POST | `/api/v1/customer/reminders/bulk-delete` | portalcustomer:d | generated | — | **0** |
| POST | `/api/v1/customer/reminders/bulk-update` | portalcustomer:e | generated | — | **0** |
| GET | `/api/v1/customer/reminders/export` | portalcustomer:x | generated | — | **0** |
| GET | `/api/v1/customer/reviews` | portalcustomer:v | generated | — | 2 |
| POST | `/api/v1/customer/reviews` | portalcustomer:c | generated | — | 2 |
| DELETE | `/api/v1/customer/reviews/:id` | portalcustomer:d | generated | — | **0** |
| GET | `/api/v1/customer/reviews/:id` | portalcustomer:v | generated | — | **0** |
| PATCH | `/api/v1/customer/reviews/:id` | portalcustomer:e | generated | — | **0** |
| GET | `/api/v1/customer/reviews/:id/history` | portalcustomer:v | explicit | — | **0** |
| POST | `/api/v1/customer/reviews/bulk-delete` | portalcustomer:d | generated | — | **0** |
| POST | `/api/v1/customer/reviews/bulk-update` | portalcustomer:e | generated | — | **0** |
| GET | `/api/v1/customer/reviews/export` | portalcustomer:x | generated | — | **0** |
| GET | `/api/v1/portal/chat/threads` | portalcustomer:v | explicit | — | 1 |
| GET | `/api/v1/portal/chat/threads/:id` | portalcustomer:v | explicit | — | 1 |
| GET | `/api/v1/portal/loyalty` | portalcustomer:v | explicit | — | 1 |
| GET | `/api/v1/portal/suppliers` | portalsupplier:v | generated | — | 1 |
| GET | `/api/v1/portal/suppliers/:id` | portalsupplier:v | generated | — | **0** |
| GET | `/api/v1/portal/suppliers/:id/history` | portalsupplier:v | explicit | — | **0** |
| GET | `/api/v1/portal/suppliers/export` | portalsupplier:x | generated | — | **0** |
| GET | `/api/v1/technician-profile/me` | portaltech:v | explicit | — | 1 |
| PATCH | `/api/v1/technician-profile/me` | portaltech:v | explicit | — | 1 |

## Business rules

_No rule guard in `packages/contract/src/rules` is specific to this domain. Any constraint is in the route handlers, or absent._

## Lifecycles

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
| D-CustomerApp.Appointments | `/customer-app/appointments` | customer-app | yes | yes | yes | yes | verified | yes |
| D-CustomerApp.Garage | `/customer-app/garage` | customer-app | yes | yes | yes | yes | verified | yes |
| D-CustomerApp.Home | `/customer-app/home` | customer-app | yes | yes | yes | yes | verified | yes |
| D-CustomerApp.Insurance | `/customer-app/insurance` | customer-app | yes | yes | yes | yes | verified | yes |
| D-CustomerApp.Loans | `/customer-app/loans` | customer-app | yes | yes | yes | yes | verified | yes |
| D-CustomerApp.Marketplace | `/customer-app/marketplace` | customer-app | yes | yes | yes | yes | verified | yes |
| D-CustomerApp.Notifications | `/customer-app/notifications` | customer-app | yes | yes | yes | yes | verified | yes |
| D-CustomerApp.Orders | `/customer-app/orders` | customer-app | yes | yes | yes | yes | verified | yes |
| D-CustomerApp.Profile | `/customer-app/profile` | customer-app | **mock** | yes | yes | yes | verified | yes |
| D-CustomerApp.ServiceTracking | `/customer-app/service-tracking` | customer-app | yes | yes | yes | yes | verified | yes |
| D-CustomerApp.Wallet | `/customer-app/wallet` | customer-app | yes | yes | yes | yes | verified | yes |
| D-CustomerPortal | `/customer-portal` | portal | yes | yes | yes | yes | verified | yes |
| D-CustomerPortal.Booking | `/customer-portal/booking` | portal | yes | yes | yes | yes | verified | yes |
| D-KioskCheckIn | `/kiosk-check-in` | kiosk | yes | yes | yes | yes | verified | yes |
| D-Native.Android | `/native/android` | native | **mock** | — | — | — | verified | yes |
| D-Native.iOS | `/native/i-os` | native | **mock** | — | — | — | verified | yes |
| D-ProcurementPortal | `/procurement-portal` | portal | yes | yes | yes | yes | verified | yes |
| D-ProcurementPortal.Requisitions | `/procurement-portal/requisitions` | portal | yes | yes | yes | yes | verified | yes |
| D-SupplierPortal | `/supplier-portal` | portal | yes | yes | yes | yes | verified | yes |
| D-SupplierPortal.Orders | `/supplier-portal/orders` | portal | yes | yes | yes | yes | verified | yes |
| D-TechnicianPortal | `/technician-portal` | portal | yes | yes | yes | yes | verified | yes |
| D-TechnicianPortal.JobDetail | `/technician-portal/job-detail` | portal | yes | yes | yes | yes | verified | yes |
| F-070 | `/vendor-supplier-portal` | app | yes | yes | yes | yes | verified | yes |
| F-095 | `/technician-portal-profile` | app | yes | yes | yes | — | verified | yes |
| F-103 | `/technician-app-home` | app | yes | yes | yes | yes | verified | yes |
| F-106 | `/technician-app-lookup` | app | yes | yes | yes | yes | verified | yes |
| F-107 | `/technician-app-profile` | app | yes | yes | yes | — | verified | yes |
| F-108 | `/client-portal-dashboard` | app | yes | yes | yes | yes | verified | yes |
| F-109 | `/client-portal-vehicles` | app | yes | yes | yes | yes | verified | yes |
| F-110 | `/client-portal-appointments` | app | yes | yes | yes | yes | verified | yes |
| F-111 | `/client-portal-invoices` | app | yes | yes | yes | yes | verified | yes |
| F-112 | `/client-portal-profile` | app | yes | yes | yes | yes | verified | yes |
| F-113 | `/client-portal-service-history` | app | yes | yes | yes | yes | verified | yes |
| F-114 | `/client-portal-live-tracking` | app | yes | yes | yes | yes | verified | yes |
| F-115 | `/client-portal-reminders` | app | yes | yes | yes | yes | verified | yes |
| F-116 | `/client-portal-review-chat` | app | yes | yes | yes | yes | verified | yes |
| F-118 | `/customer-app-booking` | app | yes | yes | yes | yes | verified | yes |
| F-119 | `/customer-app-vehicles` | app | yes | yes | yes | yes | verified | yes |
| F-120 | `/customer-app-payments` | app | yes | yes | yes | yes | verified | yes |
| F-123 | `/portal-appointments` | app | yes | yes | yes | yes | verified | yes |
| F-124 | `/portal-invoices` | app | yes | yes | yes | yes | verified | yes |
| F-125 | `/portal-vehicles` | app | yes | yes | yes | yes | verified | yes |

## Known gaps in this domain

- **3 of 42 screens read design fixtures rather than the API.** They render and are asserted; they have not exchanged data with the server.
- **24 of 37 endpoints have no test matched to them by path.** Matching is by path string, so this over-reports where a test reaches the endpoint through a helper.
- **1 of 2 relationships have no foreign key.** Integrity depends on application code; nothing cascades.
- **No rule guard in the shared contract is specific to this domain.** Any business constraint lives in route handlers, where it is not reusable by the form and not asserted by a contract test.
- **2 screens declare neither a loading nor an error state.** Acceptable for a static reference screen; a defect for one that fetches.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema.ts` |
| Endpoints and guards | `server/src/routes/customer-app.ts`, `server/src/routes/collections.ts (generated from server/src/registry.ts)`, `server/src/routes/history.ts`, `server/src/routes/chat.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | — |
| Screens | `project-control/MASTER_REGISTRY.json` |
