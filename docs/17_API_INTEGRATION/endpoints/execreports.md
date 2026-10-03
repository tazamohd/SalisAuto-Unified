<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — execreports

**Status:** GENERATED · **Sources as of:** 2026-10-03 · 45 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/bi/dashboard-widgets` | execreports:v | token | `biDashboardWidgets` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/bi/dashboard-widgets` | execreports:c | token | `biDashboardWidgets` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/bi/dashboard-widgets/:id` | execreports:d | token | `biDashboardWidgets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/dashboard-widgets/:id` | execreports:v | token | `biDashboardWidgets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/bi/dashboard-widgets/:id` | execreports:e | token | `biDashboardWidgets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/dashboard-widgets/:id/history` | execreports:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/bi/dashboard-widgets/bulk-delete` | execreports:d | token | `biDashboardWidgets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/bi/dashboard-widgets/bulk-update` | execreports:e | token | `biDashboardWidgets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/dashboard-widgets/export` | execreports:x | token | `biDashboardWidgets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/heatmaps` | execreports:v | token | `businessHeatmapCells` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/bi/heatmaps` | execreports:c | token | `businessHeatmapCells` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/bi/heatmaps/:id` | execreports:d | token | `businessHeatmapCells` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/heatmaps/:id` | execreports:v | token | `businessHeatmapCells` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/bi/heatmaps/:id` | execreports:e | token | `businessHeatmapCells` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/heatmaps/:id/history` | execreports:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/bi/heatmaps/bulk-delete` | execreports:d | token | `businessHeatmapCells` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/bi/heatmaps/bulk-update` | execreports:e | token | `businessHeatmapCells` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/heatmaps/export` | execreports:x | token | `businessHeatmapCells` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/insights` | execreports:v | token | `biInsights` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/bi/insights` | execreports:c | token | `biInsights` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/bi/insights/:id` | execreports:d | token | `biInsights` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/insights/:id` | execreports:v | token | `biInsights` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/bi/insights/:id` | execreports:e | token | `biInsights` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/insights/:id/history` | execreports:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/bi/insights/bulk-delete` | execreports:d | token | `biInsights` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/bi/insights/bulk-update` | execreports:e | token | `biInsights` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/insights/export` | execreports:x | token | `biInsights` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/kpi-snapshots` | execreports:v | token | `kpiSnapshots` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/bi/kpi-snapshots` | execreports:c | token | `kpiSnapshots` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/bi/kpi-snapshots/:id` | execreports:d | token | `kpiSnapshots` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/kpi-snapshots/:id` | execreports:v | token | `kpiSnapshots` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/bi/kpi-snapshots/:id` | execreports:e | token | `kpiSnapshots` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/kpi-snapshots/:id/history` | execreports:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/bi/kpi-snapshots/bulk-delete` | execreports:d | token | `kpiSnapshots` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/bi/kpi-snapshots/bulk-update` | execreports:e | token | `kpiSnapshots` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/kpi-snapshots/export` | execreports:x | token | `kpiSnapshots` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/profit-analysis` | execreports:v | token | `profitReports` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/bi/profit-analysis` | execreports:c | token | `profitReports` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/bi/profit-analysis/:id` | execreports:d | token | `profitReports` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/profit-analysis/:id` | execreports:v | token | `profitReports` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/bi/profit-analysis/:id` | execreports:e | token | `profitReports` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/profit-analysis/:id/history` | execreports:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/bi/profit-analysis/bulk-delete` | execreports:d | token | `profitReports` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/bi/profit-analysis/bulk-update` | execreports:e | token | `profitReports` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/profit-analysis/export` | execreports:x | token | `profitReports` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| profitAnalysis | `/bi/profit-analysis` | `period` | `period`, `periodType`, `marginPct`, `createdAt` | `periodType` | createdAt desc | yes |
| businessHeatmaps | `/bi/heatmaps` | `metric`, `dimensionX`, `dimensionY` | `metric`, `period`, `cellValue`, `createdAt` | `metric` | createdAt desc | yes |
| businessIntelligence | `/bi/insights` | `category`, `title` | `category`, `title`, `trend`, `period`, `createdAt` | `category`, `trend` | createdAt desc | yes |
| businessIntelligenceDashboard | `/bi/dashboard-widgets` | `title` | `title`, `widgetType`, `position`, `createdAt` | `widgetType` | position asc | yes |
| kPIDashboard | `/bi/kpi-snapshots` | `kpiName`, `category` | `kpiName`, `category`, `status`, `period`, `createdAt` | `status`, `category` | createdAt desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
