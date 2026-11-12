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

**Status:** GENERATED · **Capability:** CAP-PORTALS · **Sources as of:** 2026-11-12

## Purpose and scope

This domain serves the objective **OBJ-RETENTION** (Retain customers). It comprises 63 screens, 17 API endpoints and 0 entities, gated by the `portaltech`, `portalcustomer`, `portalsupplier`, `portalprocure`, `kiosk`, `partnerportal`, `partnerteam`, `partnerlinks`, `partnerinsurer`, `partnerfleet`, `partnersupplier` permission modules.


## Actors

| Role | Data scope | Approval ceiling | Grants in this domain |
| --- | --- | --- | --- |
| owner | all | unlimited | `portaltech:v` `portalcustomer:v` `portalsupplier:v` `portalprocure:v` `kiosk:v` `partnerlinks:vcedax` |
| superadmin | platform | unlimited | `portaltech:v` `portalcustomer:v` `portalsupplier:v` `portalprocure:v` `kiosk:v` `partnerlinks:v` |
| manager | branch | SAR 50,000 | `portaltech:v` `portalcustomer:v` `portalsupplier:v` `portalprocure:v` `kiosk:v` `partnerlinks:vce` |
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
| partner | partner | may not approve | `partnerportal:v` `partnerteam:vcedx` `partnerlinks:vced` `partnerinsurer:vcedax` `partnerfleet:vcedax` `partnersupplier:vcedax` |
| test | all | unlimited | `portaltech:vcedax` `portalcustomer:vcedax` `portalsupplier:vcedax` `portalprocure:vcedax` `kiosk:vcedax` `partnerportal:vcedax` `partnerteam:vcedax` `partnerlinks:vcedax` `partnerinsurer:vcedax` `partnerfleet:vcedax` `partnersupplier:vcedax` |

The grant says *which module*. The data scope says *which rows*, and it is enforced by row-level security rather than by the grant.

## Entities

_No entity is owned exclusively by this domain._



## API surface

| Method | Path | Permission | Kind | Idempotent | Tests |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/portal/chat/threads` | portalcustomer:v | explicit | — | 1 |
| GET | `/api/v1/portal/chat/threads/:id` | portalcustomer:v | explicit | — | 1 |
| GET | `/api/v1/portal/customer/messages` | portalcustomer:v | explicit | — | 1 |
| POST | `/api/v1/portal/customer/messages` | portalcustomer:c | explicit | — | 1 |
| GET | `/api/v1/portal/customer/profile` | portalcustomer:v | explicit | — | 1 |
| PATCH | `/api/v1/portal/customer/profile` | portalcustomer:e | explicit | — | 1 |
| GET | `/api/v1/portal/customer/reminders` | portalcustomer:v | explicit | — | 1 |
| GET | `/api/v1/portal/customer/reviews` | portalcustomer:v | explicit | — | 1 |
| POST | `/api/v1/portal/customer/reviews` | portalcustomer:c | explicit | — | 1 |
| GET | `/api/v1/portal/customer/summary` | portalcustomer:v | explicit | — | 3 |
| GET | `/api/v1/portal/loyalty` | portalcustomer:v | explicit | — | 1 |
| GET | `/api/v1/portal/supplier/overview` | portalsupplier:v | explicit | — | 2 |
| GET | `/api/v1/portal/technician/documentation` | portaltech:v | explicit | — | 1 |
| GET | `/api/v1/portal/technician/parts` | portaltech:v | explicit | — | 2 |
| GET | `/api/v1/portal/technician/software` | portaltech:v | explicit | — | 1 |
| GET | `/api/v1/technician-profile/me` | portaltech:v | explicit | — | 2 |
| PATCH | `/api/v1/technician-profile/me` | portaltech:v | explicit | — | 2 |

## Business rules

_No rule guard in `packages/contract/src/rules` is specific to this domain. Any constraint is in the route handlers, or absent._

## Lifecycles

_No lifecycle in the contract belongs to this domain._

## Screens

| Screen | Route | Surface | Data-backed | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-CustomerPortal | `/customer-portal` | portal | yes | yes | yes | yes | verified | yes |
| D-CustomerPortal.Booking | `/customer-portal/booking` | portal | yes | yes | yes | yes | verified | yes |
| D-CustomerPortal.Vehicles | `/customer-portal/vehicles` | portal | yes | yes | yes | yes | verified | yes |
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
| F-093 | `/technician-portal-parts` | app | yes | yes | yes | yes | verified | yes |
| F-094 | `/technician-portal-documentation` | app | yes | yes | yes | yes | verified | yes |
| F-095 | `/technician-portal-profile` | app | yes | yes | yes | yes | verified | yes |
| F-097 | `/technician-portal-guides` | app | yes | yes | yes | yes | verified | yes |
| F-098 | `/technician-portal-software` | app | yes | yes | yes | yes | verified | yes |
| F-103 | `/technician-app-home` | app | yes | yes | yes | yes | verified | yes |
| F-106 | `/technician-app-lookup` | app | yes | yes | yes | yes | verified | yes |
| F-107 | `/technician-app-profile` | app | yes | yes | yes | yes | verified | yes |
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
| F-122 | `/portal-dashboard` | app | yes | yes | yes | yes | verified | yes |
| F-123 | `/portal-appointments` | app | yes | yes | yes | yes | verified | yes |
| F-124 | `/portal-invoices` | app | yes | yes | yes | yes | verified | yes |
| F-125 | `/portal-vehicles` | app | yes | yes | yes | yes | verified | yes |
| F-126 | `/portal-communications` | app | yes | yes | yes | yes | verified | yes |
| F-236 | `/client-portal-notification-preferences` | app | yes | yes | yes | yes | verified | yes |
| F-240 | `/client-portal-privacy-requests` | app | yes | yes | yes | yes | verified | yes |
| F-241 | `/partner` | app | **mock** | yes | — | yes | verified | yes |
| F-242 | `/partner/security` | app | **mock** | — | — | — | verified | yes |
| F-270 | `/partner/supplier/requests` | app | **mock** | — | — | — | verified | yes |
| F-271 | `/partner/supplier/orders` | app | **mock** | — | — | — | verified | yes |
| F-272 | `/partner/supplier/delivery` | app | **mock** | — | — | — | verified | yes |
| F-273 | `/partner/supplier/catalog` | app | **mock** | — | — | yes | verified | yes |
| F-274 | `/partner/supplier/finance` | app | **mock** | — | — | — | verified | yes |
| F-260 | `/partner/fleet/vehicles` | app | **mock** | — | — | yes | verified | yes |
| F-261 | `/partner/fleet/request` | app | **mock** | — | — | — | verified | yes |
| F-262 | `/partner/fleet/approvals` | app | yes | yes | yes | yes | verified | yes |
| F-263 | `/partner/fleet/billing` | app | **mock** | — | — | — | verified | yes |
| F-264 | `/partner/fleet/settings` | app | **mock** | — | — | — | verified | yes |
| F-250 | `/partner/insurer/claims` | app | **mock** | — | — | — | verified | yes |
| F-251 | `/partner/insurer/claim` | app | **mock** | — | — | yes | verified | yes |
| F-252 | `/partner/insurer/surveys` | app | **mock** | — | — | — | verified | yes |
| F-253 | `/partner/insurer/survey` | app | **mock** | — | — | — | verified | yes |
| F-254 | `/partner/insurer/payments` | app | **mock** | — | — | yes | verified | yes |
| F-255 | `/partner/insurer/network` | app | **mock** | — | — | — | verified | yes |
| F-256 | `/partner/insurer/settings` | app | **mock** | yes | — | yes | verified | yes |
| F-275 | `/partners` | app | yes | yes | yes | yes | verified | yes |
| F-276 | `/partners/directory` | app | yes | yes | yes | yes | verified | yes |
| F-285 | `/fleet-accounts` | app | yes | yes | yes | yes | verified | yes |
| F-286 | `/fleet-requests` | app | yes | yes | yes | yes | verified | yes |

## Known gaps in this domain

- **20 of 63 screens read design fixtures rather than the API.** They render and are asserted; they have not exchanged data with the server.
- **No rule guard in the shared contract is specific to this domain.** Any business constraint lives in route handlers, where it is not reusable by the form and not asserted by a contract test.
- **18 screens declare neither a loading nor an error state.** Acceptable for a static reference screen; a defect for one that fetches.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema.ts` |
| Endpoints and guards | `server/src/routes/chat.ts`, `server/src/routes/portal.ts`, `server/src/routes/loyalty.ts`, `server/src/routes/technician-profile.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | — |
| Screens | `project-control/MASTER_REGISTRY.json` |
