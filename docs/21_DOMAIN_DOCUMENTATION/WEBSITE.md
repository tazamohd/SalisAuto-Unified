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

**Status:** GENERATED · **Capability:** CAP-WEBSITE · **Sources as of:** 2026-12-09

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
| POST | `/api/v1/public/leads` | — | explicit | — | 5 |

## Business rules

_No rule guard in `packages/contract/src/rules` is specific to this domain. Any constraint is in the route handlers, or absent._

## Lifecycles

_No lifecycle in the contract belongs to this domain._

## Screens

| Screen | Route | Surface | Wiring | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-PublicPortal.About | `/public-portal/about` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.Accounting | `/public-portal/accounting` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.AI | `/public-portal/ai` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.Automation | `/public-portal/automation` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.Blog | `/public-portal/blog` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.BookDemo | `/public-portal/book-demo` | public | data-backed | yes | yes | yes | verified | yes |
| D-PublicPortal.Careers | `/public-portal/careers` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.CompanyStory | `/public-portal/story` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.ComparePlans | `/public-portal/compare-plans` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.Contact | `/public-portal/contact` | public | data-backed | yes | yes | yes | verified | yes |
| D-PublicPortal.FindGarage | `/find-a-garage` | public | data-backed | yes | yes | yes | verified | yes |
| D-PublicPortal.CRM | `/public-portal/crm` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.CustomerPortal | `/public-portal/customer-portal` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.DealsOffers | `/public-portal/deals-offers` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.FAQ | `/public-portal/faq` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.Features | `/public-portal/features` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.Fleet | `/public-portal/fleet` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.GettingStarted | `/public-portal/getting-started` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.Industries | `/public-portal/industries` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.Insurance | `/public-portal/insurance` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.Integrations | `/public-portal/integrations` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.Landing | `/public-portal/landing` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.Loans | `/public-portal/loans` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.MiniERP | `/public-portal/mini-erp` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.PartsAccessories | `/public-portal/parts-accessories` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.Platform | `/public-portal/platform` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.Pricing | `/public-portal/pricing` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.Products | `/public-portal/products` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.RequestDemo | `/public-portal/request-demo` | public | data-backed | yes | yes | yes | verified | yes |
| D-PublicPortal.Resources | `/public-portal/resources` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.RoiCalculator | `/public-portal/roi-calculator` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.Security | `/public-portal/security` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.Services | `/public-portal/services` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.Solutions | `/public-portal/solutions` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.SpareParts | `/public-portal/spare-parts` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.SupplierPortal | `/public-portal/supplier-portal` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.SupplyChain | `/public-portal/supply-chain` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.Support | `/public-portal/support` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.TechnicianPortal | `/public-portal/technician-portal` | public | content only | — | — | — | verified | yes |
| D-PublicPortal.Workshop | `/public-portal/workshop` | public | content only | — | — | — | verified | yes |
| D-EstimateApproval | `/estimate-approval` | public | data-backed | yes | yes | yes | verified | yes |
| D-WaitingRoomBoard | `/waiting-room` | public | data-backed | yes | yes | yes | verified | yes |
| D-SharedVehicleHistory | `/shared-vehicle-history` | public | data-backed | yes | yes | yes | verified | yes |

## Known gaps in this domain

- **No rule guard in the shared contract is specific to this domain.** Any business constraint lives in route handlers, where it is not reusable by the form and not asserted by a contract test.
- **36 of 43 screens declare no error state**, and 36 declare no loading state. Acceptable for a static reference screen; a defect for one that fetches.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema.ts` |
| Endpoints and guards | `server/src/auth/routes.ts`, `server/src/routes/public.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | — |
| Screens | `project-control/MASTER_REGISTRY.json` |
