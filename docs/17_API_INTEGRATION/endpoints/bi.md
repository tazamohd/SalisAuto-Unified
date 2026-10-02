<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — bi

**Status:** GENERATED · **Sources as of:** 2026-09-27 · 45 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/bi/dashboard-widgets` | bi:v | token | `biDashboardWidgets` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/bi/dashboard-widgets` | bi:c | token | `biDashboardWidgets` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/bi/dashboard-widgets/:id` | bi:d | token | `biDashboardWidgets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/dashboard-widgets/:id` | bi:v | token | `biDashboardWidgets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/bi/dashboard-widgets/:id` | bi:e | token | `biDashboardWidgets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/dashboard-widgets/:id/history` | bi:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/bi/dashboard-widgets/bulk-delete` | bi:d | token | `biDashboardWidgets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/bi/dashboard-widgets/bulk-update` | bi:e | token | `biDashboardWidgets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/dashboard-widgets/export` | bi:x | token | `biDashboardWidgets` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/heatmaps` | bi:v | token | `businessHeatmapCells` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/bi/heatmaps` | bi:c | token | `businessHeatmapCells` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/bi/heatmaps/:id` | bi:d | token | `businessHeatmapCells` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/heatmaps/:id` | bi:v | token | `businessHeatmapCells` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/bi/heatmaps/:id` | bi:e | token | `businessHeatmapCells` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/heatmaps/:id/history` | bi:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/bi/heatmaps/bulk-delete` | bi:d | token | `businessHeatmapCells` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/bi/heatmaps/bulk-update` | bi:e | token | `businessHeatmapCells` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/heatmaps/export` | bi:x | token | `businessHeatmapCells` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/insights` | bi:v | token | `biInsights` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/bi/insights` | bi:c | token | `biInsights` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/bi/insights/:id` | bi:d | token | `biInsights` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/insights/:id` | bi:v | token | `biInsights` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/bi/insights/:id` | bi:e | token | `biInsights` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/insights/:id/history` | bi:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/bi/insights/bulk-delete` | bi:d | token | `biInsights` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/bi/insights/bulk-update` | bi:e | token | `biInsights` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/insights/export` | bi:x | token | `biInsights` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/kpi-snapshots` | bi:v | token | `kpiSnapshots` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/bi/kpi-snapshots` | bi:c | token | `kpiSnapshots` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/bi/kpi-snapshots/:id` | bi:d | token | `kpiSnapshots` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/kpi-snapshots/:id` | bi:v | token | `kpiSnapshots` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/bi/kpi-snapshots/:id` | bi:e | token | `kpiSnapshots` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/kpi-snapshots/:id/history` | bi:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/bi/kpi-snapshots/bulk-delete` | bi:d | token | `kpiSnapshots` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/bi/kpi-snapshots/bulk-update` | bi:e | token | `kpiSnapshots` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/kpi-snapshots/export` | bi:x | token | `kpiSnapshots` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/profit-analysis` | bi:v | token | `profitReports` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/bi/profit-analysis` | bi:c | token | `profitReports` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/bi/profit-analysis/:id` | bi:d | token | `profitReports` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/profit-analysis/:id` | bi:v | token | `profitReports` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/bi/profit-analysis/:id` | bi:e | token | `profitReports` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/profit-analysis/:id/history` | bi:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/bi/profit-analysis/bulk-delete` | bi:d | token | `profitReports` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/bi/profit-analysis/bulk-update` | bi:e | token | `profitReports` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/bi/profit-analysis/export` | bi:x | token | `profitReports` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| profitAnalysis | `/bi/profit-analysis` | `period` | `period`, `periodType`, `marginPct`, `createdAt` | `periodType` | createdAt desc | yes |
| businessHeatmaps | `/bi/heatmaps` | `metric`, `dimensionX`, `dimensionY` | `metric`, `period`, `cellValue`, `createdAt` | `metric` | createdAt desc | yes |
| businessIntelligence | `/bi/insights` | `category`, `title` | `category`, `title`, `trend`, `period`, `createdAt` | `category`, `trend` | createdAt desc | yes |
| businessIntelligenceDashboard | `/bi/dashboard-widgets` | `title` | `title`, `widgetType`, `position`, `createdAt` | `widgetType` | position asc | yes |
| kPIDashboard | `/bi/kpi-snapshots` | `kpiName`, `category` | `kpiName`, `category`, `status`, `period`, `createdAt` | `status`, `category` | createdAt desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
