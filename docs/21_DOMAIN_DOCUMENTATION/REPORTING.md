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

# Domain — Reporting and analytics

**Status:** GENERATED · **Capability:** CAP-REPORTING · **Sources as of:** 2026-09-26

## Purpose and scope

This domain serves the objective **OBJ-VISIBILITY** (Give owners operational visibility). It comprises 16 screens, 0 API endpoints and 0 entities, gated by the `reports`, `execreports` permission modules.


## Actors

| Role | Data scope | Approval ceiling | Grants in this domain |
| --- | --- | --- | --- |
| owner | all | unlimited | `reports:vx` `execreports:vx` |
| superadmin | platform | unlimited | `reports:vx` `execreports:vx` |
| manager | branch | SAR 50,000 | `reports:vx` `execreports:vx` |
| advisor | branch | SAR 5,000 | `reports:v` |
| qc | branch | may not approve | `reports:v` |
| parts | branch | SAR 10,000 | `reports:vx` |
| accountant | all | SAR 25,000 | `reports:vx` `execreports:vx` |
| hr | all | SAR 15,000 | `reports:vx` |
| procurement | all | SAR 20,000 | `reports:vx` |
| test | all | unlimited | `reports:vcedax` `execreports:vcedax` |

The grant says *which module*. The data scope says *which rows*, and it is enforced by row-level security rather than by the grant.

## Entities

_No entity is owned exclusively by this domain._



## API surface

_No API endpoints. This domain is presentation-only._

## Business rules

_No rule guard in `packages/contract/src/rules` is specific to this domain. Any constraint is in the route handlers, or absent._

## Lifecycles

_No lifecycle in the contract belongs to this domain._

## Screens

| Screen | Route | Surface | Data-backed | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-BIDashboard | `/bidashboard` | app | yes | yes | yes | yes | verified | yes |
| D-CustomReports | `/custom-reports` | app | yes | yes | yes | yes | verified | yes |
| D-ExecutiveReports | `/executive-reports` | app | yes | yes | yes | yes | verified | yes |
| D-InsuranceReports | `/insurance-reports` | app | yes | yes | yes | yes | verified | yes |
| D-InventoryReports | `/inventory-reports` | app | yes | yes | yes | yes | verified | yes |
| D-LoanReports | `/loan-reports` | app | yes | yes | yes | yes | verified | yes |
| D-OperationalReports | `/operational-reports` | app | yes | yes | yes | yes | verified | yes |
| D-Reports | `/reports` | app | yes | yes | yes | yes | verified | yes |
| D-ReportsAnalytics | `/reports-analytics` | app | yes | yes | yes | yes | verified | yes |
| D-SalesReports | `/sales-reports` | app | yes | yes | yes | yes | verified | yes |
| D-WorkshopReports | `/workshop-reports` | app | yes | yes | yes | yes | verified | yes |
| F-129 | `/business-intelligence` | app | **mock** | — | — | yes | verified | yes |
| F-130 | `/business-intelligence-dashboard` | app | **mock** | — | — | yes | verified | yes |
| F-131 | `/business-heatmaps` | app | **mock** | — | — | yes | verified | yes |
| F-132 | `/profit-analysis` | app | **mock** | — | — | yes | verified | yes |
| F-192 | `/multi-location-dashboard` | app | yes | yes | yes | yes | verified | yes |

## Known gaps in this domain

- **4 of 16 screens read design fixtures rather than the API.** They render and are asserted; they have not exchanged data with the server.
- **4 screens declare neither a loading nor an error state.** Acceptable for a static reference screen; a defect for one that fetches.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema.ts` |
| Endpoints and guards | — |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | — |
| Screens | `project-control/MASTER_REGISTRY.json` |
