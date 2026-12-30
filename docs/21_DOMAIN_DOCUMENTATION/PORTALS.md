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

**Status:** GENERATED · **Capability:** CAP-PORTALS · **Sources as of:** 2026-12-30

## Purpose and scope

This domain serves the objective **OBJ-RETENTION** (Retain customers). It comprises 48 screens, 19 API endpoints and 0 entities, gated by the `portaltech`, `portalcustomer`, `portalsupplier`, `portalprocure`, `portalfleet`, `portalinsurer`, `kiosk` permission modules.


## Actors

| Role | Data scope | Approval ceiling | Grants in this domain |
| --- | --- | --- | --- |
| owner | all | unlimited | `portaltech:v` `portalcustomer:v` `portalsupplier:v` `portalprocure:v` `portalfleet:v` `portalinsurer:v` `kiosk:v` |
| superadmin | platform | unlimited | `portaltech:v` `portalcustomer:v` `portalsupplier:v` `portalprocure:v` `portalfleet:v` `portalinsurer:v` `kiosk:v` |
| manager | self | may not approve | `portaltech:v` `portalcustomer:v` `portalsupplier:v` `portalprocure:v` `portalfleet:v` `portalinsurer:v` `kiosk:v` |
| advisor | branch | SAR 5,000 | `portaltech:v` `portalcustomer:v` `kiosk:v` |
| technician | own | may not approve | `portaltech:vx` |
| qc | branch | may not approve | `portaltech:vx` |
| parts | branch | SAR 10,000 | `portalsupplier:v` `portalprocure:v` |
| accountant | all | SAR 25,000 | `portalprocure:v` |
| frontdesk | branch | may not approve | `portalcustomer:v` `kiosk:vcex` |
| callcenter | all | may not approve | `portalcustomer:v` `kiosk:v` |
| procurement | all | SAR 20,000 | `portalsupplier:v` `portalprocure:vx` |
| supplier | external | may not approve | `portalsupplier:vx` |
| customer | self | may not approve | `portalcustomer:vcex` |
| test | all | unlimited | `portaltech:vcedax` `portalcustomer:vcedax` `portalsupplier:vcedax` `portalprocure:vcedax` `portalfleet:vcedax` `portalinsurer:vcedax` `kiosk:vcedax` |

The grant says *which module*. The data scope says *which rows*, and it is enforced by row-level security rather than by the grant.

## Entities

_No entity is owned exclusively by this domain._



## API surface

| Method | Path | Permission | Kind | Idempotent | Tests |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/portal/chat/threads` | portalcustomer:v | explicit | — | 1 |
| GET | `/api/v1/portal/chat/threads/:id` | portalcustomer:v | explicit | — | 1 |
| GET | `/api/v1/portal/customer/messages` | portalcustomer:v | explicit | — | 2 |
| POST | `/api/v1/portal/customer/messages` | portalcustomer:c | explicit | — | 2 |
| GET | `/api/v1/portal/customer/profile` | portalcustomer:v | explicit | — | 2 |
| PATCH | `/api/v1/portal/customer/profile` | portalcustomer:e | explicit | — | 4 |
| GET | `/api/v1/portal/customer/reminders` | portalcustomer:v | explicit | — | 1 |
| GET | `/api/v1/portal/customer/reviews` | portalcustomer:v | explicit | — | 1 |
| POST | `/api/v1/portal/customer/reviews` | portalcustomer:c | explicit | — | 3 |
| GET | `/api/v1/portal/customer/summary` | portalcustomer:v | explicit | — | 3 |
| GET | `/api/v1/portal/loyalty` | portalcustomer:v | explicit | — | 1 |
| GET | `/api/v1/portal/supplier/overview` | portalsupplier:v | explicit | — | 2 |
| GET | `/api/v1/portal/technician/documentation` | portaltech:v | explicit | — | 1 |
| GET | `/api/v1/portal/technician/job-summary` | portaltech:v | explicit | — | 2 |
| GET | `/api/v1/portal/technician/parts` | portaltech:v | explicit | — | 3 |
| GET | `/api/v1/portal/technician/software` | portaltech:v | explicit | — | 1 |
| GET | `/api/v1/technician-profile/me` | portaltech:v | explicit | — | 3 |
| PATCH | `/api/v1/technician-profile/me` | portaltech:v | explicit | — | 2 |
| GET | `/api/v1/technician-profile/me/kpis` | portaltech:v | explicit | — | 1 |

## Business rules

_No rule guard in `packages/contract/src/rules` is specific to this domain. Any constraint is in the route handlers, or absent._

## Lifecycles

_No lifecycle in the contract belongs to this domain._

## Screens

| Screen | Route | Surface | Wiring | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-CustomerPortal | `/customer-portal` | portal | data-backed | yes | yes | yes | verified | yes |
| D-CustomerPortal.Booking | `/customer-portal/booking` | portal | data-backed | yes | yes | yes | verified | yes |
| D-CustomerPortal.Vehicles | `/customer-portal/vehicles` | portal | data-backed | yes | yes | yes | verified | yes |
| D-KioskCheckIn | `/kiosk-check-in` | kiosk | data-backed | yes | yes | yes | verified | yes |
| D-Native.Android | `/native/android` | native | external dependency | — | — | — | verified | yes |
| D-Native.iOS | `/native/i-os` | native | external dependency | — | — | — | verified | yes |
| D-ProcurementPortal | `/procurement-portal` | portal | data-backed | yes | yes | yes | verified | yes |
| D-ProcurementPortal.Requisitions | `/procurement-portal/requisitions` | portal | data-backed | yes | yes | yes | verified | yes |
| D-SupplierPortal | `/supplier-portal` | portal | data-backed | yes | yes | yes | verified | yes |
| D-SupplierPortal.Orders | `/supplier-portal/orders` | portal | data-backed | yes | yes | yes | verified | yes |
| D-TechnicianPortal | `/technician-portal` | portal | data-backed | yes | yes | yes | verified | yes |
| D-TechnicianPortal.JobDetail | `/technician-portal/job-detail` | portal | data-backed | yes | yes | yes | verified | yes |
| D-FleetPortal | `/fleet-portal` | app | data-backed | yes | yes | yes | verified | yes |
| D-Parts-Approval | `/customer-app/parts-approval` | app | data-backed | yes | yes | yes | verified | yes |
| D-Fleet-Manager-Home | `/fleet-manager` | app | mock | yes | yes | yes | verified | yes |
| D-Fleet-Manager-Approvals | `/fleet-manager/approvals` | app | mock | yes | yes | yes | verified | yes |
| D-Fleet-Manager-Statement | `/fleet-manager/statement` | app | mock | yes | yes | yes | verified | yes |
| D-Insurer-Review | `/insurer-portal/review` | app | data-backed | yes | yes | yes | verified | yes |
| D-Customer-Claim-Tracker | `/customer-app/claim` | app | data-backed | yes | yes | yes | verified | yes |
| F-070 | `/vendor-supplier-portal` | app | data-backed | yes | yes | yes | verified | yes |
| F-093 | `/technician-portal-parts` | app | data-backed | yes | yes | yes | verified | yes |
| F-094 | `/technician-portal-documentation` | app | data-backed | yes | yes | yes | verified | yes |
| F-095 | `/technician-portal-profile` | app | data-backed | yes | yes | yes | verified | yes |
| F-097 | `/technician-portal-guides` | app | data-backed | yes | yes | yes | verified | yes |
| F-098 | `/technician-portal-software` | app | data-backed | yes | yes | yes | verified | yes |
| F-103 | `/technician-app-home` | app | data-backed | yes | yes | yes | verified | yes |
| F-106 | `/technician-app-lookup` | app | data-backed | yes | yes | yes | verified | yes |
| F-107 | `/technician-app-profile` | app | data-backed | yes | yes | yes | verified | yes |
| F-108 | `/client-portal-dashboard` | app | data-backed | yes | yes | yes | verified | yes |
| F-109 | `/client-portal-vehicles` | app | data-backed | yes | yes | yes | verified | yes |
| F-110 | `/client-portal-appointments` | app | data-backed | yes | yes | yes | verified | yes |
| F-111 | `/client-portal-invoices` | app | data-backed | yes | yes | yes | verified | yes |
| F-112 | `/client-portal-profile` | app | data-backed | yes | yes | yes | verified | yes |
| F-113 | `/client-portal-service-history` | app | data-backed | yes | yes | yes | verified | yes |
| F-114 | `/client-portal-live-tracking` | app | data-backed | yes | yes | yes | verified | yes |
| F-115 | `/client-portal-reminders` | app | data-backed | yes | yes | yes | verified | yes |
| F-116 | `/client-portal-review-chat` | app | data-backed | yes | yes | yes | verified | yes |
| F-118 | `/customer-app-booking` | app | data-backed | yes | yes | yes | verified | yes |
| F-119 | `/customer-app-vehicles` | app | data-backed | yes | yes | yes | verified | yes |
| F-120 | `/customer-app-payments` | app | data-backed | yes | yes | yes | verified | yes |
| F-122 | `/portal-dashboard` | app | data-backed | yes | yes | yes | verified | yes |
| F-123 | `/portal-appointments` | app | data-backed | yes | yes | yes | verified | yes |
| F-124 | `/portal-invoices` | app | data-backed | yes | yes | yes | verified | yes |
| F-125 | `/portal-vehicles` | app | data-backed | yes | yes | yes | verified | yes |
| F-126 | `/portal-communications` | app | data-backed | yes | yes | yes | verified | yes |
| F-236 | `/client-portal-notification-preferences` | app | data-backed | yes | yes | yes | verified | yes |
| F-240 | `/client-portal-privacy-requests` | app | data-backed | yes | yes | yes | verified | yes |
| F-241 | `/client-portal-approvals` | app | data-backed | yes | yes | yes | verified | yes |

## Known gaps in this domain

- **3 of 48 screens read design fixtures rather than the API.** They render and are asserted; they have not exchanged data with the server.
- **No rule guard in the shared contract is specific to this domain.** Any business constraint lives in route handlers, where it is not reusable by the form and not asserted by a contract test.
- **2 of 48 screens declare no error state**, and 2 declare no loading state. Acceptable for a static reference screen; a defect for one that fetches.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema/` |
| Endpoints and guards | `server/src/routes/chat.ts`, `server/src/routes/portal.ts`, `server/src/routes/loyalty.ts`, `server/src/routes/technician-profile.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | — |
| Screens | `project-control/MASTER_REGISTRY.json` |
