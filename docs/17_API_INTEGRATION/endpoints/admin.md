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

**Status:** GENERATED · **Sources as of:** 2026-09-26 · 23 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/admin/staff` | admin:v | token | — | — | 1 | `server/src/auth/routes.ts` |
| POST | `/api/v1/admin/staff` | admin:c | token | — | — | 1 | `server/src/auth/routes.ts` |
| GET | `/api/v1/documents` | admin:v | token | `documents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/documents` | admin:c | token | `documents` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/documents/:id` | admin:d | token | `documents` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/documents/:id` | admin:v | token | `documents` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/documents/:id` | admin:e | token | `documents` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/documents/:id/file` | admin:v | token | — | — | — | `server/src/routes/documents.ts` |
| GET | `/api/v1/documents/:id/history` | admin:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/documents/bulk-delete` | admin:d | token | `documents` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/documents/bulk-update` | admin:e | token | `documents` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/documents/export` | admin:x | token | `documents` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/documents/upload` | admin:c | token | — | — | — | `server/src/routes/documents.ts` |
| PATCH | `/api/v1/organization` | admin:e | token | — | — | 2 | `server/src/routes/org-admin.ts` |
| GET | `/api/v1/templates` | admin:v | token | `messageTemplates` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/templates` | admin:c | token | `messageTemplates` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/templates/:id` | admin:d | token | `messageTemplates` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/templates/:id` | admin:v | token | `messageTemplates` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/templates/:id` | admin:e | token | `messageTemplates` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/templates/:id/history` | admin:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/templates/bulk-delete` | admin:d | token | `messageTemplates` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/templates/bulk-update` | admin:e | token | `messageTemplates` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/templates/export` | admin:x | token | `messageTemplates` | — | — | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| messageTemplates | `/templates` | `code`, `name`, `body` | `code`, `name`, `purpose`, `channel`, `status`, `createdAt` | `status`, `purpose`, `channel`, `locale` | createdAt desc | yes |
| documents | `/documents` | `code`, `title`, `originalName`, `notes` | `code`, `title`, `category`, `sizeBytes`, `expiresOn`, `createdAt` | `category`, `mimeType` | createdAt desc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
