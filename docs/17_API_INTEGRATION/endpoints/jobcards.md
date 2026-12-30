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

**Status:** GENERATED · **Sources as of:** 2026-12-29 · 240 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/ai/damage-assessments` | jobcards:v | token | — | — | 2 | `server/src/routes/ai.ts` |
| POST | `/api/v1/ai/damage-assessments` | jobcards:c | token | — | — | 2 | `server/src/routes/ai.ts` |
| POST | `/api/v1/ai/damage-assessments/:id/discard` | jobcards:e | token | — | — | 1 | `server/src/routes/ai.ts` |
| GET | `/api/v1/ai/predict/diagnostics` | jobcards:v | token | — | — | 1 | `server/src/routes/ai.ts` |
| GET | `/api/v1/ai/recommend/assignment` | jobcards:v | token | — | — | 2 | `server/src/routes/ai.ts` |
| POST | `/api/v1/appointments/:id/job-card` | jobcards:c | token | — | — | 18 | `server/src/routes/workshop.ts` |
| GET | `/api/v1/arrival-signoffs` | jobcards:? | token | `arrivalSignoffs` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/arrival-signoffs/:id` | jobcards:? | token | `arrivalSignoffs` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/arrival-signoffs/:id/history` | jobcards:v | token | — | — | — | `server/src/routes/history.ts` |
| GET | `/api/v1/arrival-signoffs/export` | jobcards:? | token | `arrivalSignoffs` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/checklist-templates` | jobcards:? | token | `checklistTemplates` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/checklist-templates` | jobcards:? | token | `checklistTemplates` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/checklist-templates/:id` | jobcards:? | token | `checklistTemplates` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/checklist-templates/:id` | jobcards:? | token | `checklistTemplates` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/checklist-templates/:id` | jobcards:? | token | `checklistTemplates` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/checklist-templates/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/checklist-templates/bulk-delete` | jobcards:? | token | `checklistTemplates` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/checklist-templates/bulk-update` | jobcards:? | token | `checklistTemplates` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/checklist-templates/export` | jobcards:? | token | `checklistTemplates` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/delivery-signoffs` | jobcards:? | token | `deliverySignoffs` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/delivery-signoffs` | jobcards:? | token | `deliverySignoffs` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/delivery-signoffs/:id` | jobcards:? | token | `deliverySignoffs` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/delivery-signoffs/:id` | jobcards:? | token | `deliverySignoffs` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/delivery-signoffs/:id` | jobcards:? | token | `deliverySignoffs` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/delivery-signoffs/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/delivery-signoffs/:id/signature` | jobcards:v | token | — | — | 4 | `server/src/routes/delivery.ts` |
| POST | `/api/v1/delivery-signoffs/bulk-delete` | jobcards:? | token | `deliverySignoffs` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/delivery-signoffs/bulk-update` | jobcards:? | token | `deliverySignoffs` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/delivery-signoffs/export` | jobcards:? | token | `deliverySignoffs` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/copies` | jobcards:? | token | `diagCopies` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/copies/:id` | jobcards:? | token | `diagCopies` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/copies/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/diagnostics/copies/export` | jobcards:? | token | `diagCopies` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/devices` | jobcards:? | token | `obdDevices` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/devices/:id` | jobcards:? | token | `obdDevices` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/diagnostics/devices/:id/clear-codes` | jobcards:e | token | — | — | 3 | `server/src/routes/obd.ts` |
| GET | `/api/v1/diagnostics/devices/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/diagnostics/devices/:id/readings` | jobcards:v | token | — | — | 4 | `server/src/routes/obd.ts` |
| POST | `/api/v1/diagnostics/devices/:id/rescan` | jobcards:e | token | — | — | 3 | `server/src/routes/obd.ts` |
| GET | `/api/v1/diagnostics/devices/export` | jobcards:? | token | `obdDevices` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/findings` | jobcards:? | token | `diagFindings` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/findings/:id` | jobcards:? | token | `diagFindings` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/findings/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/diagnostics/findings/export` | jobcards:? | token | `diagFindings` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/hub-summary` | jobcards:v | token | — | — | 1 | `server/src/routes/diagnostics-hub.ts` |
| GET | `/api/v1/diagnostics/integrations` | jobcards:v | token | — | — | 8 | `server/src/routes/obd.ts` |
| GET | `/api/v1/diagnostics/labour` | jobcards:? | token | `diagLabour` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/labour/:id` | jobcards:? | token | `diagLabour` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/labour/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/diagnostics/labour/export` | jobcards:? | token | `diagLabour` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/parts` | jobcards:? | token | `diagParts` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/parts/:id` | jobcards:? | token | `diagParts` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/parts/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/diagnostics/parts/export` | jobcards:? | token | `diagParts` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/readings` | jobcards:? | token | `obdDtcReadings` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/readings/:id` | jobcards:? | token | `obdDtcReadings` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/readings/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/diagnostics/readings/export` | jobcards:? | token | `obdDtcReadings` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/stages` | jobcards:? | token | `diagStages` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/stages/:id` | jobcards:? | token | `diagStages` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/diagnostics/stages/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/diagnostics/stages/export` | jobcards:? | token | `diagStages` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/fleet/check-ins` | jobcards:c | token | — | — | 2 | `server/src/routes/fleet-flow.ts` |
| POST | `/api/v1/fleet/jobs/:id/collector-check` | jobcards:e | token | — | — | 1 | `server/src/routes/fleet-flow.ts` |
| GET | `/api/v1/fleet/jobs/:id/release` | jobcards:v | token | — | — | 2 | `server/src/routes/fleet-flow.ts` |
| POST | `/api/v1/fleet/jobs/:id/release-overrides` | jobcards:e | token | — | — | 2 | `server/src/routes/fleet-flow.ts` |
| GET | `/api/v1/gate-passes` | jobcards:? | token | `gatePasses` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/gate-passes/:id` | jobcards:? | token | `gatePasses` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/gate-passes/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/gate-passes/export` | jobcards:? | token | `gatePasses` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/gate-passes/scan` | jobcards:e | token | — | — | 2 | `server/src/routes/gate-pass.ts` |
| GET | `/api/v1/inspection-findings` | jobcards:? | token | `inspectionFindings` | — | 7 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/inspection-findings` | jobcards:? | token | `inspectionFindings` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/inspection-findings/:id` | jobcards:? | token | `inspectionFindings` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inspection-findings/:id` | jobcards:? | token | `inspectionFindings` | — | 6 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/inspection-findings/:id` | jobcards:? | token | `inspectionFindings` | — | 7 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inspection-findings/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/inspection-findings/:id/media` | jobcards:c | token | — | — | 8 | `server/src/routes/inspection.ts` |
| POST | `/api/v1/inspection-findings/:id/request-check` | jobcards:e | token | — | — | 6 | `server/src/routes/inspection.ts` |
| POST | `/api/v1/inspection-findings/:id/supervisor-decision` | jobcards:a | token | — | — | 5 | `server/src/routes/inspection.ts` |
| POST | `/api/v1/inspection-findings/bulk-delete` | jobcards:? | token | `inspectionFindings` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/inspection-findings/bulk-update` | jobcards:? | token | `inspectionFindings` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inspection-findings/export` | jobcards:? | token | `inspectionFindings` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inspection-findings/summary` | jobcards:v | token | — | — | 6 | `server/src/routes/inspection.ts` |
| GET | `/api/v1/inspection-media` | jobcards:? | token | `inspectionMedia` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/inspection-media` | jobcards:? | token | `inspectionMedia` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/inspection-media/:id` | jobcards:? | token | `inspectionMedia` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inspection-media/:id` | jobcards:? | token | `inspectionMedia` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/inspection-media/:id` | jobcards:? | token | `inspectionMedia` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inspection-media/:id/file` | jobcards:v | token | — | — | 7 | `server/src/routes/inspection.ts` |
| GET | `/api/v1/inspection-media/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/inspection-media/:id/url` | jobcards:v | token | — | — | 1 | `server/src/routes/inspection.ts` |
| POST | `/api/v1/inspection-media/bulk-delete` | jobcards:? | token | `inspectionMedia` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/inspection-media/bulk-update` | jobcards:? | token | `inspectionMedia` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/inspection-media/export` | jobcards:? | token | `inspectionMedia` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/job-cards/:id/delivery-signoff` | jobcards:e | token | — | — | 8 | `server/src/routes/delivery.ts` |
| POST | `/api/v1/job-cards/:id/diagnostic-copies` | jobcards:e | token | — | — | 1 | `server/src/routes/diagnostics.ts` |
| POST | `/api/v1/job-cards/:id/diagnostic-findings` | jobcards:e | token | — | — | 1 | `server/src/routes/diagnostics.ts` |
| POST | `/api/v1/job-cards/:id/diagnostic-labour` | jobcards:e | token | — | — | 2 | `server/src/routes/diagnostics.ts` |
| POST | `/api/v1/job-cards/:id/diagnostic-parts` | jobcards:e | token | — | — | 2 | `server/src/routes/diagnostics.ts` |
| POST | `/api/v1/job-cards/:id/diagnostic-stages` | jobcards:e | token | — | — | 1 | `server/src/routes/diagnostics.ts` |
| POST | `/api/v1/job-cards/:id/gate-pass` | jobcards:e | token | — | — | 11 | `server/src/routes/gate-pass.ts` |
| POST | `/api/v1/job-cards/:id/inspection-findings` | jobcards:c | token | — | — | 12 | `server/src/routes/inspection.ts` |
| POST | `/api/v1/job-cards/:id/part-warranties` | jobcards:e | token | — | — | 3 | `server/src/routes/part-warranties.ts` |
| POST | `/api/v1/job-holds/:id/release` | jobcards:e | token | — | — | 2 | `server/src/routes/workshop-floor.ts` |
| GET | `/api/v1/job-totals` | jobcards:v | token | — | — | 1 | `server/src/routes/job-totals.ts` |
| GET | `/api/v1/job-totals/:id` | jobcards:v | token | — | — | 1 | `server/src/routes/job-totals.ts` |
| GET | `/api/v1/jobs` | jobcards:? | token | `jobCards` | — | 28 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/jobs` | jobcards:? | token | `jobCards` | — | 57 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/jobs/:id` | jobcards:? | token | `jobCards` | — | 11 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/jobs/:id` | jobcards:? | token | `jobCards` | — | 39 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/jobs/:id` | jobcards:? | token | `jobCards` | — | 17 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/jobs/:id/assign` | jobcards:e | token | — | — | 14 | `server/src/routes/workshop.ts` |
| GET | `/api/v1/jobs/:id/assignment` | jobcards:v | token | — | — | 1 | `server/src/routes/job-assignment.ts` |
| POST | `/api/v1/jobs/:id/assignment/answer` | jobcards:e | token | — | — | 1 | `server/src/routes/job-assignment.ts` |
| POST | `/api/v1/jobs/:id/assignment/respond` | jobcards:e | token | — | — | 2 | `server/src/routes/job-assignment.ts` |
| PUT | `/api/v1/jobs/:id/bay` | jobcards:e | token | — | — | 3 | `server/src/routes/workshop-ops/service-bays.ts` |
| POST | `/api/v1/jobs/:id/cancel` | — | token | — | — | 1 | `server/src/routes/workshop.ts` |
| GET | `/api/v1/jobs/:id/cancellation` | jobcards:v | token | — | — | 1 | `server/src/routes/workshop.ts` |
| PUT | `/api/v1/jobs/:id/comeback` | jobcards:e | token | — | — | 2 | `server/src/routes/expected-duration.ts` |
| GET | `/api/v1/jobs/:id/expected-duration` | jobcards:v | token | — | — | 2 | `server/src/routes/expected-duration.ts` |
| GET | `/api/v1/jobs/:id/health-check-report` | jobcards:v | token | — | — | 5 | `server/src/routes/inspection.ts` |
| GET | `/api/v1/jobs/:id/history` | jobcards:v | token | — | — | 4 | `server/src/routes/history.ts` |
| POST | `/api/v1/jobs/:id/holds` | jobcards:e | token | — | — | 5 | `server/src/routes/workshop-floor.ts` |
| GET | `/api/v1/jobs/:id/issued-parts` | jobcards:v | token | — | — | 1 | `server/src/routes/part-requests.ts` |
| GET | `/api/v1/jobs/:id/notes` | jobcards:v | token | — | — | 1 | `server/src/routes/job-notes.ts` |
| POST | `/api/v1/jobs/:id/notes` | jobcards:e | token | — | — | 1 | `server/src/routes/job-notes.ts` |
| GET | `/api/v1/jobs/:id/payer` | jobcards:v | token | — | — | 2 | `server/src/routes/workshop.ts` |
| PUT | `/api/v1/jobs/:id/payer` | jobcards:e | token | — | — | 4 | `server/src/routes/workshop.ts` |
| POST | `/api/v1/jobs/:id/qc-result` | jobcards:a | token | — | — | 4 | `server/src/routes/qc-results.ts` |
| GET | `/api/v1/jobs/:id/qc-rounds` | jobcards:v | token | — | — | 2 | `server/src/routes/qc-results.ts` |
| POST | `/api/v1/jobs/:id/qc-rounds` | jobcards:a | token | — | — | 6 | `server/src/routes/qc-results.ts` |
| GET | `/api/v1/jobs/:id/release-gate` | jobcards:v | token | — | — | 2 | `server/src/routes/qc-results.ts` |
| GET | `/api/v1/jobs/:id/repair-guides` | jobcards:v | token | — | — | 2 | `server/src/routes/repair-guides.ts` |
| GET | `/api/v1/jobs/:id/repair-guides/:guideId` | jobcards:v | token | — | — | 1 | `server/src/routes/repair-guides.ts` |
| PUT | `/api/v1/jobs/:id/repair-guides/:guideId/steps/:key` | jobcards:e | token | — | — | 1 | `server/src/routes/repair-guides.ts` |
| POST | `/api/v1/jobs/:id/transition` | jobcards:e | token | — | — | 39 | `server/src/routes/workshop.ts` |
| GET | `/api/v1/jobs/:id/work-lines` | jobcards:v | token | — | — | 12 | `server/src/routes/job-work-lines.ts` |
| POST | `/api/v1/jobs/:id/work-lines/:lineId/done` | jobcards:e | token | — | — | 9 | `server/src/routes/job-work-lines.ts` |
| POST | `/api/v1/jobs/:id/work-lines/:lineId/undone` | jobcards:e | token | — | — | 1 | `server/src/routes/job-work-lines.ts` |
| POST | `/api/v1/jobs/bulk-delete` | jobcards:? | token | `jobCards` | — | 11 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/jobs/bulk-update` | jobcards:? | token | `jobCards` | — | 11 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/jobs/export` | jobcards:? | token | `jobCards` | — | 39 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/kb/dtc` | jobcards:? | token | `dtcCodes` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/kb/dtc/:id` | jobcards:? | token | `dtcCodes` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/kb/dtc/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/kb/dtc/export` | jobcards:? | token | `dtcCodes` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/kb/procedures` | jobcards:? | token | `kbProcedures` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/kb/procedures/:id` | jobcards:? | token | `kbProcedures` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/kb/procedures/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/kb/procedures/export` | jobcards:? | token | `kbProcedures` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/part-requests` | jobcards:v | token | — | — | 1 | `server/src/routes/part-requests.ts` |
| POST | `/api/v1/part-requests/:id/approve` | jobcards:v | token | — | — | 2 | `server/src/routes/part-requests.ts` |
| POST | `/api/v1/part-requests/:id/decline` | jobcards:v | token | — | — | 2 | `server/src/routes/part-requests.ts` |
| GET | `/api/v1/part-warranties` | jobcards:? | token | `customerPartWarranties` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/part-warranties/:id` | jobcards:? | token | `customerPartWarranties` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/part-warranties/:id/close` | jobcards:e | token | — | — | 2 | `server/src/routes/part-warranties.ts` |
| GET | `/api/v1/part-warranties/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/part-warranties/:id/photos` | — | token | — | — | 1 | `server/src/routes/part-warranties.ts` |
| GET | `/api/v1/part-warranties/export` | jobcards:? | token | `customerPartWarranties` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/part-warranty-settings` | jobcards:v | token | — | — | 1 | `server/src/routes/part-warranties.ts` |
| POST | `/api/v1/portal/technician/part-requests` | jobcards:e | token | — | — | 2 | `server/src/routes/part-requests.ts` |
| GET | `/api/v1/quality-control` | jobcards:? | token | `qualityControl` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality-control/:id` | jobcards:? | token | `qualityControl` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/quality-control/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/quality-control/export` | jobcards:? | token | `qualityControl` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/repair-guides` | jobcards:c | token | — | — | 1 | `server/src/routes/repair-guides.ts` |
| GET | `/api/v1/repair-guides/:id` | jobcards:v | token | — | — | 1 | `server/src/routes/repair-guides.ts` |
| PUT | `/api/v1/repair-guides/:id` | jobcards:c | token | — | — | 1 | `server/src/routes/repair-guides.ts` |
| GET | `/api/v1/reports/workshop` | jobcards:v | token | — | — | 4 | `server/src/routes/workshop-reports.ts` |
| GET | `/api/v1/service-bays` | jobcards:? | token | `serviceBays` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/service-bays` | jobcards:? | token | `serviceBays` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/service-bays/:id` | jobcards:? | token | `serviceBays` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/service-bays/:id` | jobcards:? | token | `serviceBays` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/service-bays/:id` | jobcards:? | token | `serviceBays` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/service-bays/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/service-bays/bulk-delete` | jobcards:? | token | `serviceBays` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/service-bays/bulk-update` | jobcards:? | token | `serviceBays` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/service-bays/export` | jobcards:? | token | `serviceBays` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/services` | jobcards:? | token | `services` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/services/:id` | jobcards:? | token | `services` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/services/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/services/export` | jobcards:? | token | `services` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/providers` | jobcards:? | token | `towProviders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/towing/providers` | jobcards:? | token | `towProviders` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/towing/providers/:id` | jobcards:? | token | `towProviders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/providers/:id` | jobcards:? | token | `towProviders` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/towing/providers/:id` | jobcards:? | token | `towProviders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/providers/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/towing/providers/bulk-delete` | jobcards:? | token | `towProviders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/towing/providers/bulk-update` | jobcards:? | token | `towProviders` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/providers/export` | jobcards:? | token | `towProviders` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/requests` | jobcards:? | token | `towRequests` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/towing/requests` | jobcards:? | token | `towRequests` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/towing/requests/:id` | jobcards:? | token | `towRequests` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/requests/:id` | jobcards:? | token | `towRequests` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/towing/requests/:id` | jobcards:? | token | `towRequests` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/requests/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/towing/requests/bulk-delete` | jobcards:? | token | `towRequests` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/towing/requests/bulk-update` | jobcards:? | token | `towRequests` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/requests/export` | jobcards:? | token | `towRequests` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/route-plan` | jobcards:v | token | — | — | 1 | `server/src/routes/towing.ts` |
| GET | `/api/v1/towing/summary` | jobcards:v | token | — | — | 1 | `server/src/routes/towing.ts` |
| GET | `/api/v1/towing/trucks` | jobcards:? | token | `towTrucks` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/towing/trucks` | jobcards:? | token | `towTrucks` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/towing/trucks/:id` | jobcards:? | token | `towTrucks` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/trucks/:id` | jobcards:? | token | `towTrucks` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/towing/trucks/:id` | jobcards:? | token | `towTrucks` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/trucks/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/towing/trucks/bulk-delete` | jobcards:? | token | `towTrucks` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/towing/trucks/bulk-update` | jobcards:? | token | `towTrucks` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/towing/trucks/export` | jobcards:? | token | `towTrucks` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicle-checklists` | jobcards:? | token | `vehicleChecklists` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/vehicle-checklists` | — | token | — | — | 3 | `server/src/routes/workshop-ops/vehicle-checklists.ts` |
| GET | `/api/v1/vehicle-checklists/:id` | jobcards:? | token | `vehicleChecklists` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/vehicle-checklists/:id/answers` | — | token | — | — | 3 | `server/src/routes/workshop-ops/vehicle-checklists.ts` |
| GET | `/api/v1/vehicle-checklists/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/vehicle-checklists/:id/photos` | — | token | — | — | 1 | `server/src/routes/workshop-ops/vehicle-checklists.ts` |
| GET | `/api/v1/vehicle-checklists/export` | jobcards:? | token | `vehicleChecklists` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicle-walkarounds` | jobcards:? | token | `vehicleWalkarounds` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/vehicle-walkarounds` | — | token | — | — | 5 | `server/src/routes/workshop-ops/walkarounds.ts` |
| GET | `/api/v1/vehicle-walkarounds/:id` | jobcards:? | token | `vehicleWalkarounds` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/vehicle-walkarounds/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/vehicle-walkarounds/:id/photos` | — | token | — | — | 2 | `server/src/routes/workshop-ops/walkarounds.ts` |
| GET | `/api/v1/vehicle-walkarounds/export` | jobcards:? | token | `vehicleWalkarounds` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workshop-photos` | jobcards:? | token | `workshopPhotos` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workshop-photos/:id` | jobcards:? | token | `workshopPhotos` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workshop-photos/:id/file` | jobcards:v | token | — | — | 1 | `server/src/routes/workshop-ops/workshop-qc.ts` |
| GET | `/api/v1/workshop-photos/:id/history` | jobcards:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/workshop-photos/export` | jobcards:? | token | `workshopPhotos` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/workshop/bays/board` | jobcards:v | token | — | — | 3 | `server/src/routes/workshop-ops/service-bays.ts` |
| GET | `/api/v1/workshop/blocked-work` | jobcards:v | token | — | — | 2 | `server/src/routes/workshop-floor.ts` |
| GET | `/api/v1/workshop/check-in-policy` | jobcards:v | token | — | — | 1 | `server/src/routes/workshop.ts` |
| GET | `/api/v1/workshop/checklists/summary` | jobcards:v | token | — | — | 2 | `server/src/routes/workshop-ops/vehicle-checklists.ts` |
| GET | `/api/v1/workshop/qc-checklist` | jobcards:v | token | — | — | 4 | `server/src/routes/qc-results.ts` |
| GET | `/api/v1/workshop/qc/results` | jobcards:v | token | — | — | 2 | `server/src/routes/workshop-ops/workshop-qc.ts` |
| GET | `/api/v1/workshop/qc/summary` | jobcards:v | token | — | — | 1 | `server/src/routes/quality-control.ts` |
| GET | `/api/v1/workshop/stuck-jobs` | jobcards:v | token | — | — | 2 | `server/src/routes/workshop-floor.ts` |
| GET | `/api/v1/workshop/unassigned-jobs` | jobcards:v | token | — | — | 1 | `server/src/routes/workshop-ops/technician-board.ts` |
| GET | `/api/v1/workshop/walkarounds/summary` | jobcards:v | token | — | — | 1 | `server/src/routes/workshop-ops/walkarounds.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| serviceBays | `/service-bays` | `code`, `name`, `nameAr` | `code`, `name`, `status`, `createdAt` | `status`, `kind` | code asc | yes |
| workshopPhotos | `/workshop-photos` | `caption` | `createdAt` | `purpose`, `jobCardId`, `walkaroundId`, `partWarrantyId`, `vehicleChecklistId` | createdAt desc | read-only |
| checklistTemplates | `/checklist-templates` | `name`, `nameAr` | `name`, `createdAt` | `active` | name asc | yes |
| vehicleChecklists | `/vehicle-checklists` | `templateName`, `vehicleLabel` | `createdAt`, `completedAt`, `status` | `status`, `jobCardId`, `vehicleId`, `templateId` | createdAt desc | read-only |
| vehicleWalkarounds | `/vehicle-walkarounds` | `vehicleLabel`, `notes` | `createdAt`, `damageCount` | `kind`, `jobCardId`, `vehicleId` | createdAt desc | read-only |
| partWarranties | `/part-warranties` | `partNumber`, `partName`, `vehicleLabel`, `jobCardCode`, `serialNumber` | `warrantyEnd`, `warrantyStart`, `createdAt`, `status` | `jobCardId`, `vehicleId`, `customerId`, `status`, `invoiceLineId` | warrantyEnd asc | read-only |
| services | `/services` | `label` | `label`, `createdAt` | — | createdAt asc | read-only |
| jobs | `/jobs` | `code`, `customerName`, `vehicleLabel` | `code`, `customerName`, `status`, `priority`, `createdAt` | `id`, `status`, `stage`, `priority`, `service`, `assignedTechId`, `appointmentId`, `vehicleId` | createdAt asc | yes |
| inspectionFindings | `/inspection-findings` | `category`, `item` | `createdAt`, `severity` | `jobCardId`, `severity`, `estimateLineId`, `reviewStatus` | createdAt asc | yes |
| inspectionMedia | `/inspection-media` | — | `createdAt` | `findingId`, `jobCardId`, `kind`, `stage` | createdAt asc | yes |
| arrivalSignoffs | `/arrival-signoffs` | — | `createdAt` | `jobCardId` | createdAt desc | read-only |
| deliverySignoffs | `/delivery-signoffs` | — | `createdAt` | `jobCardId` | createdAt asc | yes |
| gatePasses | `/gate-passes` | `code`, `vehicleLabel`, `customerName`, `jobCardCode` | `expiresAt`, `usedAt`, `createdAt` | `jobCardId`, `status` | createdAt desc | read-only |
| obdDevices | `/diagnostics/devices` | `code`, `vehicleLabel`, `plate`, `vin` | `code`, `bay`, `createdAt` | `status`, `bay` | createdAt asc | read-only |
| obdReadings | `/diagnostics/readings` | `dtcCode`, `description` | `readAt`, `createdAt`, `severity` | `deviceId`, `source`, `cleared`, `severity` | readAt desc | read-only |
| dtcCodes | `/kb/dtc` | `code`, `description` | `code`, `severity` | `severity`, `system` | createdAt asc | read-only |
| kbProcedures | `/kb/procedures` | `code`, `title`, `make`, `category` | `code`, `title`, `views`, `mins` | `category`, `tsb` | createdAt asc | read-only |
| diagStages | `/diagnostics/stages` | `label`, `ownerName` | `createdAt` | `role`, `jobCardId` | createdAt asc | read-only |
| diagFindings | `/diagnostics/findings` | `finding`, `dtc` | `createdAt`, `severity` | `severity`, `system`, `jobCardId` | createdAt asc | read-only |
| diagParts | `/diagnostics/parts` | `partSku`, `description` | `createdAt` | `stock`, `jobCardId` | createdAt asc | read-only |
| diagLabour | `/diagnostics/labour` | `task` | `createdAt` | `jobCardId` | createdAt asc | read-only |
| diagCopies | `/diagnostics/copies` | `recipient` | `createdAt` | `state`, `jobCardId` | createdAt asc | read-only |
| towProviders | `/towing/providers` | `name`, `phone` | `name`, `status`, `createdAt` | `status` | name asc | yes |
| towTrucks | `/towing/trucks` | `plate`, `driverName` | `plate`, `status`, `createdAt` | `providerId`, `status`, `kind` | plate asc | yes |
| towRequests | `/towing/requests` | `code`, `vehicleLabel`, `pickupLocation`, `dropLocation`, `contactName` | `code`, `status`, `requestedAt`, `createdAt` | `status`, `providerId`, `truckId`, `vehicleId`, `customerId` | requestedAt desc | yes |
| qualityControl | `/quality-control` | `status`, `notes` | `createdAt`, `status` | `status`, `jobCardId` | createdAt desc | read-only |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
