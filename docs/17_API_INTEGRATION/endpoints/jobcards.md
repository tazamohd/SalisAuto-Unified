<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — jobcards

**Status:** GENERATED · **Sources as of:** 2026-10-03 · 143 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/ai/damage-assessments` | jobcards:v | token | — | — | 1 | `server/src/routes/ai.ts` |
| POST | `/api/v1/ai/damage-assessments` | jobcards:c | token | — | — | 1 | `server/src/routes/ai.ts` |
| POST | `/api/v1/ai/damage-assessments/:id/discard` | jobcards:e | token | — | — | — | `server/src/routes/ai.ts` |
| GET | `/api/v1/ai/predict/diagnostics` | jobcards:v | token | — | — | — | `server/src/routes/ai.ts` |
| GET | `/api/v1/ai/recommend/assignment` | jobcards:v | token | — | — | — | `server/src/routes/ai.ts` |
| POST | `/api/v1/appointments/:id/job-card` | jobcards:c | token | — | — | 1 | `server/src/routes/workshop.ts` |
| GET | `/api/v1/delivery-signoffs` | jobcards:v | token | `deliverySignoffs` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/delivery-signoffs` | jobcards:c | token | `deliverySignoffs` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/delivery-signoffs/:id` | jobcards:d | token | `deliverySignoffs` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/delivery-signoffs/:id` | jobcards:v | token | `deliverySignoffs` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/delivery-signoffs/:id` | jobcards:e | token | `deliverySignoffs` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/delivery-signoffs/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/delivery-signoffs/:id/signature` | jobcards:v | token | — | — | — | `server/src/routes/delivery.ts` |
| POST | `/api/v1/delivery-signoffs/bulk-delete` | jobcards:d | token | `deliverySignoffs` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/delivery-signoffs/bulk-update` | jobcards:e | token | `deliverySignoffs` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/delivery-signoffs/export` | jobcards:x | token | `deliverySignoffs` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/copies` | jobcards:v | token | `diagCopies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/copies/:id` | jobcards:v | token | `diagCopies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/copies/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/diagnostics/copies/export` | jobcards:x | token | `diagCopies` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/devices` | jobcards:v | token | `obdDevices` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/devices/:id` | jobcards:v | token | `obdDevices` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/diagnostics/devices/:id/clear-codes` | jobcards:e | token | — | — | — | `server/src/routes/obd.ts` |
| GET | `/api/v1/diagnostics/devices/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/diagnostics/devices/:id/readings` | jobcards:v | token | — | — | — | `server/src/routes/obd.ts` |
| POST | `/api/v1/diagnostics/devices/:id/rescan` | jobcards:e | token | — | — | — | `server/src/routes/obd.ts` |
| GET | `/api/v1/diagnostics/devices/export` | jobcards:x | token | `obdDevices` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/findings` | jobcards:v | token | `diagFindings` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/findings/:id` | jobcards:v | token | `diagFindings` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/findings/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/diagnostics/findings/export` | jobcards:x | token | `diagFindings` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/hub-summary` | jobcards:v | token | — | — | 1 | `server/src/routes/diagnostics-hub.ts` |
| GET | `/api/v1/diagnostics/integrations` | jobcards:v | token | — | — | 2 | `server/src/routes/obd.ts` |
| GET | `/api/v1/diagnostics/labour` | jobcards:v | token | `diagLabour` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/labour/:id` | jobcards:v | token | `diagLabour` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/labour/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/diagnostics/labour/export` | jobcards:x | token | `diagLabour` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/parts` | jobcards:v | token | `diagParts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/parts/:id` | jobcards:v | token | `diagParts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/parts/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/diagnostics/parts/export` | jobcards:x | token | `diagParts` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/readings` | jobcards:v | token | `obdDtcReadings` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/readings/:id` | jobcards:v | token | `obdDtcReadings` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/readings/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/diagnostics/readings/export` | jobcards:x | token | `obdDtcReadings` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/stages` | jobcards:v | token | `diagStages` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/stages/:id` | jobcards:v | token | `diagStages` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/stages/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/diagnostics/stages/export` | jobcards:x | token | `diagStages` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inspection-findings` | jobcards:v | token | `inspectionFindings` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/inspection-findings` | jobcards:c | token | `inspectionFindings` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/inspection-findings/:id` | jobcards:d | token | `inspectionFindings` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inspection-findings/:id` | jobcards:v | token | `inspectionFindings` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/inspection-findings/:id` | jobcards:e | token | `inspectionFindings` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inspection-findings/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/inspection-findings/:id/media` | jobcards:e | token | — | — | — | `server/src/routes/inspection.ts` |
| POST | `/api/v1/inspection-findings/bulk-delete` | jobcards:d | token | `inspectionFindings` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/inspection-findings/bulk-update` | jobcards:e | token | `inspectionFindings` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inspection-findings/export` | jobcards:x | token | `inspectionFindings` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inspection-media` | jobcards:v | token | `inspectionMedia` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/inspection-media` | jobcards:c | token | `inspectionMedia` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/inspection-media/:id` | jobcards:d | token | `inspectionMedia` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inspection-media/:id` | jobcards:v | token | `inspectionMedia` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/inspection-media/:id` | jobcards:e | token | `inspectionMedia` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inspection-media/:id/file` | jobcards:v | token | — | — | — | `server/src/routes/inspection.ts` |
| GET | `/api/v1/inspection-media/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/inspection-media/bulk-delete` | jobcards:d | token | `inspectionMedia` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/inspection-media/bulk-update` | jobcards:e | token | `inspectionMedia` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inspection-media/export` | jobcards:x | token | `inspectionMedia` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/job-cards/:id/delivery-signoff` | jobcards:e | token | — | — | — | `server/src/routes/delivery.ts` |
| POST | `/api/v1/job-cards/:id/inspection-findings` | jobcards:e | token | — | — | 1 | `server/src/routes/inspection.ts` |
| GET | `/api/v1/jobs` | jobcards:v | token | `jobCards` | — | 10 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/jobs` | jobcards:c | token | `jobCards` | — | 10 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/jobs/:id` | jobcards:d | token | `jobCards` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/jobs/:id` | jobcards:v | token | `jobCards` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/jobs/:id` | jobcards:e | token | `jobCards` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/jobs/:id/assign` | jobcards:e | token | — | — | — | `server/src/routes/workshop.ts` |
| GET | `/api/v1/jobs/:id/health-check-report` | jobcards:v | token | — | — | — | `server/src/routes/inspection.ts` |
| GET | `/api/v1/jobs/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/jobs/:id/transition` | jobcards:e | token | — | — | — | `server/src/routes/workshop.ts` |
| POST | `/api/v1/jobs/bulk-delete` | jobcards:d | token | `jobCards` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/jobs/bulk-update` | jobcards:e | token | `jobCards` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/jobs/export` | jobcards:x | token | `jobCards` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/kb/dtc` | jobcards:v | token | `dtcCodes` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/kb/dtc/:id` | jobcards:v | token | `dtcCodes` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/kb/dtc/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/kb/dtc/export` | jobcards:x | token | `dtcCodes` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/kb/procedures` | jobcards:v | token | `kbProcedures` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/kb/procedures/:id` | jobcards:v | token | `kbProcedures` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/kb/procedures/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/kb/procedures/export` | jobcards:x | token | `kbProcedures` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality/control` | jobcards:v | token | `qualityControl` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/quality/control` | jobcards:c | token | `qualityControl` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/quality/control/:id` | jobcards:d | token | `qualityControl` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality/control/:id` | jobcards:v | token | `qualityControl` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/quality/control/:id` | jobcards:e | token | `qualityControl` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality/control/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/quality/control/bulk-delete` | jobcards:d | token | `qualityControl` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/quality/control/bulk-update` | jobcards:e | token | `qualityControl` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality/control/export` | jobcards:x | token | `qualityControl` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality/iso` | jobcards:v | token | `isoQuality` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/quality/iso` | jobcards:c | token | `isoQuality` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/quality/iso/:id` | jobcards:d | token | `isoQuality` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality/iso/:id` | jobcards:v | token | `isoQuality` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/quality/iso/:id` | jobcards:e | token | `isoQuality` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality/iso/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/quality/iso/bulk-delete` | jobcards:d | token | `isoQuality` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/quality/iso/bulk-update` | jobcards:e | token | `isoQuality` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality/iso/export` | jobcards:x | token | `isoQuality` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/reports/workshop` | jobcards:v | token | — | — | 1 | `server/src/routes/workshop-reports.ts` |
| GET | `/api/v1/services` | jobcards:v | token | `services` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/services/:id` | jobcards:v | token | `services` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/services/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/services/export` | jobcards:x | token | `services` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/providers` | jobcards:v | token | `towProviders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/towing/providers` | jobcards:c | token | `towProviders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/towing/providers/:id` | jobcards:d | token | `towProviders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/providers/:id` | jobcards:v | token | `towProviders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/towing/providers/:id` | jobcards:e | token | `towProviders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/providers/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/towing/providers/bulk-delete` | jobcards:d | token | `towProviders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/towing/providers/bulk-update` | jobcards:e | token | `towProviders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/providers/export` | jobcards:x | token | `towProviders` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/requests` | jobcards:v | token | `towRequests` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/towing/requests` | jobcards:c | token | `towRequests` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/towing/requests/:id` | jobcards:d | token | `towRequests` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/requests/:id` | jobcards:v | token | `towRequests` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/towing/requests/:id` | jobcards:e | token | `towRequests` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/requests/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/towing/requests/bulk-delete` | jobcards:d | token | `towRequests` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/towing/requests/bulk-update` | jobcards:e | token | `towRequests` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/requests/export` | jobcards:x | token | `towRequests` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/route-plan` | jobcards:v | token | — | — | 1 | `server/src/routes/towing.ts` |
| GET | `/api/v1/towing/summary` | jobcards:v | token | — | — | 1 | `server/src/routes/towing.ts` |
| GET | `/api/v1/towing/trucks` | jobcards:v | token | `towTrucks` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/towing/trucks` | jobcards:c | token | `towTrucks` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/towing/trucks/:id` | jobcards:d | token | `towTrucks` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/trucks/:id` | jobcards:v | token | `towTrucks` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/towing/trucks/:id` | jobcards:e | token | `towTrucks` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/trucks/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/towing/trucks/bulk-delete` | jobcards:d | token | `towTrucks` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/towing/trucks/bulk-update` | jobcards:e | token | `towTrucks` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/trucks/export` | jobcards:x | token | `towTrucks` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| services | `/services` | `label` | `label`, `createdAt` | — | createdAt asc | read-only |
| jobs | `/jobs` | `code`, `customerName`, `vehicleLabel` | `code`, `customerName`, `status`, `priority`, `createdAt` | `status`, `stage`, `priority`, `service`, `assignedTechId` | createdAt asc | yes |
| inspectionFindings | `/inspection-findings` | `category`, `item` | `createdAt`, `severity` | `jobCardId`, `severity`, `estimateLineId` | createdAt asc | yes |
| inspectionMedia | `/inspection-media` | — | `createdAt` | `findingId`, `jobCardId`, `kind`, `stage` | createdAt asc | yes |
| deliverySignoffs | `/delivery-signoffs` | — | `createdAt` | `jobCardId` | createdAt asc | yes |
| obdDevices | `/diagnostics/devices` | `code`, `vehicleLabel`, `plate`, `vin` | `code`, `bay`, `createdAt` | `status`, `bay` | createdAt asc | read-only |
| obdReadings | `/diagnostics/readings` | `dtcCode`, `description` | `readAt`, `createdAt`, `severity` | `deviceId`, `source`, `cleared`, `severity` | readAt desc | read-only |
| dtcCodes | `/kb/dtc` | `code`, `description` | `code`, `severity` | `severity`, `system` | createdAt asc | read-only |
| kbProcedures | `/kb/procedures` | `code`, `title`, `make`, `category` | `code`, `title`, `views`, `mins` | `category`, `tsb` | createdAt asc | read-only |
| diagStages | `/diagnostics/stages` | `label`, `ownerName` | `createdAt` | `role` | createdAt asc | read-only |
| diagFindings | `/diagnostics/findings` | `finding`, `dtc` | `createdAt`, `severity` | `severity`, `system` | createdAt asc | read-only |
| diagParts | `/diagnostics/parts` | `partSku`, `description` | `createdAt` | `stock` | createdAt asc | read-only |
| diagLabour | `/diagnostics/labour` | `task` | `createdAt` | — | createdAt asc | read-only |
| diagCopies | `/diagnostics/copies` | `recipient` | `createdAt` | `state` | createdAt asc | read-only |
| towProviders | `/towing/providers` | `name`, `phone` | `name`, `status`, `createdAt` | `status` | name asc | yes |
| towTrucks | `/towing/trucks` | `plate`, `driverName` | `plate`, `status`, `createdAt` | `providerId`, `status`, `kind` | plate asc | yes |
| towRequests | `/towing/requests` | `code`, `vehicleLabel`, `pickupLocation`, `dropLocation`, `contactName` | `code`, `status`, `requestedAt`, `createdAt` | `status`, `providerId`, `truckId`, `vehicleId`, `customerId` | requestedAt desc | yes |
| isoQuality | `/quality/iso` | `standardCode`, `title`, `owner` | `standardCode`, `title`, `status`, `category`, `createdAt` | `status`, `category` | createdAt desc | yes |
| qualityControl | `/quality/control` | `inspectionType`, `inspector`, `jobCardId` | `inspectionType`, `inspector`, `status`, `checkedAt`, `createdAt` | `status` | checkedAt desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
