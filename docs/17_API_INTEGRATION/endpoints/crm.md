<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/api.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts
       - server/src/routes/*.ts
       - server/src/auth/routes.ts
       - server/src/app.ts
-->

# API — crm

**Status:** GENERATED · **Sources as of:** 2026-11-12 · 95 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/crm/automation/rules` | crm:v | token | — | — | 1 | `server/src/routes/marketing-automation.ts` |
| POST | `/api/v1/crm/automation/rules` | crm:c | token | — | — | 2 | `server/src/routes/marketing-automation.ts` |
| PATCH | `/api/v1/crm/automation/rules/:id` | crm:e | token | — | — | 1 | `server/src/routes/marketing-automation.ts` |
| POST | `/api/v1/crm/automation/rules/:id/run` | crm:e | token | — | — | 2 | `server/src/routes/marketing-automation.ts` |
| GET | `/api/v1/crm/automation/runs` | crm:v | token | — | — | 1 | `server/src/routes/marketing-automation.ts` |
| GET | `/api/v1/crm/campaigns` | crm:v | token | `campaigns` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/crm/campaigns` | crm:c | token | `campaigns` | — | 6 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/crm/campaigns/:id` | crm:d | token | `campaigns` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/campaigns/:id` | crm:v | token | `campaigns` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/crm/campaigns/:id` | crm:e | token | `campaigns` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/campaigns/:id/deliveries` | crm:v | token | — | — | 1 | `server/src/routes/messaging.ts` |
| GET | `/api/v1/crm/campaigns/:id/history` | crm:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/crm/campaigns/:id/send` | crm:e | token | — | — | 4 | `server/src/routes/crm.ts` |
| POST | `/api/v1/crm/campaigns/bulk-delete` | crm:d | token | `campaigns` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/crm/campaigns/bulk-update` | crm:e | token | `campaigns` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/campaigns/export` | crm:x | token | `campaigns` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/customer-segments` | crm:v | token | — | — | 1 | `server/src/routes/customer-segments.ts` |
| POST | `/api/v1/crm/customer-segments` | crm:c | token | — | — | 2 | `server/src/routes/customer-segments.ts` |
| DELETE | `/api/v1/crm/customer-segments/:id` | crm:d | token | — | — | 1 | `server/src/routes/customer-segments.ts` |
| GET | `/api/v1/crm/customer-segments/:id` | crm:v | token | — | — | 1 | `server/src/routes/customer-segments.ts` |
| PUT | `/api/v1/crm/customer-segments/:id` | crm:e | token | — | — | 1 | `server/src/routes/customer-segments.ts` |
| GET | `/api/v1/crm/customer-segments/:id/audience` | crm:x | token | — | — | 1 | `server/src/routes/customer-segments.ts` |
| GET | `/api/v1/crm/customer-segments/:id/members` | crm:v | token | — | — | 1 | `server/src/routes/customer-segments.ts` |
| POST | `/api/v1/crm/customer-segments/:id/refresh` | crm:e | token | — | — | 1 | `server/src/routes/customer-segments.ts` |
| POST | `/api/v1/crm/customer-segments/preview` | crm:v | token | — | — | 1 | `server/src/routes/customer-segments.ts` |
| GET | `/api/v1/crm/leads` | crm:v | token | `leads` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/crm/leads` | crm:c | token | `leads` | — | 7 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/crm/leads/:id` | crm:d | token | `leads` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/leads/:id` | crm:v | token | `leads` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/crm/leads/:id` | crm:e | token | `leads` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/crm/leads/:id/convert` | crm:c | token | — | — | 4 | `server/src/routes/crm.ts` |
| GET | `/api/v1/crm/leads/:id/history` | crm:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/crm/leads/bulk-delete` | crm:d | token | `leads` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/crm/leads/bulk-update` | crm:e | token | `leads` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/leads/export` | crm:x | token | `leads` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/loyalty/customers/:customerId` | crm:v | token | — | — | 2 | `server/src/routes/loyalty.ts` |
| POST | `/api/v1/crm/loyalty/customers/:customerId/entries` | crm:c | token | — | — | 1 | `server/src/routes/loyalty.ts` |
| POST | `/api/v1/crm/loyalty/entries/:entryId/reverse` | crm:e | token | — | — | 2 | `server/src/routes/loyalty.ts` |
| GET | `/api/v1/crm/loyalty/members` | crm:v | token | — | — | 1 | `server/src/routes/loyalty.ts` |
| GET | `/api/v1/crm/loyalty/settings` | crm:v | token | — | — | 1 | `server/src/routes/loyalty.ts` |
| GET | `/api/v1/crm/loyalty/summary` | crm:v | token | — | — | 1 | `server/src/routes/loyalty.ts` |
| GET | `/api/v1/crm/opportunities` | crm:v | token | `opportunities` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/crm/opportunities` | crm:c | token | `opportunities` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/crm/opportunities/:id` | crm:d | token | `opportunities` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/opportunities/:id` | crm:v | token | `opportunities` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/crm/opportunities/:id` | crm:e | token | `opportunities` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/opportunities/:id/history` | crm:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/crm/opportunities/bulk-delete` | crm:d | token | `opportunities` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/crm/opportunities/bulk-update` | crm:e | token | `opportunities` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/opportunities/export` | crm:x | token | `opportunities` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/portal-messages` | crm:v | token | — | — | 1 | `server/src/routes/portal.ts` |
| POST | `/api/v1/crm/portal-messages` | crm:c | token | — | — | 1 | `server/src/routes/portal.ts` |
| GET | `/api/v1/crm/referrals` | crm:v | token | — | — | 1 | `server/src/routes/referrals.ts` |
| POST | `/api/v1/crm/referrals` | crm:c | token | — | — | 1 | `server/src/routes/referrals.ts` |
| POST | `/api/v1/crm/referrals/:id/cancel` | crm:e | token | — | — | 1 | `server/src/routes/referrals.ts` |
| POST | `/api/v1/crm/referrals/:id/reward` | crm:e | token | — | — | 1 | `server/src/routes/referrals.ts` |
| POST | `/api/v1/crm/referrals/codes` | crm:c | token | — | — | 1 | `server/src/routes/referrals.ts` |
| GET | `/api/v1/crm/reports/customer-value` | crm:v | token | — | — | 1 | `server/src/routes/bi-reports.ts` |
| GET | `/api/v1/crm/reports/feedback-summary` | crm:v | token | — | — | 2 | `server/src/routes/crm-reports.ts` |
| GET | `/api/v1/crm/reports/first-visit-conversion` | crm:v | token | — | — | 1 | `server/src/routes/bi-reports.ts` |
| GET | `/api/v1/crm/segments` | crm:v | token | `segments` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/segments/:id` | crm:v | token | `segments` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/segments/:id/history` | crm:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/crm/segments/export` | crm:x | token | `segments` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/tasks` | crm:v | token | `crmTasks` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/crm/tasks` | crm:c | token | `crmTasks` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/crm/tasks/:id` | crm:d | token | `crmTasks` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/tasks/:id` | crm:v | token | `crmTasks` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/crm/tasks/:id` | crm:e | token | `crmTasks` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/tasks/:id/history` | crm:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/crm/tasks/bulk-delete` | crm:d | token | `crmTasks` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/crm/tasks/bulk-update` | crm:e | token | `crmTasks` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/tasks/export` | crm:x | token | `crmTasks` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customer-app/notifications` | crm:c | token | — | — | 2 | `server/src/routes/customer-app.ts` |
| GET | `/api/v1/customer-feedback` | crm:v | token | `customerFeedback` | — | 9 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customer-feedback` | crm:c | token | `customerFeedback` | — | 11 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/customer-feedback/:id` | crm:d | token | `customerFeedback` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer-feedback/:id` | crm:v | token | `customerFeedback` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/customer-feedback/:id` | crm:e | token | `customerFeedback` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer-feedback/:id/history` | crm:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/customer-feedback/bulk-delete` | crm:d | token | `customerFeedback` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customer-feedback/bulk-update` | crm:e | token | `customerFeedback` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer-feedback/export` | crm:x | token | `customerFeedback` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/portal/customer/messages` | crm:v | token | — | — | 1 | `server/src/routes/portal.ts` |
| GET | `/api/v1/portal/supplier/overview` | crm:v | token | — | — | 2 | `server/src/routes/portal.ts` |
| GET | `/api/v1/sales-playbook` | crm:v | token | `salesPlaybookEntries` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/sales-playbook` | crm:c | token | `salesPlaybookEntries` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/sales-playbook/:id` | crm:d | token | `salesPlaybookEntries` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/sales-playbook/:id` | crm:v | token | `salesPlaybookEntries` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/sales-playbook/:id` | crm:e | token | `salesPlaybookEntries` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/sales-playbook/:id/history` | crm:v | token | — | — | — | `server/src/routes/history.ts` |
| POST | `/api/v1/sales-playbook/bulk-delete` | crm:d | token | `salesPlaybookEntries` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/sales-playbook/bulk-update` | crm:e | token | `salesPlaybookEntries` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/sales-playbook/export` | crm:x | token | `salesPlaybookEntries` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/webhooks/messaging/unifonic` | crm:v | public | — | — | 2 | `server/src/routes/messaging.ts` |

## Query contract for generated collection routes

| Collection | Path | Searchable (`?q=`) | Sortable (`?sort=`) | Filterable (`?filter[x]=`) | Default sort | Writable |
| --- | --- | --- | --- | --- | --- | --- |
| leads | `/crm/leads` | `name`, `company`, `source` | `name`, `valueHalalas`, `score`, `stage`, `createdAt` | `stage`, `source` | createdAt asc | yes |
| opportunities | `/crm/opportunities` | `name`, `company`, `ownerName` | `name`, `valueHalalas`, `stage`, `closeDate`, `createdAt` | `stage` | createdAt asc | yes |
| campaigns | `/crm/campaigns` | `name` | `name`, `reach`, `conversions`, `createdAt` | `type`, `status` | createdAt asc | yes |
| segments | `/crm/segments` | `name`, `rules` | `name`, `memberCount`, `createdAt` | — | createdAt asc | read-only |
| crmTasks | `/crm/tasks` | `title`, `assignedTo` | `title`, `dueDate`, `priority`, `status`, `createdAt` | `status`, `priority`, `type` | createdAt asc | yes |
| feedback | `/customer-feedback` | `comment`, `customerName` | `rating`, `createdAt` | `rating`, `jobCardId`, `customerId` | createdAt desc | yes |
| salesPlaybookEntries | `/sales-playbook` | `title`, `body` | `position`, `title`, `category`, `createdAt` | `locale`, `category`, `published` | position asc | yes |

An unknown `?sort=` key is a 400, not a silent fallback, so a typo is visible instead of ignored.
