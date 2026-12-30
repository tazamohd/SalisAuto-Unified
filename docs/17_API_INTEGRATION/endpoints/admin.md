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

**Status:** GENERATED · **Sources as of:** 2026-12-29 · 86 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/admin/access-policy` | admin:v | token | — | — | 1 | `server/src/routes/access-policy.ts` |
| PATCH | `/api/v1/admin/access-policy` | admin:e | token | — | — | 1 | `server/src/routes/access-policy.ts` |
| GET | `/api/v1/admin/feature-flags` | admin:v | token | — | — | 1 | `server/src/routes/feature-flags.ts` |
| DELETE | `/api/v1/admin/feature-flags/:key` | admin:d | token | — | — | 1 | `server/src/routes/feature-flags.ts` |
| PUT | `/api/v1/admin/feature-flags/:key` | admin:e | token | — | — | 1 | `server/src/routes/feature-flags.ts` |
| GET | `/api/v1/admin/rbac-matrix` | admin:v | token | — | — | 1 | `server/src/routes/rbac-matrix.ts` |
| POST | `/api/v1/admin/rbac-matrix` | admin:c | token | — | — | 3 | `server/src/routes/rbac-matrix.ts` |
| GET | `/api/v1/admin/rbac-matrix/:id/history` | admin:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/admin/rbac-matrix/:module` | admin:v | token | — | — | 1 | `server/src/routes/rbac-matrix.ts` |
| DELETE | `/api/v1/admin/rbac-matrix/:module/:role` | admin:d | token | — | — | 3 | `server/src/routes/rbac-matrix.ts` |
| GET | `/api/v1/admin/rbac-matrix/:module/:role` | admin:v | token | — | — | 2 | `server/src/routes/rbac-matrix.ts` |
| PATCH | `/api/v1/admin/rbac-matrix/:module/:role` | admin:e | token | — | — | 3 | `server/src/routes/rbac-matrix.ts` |
| POST | `/api/v1/admin/rbac-matrix/bulk` | admin:e | token | — | — | 2 | `server/src/routes/rbac-matrix.ts` |
| DELETE | `/api/v1/admin/sso` | admin:e | token | — | — | 1 | `server/src/auth/factor-routes.ts` |
| GET | `/api/v1/admin/sso` | admin:v | token | — | — | 1 | `server/src/auth/factor-routes.ts` |
| PUT | `/api/v1/admin/sso` | admin:e | token | — | — | 2 | `server/src/auth/factor-routes.ts` |
| GET | `/api/v1/admin/staff` | admin:v | token | — | — | 3 | `server/src/auth/routes.ts` |
| POST | `/api/v1/admin/staff` | admin:c | token | — | — | 14 | `server/src/auth/routes.ts` |
| PATCH | `/api/v1/admin/staff/:id/expiry` | admin:e | token | — | — | 1 | `server/src/auth/routes.ts` |
| POST | `/api/v1/admin/staff/:id/reset-password` | admin:e | token | — | — | 3 | `server/src/auth/routes.ts` |
| GET | `/api/v1/admin/user-access-grants` | admin:v | token | — | — | 1 | `server/src/routes/access-policy.ts` |
| PUT | `/api/v1/admin/user-access-grants` | admin:e | token | — | — | 1 | `server/src/routes/access-policy.ts` |
| DELETE | `/api/v1/admin/user-access-grants/:id` | admin:d | token | — | — | 2 | `server/src/routes/access-policy.ts` |
| POST | `/api/v1/branches` | admin:c | token | — | — | 8 | `server/src/routes/branches.ts` |
| GET | `/api/v1/brand-profile` | admin:v | token | — | — | 1 | `server/src/routes/brand-profile.ts` |
| PUT | `/api/v1/brand-profile` | admin:e | token | — | — | 1 | `server/src/routes/brand-profile.ts` |
| PUT | `/api/v1/brand-profile/branches/:branchId` | admin:e | token | — | — | 1 | `server/src/routes/brand-profile.ts` |
| GET | `/api/v1/branded-documents` | admin:v | token | — | — | 2 | `server/src/routes/branded-documents.ts` |
| POST | `/api/v1/data-import/:entity` | admin:c | token | — | — | 4 | `server/src/routes/data-import.ts` |
| GET | `/api/v1/document-templates` | admin:? | token | `documentTemplates` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/document-templates` | admin:? | token | `documentTemplates` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/document-templates/:id` | admin:? | token | `documentTemplates` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/document-templates/:id` | admin:? | token | `documentTemplates` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/document-templates/:id` | admin:? | token | `documentTemplates` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/document-templates/:id/history` | admin:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/document-templates/bulk-delete` | admin:? | token | `documentTemplates` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/document-templates/bulk-update` | admin:? | token | `documentTemplates` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/document-templates/export` | admin:? | token | `documentTemplates` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/document-templates/preview` | admin:v | token | — | — | 1 | `server/src/routes/document-templates.ts` |
| GET | `/api/v1/documents` | admin:? | token | `documents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/documents` | admin:? | token | `documents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/documents/:id` | admin:? | token | `documents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/documents/:id` | admin:? | token | `documents` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/documents/:id` | admin:? | token | `documents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/documents/:id/file` | admin:v | token | — | — | 2 | `server/src/routes/documents.ts` |
| GET | `/api/v1/documents/:id/history` | admin:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/documents/bulk-delete` | admin:? | token | `documents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/documents/bulk-update` | admin:? | token | `documents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/documents/export` | admin:? | token | `documents` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/documents/upload` | admin:c | token | — | — | 3 | `server/src/routes/documents.ts` |
| GET | `/api/v1/erasure-requests` | admin:v | token | — | — | 1 | `server/src/routes/erasure-requests.ts` |
| POST | `/api/v1/erasure-requests` | admin:e | token | — | — | 2 | `server/src/routes/erasure-requests.ts` |
| GET | `/api/v1/erasure-requests/:id` | admin:v | token | — | — | 1 | `server/src/routes/erasure-requests.ts` |
| POST | `/api/v1/erasure-requests/:id/execute` | admin:x | token | — | — | 2 | `server/src/routes/erasure-requests.ts` |
| POST | `/api/v1/erasure-requests/:id/identify` | admin:e | token | — | — | 1 | `server/src/routes/erasure-requests.ts` |
| POST | `/api/v1/erasure-requests/:id/refuse` | admin:e | token | — | — | 1 | `server/src/routes/erasure-requests.ts` |
| POST | `/api/v1/erasure-requests/:id/verify-identity` | admin:e | token | — | — | 2 | `server/src/routes/erasure-requests.ts` |
| POST | `/api/v1/erasure-requests/:id/verify-identity-official` | admin:e | token | — | — | 1 | `server/src/routes/erasure-requests.ts` |
| GET | `/api/v1/franchise/royalty-summary` | admin:v | token | — | — | 1 | `server/src/routes/franchise.ts` |
| GET | `/api/v1/franchise/units` | admin:? | token | `franchiseUnits` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/franchise/units` | admin:? | token | `franchiseUnits` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/franchise/units/:id` | admin:? | token | `franchiseUnits` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/franchise/units/:id` | admin:? | token | `franchiseUnits` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/franchise/units/:id` | admin:? | token | `franchiseUnits` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/franchise/units/:id/history` | admin:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/franchise/units/bulk-delete` | admin:? | token | `franchiseUnits` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/franchise/units/bulk-update` | admin:? | token | `franchiseUnits` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/franchise/units/export` | admin:? | token | `franchiseUnits` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/organization` | admin:e | token | — | — | 2 | `server/src/routes/org-admin.ts` |
| GET | `/api/v1/registration` | admin:v | token | — | — | 1 | `server/src/routes/registration.ts` |
| POST | `/api/v1/registration` | admin:e | token | — | — | 1 | `server/src/routes/registration.ts` |
| GET | `/api/v1/registration/form` | admin:v | token | — | — | 1 | `server/src/routes/registration.ts` |
| GET | `/api/v1/retention/policies` | admin:v | token | — | — | 1 | `server/src/routes/retention.ts` |
| PUT | `/api/v1/retention/policies/:dataClass` | admin:e | token | — | — | 1 | `server/src/routes/retention.ts` |
| GET | `/api/v1/retention/runs` | admin:v | token | — | — | 1 | `server/src/routes/retention.ts` |
| POST | `/api/v1/retention/runs` | admin:e | token | — | — | 1 | `server/src/routes/retention.ts` |
| GET | `/api/v1/security/admin-ip-allowlist` | admin:v | token | — | — | 1 | `server/src/routes/security.ts` |
| PUT | `/api/v1/security/admin-ip-allowlist` | admin:e | token | — | — | 1 | `server/src/routes/security.ts` |
| POST | `/api/v1/security/admin-ip-allowlist/rules` | admin:e | token | — | — | 1 | `server/src/routes/security.ts` |
| DELETE | `/api/v1/security/admin-ip-allowlist/rules/:id` | admin:e | token | — | — | 1 | `server/src/routes/security.ts` |
| POST | `/api/v1/zatca/onboarding/compliance-checks` | admin:e | token | — | — | 9 | `server/src/routes/zatca.ts` |
| POST | `/api/v1/zatca/onboarding/compliance-csid` | admin:e | token | — | — | 9 | `server/src/routes/zatca.ts` |
| POST | `/api/v1/zatca/onboarding/csr` | admin:e | token | — | — | 10 | `server/src/routes/zatca.ts` |
| POST | `/api/v1/zatca/onboarding/production-csid` | admin:e | token | — | — | 9 | `server/src/routes/zatca.ts` |
| POST | `/api/v1/zatca/onboarding/revoke` | admin:e | token | — | — | 2 | `server/src/routes/zatca.ts` |
| GET | `/api/v1/zatca/status` | admin:v | token | — | — | 6 | `server/src/routes/zatca.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| documentTemplates | `/document-templates` | `name`, `body` | `name`, `kind`, `locale`, `status`, `createdAt`, `updatedAt` | `kind`, `locale`, `status` | name asc | yes |
| documents | `/documents` | `title`, `fileName` | `title`, `category`, `sizeBytes`, `createdAt` | `category`, `entityType`, `entityId`, `mimeType` | createdAt desc | yes |
| franchiseUnits | `/franchise/units` | `code`, `franchiseeName` | `code`, `franchiseeName`, `agreementStart`, `agreementEnd`, `status`, `createdAt` | `status` | code asc | yes |
| rbacMatrix | `/admin/rbac-matrix` | `module`, `role` | `module`, `role`, `actions` | `module`, `role` | module asc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
