<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/domains.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/CAPABILITY_REGISTRY.json
       - project-control/API_REGISTRY.json
       - project-control/ENTITY_REGISTRY.json
       - project-control/PERMISSION_REGISTRY.json
       - project-control/BUSINESS_RULES.json
       - project-control/MASTER_REGISTRY.json
-->

# Domain — CRM and sales

**Status:** GENERATED · **Capability:** CAP-CRM · **Sources as of:** 2026-12-31

## Purpose and scope

This domain serves the objective **OBJ-RETENTION** (Retain customers). It comprises 30 screens, 127 API endpoints and 4 entities, gated by the `crm`, `callcenter` permission modules.


## Actors

| Role | Data scope | Approval ceiling | Grants in this domain |
| --- | --- | --- | --- |
| owner | all | unlimited | `crm:vcedax` `callcenter:vx` |
| superadmin | platform | unlimited | `crm:v` `callcenter:v` |
| manager | branch | SAR 50,000 | `crm:vcedx` `callcenter:vx` |
| advisor | branch | SAR 5,000 | `crm:vce` `callcenter:v` |
| frontdesk | branch | may not approve | `callcenter:v` |
| callcenter | all | may not approve | `crm:vced` `callcenter:vcedx` |
| test | all | unlimited | `crm:vcedax` `callcenter:vcedax` |

The grant says *which module*. The data scope says *which rows*, and it is enforced by row-level security rather than by the grant.

## Entities

| Table | Columns | Tenant | Branch | Soft delete | RLS | Money columns |
| --- | --- | --- | --- | --- | --- | --- |
| `leads` | 17 | yes | yes | yes | yes | `value_halalas` |
| `opportunities` | 16 | yes | yes | yes | yes | `value_halalas` |
| `campaigns` | 26 | yes | yes | yes | yes | `budget_halalas`, `spent_halalas` |
| `segments` | 15 | yes | yes | yes | yes | — |

### Relationships

| From | Column | To | Optionality | Enforcement |
| --- | --- | --- | --- | --- |
| `leads` | `org_id` | `organizations` | mandatory | FK |
| `leads` | `branch_id` | `branches` | optional | **convention only** |
| `opportunities` | `org_id` | `organizations` | mandatory | FK |
| `opportunities` | `branch_id` | `branches` | optional | **convention only** |
| `campaigns` | `org_id` | `organizations` | mandatory | FK |
| `campaigns` | `branch_id` | `branches` | optional | **convention only** |
| `segments` | `org_id` | `organizations` | mandatory | FK |
| `segments` | `branch_id` | `branches` | optional | **convention only** |

Relationships marked *convention only* have no database constraint: an orphaned reference is possible and nothing cascades.

## API surface

| Method | Path | Permission | Kind | Idempotent | Tests |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/call-center/follow-ups` | callcenter:v | explicit | — | 2 |
| GET | `/api/v1/call-logs` | callcenter:? | generated | — | 4 |
| POST | `/api/v1/call-logs` | callcenter:? | generated | — | 4 |
| DELETE | `/api/v1/call-logs/:id` | callcenter:? | generated | — | 1 |
| GET | `/api/v1/call-logs/:id` | callcenter:? | generated | — | 3 |
| PATCH | `/api/v1/call-logs/:id` | callcenter:? | generated | — | 1 |
| GET | `/api/v1/call-logs/:id/history` | callcenter:v | explicit | — | 1 |
| POST | `/api/v1/call-logs/bulk-delete` | callcenter:? | generated | — | 1 |
| POST | `/api/v1/call-logs/bulk-update` | callcenter:? | generated | — | 1 |
| GET | `/api/v1/call-logs/export` | callcenter:? | generated | — | 3 |
| GET | `/api/v1/crm/automation/rules` | crm:v | explicit | — | 1 |
| POST | `/api/v1/crm/automation/rules` | crm:c | explicit | — | 2 |
| PATCH | `/api/v1/crm/automation/rules/:id` | crm:e | explicit | — | 1 |
| POST | `/api/v1/crm/automation/rules/:id/run` | crm:e | explicit | — | 2 |
| GET | `/api/v1/crm/automation/runs` | crm:v | explicit | — | 1 |
| GET | `/api/v1/crm/campaign-audience` | crm:? | explicit | — | 1 |
| PUT | `/api/v1/crm/campaign-automations/:kind` | crm:? | explicit | — | 1 |
| GET | `/api/v1/crm/campaign-overview` | crm:? | explicit | — | 2 |
| POST | `/api/v1/crm/campaign-sends` | crm:? | explicit | — | 1 |
| POST | `/api/v1/crm/campaign-sends/:id/cancel` | crm:? | explicit | — | 1 |
| GET | `/api/v1/crm/campaigns` | crm:? | generated | — | 4 |
| POST | `/api/v1/crm/campaigns` | crm:? | generated | — | 6 |
| DELETE | `/api/v1/crm/campaigns/:id` | crm:? | generated | — | 3 |
| GET | `/api/v1/crm/campaigns/:id` | crm:? | generated | — | 5 |
| PATCH | `/api/v1/crm/campaigns/:id` | crm:? | generated | — | 3 |
| GET | `/api/v1/crm/campaigns/:id/deliveries` | crm:v | explicit | — | 1 |
| GET | `/api/v1/crm/campaigns/:id/history` | crm:v | explicit | — | 1 |
| POST | `/api/v1/crm/campaigns/:id/send` | crm:e | explicit | — | 5 |
| POST | `/api/v1/crm/campaigns/bulk-delete` | crm:? | generated | — | 2 |
| POST | `/api/v1/crm/campaigns/bulk-update` | crm:? | generated | — | 2 |
| GET | `/api/v1/crm/campaigns/export` | crm:? | generated | — | 5 |
| GET | `/api/v1/crm/customer-segments` | crm:v | explicit | — | 1 |
| POST | `/api/v1/crm/customer-segments` | crm:c | explicit | — | 2 |
| DELETE | `/api/v1/crm/customer-segments/:id` | crm:d | explicit | — | 1 |
| GET | `/api/v1/crm/customer-segments/:id` | crm:v | explicit | — | 1 |
| PUT | `/api/v1/crm/customer-segments/:id` | crm:e | explicit | — | 1 |
| GET | `/api/v1/crm/customer-segments/:id/audience` | crm:x | explicit | — | 1 |
| GET | `/api/v1/crm/customer-segments/:id/members` | crm:v | explicit | — | 1 |
| POST | `/api/v1/crm/customer-segments/:id/refresh` | crm:e | explicit | — | 1 |
| POST | `/api/v1/crm/customer-segments/preview` | crm:v | explicit | — | 1 |
| GET | `/api/v1/crm/leads` | crm:? | generated | — | 3 |
| POST | `/api/v1/crm/leads` | crm:? | generated | — | 7 |
| DELETE | `/api/v1/crm/leads/:id` | crm:? | generated | — | 2 |
| GET | `/api/v1/crm/leads/:id` | crm:? | generated | — | 4 |
| PATCH | `/api/v1/crm/leads/:id` | crm:? | generated | — | 3 |
| POST | `/api/v1/crm/leads/:id/convert` | crm:c | explicit | — | 4 |
| GET | `/api/v1/crm/leads/:id/history` | crm:v | explicit | — | 1 |
| POST | `/api/v1/crm/leads/bulk-delete` | crm:? | generated | — | 2 |
| POST | `/api/v1/crm/leads/bulk-update` | crm:? | generated | — | 2 |
| GET | `/api/v1/crm/leads/export` | crm:? | generated | — | 4 |
| GET | `/api/v1/crm/loyalty/customers/:customerId` | crm:v | explicit | — | 2 |
| POST | `/api/v1/crm/loyalty/customers/:customerId/entries` | crm:c | explicit | — | 1 |
| POST | `/api/v1/crm/loyalty/entries/:entryId/reverse` | crm:e | explicit | — | 2 |
| GET | `/api/v1/crm/loyalty/members` | crm:v | explicit | — | 1 |
| GET | `/api/v1/crm/loyalty/settings` | crm:v | explicit | — | 1 |
| GET | `/api/v1/crm/loyalty/summary` | crm:v | explicit | — | 1 |
| GET | `/api/v1/crm/opportunities` | crm:? | generated | — | 3 |
| POST | `/api/v1/crm/opportunities` | crm:? | generated | — | 3 |
| DELETE | `/api/v1/crm/opportunities/:id` | crm:? | generated | — | 2 |
| GET | `/api/v1/crm/opportunities/:id` | crm:? | generated | — | 2 |
| PATCH | `/api/v1/crm/opportunities/:id` | crm:? | generated | — | 2 |
| GET | `/api/v1/crm/opportunities/:id/history` | crm:v | explicit | — | 1 |
| POST | `/api/v1/crm/opportunities/bulk-delete` | crm:? | generated | — | 2 |
| POST | `/api/v1/crm/opportunities/bulk-update` | crm:? | generated | — | 2 |
| GET | `/api/v1/crm/opportunities/export` | crm:? | generated | — | 2 |
| GET | `/api/v1/crm/portal-messages` | crm:v | explicit | — | 2 |
| POST | `/api/v1/crm/portal-messages` | crm:c | explicit | — | 3 |
| GET | `/api/v1/crm/public-leads` | crm:v | explicit | — | 1 |
| GET | `/api/v1/crm/public-leads/:id` | crm:v | explicit | — | 1 |
| POST | `/api/v1/crm/public-leads/:id/promote` | crm:c | explicit | — | 1 |
| GET | `/api/v1/crm/referrals` | crm:v | explicit | — | 1 |
| POST | `/api/v1/crm/referrals` | crm:c | explicit | — | 1 |
| POST | `/api/v1/crm/referrals/:id/cancel` | crm:e | explicit | — | 1 |
| POST | `/api/v1/crm/referrals/:id/reward` | crm:e | explicit | — | 1 |
| POST | `/api/v1/crm/referrals/codes` | crm:c | explicit | — | 1 |
| GET | `/api/v1/crm/reports/customer-value` | crm:v | explicit | — | 2 |
| GET | `/api/v1/crm/reports/feedback-summary` | crm:v | explicit | — | 3 |
| GET | `/api/v1/crm/reports/first-visit-conversion` | crm:v | explicit | — | 1 |
| GET | `/api/v1/crm/reviews` | crm:v | explicit | — | 1 |
| POST | `/api/v1/crm/reviews/:id/call` | crm:c | explicit | — | 1 |
| GET | `/api/v1/crm/reviews/:id/callers` | crm:c | explicit | — | 1 |
| GET | `/api/v1/crm/segments` | crm:? | generated | — | 2 |
| GET | `/api/v1/crm/segments/:id` | crm:? | generated | — | 2 |
| GET | `/api/v1/crm/segments/:id/history` | crm:v | explicit | — | 1 |
| GET | `/api/v1/crm/segments/export` | crm:? | generated | — | 2 |
| GET | `/api/v1/crm/tasks` | crm:? | generated | — | 5 |
| POST | `/api/v1/crm/tasks` | crm:? | generated | — | 6 |
| DELETE | `/api/v1/crm/tasks/:id` | crm:? | generated | — | 2 |
| GET | `/api/v1/crm/tasks/:id` | crm:? | generated | — | 2 |
| PATCH | `/api/v1/crm/tasks/:id` | crm:? | generated | — | 3 |
| GET | `/api/v1/crm/tasks/:id/history` | crm:v | explicit | — | 1 |
| POST | `/api/v1/crm/tasks/bulk-delete` | crm:? | generated | — | 2 |
| POST | `/api/v1/crm/tasks/bulk-update` | crm:? | generated | — | 2 |
| GET | `/api/v1/crm/tasks/export` | crm:? | generated | — | 2 |
| GET | `/api/v1/customer-feedback` | crm:? | generated | — | 10 |
| POST | `/api/v1/customer-feedback` | crm:? | generated | — | 12 |
| DELETE | `/api/v1/customer-feedback/:id` | crm:? | generated | — | 2 |
| GET | `/api/v1/customer-feedback/:id` | crm:? | generated | — | 2 |
| PATCH | `/api/v1/customer-feedback/:id` | crm:? | generated | — | 2 |
| GET | `/api/v1/customer-feedback/:id/history` | crm:v | explicit | — | 1 |
| POST | `/api/v1/customer-feedback/bulk-delete` | crm:? | generated | — | 2 |
| POST | `/api/v1/customer-feedback/bulk-update` | crm:? | generated | — | 2 |
| GET | `/api/v1/customer-feedback/export` | crm:? | generated | — | 2 |
| GET | `/api/v1/inbox/conversations` | callcenter:? | explicit | — | 3 |
| POST | `/api/v1/inbox/portal/:customerId/close` | crm:e | explicit | — | 1 |
| POST | `/api/v1/inbox/portal/:customerId/read` | crm:v | explicit | — | 1 |
| POST | `/api/v1/inbox/portal/:customerId/reopen` | crm:e | explicit | — | 1 |
| GET | `/api/v1/inbox/quick-replies` | callcenter:? | explicit | — | 3 |
| GET | `/api/v1/sales-playbook` | crm:? | generated | — | 2 |
| POST | `/api/v1/sales-playbook` | crm:? | generated | — | 2 |
| DELETE | `/api/v1/sales-playbook/:id` | crm:? | generated | — | 1 |
| GET | `/api/v1/sales-playbook/:id` | crm:? | generated | — | 2 |
| PATCH | `/api/v1/sales-playbook/:id` | crm:? | generated | — | 1 |
| GET | `/api/v1/sales-playbook/:id/history` | crm:v | explicit | — | 1 |
| POST | `/api/v1/sales-playbook/bulk-delete` | crm:? | generated | — | 1 |
| POST | `/api/v1/sales-playbook/bulk-update` | crm:? | generated | — | 1 |
| GET | `/api/v1/sales-playbook/export` | crm:? | generated | — | 2 |
| GET | `/api/v1/support-tickets` | callcenter:? | generated | — | 3 |
| GET | `/api/v1/support-tickets/:id` | callcenter:? | generated | — | 2 |
| GET | `/api/v1/support-tickets/:id/history` | callcenter:v | explicit | — | 1 |
| GET | `/api/v1/support-tickets/export` | callcenter:? | generated | — | 2 |
| GET | `/api/v1/support/chat/threads` | callcenter:v | explicit | — | 1 |
| POST | `/api/v1/support/chat/threads` | callcenter:c | explicit | — | 2 |
| GET | `/api/v1/support/chat/threads/:id` | callcenter:v | explicit | — | 1 |
| POST | `/api/v1/support/chat/threads/:id/messages` | callcenter:c | explicit | — | 1 |
| POST | `/api/v1/support/chat/threads/:id/status` | callcenter:e | explicit | — | 1 |
| GET | `/api/v1/support/reports/queue-summary` | callcenter:v | explicit | — | 1 |

## Business rules

_No rule guard in `packages/contract/src/rules` is specific to this domain. Any constraint is in the route handlers, or absent._

## Lifecycles

### `CALL_LOG_STATUS_TRANSITIONS` (call-log)

**Declared transition table** — 3 states, 3 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  logged --> follow_up_required
  logged --> resolved
  follow_up_required --> resolved
```

### `REFERRAL_STATUS_TRANSITIONS` (crm-loyalty)

**Declared transition table** — 3 states, 2 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  pending --> rewarded
  pending --> cancelled
```

### `CRM_TASK_STATUS_TRANSITIONS` (crm)

**Declared transition table** — 3 states, 6 legal transitions, enforced for every caller.

```mermaid
stateDiagram-v2
  todo --> in_progress
  todo --> done
  in_progress --> todo
  in_progress --> done
  done --> todo
  done --> in_progress
```

### `automationRunStatus` (crm-loyalty)

**State set only** — states: `sent_mock`, `accepted`, `refused_unconfigured`, `failed`, `no_audience`, `unsupported_trigger`. No transition table is declared; legal moves are whatever the route handlers check.

### `chatThreadStatus` (crm-loyalty)

**State set only** — states: `open`, `closed`. No transition table is declared; legal moves are whatever the route handlers check.


## Screens

| Screen | Route | Surface | Wiring | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-CallCenter | `/call-center` | call-center | data-backed | yes | yes | yes | verified | yes |
| D-CallCenter.Logs | `/call-center/logs` | call-center | data-backed | yes | yes | yes | verified | yes |
| D-Campaigns | `/campaigns` | app | data-backed | yes | yes | yes | verified | yes |
| D-CRMCalendar | `/crmcalendar` | app | data-backed | yes | yes | yes | verified | yes |
| D-CRMTasks | `/crmtasks` | app | data-backed | yes | yes | yes | verified | yes |
| D-CustomerSegments | `/customer-segments` | app | data-backed | yes | yes | yes | verified | yes |
| D-EmailMarketing | `/email-marketing` | app | data-backed | yes | yes | yes | verified | yes |
| D-LeadDetail | `/lead-detail` | app | data-backed | yes | yes | yes | verified | yes |
| D-LeadPipeline | `/lead-pipeline` | app | data-backed | yes | yes | yes | verified | yes |
| D-Opportunities | `/opportunities` | app | data-backed | yes | yes | yes | verified | yes |
| D-SMSCampaigns | `/smscampaigns` | app | data-backed | yes | yes | yes | verified | yes |
| D-WhatsAppCampaigns | `/whats-app-campaigns` | app | data-backed | yes | yes | yes | verified | yes |
| F-006 | `/customer-loyalty` | app | data-backed | yes | yes | yes | verified | yes |
| F-007 | `/customer-reviews-ratings` | app | data-backed | yes | yes | yes | verified | yes |
| F-008 | `/referral-program` | app | data-backed | yes | yes | yes | verified | yes |
| F-010 | `/loyalty-program` | app | data-backed | yes | yes | yes | verified | yes |
| F-011 | `/customer-ltv-analysis` | app | data-backed | yes | yes | yes | verified | yes |
| F-050 | `/video-consultations` | app | external dependency | — | — | — | verified | yes |
| F-172 | `/marketing-hub` | app | data-backed | yes | yes | yes | verified | yes |
| F-173 | `/marketing-automation` | app | data-backed | yes | yes | yes | verified | yes |
| F-174 | `/email-marketing-campaigns` | app | data-backed | yes | yes | yes | verified | yes |
| F-175 | `/social-media-integration` | app | external dependency | — | — | — | verified | yes |
| F-176 | `/social-media-monitoring` | app | external dependency | — | — | — | verified | yes |
| F-177 | `/google-my-business` | app | external dependency | — | — | — | verified | yes |
| F-179 | `/chat` | app | data-backed | yes | yes | yes | verified | yes |
| F-180 | `/support-chat-dashboard` | app | data-backed | yes | yes | yes | verified | yes |
| F-210 | `/vr-showroom` | app | external dependency | — | — | — | verified | yes |
| F-230 | `/tasks` | app | data-backed | yes | yes | yes | verified | yes |
| F-231 | `/task-management` | app | data-backed | yes | yes | yes | verified | yes |
| F-235 | `/sales-guide` | app | data-backed | yes | yes | yes | verified | yes |

## Known gaps in this domain

- **2 lifecycles (`automationRunStatus`, `chatThreadStatus`) declare states but no legal transitions.** An illegal move is refused only where a handler happens to check.
- **4 of 8 relationships have no foreign key.** Integrity depends on application code; nothing cascades.
- **No rule guard in the shared contract is specific to this domain.** Any business constraint lives in route handlers, where it is not reusable by the form and not asserted by a contract test.
- **5 of 30 screens declare no error state**, and 5 declare no loading state. Acceptable for a static reference screen; a defect for one that fetches.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema/` |
| Endpoints and guards | `server/src/routes/call-center.ts`, `server/src/routes/collections.ts (generated from server/src/registry.ts)`, `server/src/routes/history.ts`, `server/src/routes/marketing-automation.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | — |
| Screens | `project-control/MASTER_REGISTRY.json` |
