<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — admin

**Status:** GENERATED · **Sources as of:** 2026-10-03 · 86 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/admin/staff` | admin:v | token | — | — | 1 | `server/src/auth/routes.ts` |
| POST | `/api/v1/admin/staff` | admin:c | token | — | — | 2 | `server/src/auth/routes.ts` |
| GET | `/api/v1/admin/workflow-builder` | admin:v | token | `workflowBuilderTable` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/admin/workflow-builder` | admin:c | token | `workflowBuilderTable` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/admin/workflow-builder/:id` | admin:d | token | `workflowBuilderTable` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/admin/workflow-builder/:id` | admin:v | token | `workflowBuilderTable` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/admin/workflow-builder/:id` | admin:e | token | `workflowBuilderTable` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/admin/workflow-builder/:id/history` | admin:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/admin/workflow-builder/bulk-delete` | admin:d | token | `workflowBuilderTable` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/admin/workflow-builder/bulk-update` | admin:e | token | `workflowBuilderTable` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/admin/workflow-builder/export` | admin:x | token | `workflowBuilderTable` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/environmental` | admin:v | token | `environmentalCompliance` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/compliance/environmental` | admin:c | token | `environmentalCompliance` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/compliance/environmental/:id` | admin:d | token | `environmentalCompliance` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/environmental/:id` | admin:v | token | `environmentalCompliance` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/compliance/environmental/:id` | admin:e | token | `environmentalCompliance` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/environmental/:id/history` | admin:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/compliance/environmental/bulk-delete` | admin:d | token | `environmentalCompliance` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/compliance/environmental/bulk-update` | admin:e | token | `environmentalCompliance` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/environmental/export` | admin:x | token | `environmentalCompliance` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/equipment-calibration` | admin:v | token | `equipmentCalibration` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/compliance/equipment-calibration` | admin:c | token | `equipmentCalibration` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/compliance/equipment-calibration/:id` | admin:d | token | `equipmentCalibration` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/equipment-calibration/:id` | admin:v | token | `equipmentCalibration` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/compliance/equipment-calibration/:id` | admin:e | token | `equipmentCalibration` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/equipment-calibration/:id/history` | admin:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/compliance/equipment-calibration/bulk-delete` | admin:d | token | `equipmentCalibration` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/compliance/equipment-calibration/bulk-update` | admin:e | token | `equipmentCalibration` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/equipment-calibration/export` | admin:x | token | `equipmentCalibration` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/management` | admin:v | token | `complianceManagement` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/compliance/management` | admin:c | token | `complianceManagement` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/compliance/management/:id` | admin:d | token | `complianceManagement` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/management/:id` | admin:v | token | `complianceManagement` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/compliance/management/:id` | admin:e | token | `complianceManagement` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/management/:id/history` | admin:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/compliance/management/bulk-delete` | admin:d | token | `complianceManagement` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/compliance/management/bulk-update` | admin:e | token | `complianceManagement` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/management/export` | admin:x | token | `complianceManagement` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/safety-incidents` | admin:v | token | `safetyIncidents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/compliance/safety-incidents` | admin:c | token | `safetyIncidents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/compliance/safety-incidents/:id` | admin:d | token | `safetyIncidents` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/safety-incidents/:id` | admin:v | token | `safetyIncidents` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/compliance/safety-incidents/:id` | admin:e | token | `safetyIncidents` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/safety-incidents/:id/history` | admin:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/compliance/safety-incidents/bulk-delete` | admin:d | token | `safetyIncidents` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/compliance/safety-incidents/bulk-update` | admin:e | token | `safetyIncidents` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/compliance/safety-incidents/export` | admin:x | token | `safetyIncidents` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/data-import/:entity` | admin:c | token | — | — | 1 | `server/src/routes/data-import.ts` |
| GET | `/api/v1/document-templates` | admin:v | token | `documentTemplates` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/document-templates` | admin:c | token | `documentTemplates` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/document-templates/:id` | admin:d | token | `documentTemplates` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/document-templates/:id` | admin:v | token | `documentTemplates` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/document-templates/:id` | admin:e | token | `documentTemplates` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/document-templates/:id/history` | admin:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/document-templates/bulk-delete` | admin:d | token | `documentTemplates` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/document-templates/bulk-update` | admin:e | token | `documentTemplates` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/document-templates/export` | admin:x | token | `documentTemplates` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/document-templates/preview` | admin:v | token | — | — | 1 | `server/src/routes/document-templates.ts` |
| GET | `/api/v1/documents` | admin:v | token | `documents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/documents` | admin:c | token | `documents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/documents/:id` | admin:d | token | `documents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/documents/:id` | admin:v | token | `documents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/documents/:id` | admin:e | token | `documents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/documents/:id/file` | admin:v | token | — | — | 1 | `server/src/routes/documents.ts` |
| GET | `/api/v1/documents/:id/history` | admin:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/documents/bulk-delete` | admin:d | token | `documents` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/documents/bulk-update` | admin:e | token | `documents` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/documents/export` | admin:x | token | `documents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/documents/upload` | admin:c | token | — | — | 1 | `server/src/routes/documents.ts` |
| GET | `/api/v1/franchise/royalty-summary` | admin:v | token | — | — | 1 | `server/src/routes/franchise.ts` |
| GET | `/api/v1/franchise/units` | admin:v | token | `franchiseUnits` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/franchise/units` | admin:c | token | `franchiseUnits` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/franchise/units/:id` | admin:d | token | `franchiseUnits` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/franchise/units/:id` | admin:v | token | `franchiseUnits` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/franchise/units/:id` | admin:e | token | `franchiseUnits` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/franchise/units/:id/history` | admin:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/franchise/units/bulk-delete` | admin:d | token | `franchiseUnits` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/franchise/units/bulk-update` | admin:e | token | `franchiseUnits` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/franchise/units/export` | admin:x | token | `franchiseUnits` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/organization` | admin:e | token | — | — | 1 | `server/src/routes/org-admin.ts` |
| POST | `/api/v1/zatca/onboarding/compliance-checks` | admin:e | token | — | — | 1 | `server/src/routes/zatca.ts` |
| POST | `/api/v1/zatca/onboarding/compliance-csid` | admin:e | token | — | — | 1 | `server/src/routes/zatca.ts` |
| POST | `/api/v1/zatca/onboarding/csr` | admin:e | token | — | — | 1 | `server/src/routes/zatca.ts` |
| POST | `/api/v1/zatca/onboarding/production-csid` | admin:e | token | — | — | 1 | `server/src/routes/zatca.ts` |
| POST | `/api/v1/zatca/onboarding/revoke` | admin:e | token | — | — | 1 | `server/src/routes/zatca.ts` |
| GET | `/api/v1/zatca/status` | admin:v | token | — | — | 1 | `server/src/routes/zatca.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| documentTemplates | `/document-templates` | `name`, `body` | `name`, `kind`, `locale`, `status`, `createdAt`, `updatedAt` | `kind`, `locale`, `status` | name asc | yes |
| documents | `/documents` | `title`, `fileName` | `title`, `category`, `sizeBytes`, `createdAt` | `category`, `entityType`, `entityId`, `mimeType` | createdAt desc | yes |
| franchiseUnits | `/franchise/units` | `code`, `franchiseeName` | `code`, `franchiseeName`, `agreementStart`, `agreementEnd`, `status`, `createdAt` | `status` | code asc | yes |
| complianceManagement | `/compliance/management` | `regulation`, `requirement`, `owner` | `regulation`, `category`, `status`, `dueDate`, `createdAt` | `status`, `category` | createdAt desc | yes |
| environmentalCompliance | `/compliance/environmental` | `regulation`, `metric`, `category` | `regulation`, `category`, `status`, `lastInspection`, `createdAt` | `status`, `category` | createdAt desc | yes |
| equipmentCalibration | `/compliance/equipment-calibration` | `equipmentName`, `equipmentCode`, `calibratedBy` | `equipmentName`, `equipmentCode`, `status`, `nextCalibration`, `createdAt` | `status` | createdAt desc | yes |
| safetyIncidents | `/compliance/safety-incidents` | `location`, `reportedBy`, `description` | `incidentDate`, `location`, `incidentType`, `severity`, `status`, `createdAt` | `incidentType`, `severity`, `status` | incidentDate desc | yes |
| workflowBuilder | `/admin/workflow-builder` | `name`, `entityType` | `name`, `trigger`, `status`, `lastRun`, `createdAt` | `trigger`, `status` | createdAt desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
