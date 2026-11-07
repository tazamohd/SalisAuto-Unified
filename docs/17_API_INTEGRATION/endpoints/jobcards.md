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

**Status:** GENERATED · **Sources as of:** 2026-11-07 · 206 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/ai/damage-assessments` | jobcards:v | token | — | — | 1 | `server/src/routes/ai.ts` |
| POST | `/api/v1/ai/damage-assessments` | jobcards:c | token | — | — | 1 | `server/src/routes/ai.ts` |
| POST | `/api/v1/ai/damage-assessments/:id/discard` | jobcards:e | token | — | — | 1 | `server/src/routes/ai.ts` |
| GET | `/api/v1/ai/predict/diagnostics` | jobcards:v | token | — | — | 1 | `server/src/routes/ai.ts` |
| GET | `/api/v1/ai/recommend/assignment` | jobcards:v | token | — | — | 2 | `server/src/routes/ai.ts` |
| POST | `/api/v1/appointments/:id/job-card` | jobcards:c | token | — | — | 10 | `server/src/routes/workshop.ts` |
| GET | `/api/v1/checklist-templates` | jobcards:v | token | `checklistTemplates` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/checklist-templates` | jobcards:c | token | `checklistTemplates` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/checklist-templates/:id` | jobcards:d | token | `checklistTemplates` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/checklist-templates/:id` | jobcards:v | token | `checklistTemplates` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/checklist-templates/:id` | jobcards:e | token | `checklistTemplates` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/checklist-templates/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/checklist-templates/bulk-delete` | jobcards:d | token | `checklistTemplates` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/checklist-templates/bulk-update` | jobcards:e | token | `checklistTemplates` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/checklist-templates/export` | jobcards:x | token | `checklistTemplates` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/delivery-signoffs` | jobcards:v | token | `deliverySignoffs` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/delivery-signoffs` | jobcards:c | token | `deliverySignoffs` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/delivery-signoffs/:id` | jobcards:d | token | `deliverySignoffs` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/delivery-signoffs/:id` | jobcards:v | token | `deliverySignoffs` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/delivery-signoffs/:id` | jobcards:e | token | `deliverySignoffs` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/delivery-signoffs/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/delivery-signoffs/:id/signature` | jobcards:v | token | — | — | 3 | `server/src/routes/delivery.ts` |
| POST | `/api/v1/delivery-signoffs/bulk-delete` | jobcards:d | token | `deliverySignoffs` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/delivery-signoffs/bulk-update` | jobcards:e | token | `deliverySignoffs` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/delivery-signoffs/export` | jobcards:x | token | `deliverySignoffs` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/copies` | jobcards:v | token | `diagCopies` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/copies/:id` | jobcards:v | token | `diagCopies` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/copies/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/diagnostics/copies/export` | jobcards:x | token | `diagCopies` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/devices` | jobcards:v | token | `obdDevices` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/devices/:id` | jobcards:v | token | `obdDevices` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/diagnostics/devices/:id/clear-codes` | jobcards:e | token | — | — | 3 | `server/src/routes/obd.ts` |
| GET | `/api/v1/diagnostics/devices/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/diagnostics/devices/:id/readings` | jobcards:v | token | — | — | 4 | `server/src/routes/obd.ts` |
| POST | `/api/v1/diagnostics/devices/:id/rescan` | jobcards:e | token | — | — | 3 | `server/src/routes/obd.ts` |
| GET | `/api/v1/diagnostics/devices/export` | jobcards:x | token | `obdDevices` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/findings` | jobcards:v | token | `diagFindings` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/findings/:id` | jobcards:v | token | `diagFindings` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/findings/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/diagnostics/findings/export` | jobcards:x | token | `diagFindings` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/hub-summary` | jobcards:v | token | — | — | 1 | `server/src/routes/diagnostics-hub.ts` |
| GET | `/api/v1/diagnostics/integrations` | jobcards:v | token | — | — | 7 | `server/src/routes/obd.ts` |
| GET | `/api/v1/diagnostics/labour` | jobcards:v | token | `diagLabour` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/labour/:id` | jobcards:v | token | `diagLabour` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/labour/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/diagnostics/labour/export` | jobcards:x | token | `diagLabour` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/parts` | jobcards:v | token | `diagParts` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/parts/:id` | jobcards:v | token | `diagParts` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/parts/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/diagnostics/parts/export` | jobcards:x | token | `diagParts` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/readings` | jobcards:v | token | `obdDtcReadings` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/readings/:id` | jobcards:v | token | `obdDtcReadings` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/readings/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/diagnostics/readings/export` | jobcards:x | token | `obdDtcReadings` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/stages` | jobcards:v | token | `diagStages` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/stages/:id` | jobcards:v | token | `diagStages` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/stages/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/diagnostics/stages/export` | jobcards:x | token | `diagStages` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/gate-passes` | jobcards:v | token | `gatePasses` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/gate-passes/:id` | jobcards:v | token | `gatePasses` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/gate-passes/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/gate-passes/export` | jobcards:x | token | `gatePasses` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/gate-passes/scan` | jobcards:e | token | — | — | 2 | `server/src/routes/gate-pass.ts` |
| GET | `/api/v1/inspection-findings` | jobcards:v | token | `inspectionFindings` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/inspection-findings` | jobcards:c | token | `inspectionFindings` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/inspection-findings/:id` | jobcards:d | token | `inspectionFindings` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inspection-findings/:id` | jobcards:v | token | `inspectionFindings` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/inspection-findings/:id` | jobcards:e | token | `inspectionFindings` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inspection-findings/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/inspection-findings/:id/media` | jobcards:e | token | — | — | 6 | `server/src/routes/inspection.ts` |
| POST | `/api/v1/inspection-findings/:id/request-check` | jobcards:e | token | — | — | 3 | `server/src/routes/inspection.ts` |
| POST | `/api/v1/inspection-findings/:id/supervisor-decision` | jobcards:a | token | — | — | 3 | `server/src/routes/inspection.ts` |
| POST | `/api/v1/inspection-findings/bulk-delete` | jobcards:d | token | `inspectionFindings` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/inspection-findings/bulk-update` | jobcards:e | token | `inspectionFindings` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inspection-findings/export` | jobcards:x | token | `inspectionFindings` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inspection-findings/summary` | jobcards:v | token | — | — | 5 | `server/src/routes/inspection.ts` |
| GET | `/api/v1/inspection-media` | jobcards:v | token | `inspectionMedia` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/inspection-media` | jobcards:c | token | `inspectionMedia` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/inspection-media/:id` | jobcards:d | token | `inspectionMedia` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inspection-media/:id` | jobcards:v | token | `inspectionMedia` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/inspection-media/:id` | jobcards:e | token | `inspectionMedia` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inspection-media/:id/file` | jobcards:v | token | — | — | 5 | `server/src/routes/inspection.ts` |
| GET | `/api/v1/inspection-media/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/inspection-media/:id/url` | jobcards:v | token | — | — | 1 | `server/src/routes/inspection.ts` |
| POST | `/api/v1/inspection-media/bulk-delete` | jobcards:d | token | `inspectionMedia` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/inspection-media/bulk-update` | jobcards:e | token | `inspectionMedia` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inspection-media/export` | jobcards:x | token | `inspectionMedia` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/job-cards/:id/delivery-signoff` | jobcards:e | token | — | — | 5 | `server/src/routes/delivery.ts` |
| POST | `/api/v1/job-cards/:id/gate-pass` | jobcards:e | token | — | — | 5 | `server/src/routes/gate-pass.ts` |
| POST | `/api/v1/job-cards/:id/inspection-findings` | jobcards:e | token | — | — | 6 | `server/src/routes/inspection.ts` |
| POST | `/api/v1/job-cards/:id/part-warranties` | jobcards:e | token | — | — | 1 | `server/src/routes/part-warranties.ts` |
| POST | `/api/v1/job-holds/:id/release` | jobcards:e | token | — | — | 2 | `server/src/routes/workshop-floor.ts` |
| GET | `/api/v1/jobs` | jobcards:v | token | `jobCards` | — | 16 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/jobs` | jobcards:c | token | `jobCards` | — | 23 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/jobs/:id` | jobcards:d | token | `jobCards` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/jobs/:id` | jobcards:v | token | `jobCards` | — | 15 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/jobs/:id` | jobcards:e | token | `jobCards` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/jobs/:id/assign` | jobcards:e | token | — | — | 7 | `server/src/routes/workshop.ts` |
| GET | `/api/v1/jobs/:id/assignment` | jobcards:v | token | — | — | 1 | `server/src/routes/job-assignment.ts` |
| POST | `/api/v1/jobs/:id/assignment/answer` | jobcards:e | token | — | — | 1 | `server/src/routes/job-assignment.ts` |
| POST | `/api/v1/jobs/:id/assignment/respond` | jobcards:e | token | — | — | 1 | `server/src/routes/job-assignment.ts` |
| PUT | `/api/v1/jobs/:id/bay` | jobcards:e | token | — | — | 1 | `server/src/routes/workshop-ops/service-bays.ts` |
| PUT | `/api/v1/jobs/:id/comeback` | jobcards:e | token | — | — | 1 | `server/src/routes/expected-duration.ts` |
| GET | `/api/v1/jobs/:id/expected-duration` | jobcards:v | token | — | — | 1 | `server/src/routes/expected-duration.ts` |
| GET | `/api/v1/jobs/:id/health-check-report` | jobcards:v | token | — | — | 4 | `server/src/routes/inspection.ts` |
| GET | `/api/v1/jobs/:id/history` | jobcards:v | token | — | — | 3 | `server/src/routes/history.ts` |
| POST | `/api/v1/jobs/:id/holds` | jobcards:e | token | — | — | 2 | `server/src/routes/workshop-floor.ts` |
| POST | `/api/v1/jobs/:id/qc-result` | jobcards:a | token | — | — | 2 | `server/src/routes/qc-results.ts` |
| POST | `/api/v1/jobs/:id/transition` | jobcards:e | token | — | — | 18 | `server/src/routes/workshop.ts` |
| GET | `/api/v1/jobs/:id/work-lines` | jobcards:v | token | — | — | 2 | `server/src/routes/job-work-lines.ts` |
| POST | `/api/v1/jobs/:id/work-lines/:lineId/done` | jobcards:e | token | — | — | 2 | `server/src/routes/job-work-lines.ts` |
| POST | `/api/v1/jobs/:id/work-lines/:lineId/undone` | jobcards:e | token | — | — | 1 | `server/src/routes/job-work-lines.ts` |
| POST | `/api/v1/jobs/bulk-delete` | jobcards:d | token | `jobCards` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/jobs/bulk-update` | jobcards:e | token | `jobCards` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/jobs/export` | jobcards:x | token | `jobCards` | — | 15 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/kb/dtc` | jobcards:v | token | `dtcCodes` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/kb/dtc/:id` | jobcards:v | token | `dtcCodes` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/kb/dtc/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/kb/dtc/export` | jobcards:x | token | `dtcCodes` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/kb/procedures` | jobcards:v | token | `kbProcedures` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/kb/procedures/:id` | jobcards:v | token | `kbProcedures` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/kb/procedures/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/kb/procedures/export` | jobcards:x | token | `kbProcedures` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/part-requests` | jobcards:v | token | — | — | 1 | `server/src/routes/part-requests.ts` |
| POST | `/api/v1/part-requests/:id/approve` | jobcards:v | token | — | — | 1 | `server/src/routes/part-requests.ts` |
| POST | `/api/v1/part-requests/:id/decline` | jobcards:v | token | — | — | 1 | `server/src/routes/part-requests.ts` |
| GET | `/api/v1/part-warranties` | jobcards:v | token | `customerPartWarranties` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/part-warranties/:id` | jobcards:v | token | `customerPartWarranties` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/part-warranties/:id/close` | jobcards:e | token | — | — | 1 | `server/src/routes/part-warranties.ts` |
| GET | `/api/v1/part-warranties/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/part-warranties/:id/photos` | — | token | — | — | 1 | `server/src/routes/part-warranties.ts` |
| GET | `/api/v1/part-warranties/export` | jobcards:x | token | `customerPartWarranties` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/part-warranty-settings` | jobcards:v | token | — | — | 1 | `server/src/routes/part-warranties.ts` |
| POST | `/api/v1/portal/technician/part-requests` | jobcards:e | token | — | — | 1 | `server/src/routes/part-requests.ts` |
| GET | `/api/v1/quality-control` | jobcards:v | token | `qualityControl` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality-control/:id` | jobcards:v | token | `qualityControl` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality-control/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/quality-control/export` | jobcards:x | token | `qualityControl` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/reports/workshop` | jobcards:v | token | — | — | 1 | `server/src/routes/workshop-reports.ts` |
| GET | `/api/v1/service-bays` | jobcards:v | token | `serviceBays` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/service-bays` | jobcards:c | token | `serviceBays` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/service-bays/:id` | jobcards:d | token | `serviceBays` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/service-bays/:id` | jobcards:v | token | `serviceBays` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/service-bays/:id` | jobcards:e | token | `serviceBays` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/service-bays/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/service-bays/bulk-delete` | jobcards:d | token | `serviceBays` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/service-bays/bulk-update` | jobcards:e | token | `serviceBays` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/service-bays/export` | jobcards:x | token | `serviceBays` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/services` | jobcards:v | token | `services` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/services/:id` | jobcards:v | token | `services` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/services/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/services/export` | jobcards:x | token | `services` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/providers` | jobcards:v | token | `towProviders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/towing/providers` | jobcards:c | token | `towProviders` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/towing/providers/:id` | jobcards:d | token | `towProviders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/providers/:id` | jobcards:v | token | `towProviders` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/towing/providers/:id` | jobcards:e | token | `towProviders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/providers/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/towing/providers/bulk-delete` | jobcards:d | token | `towProviders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/towing/providers/bulk-update` | jobcards:e | token | `towProviders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/providers/export` | jobcards:x | token | `towProviders` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/requests` | jobcards:v | token | `towRequests` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/towing/requests` | jobcards:c | token | `towRequests` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/towing/requests/:id` | jobcards:d | token | `towRequests` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/requests/:id` | jobcards:v | token | `towRequests` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/towing/requests/:id` | jobcards:e | token | `towRequests` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/requests/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/towing/requests/bulk-delete` | jobcards:d | token | `towRequests` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/towing/requests/bulk-update` | jobcards:e | token | `towRequests` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/requests/export` | jobcards:x | token | `towRequests` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/route-plan` | jobcards:v | token | — | — | 1 | `server/src/routes/towing.ts` |
| GET | `/api/v1/towing/summary` | jobcards:v | token | — | — | 1 | `server/src/routes/towing.ts` |
| GET | `/api/v1/towing/trucks` | jobcards:v | token | `towTrucks` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/towing/trucks` | jobcards:c | token | `towTrucks` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/towing/trucks/:id` | jobcards:d | token | `towTrucks` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/trucks/:id` | jobcards:v | token | `towTrucks` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/towing/trucks/:id` | jobcards:e | token | `towTrucks` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/trucks/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/towing/trucks/bulk-delete` | jobcards:d | token | `towTrucks` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/towing/trucks/bulk-update` | jobcards:e | token | `towTrucks` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/trucks/export` | jobcards:x | token | `towTrucks` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicle-checklists` | jobcards:v | token | `vehicleChecklists` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/vehicle-checklists` | — | token | — | — | 1 | `server/src/routes/workshop-ops/vehicle-checklists.ts` |
| GET | `/api/v1/vehicle-checklists/:id` | jobcards:v | token | `vehicleChecklists` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/vehicle-checklists/:id/answers` | — | token | — | — | 1 | `server/src/routes/workshop-ops/vehicle-checklists.ts` |
| GET | `/api/v1/vehicle-checklists/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/vehicle-checklists/export` | jobcards:x | token | `vehicleChecklists` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicle-walkarounds` | jobcards:v | token | `vehicleWalkarounds` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/vehicle-walkarounds` | — | token | — | — | 3 | `server/src/routes/workshop-ops/walkarounds.ts` |
| GET | `/api/v1/vehicle-walkarounds/:id` | jobcards:v | token | `vehicleWalkarounds` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicle-walkarounds/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/vehicle-walkarounds/:id/photos` | — | token | — | — | 1 | `server/src/routes/workshop-ops/walkarounds.ts` |
| GET | `/api/v1/vehicle-walkarounds/export` | jobcards:x | token | `vehicleWalkarounds` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workshop-photos` | jobcards:v | token | `workshopPhotos` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workshop-photos/:id` | jobcards:v | token | `workshopPhotos` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workshop-photos/:id/file` | jobcards:v | token | — | — | — | `server/src/routes/workshop-ops/workshop-qc.ts` |
| GET | `/api/v1/workshop-photos/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/workshop-photos/export` | jobcards:x | token | `workshopPhotos` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workshop/bays/board` | jobcards:v | token | — | — | 1 | `server/src/routes/workshop-ops/service-bays.ts` |
| GET | `/api/v1/workshop/blocked-work` | jobcards:v | token | — | — | 1 | `server/src/routes/workshop-floor.ts` |
| GET | `/api/v1/workshop/check-in-policy` | jobcards:v | token | — | — | 1 | `server/src/routes/workshop.ts` |
| GET | `/api/v1/workshop/checklists/summary` | jobcards:v | token | — | — | 1 | `server/src/routes/workshop-ops/vehicle-checklists.ts` |
| GET | `/api/v1/workshop/qc-checklist` | jobcards:v | token | — | — | 2 | `server/src/routes/qc-results.ts` |
| GET | `/api/v1/workshop/qc/results` | jobcards:v | token | — | — | 2 | `server/src/routes/workshop-ops/workshop-qc.ts` |
| GET | `/api/v1/workshop/qc/summary` | jobcards:v | token | — | — | 1 | `server/src/routes/quality-control.ts` |
| GET | `/api/v1/workshop/walkarounds/summary` | jobcards:v | token | — | — | 1 | `server/src/routes/workshop-ops/walkarounds.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| serviceBays | `/service-bays` | `code`, `name`, `nameAr` | `code`, `name`, `status`, `createdAt` | `status`, `kind` | code asc | yes |
| workshopPhotos | `/workshop-photos` | `caption` | `createdAt` | `purpose`, `jobCardId`, `walkaroundId`, `partWarrantyId` | createdAt desc | read-only |
| checklistTemplates | `/checklist-templates` | `name`, `nameAr` | `name`, `createdAt` | `active` | name asc | yes |
| vehicleChecklists | `/vehicle-checklists` | `templateName`, `vehicleLabel` | `createdAt`, `completedAt`, `status` | `status`, `jobCardId`, `vehicleId`, `templateId` | createdAt desc | read-only |
| vehicleWalkarounds | `/vehicle-walkarounds` | `vehicleLabel`, `notes` | `createdAt`, `damageCount` | `kind`, `jobCardId`, `vehicleId` | createdAt desc | read-only |
| partWarranties | `/part-warranties` | `partNumber`, `partName`, `vehicleLabel`, `jobCardCode`, `serialNumber` | `warrantyEnd`, `warrantyStart`, `createdAt`, `status` | `jobCardId`, `vehicleId`, `customerId`, `status`, `invoiceLineId` | warrantyEnd asc | read-only |
| services | `/services` | `label` | `label`, `createdAt` | — | createdAt asc | read-only |
| jobs | `/jobs` | `code`, `customerName`, `vehicleLabel` | `code`, `customerName`, `status`, `priority`, `createdAt` | `id`, `status`, `stage`, `priority`, `service`, `assignedTechId` | createdAt asc | yes |
| inspectionFindings | `/inspection-findings` | `category`, `item` | `createdAt`, `severity` | `jobCardId`, `severity`, `estimateLineId`, `reviewStatus` | createdAt asc | yes |
| inspectionMedia | `/inspection-media` | — | `createdAt` | `findingId`, `jobCardId`, `kind`, `stage` | createdAt asc | yes |
| deliverySignoffs | `/delivery-signoffs` | — | `createdAt` | `jobCardId` | createdAt asc | yes |
| gatePasses | `/gate-passes` | `code`, `vehicleLabel`, `customerName`, `jobCardCode` | `expiresAt`, `usedAt`, `createdAt` | `jobCardId`, `status` | createdAt desc | read-only |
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
| qualityControl | `/quality-control` | `status`, `notes` | `createdAt`, `status` | `status`, `jobCardId` | createdAt desc | read-only |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
