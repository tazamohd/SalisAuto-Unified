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

# Domain — Administration and platform

**Status:** GENERATED · **Capability:** CAP-PLATFORM · **Sources as of:** 2026-10-03

## Purpose and scope

This domain serves the objective **OBJ-CONTROL** (Keep financial control auditable). It comprises 77 screens, 214 API endpoints and 5 entities, gated by the `admin`, `departments`, `settings`, `superadmin`, `dashboard`, `network`, `ungated`, `platform` permission modules.


## Actors

| Role | Data scope | Approval ceiling | Grants in this domain |
| --- | --- | --- | --- |
| owner | all | unlimited | `admin:vcedax` `departments:vcedax` `settings:vcedax` `superadmin:vcedax` `dashboard:vedx` `network:vcedax` |
| superadmin | platform | unlimited | `admin:vcedax` `departments:vcedax` `settings:vcedax` `superadmin:vcedax` `dashboard:vedx` `network:v` |
| manager | branch | SAR 50,000 | `admin:v` `departments:v` `settings:ve` `dashboard:vedx` `network:vcedx` |
| advisor | branch | SAR 5,000 | `dashboard:ved` |
| technician | own | may not approve | `dashboard:ved` |
| qc | branch | may not approve | `dashboard:ved` |
| parts | branch | SAR 10,000 | `dashboard:ved` `network:vced` |
| accountant | all | SAR 25,000 | `departments:v` `dashboard:vedx` |
| hr | all | SAR 15,000 | `departments:vc` `dashboard:ved` |
| frontdesk | branch | may not approve | `dashboard:ved` |
| callcenter | all | may not approve | `dashboard:ved` |
| procurement | all | SAR 20,000 | `dashboard:ved` `network:vcedax` |
| supplier | external | may not approve | `network:vce` |
| test | all | unlimited | `admin:vcedax` `departments:vcedax` `settings:vcedax` `superadmin:vcedax` `dashboard:vcedax` `network:vcedax` |

The grant says *which module*. The data scope says *which rows*, and it is enforced by row-level security rather than by the grant.

## Entities

| Table | Columns | Tenant | Branch | Soft delete | RLS | Money columns |
| --- | --- | --- | --- | --- | --- | --- |
| `branches` | 17 | yes | yes | yes | yes | — |
| `departments` | 15 | yes | yes | yes | yes | — |
| `notifications` | 15 | yes | yes | yes | yes | — |
| `integrations` | 16 | yes | yes | yes | yes | — |
| `documents` | 19 | yes | yes | yes | yes | — |

### Relationships

| From | Column | To | Optionality | Enforcement |
| --- | --- | --- | --- | --- |
| `branches` | `org_id` | `organizations` | mandatory | FK |
| `branches` | `branch_id` | `branches` | optional | **convention only** |
| `departments` | `org_id` | `organizations` | mandatory | FK |
| `departments` | `branch_id` | `branches` | optional | **convention only** |
| `notifications` | `org_id` | `organizations` | mandatory | FK |
| `notifications` | `branch_id` | `branches` | optional | **convention only** |
| `integrations` | `org_id` | `organizations` | mandatory | FK |
| `integrations` | `branch_id` | `branches` | optional | **convention only** |
| `documents` | `org_id` | `organizations` | mandatory | FK |
| `documents` | `branch_id` | `branches` | optional | **convention only** |

Relationships marked *convention only* have no database constraint: an orphaned reference is possible and nothing cascades.

## API surface

| Method | Path | Permission | Kind | Idempotent | Tests |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/v1/admin/departments` | departments:v | generated | — | **0** |
| POST | `/api/v1/admin/departments` | departments:c | generated | — | 2 |
| DELETE | `/api/v1/admin/departments/:id` | departments:d | generated | — | 1 |
| GET | `/api/v1/admin/departments/:id` | departments:v | generated | — | **0** |
| PATCH | `/api/v1/admin/departments/:id` | departments:e | generated | — | 2 |
| GET | `/api/v1/admin/departments/:id/history` | departments:v | explicit | — | **0** |
| POST | `/api/v1/admin/departments/bulk-delete` | departments:d | generated | — | **0** |
| POST | `/api/v1/admin/departments/bulk-update` | departments:e | generated | — | **0** |
| GET | `/api/v1/admin/departments/export` | departments:x | generated | — | **0** |
| GET | `/api/v1/admin/staff` | admin:v | explicit | — | 1 |
| POST | `/api/v1/admin/staff` | admin:c | explicit | — | 2 |
| GET | `/api/v1/admin/workflow-builder` | admin:v | generated | — | 1 |
| POST | `/api/v1/admin/workflow-builder` | admin:c | generated | — | 1 |
| DELETE | `/api/v1/admin/workflow-builder/:id` | admin:d | generated | — | **0** |
| GET | `/api/v1/admin/workflow-builder/:id` | admin:v | generated | — | **0** |
| PATCH | `/api/v1/admin/workflow-builder/:id` | admin:e | generated | — | **0** |
| GET | `/api/v1/admin/workflow-builder/:id/history` | admin:v | explicit | — | **0** |
| POST | `/api/v1/admin/workflow-builder/bulk-delete` | admin:d | generated | — | **0** |
| POST | `/api/v1/admin/workflow-builder/bulk-update` | admin:e | generated | — | **0** |
| GET | `/api/v1/admin/workflow-builder/export` | admin:x | generated | — | **0** |
| GET | `/api/v1/backup/drills` | superadmin:v | explicit | — | 1 |
| POST | `/api/v1/backup/drills` | superadmin:c | explicit | — | 1 |
| GET | `/api/v1/branches` | dashboard:v | generated | — | 3 |
| POST | `/api/v1/branches` | dashboard:c | generated | — | 2 |
| GET | `/api/v1/branches/:id` | dashboard:v | generated | — | 1 |
| PATCH | `/api/v1/branches/:id` | dashboard:e | generated | — | 1 |
| GET | `/api/v1/branches/:id/history` | dashboard:v | explicit | — | **0** |
| POST | `/api/v1/branches/bulk-update` | dashboard:e | generated | — | **0** |
| GET | `/api/v1/branches/export` | dashboard:x | generated | — | 1 |
| GET | `/api/v1/compliance/environmental` | admin:v | generated | — | 1 |
| POST | `/api/v1/compliance/environmental` | admin:c | generated | — | 1 |
| DELETE | `/api/v1/compliance/environmental/:id` | admin:d | generated | — | **0** |
| GET | `/api/v1/compliance/environmental/:id` | admin:v | generated | — | **0** |
| PATCH | `/api/v1/compliance/environmental/:id` | admin:e | generated | — | **0** |
| GET | `/api/v1/compliance/environmental/:id/history` | admin:v | explicit | — | **0** |
| POST | `/api/v1/compliance/environmental/bulk-delete` | admin:d | generated | — | **0** |
| POST | `/api/v1/compliance/environmental/bulk-update` | admin:e | generated | — | **0** |
| GET | `/api/v1/compliance/environmental/export` | admin:x | generated | — | **0** |
| GET | `/api/v1/compliance/equipment-calibration` | admin:v | generated | — | 1 |
| POST | `/api/v1/compliance/equipment-calibration` | admin:c | generated | — | 1 |
| DELETE | `/api/v1/compliance/equipment-calibration/:id` | admin:d | generated | — | **0** |
| GET | `/api/v1/compliance/equipment-calibration/:id` | admin:v | generated | — | **0** |
| PATCH | `/api/v1/compliance/equipment-calibration/:id` | admin:e | generated | — | **0** |
| GET | `/api/v1/compliance/equipment-calibration/:id/history` | admin:v | explicit | — | **0** |
| POST | `/api/v1/compliance/equipment-calibration/bulk-delete` | admin:d | generated | — | **0** |
| POST | `/api/v1/compliance/equipment-calibration/bulk-update` | admin:e | generated | — | **0** |
| GET | `/api/v1/compliance/equipment-calibration/export` | admin:x | generated | — | **0** |
| GET | `/api/v1/compliance/management` | admin:v | generated | — | 1 |
| POST | `/api/v1/compliance/management` | admin:c | generated | — | 1 |
| DELETE | `/api/v1/compliance/management/:id` | admin:d | generated | — | **0** |
| GET | `/api/v1/compliance/management/:id` | admin:v | generated | — | **0** |
| PATCH | `/api/v1/compliance/management/:id` | admin:e | generated | — | **0** |
| GET | `/api/v1/compliance/management/:id/history` | admin:v | explicit | — | **0** |
| POST | `/api/v1/compliance/management/bulk-delete` | admin:d | generated | — | **0** |
| POST | `/api/v1/compliance/management/bulk-update` | admin:e | generated | — | **0** |
| GET | `/api/v1/compliance/management/export` | admin:x | generated | — | **0** |
| GET | `/api/v1/compliance/safety-incidents` | admin:v | generated | — | 1 |
| POST | `/api/v1/compliance/safety-incidents` | admin:c | generated | — | 1 |
| DELETE | `/api/v1/compliance/safety-incidents/:id` | admin:d | generated | — | **0** |
| GET | `/api/v1/compliance/safety-incidents/:id` | admin:v | generated | — | **0** |
| PATCH | `/api/v1/compliance/safety-incidents/:id` | admin:e | generated | — | **0** |
| GET | `/api/v1/compliance/safety-incidents/:id/history` | admin:v | explicit | — | **0** |
| POST | `/api/v1/compliance/safety-incidents/bulk-delete` | admin:d | generated | — | **0** |
| POST | `/api/v1/compliance/safety-incidents/bulk-update` | admin:e | generated | — | **0** |
| GET | `/api/v1/compliance/safety-incidents/export` | admin:x | generated | — | **0** |
| PUT | `/api/v1/crm/loyalty/settings` | settings:e | explicit | — | 1 |
| GET | `/api/v1/customer-app/notifications` | — | explicit | — | 2 |
| POST | `/api/v1/customer-app/notifications/:id/read` | — | explicit | — | 1 |
| POST | `/api/v1/customer-app/notifications/read-all` | — | explicit | — | 1 |
| GET | `/api/v1/customer-app/wallet` | — | explicit | — | 2 |
| POST | `/api/v1/customer-app/wallet/tokens` | — | explicit | — | 1 |
| DELETE | `/api/v1/customer-app/wallet/tokens/:id` | — | explicit | — | 1 |
| GET | `/api/v1/dashboard-widgets` | dashboard:v | generated | — | 1 |
| GET | `/api/v1/dashboard-widgets/:id` | dashboard:v | generated | — | **0** |
| GET | `/api/v1/dashboard-widgets/:id/history` | dashboard:v | explicit | — | **0** |
| PUT | `/api/v1/dashboard-widgets/:widgetKey` | dashboard:e | explicit | — | 1 |
| GET | `/api/v1/dashboard-widgets/export` | dashboard:x | generated | — | **0** |
| POST | `/api/v1/data-import/:entity` | admin:c | explicit | — | 1 |
| DELETE | `/api/v1/devices/push-token` | — | explicit | — | 1 |
| POST | `/api/v1/devices/push-token` | — | explicit | — | 3 |
| GET | `/api/v1/devices/push-tokens` | — | explicit | — | 1 |
| GET | `/api/v1/document-templates` | admin:v | generated | — | 1 |
| POST | `/api/v1/document-templates` | admin:c | generated | — | 1 |
| DELETE | `/api/v1/document-templates/:id` | admin:d | generated | — | **0** |
| GET | `/api/v1/document-templates/:id` | admin:v | generated | — | 1 |
| PATCH | `/api/v1/document-templates/:id` | admin:e | generated | — | 1 |
| GET | `/api/v1/document-templates/:id/history` | admin:v | explicit | — | **0** |
| POST | `/api/v1/document-templates/bulk-delete` | admin:d | generated | — | **0** |
| POST | `/api/v1/document-templates/bulk-update` | admin:e | generated | — | **0** |
| GET | `/api/v1/document-templates/export` | admin:x | generated | — | 1 |
| POST | `/api/v1/document-templates/preview` | admin:v | explicit | — | 1 |
| GET | `/api/v1/documents` | admin:v | generated | — | 1 |
| POST | `/api/v1/documents` | admin:c | generated | — | 1 |
| DELETE | `/api/v1/documents/:id` | admin:d | generated | — | 1 |
| GET | `/api/v1/documents/:id` | admin:v | generated | — | 1 |
| PATCH | `/api/v1/documents/:id` | admin:e | generated | — | 1 |
| GET | `/api/v1/documents/:id/file` | admin:v | explicit | — | 1 |
| GET | `/api/v1/documents/:id/history` | admin:v | explicit | — | **0** |
| POST | `/api/v1/documents/bulk-delete` | admin:d | generated | — | **0** |
| POST | `/api/v1/documents/bulk-update` | admin:e | generated | — | **0** |
| GET | `/api/v1/documents/export` | admin:x | generated | — | 1 |
| POST | `/api/v1/documents/upload` | admin:c | explicit | — | 1 |
| GET | `/api/v1/franchise/royalty-summary` | admin:v | explicit | — | 1 |
| GET | `/api/v1/franchise/units` | admin:v | generated | — | 1 |
| POST | `/api/v1/franchise/units` | admin:c | generated | — | 1 |
| DELETE | `/api/v1/franchise/units/:id` | admin:d | generated | — | **0** |
| GET | `/api/v1/franchise/units/:id` | admin:v | generated | — | 1 |
| PATCH | `/api/v1/franchise/units/:id` | admin:e | generated | — | 1 |
| GET | `/api/v1/franchise/units/:id/history` | admin:v | explicit | — | **0** |
| POST | `/api/v1/franchise/units/bulk-delete` | admin:d | generated | — | **0** |
| POST | `/api/v1/franchise/units/bulk-update` | admin:e | generated | — | **0** |
| GET | `/api/v1/franchise/units/export` | admin:x | generated | — | 1 |
| GET | `/api/v1/integrations` | settings:v | generated | — | **0** |
| GET | `/api/v1/integrations/:id` | settings:v | generated | — | 1 |
| GET | `/api/v1/integrations/:id/history` | settings:v | explicit | — | **0** |
| GET | `/api/v1/integrations/export` | settings:x | generated | — | **0** |
| POST | `/api/v1/integrations/oem-subscriptions` | settings:c | explicit | — | 1 |
| PATCH | `/api/v1/integrations/oem-subscriptions/:id` | settings:e | explicit | — | 1 |
| GET | `/api/v1/integrations/oem-subscriptions/summary` | settings:v | explicit | — | 1 |
| GET | `/api/v1/integrations/oem-tools` | settings:v | generated | — | 1 |
| GET | `/api/v1/integrations/oem-tools/:id` | settings:v | generated | — | **0** |
| GET | `/api/v1/integrations/oem-tools/:id/history` | settings:v | explicit | — | **0** |
| GET | `/api/v1/integrations/oem-tools/export` | settings:x | generated | — | **0** |
| GET | `/api/v1/notification-preferences` | — | explicit | — | 1 |
| PUT | `/api/v1/notification-preferences/:category` | — | explicit | — | 1 |
| GET | `/api/v1/notifications` | dashboard:v | generated | — | 3 |
| POST | `/api/v1/notifications` | dashboard:c | generated | — | 2 |
| DELETE | `/api/v1/notifications/:id` | dashboard:d | generated | — | 1 |
| GET | `/api/v1/notifications/:id` | dashboard:v | generated | — | 3 |
| PATCH | `/api/v1/notifications/:id` | dashboard:e | generated | — | 1 |
| GET | `/api/v1/notifications/:id/history` | dashboard:v | explicit | — | **0** |
| POST | `/api/v1/notifications/bulk-delete` | dashboard:d | generated | — | **0** |
| POST | `/api/v1/notifications/bulk-update` | dashboard:e | generated | — | **0** |
| POST | `/api/v1/notifications/events` | dashboard:c | explicit | — | 1 |
| GET | `/api/v1/notifications/export` | dashboard:x | generated | — | 3 |
| GET | `/api/v1/org-settings` | settings:v | explicit | — | 1 |
| DELETE | `/api/v1/org-settings/branches/:branchId` | settings:e | explicit | — | 1 |
| PATCH | `/api/v1/org-settings/branches/:branchId` | settings:e | explicit | — | 1 |
| GET | `/api/v1/org-settings/effective` | — | explicit | — | 1 |
| PATCH | `/api/v1/org-settings/org` | settings:e | explicit | — | 2 |
| GET | `/api/v1/organization` | — | explicit | — | 4 |
| GET | `/api/v1/parts-network/members` | network:v | generated | — | 2 |
| POST | `/api/v1/parts-network/members` | network:c | generated | — | 2 |
| DELETE | `/api/v1/parts-network/members/:id` | network:d | generated | — | 1 |
| GET | `/api/v1/parts-network/members/:id` | network:v | generated | — | 1 |
| PATCH | `/api/v1/parts-network/members/:id` | network:e | generated | — | 2 |
| GET | `/api/v1/parts-network/members/:id/history` | network:v | explicit | — | **0** |
| POST | `/api/v1/parts-network/members/bulk-delete` | network:d | generated | — | **0** |
| POST | `/api/v1/parts-network/members/bulk-update` | network:e | generated | — | **0** |
| GET | `/api/v1/parts-network/members/export` | network:x | generated | — | 1 |
| GET | `/api/v1/parts-network/orders` | network:v | generated | — | 5 |
| POST | `/api/v1/parts-network/orders` | network:c | generated | — | 5 |
| DELETE | `/api/v1/parts-network/orders/:id` | network:d | generated | — | 1 |
| GET | `/api/v1/parts-network/orders/:id` | network:v | generated | — | **0** |
| PATCH | `/api/v1/parts-network/orders/:id` | network:e | generated | — | 2 |
| GET | `/api/v1/parts-network/orders/:id/history` | network:v | explicit | — | **0** |
| POST | `/api/v1/parts-network/orders/bulk-delete` | network:d | generated | — | **0** |
| POST | `/api/v1/parts-network/orders/bulk-update` | network:e | generated | — | **0** |
| GET | `/api/v1/parts-network/orders/export` | network:x | generated | — | **0** |
| GET | `/api/v1/parts-network/quotations` | network:v | generated | — | 5 |
| POST | `/api/v1/parts-network/quotations` | network:c | generated | — | 5 |
| DELETE | `/api/v1/parts-network/quotations/:id` | network:d | generated | — | 1 |
| GET | `/api/v1/parts-network/quotations/:id` | network:v | generated | — | 1 |
| PATCH | `/api/v1/parts-network/quotations/:id` | network:e | generated | — | 2 |
| POST | `/api/v1/parts-network/quotations/:id/accept` | network:a | explicit | — | 2 |
| GET | `/api/v1/parts-network/quotations/:id/history` | network:v | explicit | — | **0** |
| POST | `/api/v1/parts-network/quotations/bulk-delete` | network:d | generated | — | **0** |
| POST | `/api/v1/parts-network/quotations/bulk-update` | network:e | generated | — | **0** |
| GET | `/api/v1/parts-network/quotations/export` | network:x | generated | — | 1 |
| GET | `/api/v1/parts-network/requests` | network:v | generated | — | 5 |
| POST | `/api/v1/parts-network/requests` | network:c | generated | — | 5 |
| DELETE | `/api/v1/parts-network/requests/:id` | network:d | generated | — | 1 |
| GET | `/api/v1/parts-network/requests/:id` | network:v | generated | — | 1 |
| PATCH | `/api/v1/parts-network/requests/:id` | network:e | generated | — | 2 |
| GET | `/api/v1/parts-network/requests/:id/history` | network:v | explicit | — | **0** |
| POST | `/api/v1/parts-network/requests/bulk-delete` | network:d | generated | — | **0** |
| POST | `/api/v1/parts-network/requests/bulk-update` | network:e | generated | — | **0** |
| GET | `/api/v1/parts-network/requests/export` | network:x | generated | — | 1 |
| GET | `/api/v1/platform/audit` | — | explicit | — | 1 |
| GET | `/api/v1/platform/organizations` | — | explicit | — | 2 |
| GET | `/api/v1/platform/organizations/:id` | — | explicit | — | 1 |
| POST | `/api/v1/platform/organizations/:id/activate` | — | explicit | — | 1 |
| POST | `/api/v1/platform/organizations/:id/suspend` | — | explicit | — | 1 |
| GET | `/api/v1/portal/activity` | dashboard:v | generated | — | 1 |
| POST | `/api/v1/portal/activity` | dashboard:c | generated | — | 1 |
| DELETE | `/api/v1/portal/activity/:id` | dashboard:d | generated | — | **0** |
| GET | `/api/v1/portal/activity/:id` | dashboard:v | generated | — | **0** |
| PATCH | `/api/v1/portal/activity/:id` | dashboard:e | generated | — | **0** |
| GET | `/api/v1/portal/activity/:id/history` | dashboard:v | explicit | — | **0** |
| POST | `/api/v1/portal/activity/bulk-delete` | dashboard:d | generated | — | **0** |
| POST | `/api/v1/portal/activity/bulk-update` | dashboard:e | generated | — | **0** |
| GET | `/api/v1/portal/activity/export` | dashboard:x | generated | — | **0** |
| GET | `/api/v1/portals/communications` | dashboard:v | generated | — | 1 |
| POST | `/api/v1/portals/communications` | dashboard:c | generated | — | 1 |
| DELETE | `/api/v1/portals/communications/:id` | dashboard:d | generated | — | **0** |
| GET | `/api/v1/portals/communications/:id` | dashboard:v | generated | — | **0** |
| PATCH | `/api/v1/portals/communications/:id` | dashboard:e | generated | — | **0** |
| GET | `/api/v1/portals/communications/:id/history` | dashboard:v | explicit | — | **0** |
| POST | `/api/v1/portals/communications/bulk-delete` | dashboard:d | generated | — | **0** |
| POST | `/api/v1/portals/communications/bulk-update` | dashboard:e | generated | — | **0** |
| GET | `/api/v1/portals/communications/export` | dashboard:x | generated | — | **0** |
| POST | `/api/v1/public/leads` | — | explicit | — | 3 |
| GET | `/api/v1/security/summary` | — | explicit | — | 2 |
| GET | `/api/v1/subscription` | settings:v | explicit | — | 1 |
| POST | `/api/v1/subscription/requests` | settings:c | explicit | — | 2 |
| PUT | `/api/v1/time-clock/policy` | settings:e | explicit | — | 1 |
| POST | `/api/v1/zatca/onboarding/compliance-checks` | admin:e | explicit | — | 1 |
| POST | `/api/v1/zatca/onboarding/compliance-csid` | admin:e | explicit | — | 1 |
| POST | `/api/v1/zatca/onboarding/csr` | admin:e | explicit | — | 1 |
| POST | `/api/v1/zatca/onboarding/production-csid` | admin:e | explicit | — | 1 |
| POST | `/api/v1/zatca/onboarding/revoke` | admin:e | explicit | — | 1 |
| GET | `/api/v1/zatca/status` | admin:v | explicit | — | 1 |
| GET | `/health` | — | explicit | — | 3 |
| GET | `/ready` | — | explicit | — | 1 |

## Business rules

_No rule guard in `packages/contract/src/rules` is specific to this domain. Any constraint is in the route handlers, or absent._

## Lifecycles

### `templateStatus` (document-template)

**State set only** — states: `draft`, `active`, `archived`. No transition table is declared; legal moves are whatever the route handlers check.

### `franchiseStatus` (franchise)

**State set only** — states: `prospect`, `active`, `suspended`, `terminated`. No transition table is declared; legal moves are whatever the route handlers check.


## Screens

| Screen | Route | Surface | Data-backed | Loading | Error | Empty | Arabic | e2e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D-AccountLocked | `/account-locked` | auth | **mock** | — | — | — | verified | yes |
| D-AdvancedSettings | `/advanced-settings` | app | yes | yes | yes | yes | verified | yes |
| D-Backup | `/backup` | app | yes | yes | yes | yes | verified | yes |
| D-Branches | `/branches` | app | yes | yes | yes | yes | verified | yes |
| D-Dashboard | `/dashboard` | app | yes | yes | yes | yes | verified | yes |
| D-Error404 | `/error404` | auth | **mock** | — | — | — | verified | yes |
| D-FlowSpec | `/flow-spec` | reference | **mock** | yes | — | yes | verified | yes |
| D-GlobalSearch | `/global-search` | app | yes | yes | yes | yes | verified | yes |
| D-Index | `/index` | reference | **mock** | yes | — | yes | verified | yes |
| D-Integrations | `/integrations` | app | yes | yes | yes | yes | verified | yes |
| D-Login | `/login` | auth | **mock** | — | — | — | verified | yes |
| D-Maintenance | `/maintenance` | auth | **mock** | — | — | — | verified | yes |
| D-NotificationCenter | `/notification-center` | app | yes | yes | yes | yes | verified | yes |
| D-OEMIntegrations | `/oemintegrations` | app | yes | yes | yes | yes | verified | yes |
| D-Organizations | `/organizations` | app | yes | yes | yes | yes | verified | yes |
| D-PartsNetwork | `/parts-network` | app | yes | yes | yes | yes | verified | yes |
| D-PartsNetwork.Incoming | `/parts-network/incoming` | app | yes | yes | yes | yes | verified | yes |
| D-PartsNetwork.Members | `/parts-network/members` | app | yes | yes | yes | yes | verified | yes |
| D-PartsNetwork.Orders | `/parts-network/orders` | app | yes | yes | yes | yes | verified | yes |
| D-PartsNetwork.Quotations | `/parts-network/quotations` | app | yes | yes | yes | yes | verified | yes |
| D-PartsNetwork.Requests | `/parts-network/requests` | app | yes | yes | yes | yes | verified | yes |
| D-PartsNetwork.SendRequest | `/parts-network/send-request` | app | yes | yes | yes | yes | verified | yes |
| D-PartsSupplyNetwork | `/parts-supply-network` | app | yes | yes | yes | yes | verified | yes |
| D-PrivacyPolicy | `/privacy-policy` | auth | **mock** | — | — | — | verified | yes |
| D-Profile | `/profile` | app | yes | yes | yes | yes | verified | yes |
| D-RBACSpec | `/rbacspec` | reference | **mock** | yes | — | yes | verified | yes |
| D-RolesPermissions | `/roles-permissions` | app | **mock** | — | — | — | verified | yes |
| D-SessionExpired | `/session-expired` | auth | **mock** | — | — | — | verified | yes |
| D-Settings | `/settings` | app | yes | yes | yes | yes | verified | yes |
| D-Splash | `/splash` | auth | **mock** | — | — | — | verified | yes |
| D-Subscription | `/subscription` | app | yes | yes | yes | yes | verified | yes |
| D-SuperAdmin | `/super-admin` | app | yes | yes | yes | yes | verified | yes |
| D-SystemIntegrations | `/system-integrations` | app | yes | yes | yes | yes | verified | yes |
| D-Templates | `/templates` | app | yes | yes | yes | yes | verified | yes |
| D-TermsConditions | `/terms-conditions` | auth | **mock** | — | — | — | verified | yes |
| D-UI.EmptyStates | `/ui/empty-states` | reference | **mock** | yes | — | yes | verified | yes |
| D-UI.FormValidation | `/ui/form-validation` | reference | **mock** | yes | — | yes | verified | yes |
| D-UI.LoadingStates | `/ui/loading-states` | reference | **mock** | yes | — | yes | verified | yes |
| D-Unauthorized | `/unauthorized` | auth | **mock** | — | — | — | verified | yes |
| D-UsersTeams | `/users-teams` | app | yes | yes | yes | yes | verified | yes |
| D-Welcome | `/welcome` | auth | **mock** | — | — | — | verified | yes |
| F-001 | `/dashboard-home` | app | yes | yes | yes | yes | verified | yes |
| F-002 | `/welcome-page` | app | yes | yes | yes | yes | verified | yes |
| F-003 | `/dashboard-main` | app | yes | yes | yes | yes | verified | yes |
| F-040 | `/oem-software-subscriptions` | app | yes | yes | yes | yes | verified | yes |
| F-052 | `/stripe-payment-processing` | app | **mock** | — | — | — | verified | yes |
| F-071 | `/parts-network-dashboard` | app | yes | yes | yes | yes | verified | yes |
| F-073 | `/parts-network-my-requests` | app | yes | yes | yes | yes | verified | yes |
| F-074 | `/parts-network-incoming-requests` | app | yes | yes | yes | yes | verified | yes |
| F-122 | `/portal-dashboard` | app | yes | yes | yes | yes | verified | yes |
| F-126 | `/portal-communications` | app | yes | yes | yes | yes | verified | yes |
| F-138 | `/staff-performance-review` | app | yes | yes | yes | yes | verified | yes |
| F-144 | `/wearable-integration` | app | **mock** | — | — | — | verified | yes |
| F-161 | `/cost-centers` | app | yes | yes | yes | yes | verified | yes |
| F-167 | `/accounting-integration` | app | yes | yes | yes | yes | verified | yes |
| F-181 | `/notifications` | app | yes | yes | yes | yes | verified | yes |
| F-182 | `/compliance-management` | app | yes | yes | yes | yes | verified | yes |
| F-186 | `/safety-incidents` | app | yes | yes | yes | yes | verified | yes |
| F-187 | `/environmental-compliance` | app | yes | yes | yes | yes | verified | yes |
| F-189 | `/equipment-calibration` | app | yes | yes | yes | yes | verified | yes |
| F-190 | `/franchise-management` | app | yes | yes | yes | yes | verified | yes |
| F-191 | `/globalization-layer` | app | yes | yes | yes | — | verified | yes |
| F-192 | `/multi-location-dashboard` | app | yes | yes | yes | yes | verified | yes |
| F-215 | `/digital-signage` | app | **mock** | — | — | — | verified | yes |
| F-217 | `/security-cameras` | app | **mock** | — | — | — | verified | yes |
| F-218 | `/mobile-device-management` | app | **mock** | — | — | — | verified | yes |
| F-219 | `/document-management` | app | yes | yes | yes | yes | verified | yes |
| F-220 | `/document-ocr` | app | **mock** | — | — | — | verified | yes |
| F-221 | `/data-import-export` | app | yes | yes | yes | yes | verified | yes |
| F-222 | `/data-backup` | app | yes | yes | yes | — | verified | yes |
| F-224 | `/user-profile` | app | yes | yes | yes | yes | verified | yes |
| F-225 | `/system-settings` | app | yes | yes | yes | — | verified | yes |
| F-226 | `/user-settings` | app | **mock** | — | — | — | verified | yes |
| F-228 | `/security-settings` | app | yes | yes | yes | — | verified | yes |
| F-229 | `/role-management` | app | yes | yes | yes | yes | verified | yes |
| F-233 | `/dashboard-widgets` | app | yes | yes | yes | yes | verified | yes |
| F-234 | `/sms-integration` | app | yes | yes | yes | yes | verified | yes |

## Known gaps in this domain

- **24 of 77 screens read design fixtures rather than the API.** They render and are asserted; they have not exchanged data with the server.
- **94 of 214 endpoints have no test matched to them by path.** Matching is by path string, so this over-reports where a test reaches the endpoint through a helper.
- **2 lifecycles (`templateStatus`, `franchiseStatus`) declare states but no legal transitions.** An illegal move is refused only where a handler happens to check.
- **5 of 10 relationships have no foreign key.** Integrity depends on application code; nothing cascades.
- **No rule guard in the shared contract is specific to this domain.** Any business constraint lives in route handlers, where it is not reusable by the form and not asserted by a contract test.
- **18 screens declare neither a loading nor an error state.** Acceptable for a static reference screen; a defect for one that fetches.

## Evidence

| Fact | Source |
| --- | --- |
| Entities and columns | `server/src/db/schema.ts` |
| Endpoints and guards | `server/src/routes/collections.ts (generated from server/src/registry.ts)`, `server/src/routes/history.ts`, `server/src/auth/routes.ts`, `server/src/routes/backup-drills.ts` |
| Permissions | `packages/contract/src/rbac.ts` |
| Rules | — |
| Screens | `project-control/MASTER_REGISTRY.json` |
