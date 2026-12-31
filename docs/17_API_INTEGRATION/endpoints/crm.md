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

**Status:** GENERATED · **Sources as of:** 2026-12-31 · 106 endpoints

| Method | Path | Permission | Auth | Entity | Idempotent | Tests | Declared in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/crm/automation/rules` | crm:v | token | — | — | 1 | `server/src/routes/marketing-automation.ts` |
| POST | `/api/v1/crm/automation/rules` | crm:c | token | — | — | 2 | `server/src/routes/marketing-automation.ts` |
| PATCH | `/api/v1/crm/automation/rules/:id` | crm:e | token | — | — | 1 | `server/src/routes/marketing-automation.ts` |
| POST | `/api/v1/crm/automation/rules/:id/run` | crm:e | token | — | — | 2 | `server/src/routes/marketing-automation.ts` |
| GET | `/api/v1/crm/automation/runs` | crm:v | token | — | — | 1 | `server/src/routes/marketing-automation.ts` |
| GET | `/api/v1/crm/campaign-audience` | crm:? | token | — | — | 1 | `server/src/routes/campaigns.ts` |
| PUT | `/api/v1/crm/campaign-automations/:kind` | crm:? | token | — | — | 1 | `server/src/routes/campaigns.ts` |
| GET | `/api/v1/crm/campaign-overview` | crm:? | token | — | — | 2 | `server/src/routes/campaigns.ts` |
| POST | `/api/v1/crm/campaign-sends` | crm:? | token | — | — | 1 | `server/src/routes/campaigns.ts` |
| POST | `/api/v1/crm/campaign-sends/:id/cancel` | crm:? | token | — | — | 1 | `server/src/routes/campaigns.ts` |
| GET | `/api/v1/crm/campaigns` | crm:? | token | `campaigns` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/crm/campaigns` | crm:? | token | `campaigns` | — | 6 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/crm/campaigns/:id` | crm:? | token | `campaigns` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/campaigns/:id` | crm:? | token | `campaigns` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/crm/campaigns/:id` | crm:? | token | `campaigns` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/campaigns/:id/deliveries` | crm:v | token | — | — | 1 | `server/src/routes/messaging.ts` |
| GET | `/api/v1/crm/campaigns/:id/history` | crm:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/crm/campaigns/:id/send` | crm:e | token | — | — | 5 | `server/src/routes/crm.ts` |
| POST | `/api/v1/crm/campaigns/bulk-delete` | crm:? | token | `campaigns` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/crm/campaigns/bulk-update` | crm:? | token | `campaigns` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/campaigns/export` | crm:? | token | `campaigns` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/customer-segments` | crm:v | token | — | — | 1 | `server/src/routes/customer-segments.ts` |
| POST | `/api/v1/crm/customer-segments` | crm:c | token | — | — | 2 | `server/src/routes/customer-segments.ts` |
| DELETE | `/api/v1/crm/customer-segments/:id` | crm:d | token | — | — | 1 | `server/src/routes/customer-segments.ts` |
| GET | `/api/v1/crm/customer-segments/:id` | crm:v | token | — | — | 1 | `server/src/routes/customer-segments.ts` |
| PUT | `/api/v1/crm/customer-segments/:id` | crm:e | token | — | — | 1 | `server/src/routes/customer-segments.ts` |
| GET | `/api/v1/crm/customer-segments/:id/audience` | crm:x | token | — | — | 1 | `server/src/routes/customer-segments.ts` |
| GET | `/api/v1/crm/customer-segments/:id/members` | crm:v | token | — | — | 1 | `server/src/routes/customer-segments.ts` |
| POST | `/api/v1/crm/customer-segments/:id/refresh` | crm:e | token | — | — | 1 | `server/src/routes/customer-segments.ts` |
| POST | `/api/v1/crm/customer-segments/preview` | crm:v | token | — | — | 1 | `server/src/routes/customer-segments.ts` |
| GET | `/api/v1/crm/leads` | crm:? | token | `leads` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/crm/leads` | crm:? | token | `leads` | — | 7 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/crm/leads/:id` | crm:? | token | `leads` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/leads/:id` | crm:? | token | `leads` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/crm/leads/:id` | crm:? | token | `leads` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/crm/leads/:id/convert` | crm:c | token | — | — | 4 | `server/src/routes/crm.ts` |
| GET | `/api/v1/crm/leads/:id/history` | crm:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/crm/leads/bulk-delete` | crm:? | token | `leads` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/crm/leads/bulk-update` | crm:? | token | `leads` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/leads/export` | crm:? | token | `leads` | — | 4 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/loyalty/customers/:customerId` | crm:v | token | — | — | 2 | `server/src/routes/loyalty.ts` |
| POST | `/api/v1/crm/loyalty/customers/:customerId/entries` | crm:c | token | — | — | 1 | `server/src/routes/loyalty.ts` |
| POST | `/api/v1/crm/loyalty/entries/:entryId/reverse` | crm:e | token | — | — | 2 | `server/src/routes/loyalty.ts` |
| GET | `/api/v1/crm/loyalty/members` | crm:v | token | — | — | 1 | `server/src/routes/loyalty.ts` |
| GET | `/api/v1/crm/loyalty/settings` | crm:v | token | — | — | 1 | `server/src/routes/loyalty.ts` |
| GET | `/api/v1/crm/loyalty/summary` | crm:v | token | — | — | 1 | `server/src/routes/loyalty.ts` |
| GET | `/api/v1/crm/opportunities` | crm:? | token | `opportunities` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/crm/opportunities` | crm:? | token | `opportunities` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/crm/opportunities/:id` | crm:? | token | `opportunities` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/opportunities/:id` | crm:? | token | `opportunities` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/crm/opportunities/:id` | crm:? | token | `opportunities` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/opportunities/:id/history` | crm:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/crm/opportunities/bulk-delete` | crm:? | token | `opportunities` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/crm/opportunities/bulk-update` | crm:? | token | `opportunities` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/opportunities/export` | crm:? | token | `opportunities` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/portal-messages` | crm:v | token | — | — | 2 | `server/src/routes/portal.ts` |
| POST | `/api/v1/crm/portal-messages` | crm:c | token | — | — | 3 | `server/src/routes/portal.ts` |
| GET | `/api/v1/crm/public-leads` | crm:v | token | — | — | 1 | `server/src/routes/public-leads.ts` |
| GET | `/api/v1/crm/public-leads/:id` | crm:v | token | — | — | 1 | `server/src/routes/public-leads.ts` |
| POST | `/api/v1/crm/public-leads/:id/promote` | crm:c | token | — | — | 1 | `server/src/routes/public-leads.ts` |
| GET | `/api/v1/crm/referrals` | crm:v | token | — | — | 1 | `server/src/routes/referrals.ts` |
| POST | `/api/v1/crm/referrals` | crm:c | token | — | — | 1 | `server/src/routes/referrals.ts` |
| POST | `/api/v1/crm/referrals/:id/cancel` | crm:e | token | — | — | 1 | `server/src/routes/referrals.ts` |
| POST | `/api/v1/crm/referrals/:id/reward` | crm:e | token | — | — | 1 | `server/src/routes/referrals.ts` |
| POST | `/api/v1/crm/referrals/codes` | crm:c | token | — | — | 1 | `server/src/routes/referrals.ts` |
| GET | `/api/v1/crm/reports/customer-value` | crm:v | token | — | — | 2 | `server/src/routes/bi-reports.ts` |
| GET | `/api/v1/crm/reports/feedback-summary` | crm:v | token | — | — | 3 | `server/src/routes/crm-reports.ts` |
| GET | `/api/v1/crm/reports/first-visit-conversion` | crm:v | token | — | — | 1 | `server/src/routes/bi-reports.ts` |
| GET | `/api/v1/crm/reviews` | crm:v | token | — | — | 1 | `server/src/routes/reviews.ts` |
| POST | `/api/v1/crm/reviews/:id/call` | crm:c | token | — | — | 1 | `server/src/routes/reviews.ts` |
| GET | `/api/v1/crm/reviews/:id/callers` | crm:c | token | — | — | 1 | `server/src/routes/reviews.ts` |
| GET | `/api/v1/crm/segments` | crm:? | token | `segments` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/segments/:id` | crm:? | token | `segments` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/segments/:id/history` | crm:v | token | — | — | 1 | `server/src/routes/history.ts` |
| GET | `/api/v1/crm/segments/export` | crm:? | token | `segments` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/tasks` | crm:? | token | `crmTasks` | — | 5 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/crm/tasks` | crm:? | token | `crmTasks` | — | 6 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/crm/tasks/:id` | crm:? | token | `crmTasks` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/tasks/:id` | crm:? | token | `crmTasks` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/crm/tasks/:id` | crm:? | token | `crmTasks` | — | 3 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/tasks/:id/history` | crm:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/crm/tasks/bulk-delete` | crm:? | token | `crmTasks` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/crm/tasks/bulk-update` | crm:? | token | `crmTasks` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/crm/tasks/export` | crm:? | token | `crmTasks` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customer-app/notifications` | crm:c | token | — | — | 8 | `server/src/routes/customer-app.ts` |
| GET | `/api/v1/customer-feedback` | crm:? | token | `customerFeedback` | — | 10 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customer-feedback` | crm:? | token | `customerFeedback` | — | 12 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/customer-feedback/:id` | crm:? | token | `customerFeedback` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer-feedback/:id` | crm:? | token | `customerFeedback` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/customer-feedback/:id` | crm:? | token | `customerFeedback` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer-feedback/:id/history` | crm:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/customer-feedback/bulk-delete` | crm:? | token | `customerFeedback` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/customer-feedback/bulk-update` | crm:? | token | `customerFeedback` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/customer-feedback/export` | crm:? | token | `customerFeedback` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/inbox/portal/:customerId/close` | crm:e | token | — | — | 1 | `server/src/routes/inbox.ts` |
| POST | `/api/v1/inbox/portal/:customerId/read` | crm:v | token | — | — | 1 | `server/src/routes/inbox.ts` |
| POST | `/api/v1/inbox/portal/:customerId/reopen` | crm:e | token | — | — | 1 | `server/src/routes/inbox.ts` |
| GET | `/api/v1/sales-playbook` | crm:? | token | `salesPlaybookEntries` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/sales-playbook` | crm:? | token | `salesPlaybookEntries` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| DELETE | `/api/v1/sales-playbook/:id` | crm:? | token | `salesPlaybookEntries` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/sales-playbook/:id` | crm:? | token | `salesPlaybookEntries` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| PATCH | `/api/v1/sales-playbook/:id` | crm:? | token | `salesPlaybookEntries` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/sales-playbook/:id/history` | crm:v | token | — | — | 1 | `server/src/routes/history.ts` |
| POST | `/api/v1/sales-playbook/bulk-delete` | crm:? | token | `salesPlaybookEntries` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| POST | `/api/v1/sales-playbook/bulk-update` | crm:? | token | `salesPlaybookEntries` | — | 1 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |
| GET | `/api/v1/sales-playbook/export` | crm:? | token | `salesPlaybookEntries` | — | 2 | `server/src/routes/collections.ts (generated from server/src/registry.ts)` |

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
