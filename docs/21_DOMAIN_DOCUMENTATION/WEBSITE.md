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

# Domain — Public website and acquisition

**Status:** GENERATED · **Capability:** CAP-WEBSITE · **Sources as of:** 2026-12-08

## Purpose and scope

This domain serves the objective **OBJ-RETENTION** (Retain customers). It comprises 43 screens, 2 API endpoints and 0 entities, with no permission module of its own — the public website is unauthenticated.

**This domain has no permission module of its own.** Its screens are grouped by their registry `domain` instead — the registry files them that way because they are pre-authorization, unauthenticated, or reference material rather than a gated business surface.

## Actors

_No permission module gates this domain, so no grants apply. Access is controlled at the route level or the surface is unauthenticated._

The grant says *which module*. The data scope says *which rows*, and it is enforced by row-level security rather than by the grant.

## Entities

_No entity is owned exclusively by this domain._



## API surface

| Method | Path | Permission | Kind | Idempotent | Tests |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/public/garages` | — | explicit | — | 1 |
| POST | `/api/v1/public/leads` | — | explicit | — | 4 |

## Business rules

_No rule guard in `packages/contract/src/rules` is specific to this domain. Any constraint is in the route handlers, or absent._

## Lifecycles

_No lifecycle in the contract belongs to this domain._

## Screens

| Screen | Route | Surface | Data-backed | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-PublicPortal.About | `/public-portal/about` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Accounting | `/public-portal/accounting` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.AI | `/public-portal/ai` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Automation | `/public-portal/automation` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Blog | `/public-portal/blog` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.BookDemo | `/public-portal/book-demo` | public | yes | yes | yes | yes | verified | yes |
| D-PublicPortal.Careers | `/public-portal/careers` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.CompanyStory | `/public-portal/story` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.ComparePlans | `/public-portal/compare-plans` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Contact | `/public-portal/contact` | public | yes | yes | yes | yes | verified | yes |
| D-PublicPortal.FindGarage | `/find-a-garage` | public | yes | yes | yes | yes | verified | yes |
| D-PublicPortal.CRM | `/public-portal/crm` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.CustomerPortal | `/public-portal/customer-portal` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.DealsOffers | `/public-portal/deals-offers` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.FAQ | `/public-portal/faq` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Features | `/public-portal/features` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Fleet | `/public-portal/fleet` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.GettingStarted | `/public-portal/getting-started` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Industries | `/public-portal/industries` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Insurance | `/public-portal/insurance` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Integrations | `/public-portal/integrations` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Landing | `/public-portal/landing` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Loans | `/public-portal/loans` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.MiniERP | `/public-portal/mini-erp` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.PartsAccessories | `/public-portal/parts-accessories` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Platform | `/public-portal/platform` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Pricing | `/public-portal/pricing` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Products | `/public-portal/products` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.RequestDemo | `/public-portal/request-demo` | public | yes | yes | yes | yes | verified | yes |
| D-PublicPortal.Resources | `/public-portal/resources` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.RoiCalculator | `/public-portal/roi-calculator` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Security | `/public-portal/security` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Services | `/public-portal/services` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Solutions | `/public-portal/solutions` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.SpareParts | `/public-portal/spare-parts` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.SupplierPortal | `/public-portal/supplier-portal` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.SupplyChain | `/public-portal/supply-chain` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Support | `/public-portal/support` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.TechnicianPortal | `/public-portal/technician-portal` | public | **mock** | — | — | — | verified | yes |
| D-PublicPortal.Workshop | `/public-portal/workshop` | public | **mock** | — | — | — | verified | yes |
| D-EstimateApproval | `/estimate-approval` | public | yes | yes | yes | yes | verified | yes |
| D-WaitingRoomBoard | `/waiting-room` | public | yes | yes | yes | yes | verified | yes |
| D-SharedVehicleHistory | `/shared-vehicle-history` | public | yes | yes | yes | yes | verified | yes |

## Known gaps in this domain

- **36 of 43 screens read design fixtures rather than the API.** They render and are asserted; they have not exchanged data with the server.
- **No rule guard in the shared contract is specific to this domain.** Any business constraint lives in route handlers, where it is not reusable by the form and not asserted by a contract test.
- **36 screens declare neither a loading nor an error state.** Acceptable for a static reference screen; a defect for one that fetches.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema.ts` |
| Endpoints and guards | `server/src/auth/routes.ts`, `server/src/routes/public.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | — |
| Screens | `project-control/MASTER_REGISTRY.json` |
