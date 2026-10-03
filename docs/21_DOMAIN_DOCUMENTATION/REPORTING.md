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

**Status:** GENERATED · **Capability:** CAP-REPORTING · **Sources as of:** 2026-10-03

## Purpose and scope

This domain serves the objective **OBJ-VISIBILITY** (Give owners operational visibility). It comprises 16 screens, 45 API endpoints and 0 entities, gated by the `reports`, `execreports` permission modules.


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

| Method | Path | Permission | Kind | Idempotent | Tests |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/bi/dashboard-widgets` | execreports:v | generated | — | 2 |
| POST | `/api/v1/bi/dashboard-widgets` | execreports:c | generated | — | 2 |
| DELETE | `/api/v1/bi/dashboard-widgets/:id` | execreports:d | generated | — | **0** |
| GET | `/api/v1/bi/dashboard-widgets/:id` | execreports:v | generated | — | **0** |
| PATCH | `/api/v1/bi/dashboard-widgets/:id` | execreports:e | generated | — | **0** |
| GET | `/api/v1/bi/dashboard-widgets/:id/history` | execreports:v | explicit | — | **0** |
| POST | `/api/v1/bi/dashboard-widgets/bulk-delete` | execreports:d | generated | — | **0** |
| POST | `/api/v1/bi/dashboard-widgets/bulk-update` | execreports:e | generated | — | **0** |
| GET | `/api/v1/bi/dashboard-widgets/export` | execreports:x | generated | — | **0** |
| GET | `/api/v1/bi/heatmaps` | execreports:v | generated | — | 1 |
| POST | `/api/v1/bi/heatmaps` | execreports:c | generated | — | 1 |
| DELETE | `/api/v1/bi/heatmaps/:id` | execreports:d | generated | — | **0** |
| GET | `/api/v1/bi/heatmaps/:id` | execreports:v | generated | — | **0** |
| PATCH | `/api/v1/bi/heatmaps/:id` | execreports:e | generated | — | **0** |
| GET | `/api/v1/bi/heatmaps/:id/history` | execreports:v | explicit | — | **0** |
| POST | `/api/v1/bi/heatmaps/bulk-delete` | execreports:d | generated | — | **0** |
| POST | `/api/v1/bi/heatmaps/bulk-update` | execreports:e | generated | — | **0** |
| GET | `/api/v1/bi/heatmaps/export` | execreports:x | generated | — | **0** |
| GET | `/api/v1/bi/insights` | execreports:v | generated | — | 1 |
| POST | `/api/v1/bi/insights` | execreports:c | generated | — | 1 |
| DELETE | `/api/v1/bi/insights/:id` | execreports:d | generated | — | **0** |
| GET | `/api/v1/bi/insights/:id` | execreports:v | generated | — | **0** |
| PATCH | `/api/v1/bi/insights/:id` | execreports:e | generated | — | **0** |
| GET | `/api/v1/bi/insights/:id/history` | execreports:v | explicit | — | **0** |
| POST | `/api/v1/bi/insights/bulk-delete` | execreports:d | generated | — | **0** |
| POST | `/api/v1/bi/insights/bulk-update` | execreports:e | generated | — | **0** |
| GET | `/api/v1/bi/insights/export` | execreports:x | generated | — | **0** |
| GET | `/api/v1/bi/kpi-snapshots` | execreports:v | generated | — | 1 |
| POST | `/api/v1/bi/kpi-snapshots` | execreports:c | generated | — | 1 |
| DELETE | `/api/v1/bi/kpi-snapshots/:id` | execreports:d | generated | — | **0** |
| GET | `/api/v1/bi/kpi-snapshots/:id` | execreports:v | generated | — | **0** |
| PATCH | `/api/v1/bi/kpi-snapshots/:id` | execreports:e | generated | — | **0** |
| GET | `/api/v1/bi/kpi-snapshots/:id/history` | execreports:v | explicit | — | **0** |
| POST | `/api/v1/bi/kpi-snapshots/bulk-delete` | execreports:d | generated | — | **0** |
| POST | `/api/v1/bi/kpi-snapshots/bulk-update` | execreports:e | generated | — | **0** |
| GET | `/api/v1/bi/kpi-snapshots/export` | execreports:x | generated | — | **0** |
| GET | `/api/v1/bi/profit-analysis` | execreports:v | generated | — | 1 |
| POST | `/api/v1/bi/profit-analysis` | execreports:c | generated | — | 1 |
| DELETE | `/api/v1/bi/profit-analysis/:id` | execreports:d | generated | — | **0** |
| GET | `/api/v1/bi/profit-analysis/:id` | execreports:v | generated | — | **0** |
| PATCH | `/api/v1/bi/profit-analysis/:id` | execreports:e | generated | — | **0** |
| GET | `/api/v1/bi/profit-analysis/:id/history` | execreports:v | explicit | — | **0** |
| POST | `/api/v1/bi/profit-analysis/bulk-delete` | execreports:d | generated | — | **0** |
| POST | `/api/v1/bi/profit-analysis/bulk-update` | execreports:e | generated | — | **0** |
| GET | `/api/v1/bi/profit-analysis/export` | execreports:x | generated | — | **0** |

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
| F-129 | `/business-intelligence` | app | yes | yes | yes | yes | verified | yes |
| F-130 | `/business-intelligence-dashboard` | app | yes | yes | yes | yes | verified | yes |
| F-131 | `/business-heatmaps` | app | yes | yes | yes | yes | verified | yes |
| F-132 | `/profit-analysis` | app | yes | yes | yes | yes | verified | yes |
| F-133 | `/kpi-dashboard` | app | yes | yes | yes | yes | verified | yes |

## Known gaps in this domain

- **35 of 45 endpoints have no test matched to them by path.** Matching is by path string, so this over-reports where a test reaches the endpoint through a helper.
- **No rule guard in the shared contract is specific to this domain.** Any business constraint lives in route handlers, where it is not reusable by the form and not asserted by a contract test.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema.ts` |
| Endpoints and guards | `server/src/routes/collections.ts (generated from server/src/registry.ts)`, `server/src/routes/history.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | — |
| Screens | `project-control/MASTER_REGISTRY.json` |
