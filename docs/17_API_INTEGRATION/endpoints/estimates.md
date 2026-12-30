<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — estimates

**Status:** GENERATED · **Sources as of:** 2026-12-30 · 58 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/ai/recommend/parts` | estimates:v | token | — | — | 2 | `server/src/routes/ai.ts` |
| GET | `/api/v1/canned-jobs` | estimates:? | token | `cannedJobs` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/canned-jobs` | estimates:c | token | — | — | 5 | `server/src/routes/canned-jobs.ts` |
| GET | `/api/v1/canned-jobs/:id` | estimates:? | token | `cannedJobs` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/canned-jobs/:id` | estimates:e | token | — | — | 4 | `server/src/routes/canned-jobs.ts` |
| GET | `/api/v1/canned-jobs/:id/history` | estimates:v | token | — | — | 2 | `server/src/routes/history.ts` |
| GET | `/api/v1/canned-jobs/:id/lines` | estimates:v | token | — | — | 5 | `server/src/routes/canned-jobs.ts` |
| GET | `/api/v1/canned-jobs/export` | estimates:? | token | `cannedJobs` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/declined-jobs` | estimates:? | token | `declinedJobs` | — | 7 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/declined-jobs` | estimates:? | token | `declinedJobs` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/declined-jobs/:id` | estimates:? | token | `declinedJobs` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/declined-jobs/:id` | estimates:? | token | `declinedJobs` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/declined-jobs/:id` | estimates:? | token | `declinedJobs` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/declined-jobs/:id/history` | estimates:v | token | — | — | 2 | `server/src/routes/history.ts` |
| POST | `/api/v1/declined-jobs/bulk-delete` | estimates:? | token | `declinedJobs` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/declined-jobs/bulk-update` | estimates:? | token | `declinedJobs` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/declined-jobs/export` | estimates:? | token | `declinedJobs` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/discount-codes` | estimates:v | token | — | — | 1 | `server/src/routes/promotions.ts` |
| GET | `/api/v1/discount-codes/:id/redemptions` | estimates:v | token | — | — | 1 | `server/src/routes/promotions.ts` |
| POST | `/api/v1/discount-codes/validate` | estimates:v | token | — | — | 1 | `server/src/routes/promotions.ts` |
| POST | `/api/v1/estimate-versions/:id/decisions` | estimates:a | token | — | — | 9 | `server/src/routes/estimate-versions.ts` |
| POST | `/api/v1/estimate-versions/:id/request-revision` | estimates:a | token | — | — | 2 | `server/src/routes/estimate-versions.ts` |
| POST | `/api/v1/estimate-versions/:id/send` | estimates:e | token | — | — | 11 | `server/src/routes/estimate-versions.ts` |
| GET | `/api/v1/estimate-videos` | estimates:? | token | `estimateVideos` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/estimate-videos/:id` | estimates:? | token | `estimateVideos` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/estimate-videos/:id/file` | estimates:v | token | — | — | 1 | `server/src/routes/estimate-videos.ts` |
| GET | `/api/v1/estimate-videos/:id/history` | estimates:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/estimate-videos/export` | estimates:? | token | `estimateVideos` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/estimates` | estimates:? | token | `estimates` | — | 19 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/estimates` | estimates:c | token | — | — | 55 | `server/src/routes/estimates.ts` |
| GET | `/api/v1/estimates/:id` | estimates:? | token | `estimates` | — | 15 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/estimates/:id` | estimates:e | token | — | — | 30 | `server/src/routes/estimates.ts` |
| DELETE | `/api/v1/estimates/:id/apply-discount-code` | estimates:c | token | — | — | 2 | `server/src/routes/promotions.ts` |
| POST | `/api/v1/estimates/:id/apply-discount-code` | estimates:c | token | — | — | 4 | `server/src/routes/promotions.ts` |
| POST | `/api/v1/estimates/:id/approve` | estimates:a | token | — | — | 28 | `server/src/routes/estimates.ts` |
| POST | `/api/v1/estimates/:id/customer-sign` | estimates:e | token | — | — | 3 | `server/src/routes/estimate-otp.ts` |
| GET | `/api/v1/estimates/:id/history` | estimates:v | token | — | — | 3 | `server/src/routes/history.ts` |
| POST | `/api/v1/estimates/:id/issue-approval-link` | estimates:e | token | — | — | 12 | `server/src/routes/approval-links.ts` |
| GET | `/api/v1/estimates/:id/lines` | estimates:v | token | — | — | 12 | `server/src/routes/estimates.ts` |
| POST | `/api/v1/estimates/:id/lines/:lineId/decline` | estimates:a | token | — | — | 10 | `server/src/routes/estimates.ts` |
| POST | `/api/v1/estimates/:id/passkey-sign` | — | token | — | — | 2 | `server/src/routes/estimate-signing.ts` |
| POST | `/api/v1/estimates/:id/passkey-sign/options` | — | token | — | — | 1 | `server/src/routes/estimate-signing.ts` |
| POST | `/api/v1/estimates/:id/reject` | estimates:a | token | — | — | 8 | `server/src/routes/estimates.ts` |
| POST | `/api/v1/estimates/:id/request-approval-otp` | estimates:e | token | — | — | 9 | `server/src/routes/estimate-otp.ts` |
| POST | `/api/v1/estimates/:id/revoke-approval-link` | estimates:e | token | — | — | 2 | `server/src/routes/approval-links.ts` |
| POST | `/api/v1/estimates/:id/sign-with-pin` | — | token | — | — | 2 | `server/src/routes/estimate-signing.ts` |
| POST | `/api/v1/estimates/:id/supplements` | estimates:e | token | — | — | 7 | `server/src/routes/estimate-versions.ts` |
| POST | `/api/v1/estimates/:id/verify-approval-otp` | estimates:e | token | — | — | 4 | `server/src/routes/estimate-otp.ts` |
| GET | `/api/v1/estimates/:id/versions` | estimates:v | token | — | — | 8 | `server/src/routes/estimate-versions.ts` |
| POST | `/api/v1/estimates/:id/versions` | estimates:e | token | — | — | 9 | `server/src/routes/estimate-versions.ts` |
| POST | `/api/v1/estimates/:id/videos` | estimates:e | token | — | — | 1 | `server/src/routes/estimate-videos.ts` |
| GET | `/api/v1/estimates/export` | estimates:? | token | `estimates` | — | 15 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/inspection-findings/:id/advisor-release` | estimates:e | token | — | — | 5 | `server/src/routes/inspection.ts` |
| POST | `/api/v1/parts/requests/:id/decision` | estimates:a | token | — | — | 4 | `server/src/routes/parts-flow.ts` |
| GET | `/api/v1/parts/requests/:id/offer` | estimates:v | token | — | — | 2 | `server/src/routes/parts-flow.ts` |
| GET | `/api/v1/reports/declined-jobs` | estimates:v | token | — | — | 1 | `server/src/routes/declined-jobs-report.ts` |
| GET | `/api/v1/video-estimates` | estimates:v | token | — | — | 1 | `server/src/routes/estimate-videos.ts` |
| GET | `/api/v1/workshop/service-templates/summary` | estimates:v | token | — | — | 1 | `server/src/routes/workshop-ops/service-templates.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| estimates | `/estimates` | `code`, `customerName`, `vehicleLabel` | `code`, `customerName`, `totalHalalas`, `status`, `createdAt` | `status`, `jobCardId` | createdAt asc | read-only |
| cannedJobs | `/canned-jobs` | `name`, `category` | `name`, `priceHalalas`, `createdAt` | `active`, `category` | name asc | read-only |
| declinedJobs | `/declined-jobs` | `customerName`, `vehicleLabel`, `description` | `declinedAt`, `followUpDate`, `valueHalalas`, `status`, `createdAt` | `status`, `estimateId`, `reasonCategory`, `safetySeverity`, `advisorId` | declinedAt desc | yes |
| estimateVideos | `/estimate-videos` | `caption` | `createdAt` | `estimateId` | createdAt desc | read-only |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
